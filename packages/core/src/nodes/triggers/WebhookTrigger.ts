import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';

export class WebhookTrigger extends BaseNode {
  description: INodeType = {
    name: 'WebhookTrigger',
    displayName: 'Webhook',
    description: 'Starts the workflow when a webhook is called',
    icon: 'webhook',
    group: ['trigger'],
    version: 1,
    defaults: {
      name: 'Webhook',
      color: '#4caf50',
    },
    inputs: [],
    outputs: [{ type: 'main', displayName: 'Output' }],
    properties: [
      {
        name: 'httpMethod',
        displayName: 'HTTP Method',
        type: 'options',
        default: 'POST',
        options: [
          { name: 'GET', value: 'GET' },
          { name: 'POST', value: 'POST' },
          { name: 'PUT', value: 'PUT' },
          { name: 'DELETE', value: 'DELETE' },
          { name: 'PATCH', value: 'PATCH' },
        ],
      },
      {
        name: 'path',
        displayName: 'Path',
        type: 'string',
        default: '',
        description: 'The webhook path (auto-generated if empty)',
        placeholder: '/my-webhook',
      },
      {
        name: 'authentication',
        displayName: 'Authentication',
        type: 'options',
        default: 'none',
        options: [
          { name: 'None', value: 'none' },
          { name: 'Basic Auth', value: 'basicAuth' },
          { name: 'Header Auth', value: 'headerAuth' },
        ],
      },
      {
        name: 'responseMode',
        displayName: 'Response Mode',
        type: 'options',
        default: 'onReceived',
        options: [
          { name: 'When Received', value: 'onReceived' },
          { name: 'When Last Node Finishes', value: 'lastNode' },
          { name: 'Using Response Node', value: 'responseNode' },
        ],
      },
      {
        name: 'responseData',
        displayName: 'Response Data',
        type: 'options',
        default: 'allEntries',
        displayOptions: {
          show: { responseMode: ['lastNode'] },
        },
        options: [
          { name: 'All Entries', value: 'allEntries' },
          { name: 'First Entry JSON', value: 'firstEntryJson' },
          { name: 'First Entry Binary', value: 'firstEntryBinary' },
        ],
      },
    ],
    webhooks: [
      {
        name: 'default',
        httpMethod: '={{$parameter["httpMethod"]}}' as any,
        responseMode: '={{$parameter["responseMode"]}}' as any,
        path: '={{$parameter["path"]}}',
      },
    ],
    trigger: true,
  };

  async execute(
    inputs: INodeExecutionData[][],
    parameters: Record<string, unknown>,
    context: ContextManager
  ): Promise<INodeExecutionData[][]> {
    const globalContext = context.getGlobalContext();
    const webhookData = globalContext.input as Record<string, unknown>;

    return this.wrapOutput([
      this.createExecutionData({
        headers: webhookData.headers || {},
        params: webhookData.params || {},
        query: webhookData.query || {},
        body: webhookData.body || {},
        method: webhookData.method || parameters.httpMethod,
        timestamp: new Date().toISOString(),
        executionId: globalContext.execution.id,
        workflowId: globalContext.workflow.id,
      }),
    ]);
  }
}
