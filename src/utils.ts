import { ErrorCode, SDKErrorInfo } from './types';

export function generateBizSerial(): string {
  const timestamp = Date.now().toString();
  const random = Math.random().toString(36).substring(2, 10);
  return `DA${timestamp}${random.toUpperCase()}`;
}

export function generateRequestId(): string {
  return `REQ${Date.now()}${Math.random().toString(36).substring(2, 8)}`;
}

export function validateRequiredParams(
  params: Record<string, any>,
  requiredFields: string[]
): { valid: boolean; missingFields: string[] } {
  const missingFields: string[] = [];
  for (const field of requiredFields) {
    if (params[field] === undefined || params[field] === null || params[field] === '') {
      missingFields.push(field);
    }
  }
  return {
    valid: missingFields.length === 0,
    missingFields
  };
}

export function buildError(
  code: ErrorCode,
  message: string,
  requestId?: string,
  bizSerial?: string,
  details?: Record<string, any>
): SDKErrorInfo {
  return {
    code,
    message,
    requestId,
    bizSerial,
    details
  };
}

export function formatDate(date: Date): string {
  return date.toISOString().replace('T', ' ').substring(0, 19);
}

export function isExpired(expireTime: string): boolean {
  return new Date(expireTime) < new Date();
}

export function maskValue(value: string, type: string): string {
  if (!value) return value;
  switch (type) {
    case 'phone':
      return value.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
    case 'idcard':
      return value.replace(/(\d{6})\d{8}(\d{4})/, '$1********$2');
    case 'name':
      if (value.length <= 1) return value;
      if (value.length === 2) return value.charAt(0) + '*';
      return value.charAt(0) + '*'.repeat(value.length - 2) + value.charAt(value.length - 1);
    case 'email':
      const [name, domain] = value.split('@');
      if (name.length <= 2) return name + '@' + domain;
      return name.charAt(0) + '*'.repeat(name.length - 2) + name.charAt(name.length - 1) + '@' + domain;
    default:
      return '*'.repeat(Math.min(value.length, 6));
  }
}
