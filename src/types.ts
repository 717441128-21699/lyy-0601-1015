export enum RunMode {
  REAL = 'real',
  MOCK = 'mock'
}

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
  RESULT_NOT_FOUND = 1006,
  API_ERROR = 2001,
  NETWORK_ERROR = 2002,
  TIMEOUT_ERROR = 2003,
  HTTP_ERROR = 2004,
  UNKNOWN_ERROR = 9999
}

export interface MockConfig {
  defaultTotalQuota?: number;
  autoApprove?: boolean;
  approvalDelayMs?: number;
  mockDelayMs?: number;
  mockResultData?: Record<string, any>[];
}

export interface SDKConfig {
  baseUrl: string;
  appId: string;
  appSecret: string;
  timeout?: number;
  debug?: boolean;
  mode?: RunMode;
  mockConfig?: MockConfig;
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

export interface MockAuthRecord {
  authId: string;
  productCode: string;
  status: ApprovalStatus;
  purpose: string;
  totalQuota: number;
  usedQuota: number;
  applyTime: string;
  approvalTime?: string;
  expireTime: string;
  validityDays: number;
  extra?: Record<string, any>;
}

export interface MockResultRecord {
  requestId: string;
  bizSerial: string;
  productCode: string;
  authId: string;
  total: number;
  list: Record<string, any>[];
  maskedFields: MaskedFieldInfo[];
  invokeTime: string;
  requestParams: Record<string, any>;
}

export interface SummaryFilter {
  productCode?: string;
  authId?: string;
  bizSerial?: string;
  success?: boolean;
  startTime?: string;
  endTime?: string;
  limit?: number;
  offset?: number;
}

export interface SummaryExportResult {
  total: number;
  filtered: number;
  summaries: CallSummary[];
  exportedAt: string;
}
