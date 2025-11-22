export interface INodeType {
  name: string;
  displayName: string;
  description: string;
  icon: string;
  group: NodeGroup[];
  version: number;
  defaults: {
    name: string;
    color?: string;
  };
  inputs: INodeInput[];
  outputs: INodeOutput[];
  properties: INodeProperty[];
  credentials?: INodeCredentialDefinition[];
  webhooks?: INodeWebhook[];
  polling?: boolean;
  trigger?: boolean;
}

export type NodeGroup =
  | 'trigger'
  | 'transform'
  | 'flow'
  | 'input'
  | 'output'
  | 'utility'
  | 'communication'
  | 'ai'
  | 'developer'
  | 'data';

export interface INodeInput {
  type: 'main' | 'ai';
  displayName?: string;
  required?: boolean;
  maxConnections?: number;
}

export interface INodeOutput {
  type: 'main' | 'ai';
  displayName?: string;
}

export interface INodeProperty {
  name: string;
  displayName: string;
  type: NodePropertyType;
  default?: unknown;
  description?: string;
  placeholder?: string;
  required?: boolean;
  options?: INodePropertyOption[];
  displayOptions?: IDisplayOptions;
  typeOptions?: INodePropertyTypeOptions;
  noDataExpression?: boolean;
}

export type NodePropertyType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'options'
  | 'multiOptions'
  | 'collection'
  | 'fixedCollection'
  | 'json'
  | 'dateTime'
  | 'color'
  | 'resourceLocator'
  | 'resourceMapper'
  | 'filter'
  | 'assignmentCollection'
  | 'credentials'
  | 'notice';

export interface INodePropertyOption {
  name: string;
  value: string | number | boolean;
  description?: string;
  action?: string;
}

export interface IDisplayOptions {
  show?: Record<string, unknown[]>;
  hide?: Record<string, unknown[]>;
}

export interface INodePropertyTypeOptions {
  multipleValues?: boolean;
  multipleValueButtonText?: string;
  minValue?: number;
  maxValue?: number;
  rows?: number;
  password?: boolean;
  alwaysOpenEditWindow?: boolean;
  editor?: string;
  loadOptionsMethod?: string;
  loadOptionsDependsOn?: string[];
}

export interface INodeCredentialDefinition {
  name: string;
  required?: boolean;
  displayOptions?: IDisplayOptions;
}

export interface INodeWebhook {
  name: string;
  httpMethod: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS';
  responseMode?: 'onReceived' | 'lastNode' | 'responseNode';
  path: string;
  isFullPath?: boolean;
}

export interface INodePosition {
  x: number;
  y: number;
}

export interface INodeData {
  [key: string]: unknown;
}

export interface INodeConnection {
  node: string;
  type: string;
  index: number;
}

export interface INodeExecutionData {
  json: Record<string, unknown>;
  binary?: IBinaryData;
  pairedItem?: IPairedItemData;
}

export interface IBinaryData {
  [key: string]: IBinaryDataEntry;
}

export interface IBinaryDataEntry {
  data: string;
  mimeType: string;
  fileName?: string;
  fileSize?: number;
  fileExtension?: string;
}

export interface IPairedItemData {
  item: number;
  input?: number;
}

export interface INodeTypeDescription extends INodeType {
  codex?: {
    categories?: string[];
    subcategories?: Record<string, string[]>;
    alias?: string[];
  };
}
