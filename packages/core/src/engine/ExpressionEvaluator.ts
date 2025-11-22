import { JSONPath } from 'jsonpath-plus';

export interface IExpressionContext {
  [key: string]: unknown;
}

export class ExpressionEvaluator {
  private sandboxedFunctions: Map<string, Function>;

  constructor() {
    this.sandboxedFunctions = new Map([
      ['$now', () => new Date().toISOString()],
      ['$today', () => new Date().toISOString().split('T')[0]],
      ['$timestamp', () => Date.now()],
      ['$uuid', () => this.generateUUID()],
      ['$randomInt', (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min],
      ['$randomString', (length: number) => this.randomString(length)],
      ['$if', (condition: boolean, trueVal: unknown, falseVal: unknown) => condition ? trueVal : falseVal],
      ['$isEmpty', (value: unknown) => this.isEmpty(value)],
      ['$isNotEmpty', (value: unknown) => !this.isEmpty(value)],
    ]);
  }

  evaluate(expression: string, context: IExpressionContext): unknown {
    // Handle full expression replacement
    const fullMatch = expression.match(/^\{\{\s*(.+?)\s*\}\}$/);
    if (fullMatch) {
      return this.evaluateExpression(fullMatch[1], context);
    }

    // Handle inline expressions (string interpolation)
    return expression.replace(/\{\{\s*(.+?)\s*\}\}/g, (_, expr) => {
      const result = this.evaluateExpression(expr, context);
      return result === undefined || result === null ? '' : String(result);
    });
  }

  private evaluateExpression(expr: string, context: IExpressionContext): unknown {
    const trimmed = expr.trim();

    // Check for built-in functions
    for (const [name, fn] of this.sandboxedFunctions) {
      if (trimmed.startsWith(name)) {
        return this.evaluateFunction(trimmed, name, fn);
      }
    }

    // Check for JSONPath
    if (trimmed.startsWith('$.') || trimmed.startsWith('$[')) {
      return this.evaluateJSONPath(trimmed, context);
    }

    // Check for special variables
    if (trimmed.startsWith('$input')) {
      return this.getNestedValue(context, trimmed.replace('$input', '$input'));
    }

    if (trimmed.startsWith('$json')) {
      return this.getNestedValue(context, trimmed);
    }

    if (trimmed.startsWith('$node')) {
      return this.evaluateNodeReference(trimmed, context);
    }

    if (trimmed.startsWith('$env')) {
      const envVar = trimmed.replace('$env.', '');
      return process.env[envVar] || '';
    }

    // Simple property access
    return this.getNestedValue(context, trimmed);
  }

  private evaluateFunction(expr: string, name: string, fn: Function): unknown {
    // Parse function arguments
    const argsMatch = expr.match(new RegExp(`^\\${name}\\((.*)\\)$`));
    if (!argsMatch) {
      return fn();
    }

    const argsStr = argsMatch[1];
    const args = this.parseArguments(argsStr);
    return fn(...args);
  }

  private parseArguments(argsStr: string): unknown[] {
    if (!argsStr.trim()) return [];

    const args: unknown[] = [];
    let current = '';
    let depth = 0;
    let inString = false;
    let stringChar = '';

    for (let i = 0; i < argsStr.length; i++) {
      const char = argsStr[i];

      if (!inString && (char === '"' || char === "'")) {
        inString = true;
        stringChar = char;
        current += char;
      } else if (inString && char === stringChar && argsStr[i - 1] !== '\\') {
        inString = false;
        current += char;
      } else if (!inString && (char === '(' || char === '[' || char === '{')) {
        depth++;
        current += char;
      } else if (!inString && (char === ')' || char === ']' || char === '}')) {
        depth--;
        current += char;
      } else if (!inString && depth === 0 && char === ',') {
        args.push(this.parseValue(current.trim()));
        current = '';
      } else {
        current += char;
      }
    }

    if (current.trim()) {
      args.push(this.parseValue(current.trim()));
    }

    return args;
  }

  private parseValue(value: string): unknown {
    // Boolean
    if (value === 'true') return true;
    if (value === 'false') return false;
    if (value === 'null') return null;
    if (value === 'undefined') return undefined;

    // Number
    const num = Number(value);
    if (!isNaN(num)) return num;

    // String (remove quotes)
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      return value.slice(1, -1);
    }

    return value;
  }

  private evaluateJSONPath(path: string, context: IExpressionContext): unknown {
    try {
      const results = JSONPath({ path, json: context });
      return results.length === 1 ? results[0] : results;
    } catch {
      return undefined;
    }
  }

  private evaluateNodeReference(expr: string, context: IExpressionContext): unknown {
    // Format: $node["NodeName"].data.main[0][0].json.property
    const match = expr.match(/\$node\["(.+?)"\]\.?(.*)$/);
    if (!match) return undefined;

    const [, nodeName, path] = match;
    const nodeData = (context as Record<string, unknown>)['$nodes'] as Record<string, unknown>;

    if (!nodeData || !nodeData[nodeName]) return undefined;

    if (!path) return nodeData[nodeName];

    return this.getNestedValue(nodeData[nodeName] as Record<string, unknown>, path);
  }

  private getNestedValue(obj: unknown, path: string): unknown {
    const parts = path.split('.').flatMap((part) => {
      // Handle array notation
      const arrayMatch = part.match(/^(.+?)\[(\d+)\]$/);
      if (arrayMatch) {
        return [arrayMatch[1], parseInt(arrayMatch[2], 10)];
      }
      return [part];
    });

    let current = obj;
    for (const part of parts) {
      if (current === undefined || current === null) return undefined;
      if (typeof part === 'number') {
        current = (current as unknown[])[part];
      } else {
        current = (current as Record<string, unknown>)[part];
      }
    }

    return current;
  }

  private isEmpty(value: unknown): boolean {
    if (value === undefined || value === null) return true;
    if (typeof value === 'string') return value.trim() === '';
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'object') return Object.keys(value).length === 0;
    return false;
  }

  private generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  private randomString(length: number): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }
}
