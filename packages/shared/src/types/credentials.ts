export interface ICredentialType {
  name: string;
  displayName: string;
  documentationUrl?: string;
  icon?: string;
  properties: ICredentialProperty[];
  authenticate?: ICredentialAuthentication;
  test?: ICredentialTestRequest;
  extends?: string[];
}

export interface ICredentialProperty {
  name: string;
  displayName: string;
  type: CredentialPropertyType;
  default?: unknown;
  description?: string;
  placeholder?: string;
  required?: boolean;
  options?: ICredentialPropertyOption[];
  displayOptions?: ICredentialDisplayOptions;
  typeOptions?: ICredentialPropertyTypeOptions;
  noDataExpression?: boolean;
}

export type CredentialPropertyType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'options'
  | 'hidden';

export interface ICredentialPropertyOption {
  name: string;
  value: string | number | boolean;
  description?: string;
}

export interface ICredentialDisplayOptions {
  show?: Record<string, unknown[]>;
  hide?: Record<string, unknown[]>;
}

export interface ICredentialPropertyTypeOptions {
  password?: boolean;
  minValue?: number;
  maxValue?: number;
}

export interface ICredentialAuthentication {
  type: 'bearer' | 'header' | 'query' | 'body' | 'custom';
  properties?: Record<string, string>;
}

export interface ICredentialTestRequest {
  request: {
    baseURL?: string;
    url: string;
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
    headers?: Record<string, string>;
  };
  rules?: ICredentialTestRequestRule[];
}

export interface ICredentialTestRequestRule {
  type: 'responseCode' | 'responseSuccessBody';
  properties?: Record<string, unknown>;
}

export interface ICredential {
  id: string;
  name: string;
  type: string;
  data: Record<string, unknown>;
  userId: string;
  sharedWith?: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ICredentialEncrypted {
  id: string;
  name: string;
  type: string;
  data: string; // Encrypted JSON string
  userId: string;
  sharedWith?: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ICreateCredentialRequest {
  name: string;
  type: string;
  data: Record<string, unknown>;
}

export interface IUpdateCredentialRequest {
  name?: string;
  data?: Record<string, unknown>;
}

export interface ICredentialTestResult {
  status: 'OK' | 'Error';
  message?: string;
}

export interface ICredentialSummary {
  id: string;
  name: string;
  type: string;
  createdAt: Date;
  updatedAt: Date;
}
