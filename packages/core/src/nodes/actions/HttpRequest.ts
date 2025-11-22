import type { INodeType, INodeExecutionData } from '@flowforge/shared';
import { BaseNode } from '../BaseNode.js';
import type { ContextManager } from '../../engine/ContextManager.js';
import axios, { type AxiosRequestConfig, type Method } from 'axios';

export class HttpRequest extends BaseNode {
  description: INodeType = {
    name: 'HttpRequest',
    displayName: 'HTTP Request',
    description: 'Makes HTTP requests to external APIs',
    icon: 'globe',
    group: ['output'],
    version: 1,
    defaults: {
      name: 'HTTP Request',
      color: '#2196f3',
    },
    inputs: [{ type: 'main' }],
    outputs: [{ type: 'main', displayName: 'Output' }],
    properties: [
      {
        name: 'method',
        displayName: 'Method',
        type: 'options',
        default: 'GET',
        options: [
          { name: 'GET', value: 'GET' },
          { name: 'POST', value: 'POST' },
          { name: 'PUT', value: 'PUT' },
          { name: 'DELETE', value: 'DELETE' },
          { name: 'PATCH', value: 'PATCH' },
          { name: 'HEAD', value: 'HEAD' },
          { name: 'OPTIONS', value: 'OPTIONS' },
        ],
      },
      {
        name: 'url',
        displayName: 'URL',
        type: 'string',
        default: '',
        required: true,
        placeholder: 'https://api.example.com/endpoint',
      },
      {
        name: 'authentication',
        displayName: 'Authentication',
        type: 'options',
        default: 'none',
        options: [
          { name: 'None', value: 'none' },
          { name: 'Basic Auth', value: 'basicAuth' },
          { name: 'Bearer Token', value: 'bearerToken' },
          { name: 'Custom Headers', value: 'customHeaders' },
        ],
      },
      {
        name: 'sendHeaders',
        displayName: 'Send Headers',
        type: 'boolean',
        default: false,
      },
      {
        name: 'headers',
        displayName: 'Headers',
        type: 'fixedCollection',
        default: {},
        displayOptions: {
          show: { sendHeaders: [true] },
        },
        typeOptions: {
          multipleValues: true,
        },
      },
      {
        name: 'sendQuery',
        displayName: 'Send Query Parameters',
        type: 'boolean',
        default: false,
      },
      {
        name: 'queryParameters',
        displayName: 'Query Parameters',
        type: 'fixedCollection',
        default: {},
        displayOptions: {
          show: { sendQuery: [true] },
        },
        typeOptions: {
          multipleValues: true,
        },
      },
      {
        name: 'sendBody',
        displayName: 'Send Body',
        type: 'boolean',
        default: false,
        displayOptions: {
          show: { method: ['POST', 'PUT', 'PATCH'] },
        },
      },
      {
        name: 'bodyContentType',
        displayName: 'Body Content Type',
        type: 'options',
        default: 'json',
        displayOptions: {
          show: { sendBody: [true] },
        },
        options: [
          { name: 'JSON', value: 'json' },
          { name: 'Form Data', value: 'form' },
          { name: 'Form URL Encoded', value: 'urlencoded' },
          { name: 'Raw', value: 'raw' },
        ],
      },
      {
        name: 'body',
        displayName: 'Body',
        type: 'json',
        default: '{}',
        displayOptions: {
          show: { sendBody: [true] },
        },
      },
      {
        name: 'timeout',
        displayName: 'Timeout (ms)',
        type: 'number',
        default: 30000,
        description: 'Request timeout in milliseconds',
      },
      {
        name: 'followRedirects',
        displayName: 'Follow Redirects',
        type: 'boolean',
        default: true,
      },
      {
        name: 'ignoreSslIssues',
        displayName: 'Ignore SSL Issues',
        type: 'boolean',
        default: false,
        description: 'Ignore SSL certificate issues (not recommended for production)',
      },
    ],
    credentials: [
      {
        name: 'httpBasicAuth',
        displayOptions: {
          show: { authentication: ['basicAuth'] },
        },
      },
      {
        name: 'httpBearerAuth',
        displayOptions: {
          show: { authentication: ['bearerToken'] },
        },
      },
    ],
  };

  async execute(
    inputs: INodeExecutionData[][],
    parameters: Record<string, unknown>,
    context: ContextManager
  ): Promise<INodeExecutionData[][]> {
    const inputData = this.getInputData(inputs);
    const results: INodeExecutionData[] = [];

    for (const item of inputData) {
      const method = this.getParameter<Method>(parameters, 'method', 'GET');
      const url = this.getParameter<string>(parameters, 'url', '');
      const timeout = this.getParameter<number>(parameters, 'timeout', 30000);
      const followRedirects = this.getParameter<boolean>(parameters, 'followRedirects', true);
      const ignoreSslIssues = this.getParameter<boolean>(parameters, 'ignoreSslIssues', false);

      if (!url) {
        throw new Error('URL is required');
      }

      const config: AxiosRequestConfig = {
        method,
        url,
        timeout,
        maxRedirects: followRedirects ? 5 : 0,
        validateStatus: () => true, // Don't throw on any status code
      };

      if (ignoreSslIssues) {
        config.httpsAgent = new (require('https').Agent)({
          rejectUnauthorized: false,
        });
      }

      // Add headers
      const headers: Record<string, string> = {};
      const sendHeaders = this.getParameter<boolean>(parameters, 'sendHeaders', false);
      if (sendHeaders) {
        const headerParams = this.getParameter<Record<string, unknown>>(parameters, 'headers', {});
        if (headerParams && typeof headerParams === 'object') {
          for (const [key, value] of Object.entries(headerParams)) {
            headers[key] = String(value);
          }
        }
      }

      // Add authentication
      const authentication = this.getParameter<string>(parameters, 'authentication', 'none');
      const nodeContext = context.getNodeContext(this.description.defaults.name);
      const credentials = nodeContext?.credentials || {};

      if (authentication === 'basicAuth' && credentials.httpBasicAuth) {
        // Basic auth would be resolved from credentials
      } else if (authentication === 'bearerToken' && credentials.httpBearerAuth) {
        // Bearer token would be resolved from credentials
      }

      config.headers = headers;

      // Add query parameters
      const sendQuery = this.getParameter<boolean>(parameters, 'sendQuery', false);
      if (sendQuery) {
        const queryParams = this.getParameter<Record<string, unknown>>(parameters, 'queryParameters', {});
        if (queryParams && typeof queryParams === 'object') {
          config.params = queryParams;
        }
      }

      // Add body
      const sendBody = this.getParameter<boolean>(parameters, 'sendBody', false);
      if (sendBody && ['POST', 'PUT', 'PATCH'].includes(method)) {
        const bodyContentType = this.getParameter<string>(parameters, 'bodyContentType', 'json');
        let body = this.getParameter<string | Record<string, unknown>>(parameters, 'body', {});

        if (typeof body === 'string') {
          try {
            body = JSON.parse(body);
          } catch {
            // Keep as string
          }
        }

        if (bodyContentType === 'json') {
          config.headers['Content-Type'] = 'application/json';
          config.data = body;
        } else if (bodyContentType === 'urlencoded') {
          config.headers['Content-Type'] = 'application/x-www-form-urlencoded';
          config.data = new URLSearchParams(body as Record<string, string>).toString();
        } else if (bodyContentType === 'form') {
          config.headers['Content-Type'] = 'multipart/form-data';
          config.data = body;
        } else {
          config.data = body;
        }
      }

      try {
        const response = await axios(config);

        results.push(
          this.createExecutionData({
            data: response.data,
            status: response.status,
            statusText: response.statusText,
            headers: response.headers as Record<string, unknown>,
            requestConfig: {
              method: config.method,
              url: config.url,
            },
          })
        );
      } catch (error) {
        const err = error as Error;
        throw new Error(`HTTP Request failed: ${err.message}`);
      }
    }

    return this.wrapOutput(results);
  }
}
