export enum ApprovalStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  EXPIRED = 'expired'
}

export enum ErrorCode {
  SUCCESS = 0,
  PARAM_INVALID = 1001,
  AUTH_EXPIRED = 1002,
  QUOTA_EXCEEDED = 1003,
  CREDENTIAL_INVALID = 1004,
  AUTH_NOT_APPROVED = 1005,
  API_ERROR = 2001,
  NETWORK_ERROR = 2002,
  UNKNOWN_ERROR = 9999
}

export interface SDKConfig {
  baseUrl: string;
  appId: string;
  appSecret: string;
  timeout?: number;
  debug?: boolean;
}

export interface ApplyAuthParams {
  productCode: string;
  purpose: string;
  validityDays: number;
  extra?: Record<string, any>;
}

export interface ApplyAuthResult {
  authId: string;
  productCode: string;
  status: ApprovalStatus;
  approvalTime?: string;
  expireTime?: string;
  message?: string;
}

export interface QuotaInfo {
  authId: string;
  productCode: string;
  totalQuota: number;
  usedQuota: number;
  remainingQuota: number;
  expireTime: string;
}

export interface CredentialValidResult {
  valid: boolean;
  authId: string;
  productCode: string;
  status: ApprovalStatus;
  expireTime?: string;
  message?: string;
}

export interface InvokeParams {
  productCode: string;
  authId: string;
  requestParams: Record<string, any>;
  bizSerial?: string;
}

export interface InvokeResult {
  requestId: string;
  bizSerial: string;
  data: Record<string, any>;
  maskedFields: MaskedFieldInfo[];
}

export interface MaskedFieldInfo {
  fieldName: string;
  maskType: string;
  maskRule: string;
  description: string;
}

export interface CallSummary {
  bizSerial: string;
  productCode: string;
  authId: string;
  invokeTime: string;
  success: boolean;
  costTime: number;
  responseCode: number;
  responseMessage?: string;
}

export interface ReadResultParams {
  requestId: string;
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T = any> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  maskedFields: MaskedFieldInfo[];
}

export interface SDKErrorInfo {
  code: ErrorCode;
  message: string;
  requestId?: string;
  bizSerial?: string;
  details?: Record<string, any>;
}

export type SDKResponse<T> = {
  success: true;
  data: T;
} | {
  success: false;
  error: SDKErrorInfo;
};
