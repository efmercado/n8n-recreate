import { FlowForgeEventEmitter } from '../events/EventEmitter.js';
import type { IWebhookRequest, IWebhookResponse } from '@flowforge/shared';

export interface IWebhook {
  id: string;
  workflowId: string;
  nodeId: string;
  path: string;
  httpMethod: string;
  isActive: boolean;
  authentication?: IWebhookAuthentication;
  createdAt: Date;
}

export interface IWebhookAuthentication {
  type: 'none' | 'basic' | 'header' | 'query';
  credentials?: Record<string, string>;
}

export interface IWebhookRegistration {
  workflowId: string;
  nodeId: string;
  path: string;
  httpMethod: string;
  authentication?: IWebhookAuthentication;
}

export class WebhookManager extends FlowForgeEventEmitter {
  private webhooks: Map<string, IWebhook> = new Map();
  private pathIndex: Map<string, string> = new Map(); // path -> webhookId
  private baseUrl: string;

  constructor(baseUrl: string) {
    super();
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  }

  register(registration: IWebhookRegistration): IWebhook {
    const id = this.generateId();
    const path = this.normalizePath(registration.path || this.generatePath());

    // Check for path conflicts
    const pathKey = this.getPathKey(path, registration.httpMethod);
    if (this.pathIndex.has(pathKey)) {
      throw new Error(`Webhook path already registered: ${registration.httpMethod} ${path}`);
    }

    const webhook: IWebhook = {
      id,
      workflowId: registration.workflowId,
      nodeId: registration.nodeId,
      path,
      httpMethod: registration.httpMethod,
      isActive: true,
      authentication: registration.authentication,
      createdAt: new Date(),
    };

    this.webhooks.set(id, webhook);
    this.pathIndex.set(pathKey, id);

    this.emit('webhook:registered', {
      webhookId: id,
      workflowId: webhook.workflowId,
      url: this.getWebhookUrl(webhook),
    });

    return webhook;
  }

  unregister(webhookId: string): boolean {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook) return false;

    const pathKey = this.getPathKey(webhook.path, webhook.httpMethod);
    this.pathIndex.delete(pathKey);
    this.webhooks.delete(webhookId);

    this.emit('webhook:unregistered', {
      webhookId,
      workflowId: webhook.workflowId,
    });

    return true;
  }

  unregisterByWorkflow(workflowId: string): number {
    const toRemove: string[] = [];

    for (const [id, webhook] of this.webhooks) {
      if (webhook.workflowId === workflowId) {
        toRemove.push(id);
      }
    }

    for (const id of toRemove) {
      this.unregister(id);
    }

    return toRemove.length;
  }

  activate(webhookId: string): boolean {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook) return false;

    webhook.isActive = true;
    this.emit('webhook:activated', { webhookId, workflowId: webhook.workflowId });
    return true;
  }

  deactivate(webhookId: string): boolean {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook) return false;

    webhook.isActive = false;
    this.emit('webhook:deactivated', { webhookId, workflowId: webhook.workflowId });
    return true;
  }

  findByPath(path: string, method: string): IWebhook | undefined {
    const normalizedPath = this.normalizePath(path);
    const pathKey = this.getPathKey(normalizedPath, method);
    const webhookId = this.pathIndex.get(pathKey);

    if (!webhookId) {
      // Try to match with path parameters
      return this.findByPathPattern(normalizedPath, method);
    }

    return this.webhooks.get(webhookId);
  }

  private findByPathPattern(path: string, method: string): IWebhook | undefined {
    for (const webhook of this.webhooks.values()) {
      if (webhook.httpMethod !== method) continue;

      if (this.matchPath(webhook.path, path)) {
        return webhook;
      }
    }
    return undefined;
  }

  private matchPath(pattern: string, path: string): boolean {
    const patternParts = pattern.split('/');
    const pathParts = path.split('/');

    if (patternParts.length !== pathParts.length) return false;

    for (let i = 0; i < patternParts.length; i++) {
      const patternPart = patternParts[i];
      const pathPart = pathParts[i];

      // Check for path parameter
      if (patternPart.startsWith(':')) continue;

      if (patternPart !== pathPart) return false;
    }

    return true;
  }

  async handleRequest(
    path: string,
    method: string,
    request: IWebhookRequest
  ): Promise<IWebhookResponse> {
    const webhook = this.findByPath(path, method);

    if (!webhook) {
      return {
        statusCode: 404,
        body: { error: 'Webhook not found' },
      };
    }

    if (!webhook.isActive) {
      return {
        statusCode: 503,
        body: { error: 'Webhook is not active' },
      };
    }

    // Validate authentication
    if (webhook.authentication && webhook.authentication.type !== 'none') {
      const authResult = this.validateAuthentication(request, webhook.authentication);
      if (!authResult.valid) {
        return {
          statusCode: 401,
          body: { error: authResult.message },
        };
      }
    }

    // Extract path parameters
    const pathParams = this.extractPathParams(webhook.path, path);

    // Emit event for execution
    this.emit('webhook:triggered', {
      webhookId: webhook.id,
      workflowId: webhook.workflowId,
      nodeId: webhook.nodeId,
      request: {
        ...request,
        params: { ...request.params, ...pathParams },
      },
    });

    // Default immediate response
    return {
      statusCode: 200,
      body: { success: true, message: 'Webhook received' },
    };
  }

  private validateAuthentication(
    request: IWebhookRequest,
    auth: IWebhookAuthentication
  ): { valid: boolean; message?: string } {
    const credentials = auth.credentials || {};

    switch (auth.type) {
      case 'basic': {
        const authHeader = request.headers['authorization'];
        if (!authHeader?.startsWith('Basic ')) {
          return { valid: false, message: 'Missing basic authentication' };
        }

        const base64 = authHeader.slice(6);
        const decoded = Buffer.from(base64, 'base64').toString('utf-8');
        const [username, password] = decoded.split(':');

        if (username !== credentials.username || password !== credentials.password) {
          return { valid: false, message: 'Invalid credentials' };
        }
        break;
      }

      case 'header': {
        const headerName = credentials.headerName || 'X-API-Key';
        const headerValue = request.headers[headerName.toLowerCase()];

        if (headerValue !== credentials.headerValue) {
          return { valid: false, message: 'Invalid API key' };
        }
        break;
      }

      case 'query': {
        const paramName = credentials.paramName || 'api_key';
        const paramValue = request.query[paramName];

        if (paramValue !== credentials.paramValue) {
          return { valid: false, message: 'Invalid API key' };
        }
        break;
      }
    }

    return { valid: true };
  }

  private extractPathParams(pattern: string, path: string): Record<string, string> {
    const params: Record<string, string> = {};
    const patternParts = pattern.split('/');
    const pathParts = path.split('/');

    for (let i = 0; i < patternParts.length; i++) {
      const patternPart = patternParts[i];
      if (patternPart.startsWith(':')) {
        const paramName = patternPart.slice(1);
        params[paramName] = pathParts[i];
      }
    }

    return params;
  }

  getWebhook(webhookId: string): IWebhook | undefined {
    return this.webhooks.get(webhookId);
  }

  getWebhooksByWorkflow(workflowId: string): IWebhook[] {
    return Array.from(this.webhooks.values()).filter(
      (w) => w.workflowId === workflowId
    );
  }

  getAllWebhooks(): IWebhook[] {
    return Array.from(this.webhooks.values());
  }

  getWebhookUrl(webhook: IWebhook): string {
    return `${this.baseUrl}/webhook${webhook.path}`;
  }

  private normalizePath(path: string): string {
    let normalized = path.startsWith('/') ? path : `/${path}`;
    normalized = normalized.endsWith('/') ? normalized.slice(0, -1) : normalized;
    return normalized;
  }

  private getPathKey(path: string, method: string): string {
    return `${method.toUpperCase()}:${path}`;
  }

  private generatePath(): string {
    return `/${Date.now().toString(36)}${Math.random().toString(36).substr(2, 6)}`;
  }

  private generateId(): string {
    return `wh_${Date.now().toString(36)}${Math.random().toString(36).substr(2, 9)}`;
  }
}
