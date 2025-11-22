import * as crypto from 'crypto';

export class EncryptionService {
  private algorithm = 'aes-256-gcm';
  private keyLength = 32;
  private ivLength = 16;
  private tagLength = 16;
  private key: Buffer;

  constructor(encryptionKey: string) {
    // Derive a key from the provided string
    this.key = crypto.scryptSync(encryptionKey, 'flowforge-salt', this.keyLength);
  }

  encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(this.ivLength);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);

    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const tag = cipher.getAuthTag();

    // Combine iv + tag + encrypted data
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
  }

  decrypt(encryptedData: string): string {
    const parts = encryptedData.split(':');
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted data format');
    }

    const [ivHex, tagHex, encrypted] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');

    const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  encryptObject(obj: Record<string, unknown>): Record<string, unknown> {
    const jsonStr = JSON.stringify(obj);
    const encrypted = this.encrypt(jsonStr);
    return { __encrypted: encrypted };
  }

  decryptObject(obj: string | Record<string, unknown>): Record<string, unknown> {
    if (typeof obj === 'string') {
      const decrypted = this.decrypt(obj);
      return JSON.parse(decrypted);
    }

    if (obj && typeof obj === 'object' && '__encrypted' in obj) {
      const decrypted = this.decrypt(obj.__encrypted as string);
      return JSON.parse(decrypted);
    }

    return obj as Record<string, unknown>;
  }

  hash(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  generateRandomString(length: number): string {
    return crypto.randomBytes(length).toString('hex').slice(0, length);
  }

  static generateKey(): string {
    return crypto.randomBytes(32).toString('hex');
  }
}
