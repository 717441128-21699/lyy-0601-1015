export enum RunMode {
  REAL = 'real',
  MOCK = 'mock'
}

export enum ApprovalStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  EXPIRED = 'expired',
  REVOKED = 'revoked'
}

export enum ErrorCode {
  SUCCESS = 0,
  PARAM_INVALID = 1001,
  AUTH_EXPIRED = 1002,
  QUOTA_EXCEEDED = 1003,
  CREDENTIAL_INVALID = 1004,
  AUTH_NOT_APPROVED = 1005,
  RESULT_NOT_FOUND = 1006,
  AUTH_REVOKED = 1007,
  AUTH_NOT_FOUND = 1008,
  IDEMPOTENT_HIT = 1009,
  API_ERROR = 2001,
  NETWORK_ERROR = 2002,
  TIMEOUT_ERROR = 2003,
  HTTP_ERROR = 2004,
  RETRY_EXHAUSTED = 2005,
  UNKNOWN_ERROR = 9999
}

export interface RetryConfig {
  maxRetries?: number;
  retryDelayMs?: number;
  retryableStatusCodes?: number[];
  retryableErrorCodes?: ErrorCode[];
}

export interface IdempotentConfig {
  enabled?: boolean;
  expireSeconds?: number;
}

export interface ProductFieldConfig {
  productCode: string;
  fields: FieldInfo[];
  maskedFields: MaskedFieldInfo[];
}

export interface FieldInfo {
  fieldName: string;
  fieldType: string;
  description: string;
  required: boolean;
  sampleValue?: string;
}

export interface MockConfig {
  defaultTotalQuota?: number;
  autoApprove?: boolean;
  approvalDelayMs?: number;
  mockDelayMs?: number;
  mockResultData?: Record<string, any>[];
  productFieldConfigs?: Record<string, ProductFieldConfig>;
}

export interface SDKConfig {
  baseUrl: string;
  appId: string;
  appSecret: string;
  timeout?: number;
  debug?: boolean;
  mode?: RunMode;
  mockConfig?: MockConfig;
  retryConfig?: RetryConfig;
  idempotentConfig?: IdempotentConfig;
}

export interface RenewAuthParams {
  authId: string;
  extendDays: number;
  reason?: string;
}

export interface RenewAuthResult {
  authId: string;
  productCode: string;
  status: ApprovalStatus;
  previousExpireTime: string;
  newExpireTime: string;
  validityDays: number;
  message?: string;
}

export interface RevokeAuthParams {
  authId: string;
  reason?: string;
}

export interface RevokeAuthResult {
  authId: string;
  productCode: string;
  status: ApprovalStatus;
  revokeTime: string;
  message?: string;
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
  requestId: string;
  productCode: string;
  authId: string;
  invokeTime: string;
  success: boolean;
  costTime: number;
  responseCode: number;
  responseMessage?: string;
  retryCount?: number;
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
  revokeTime?: string;
  revokeReason?: string;
  renewalCount?: number;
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

export type SortOrder = 'asc' | 'desc';

export interface SummaryFilter {
  productCode?: string;
  authId?: string;
  bizSerial?: string;
  requestId?: string;
  success?: boolean;
  startTime?: string;
  endTime?: string;
  limit?: number;
  offset?: number;
  sortBy?: 'invokeTime';
  sortOrder?: SortOrder;
}

export interface SummaryExportResult {
  total: number;
  filtered: number;
  limit: number;
  offset: number;
  sortBy: string;
  sortOrder: string;
  summaries: CallSummary[];
  exportedAt: string;
  timeRange?: {
    startTime?: string;
    endTime?: string;
  };
}
