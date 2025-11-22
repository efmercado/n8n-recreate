import type { ICredential, ICredentialType, ICredentialTestResult } from '@flowforge/shared';
import { EncryptionService } from './EncryptionService.js';

export interface ICredentialStorage {
  get(id: string): Promise<ICredential | null>;
  getByType(type: string, userId: string): Promise<ICredential[]>;
  save(credential: ICredential): Promise<ICredential>;
  delete(id: string): Promise<boolean>;
  list(userId: string): Promise<ICredential[]>;
}

export class CredentialManager {
  private encryptionService: EncryptionService;
  private storage: ICredentialStorage;
  private credentialTypes: Map<string, ICredentialType> = new Map();

  constructor(encryptionKey: string, storage: ICredentialStorage) {
    this.encryptionService = new EncryptionService(encryptionKey);
    this.storage = storage;
  }

  registerCredentialType(credentialType: ICredentialType): void {
    this.credentialTypes.set(credentialType.name, credentialType);
  }

  getCredentialType(name: string): ICredentialType | undefined {
    return this.credentialTypes.get(name);
  }

  getAllCredentialTypes(): ICredentialType[] {
    return Array.from(this.credentialTypes.values());
  }

  async createCredential(
    name: string,
    type: string,
    data: Record<string, unknown>,
    userId: string
  ): Promise<ICredential> {
    const credentialType = this.credentialTypes.get(type);
    if (!credentialType) {
      throw new Error(`Unknown credential type: ${type}`);
    }

    // Validate required fields
    for (const prop of credentialType.properties) {
      if (prop.required && !(prop.name in data)) {
        throw new Error(`Missing required field: ${prop.name}`);
      }
    }

    // Encrypt sensitive data
    const encryptedData = this.encryptionService.encryptObject(data);

    const credential: ICredential = {
      id: this.generateId(),
      name,
      type,
      data: encryptedData,
      userId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    return this.storage.save(credential);
  }

  async getCredential(id: string): Promise<ICredential | null> {
    const credential = await this.storage.get(id);
    if (!credential) return null;

    // Decrypt data
    return {
      ...credential,
      data: this.encryptionService.decryptObject(credential.data as unknown as string),
    };
  }

  async getCredentialForNode(
    credentialName: string,
    credentialType: string,
    userId: string
  ): Promise<Record<string, unknown> | null> {
    const credentials = await this.storage.getByType(credentialType, userId);
    const credential = credentials.find((c) => c.name === credentialName);

    if (!credential) return null;

    return this.encryptionService.decryptObject(credential.data as unknown as string);
  }

  async updateCredential(
    id: string,
    updates: { name?: string; data?: Record<string, unknown> }
  ): Promise<ICredential> {
    const existing = await this.storage.get(id);
    if (!existing) {
      throw new Error('Credential not found');
    }

    const updated: ICredential = {
      ...existing,
      updatedAt: new Date(),
    };

    if (updates.name) {
      updated.name = updates.name;
    }

    if (updates.data) {
      updated.data = this.encryptionService.encryptObject(updates.data);
    }

    return this.storage.save(updated);
  }

  async deleteCredential(id: string): Promise<boolean> {
    return this.storage.delete(id);
  }

  async listCredentials(userId: string): Promise<ICredential[]> {
    const credentials = await this.storage.list(userId);
    // Return without decrypting data for list view
    return credentials.map((c) => ({
      ...c,
      data: {}, // Hide data in list
    }));
  }

  async testCredential(id: string): Promise<ICredentialTestResult> {
    const credential = await this.getCredential(id);
    if (!credential) {
      return { status: 'Error', message: 'Credential not found' };
    }

    const credentialType = this.credentialTypes.get(credential.type);
    if (!credentialType?.test) {
      return { status: 'OK', message: 'No test available for this credential type' };
    }

    try {
      const { request } = credentialType.test;
      const axios = (await import('axios')).default;

      // Apply authentication
      const config: Record<string, unknown> = {
        method: request.method || 'GET',
        url: request.url,
        baseURL: request.baseURL,
        headers: { ...request.headers },
        timeout: 10000,
      };

      if (credentialType.authenticate) {
        this.applyAuthentication(config, credentialType.authenticate, credential.data);
      }

      const response = await axios(config);

      // Check rules
      if (credentialType.test.rules) {
        for (const rule of credentialType.test.rules) {
          if (rule.type === 'responseCode') {
            const expectedCode = rule.properties?.code || 200;
            if (response.status !== expectedCode) {
              return {
                status: 'Error',
                message: `Unexpected response code: ${response.status}`,
              };
            }
          }
        }
      }

      return { status: 'OK' };
    } catch (error) {
      const err = error as Error;
      return { status: 'Error', message: err.message };
    }
  }

  private applyAuthentication(
    config: Record<string, unknown>,
    auth: ICredentialType['authenticate'],
    data: Record<string, unknown>
  ): void {
    if (!auth) return;

    const headers = (config.headers || {}) as Record<string, string>;

    switch (auth.type) {
      case 'bearer':
        headers['Authorization'] = `Bearer ${data.token || data.accessToken}`;
        break;
      case 'header':
        if (auth.properties) {
          for (const [key, value] of Object.entries(auth.properties)) {
            headers[key] = this.resolveValue(value, data);
          }
        }
        break;
      case 'query':
        const params = (config.params || {}) as Record<string, string>;
        if (auth.properties) {
          for (const [key, value] of Object.entries(auth.properties)) {
            params[key] = this.resolveValue(value, data);
          }
        }
        config.params = params;
        break;
    }

    config.headers = headers;
  }

  private resolveValue(template: string, data: Record<string, unknown>): string {
    return template.replace(/\{\{(.+?)\}\}/g, (_, key) => {
      return String(data[key.trim()] || '');
    });
  }

  private generateId(): string {
    return `cred_${Date.now().toString(36)}${Math.random().toString(36).substr(2, 9)}`;
  }
}
