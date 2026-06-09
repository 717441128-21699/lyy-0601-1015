import { ErrorCode, SDKErrorInfo, CallSummary, SummaryFilter, SummaryExportResult } from './types';

export function generateBizSerial(): string {
  const timestamp = Date.now().toString();
  const random = Math.random().toString(36).substring(2, 10);
  return `DA${timestamp}${random.toUpperCase()}`;
}

export function generateRequestId(): string {
  return `REQ${Date.now()}${Math.random().toString(36).substring(2, 8)}`;
}

export function generateAuthId(): string {
  return `AUTH${Date.now()}${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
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

export function filterSummaries(
  summaries: CallSummary[],
  filter: SummaryFilter
): CallSummary[] {
  return summaries.filter(summary => {
    if (filter.productCode && summary.productCode !== filter.productCode) {
      return false;
    }
    if (filter.authId && summary.authId !== filter.authId) {
      return false;
    }
    if (filter.bizSerial && summary.bizSerial !== filter.bizSerial) {
      return false;
    }
    if (filter.success !== undefined && summary.success !== filter.success) {
      return false;
    }
    if (filter.startTime && summary.invokeTime < filter.startTime) {
      return false;
    }
    if (filter.endTime && summary.invokeTime > filter.endTime) {
      return false;
    }
    return true;
  });
}

export function paginateSummaries(
  summaries: CallSummary[],
  filter: SummaryFilter
): { total: number; filtered: number; summaries: CallSummary[] } {
  const filtered = filterSummaries(summaries, filter);
  const offset = filter.offset || 0;
  const limit = filter.limit || filtered.length;
  const paginated = filtered.slice(offset, offset + limit);

  return {
    total: summaries.length,
    filtered: filtered.length,
    summaries: paginated
  };
}

export function exportSummaries(
  summaries: CallSummary[],
  filter: SummaryFilter
): SummaryExportResult {
  const result = paginateSummaries(summaries, filter);
  return {
    ...result,
    exportedAt: formatDate(new Date())
  };
}

export function exportSummariesAsJSON(
  summaries: CallSummary[],
  filter: SummaryFilter
): string {
  const result = exportSummaries(summaries, filter);
  return JSON.stringify(result, null, 2);
}

export function exportSummariesAsCSV(
  summaries: CallSummary[],
  filter: SummaryFilter
): string {
  const result = paginateSummaries(summaries, filter);
  const headers = ['业务流水号', '产品编号', '授权ID', '调用时间', '是否成功', '耗时(ms)', '响应码', '响应消息'];
  const rows = result.summaries.map(s => [
    s.bizSerial,
    s.productCode,
    s.authId,
    s.invokeTime,
    s.success ? '是' : '否',
    s.costTime,
    s.responseCode,
    s.responseMessage || ''
  ]);

  const csv = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
  ].join('\n');

  return csv;
}
