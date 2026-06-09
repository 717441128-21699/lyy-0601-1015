import {
  MockAuthRecord,
  MockResultRecord,
  ApprovalStatus,
  MaskedFieldInfo
} from './types';
import { formatDate, maskValue } from './utils';

class MockDataStore {
  private authRecords: Map<string, MockAuthRecord> = new Map();
  private resultRecords: Map<string, MockResultRecord> = new Map();
  private static instance: MockDataStore;

  private constructor() {}

  static getInstance(): MockDataStore {
    if (!MockDataStore.instance) {
      MockDataStore.instance = new MockDataStore();
    }
    return MockDataStore.instance;
  }

  createAuthRecord(params: {
    authId: string;
    productCode: string;
    purpose: string;
    validityDays: number;
    totalQuota: number;
    autoApprove: boolean;
    extra?: Record<string, any>;
  }): MockAuthRecord {
    const now = new Date();
    const expireTime = new Date(now.getTime() + params.validityDays * 24 * 60 * 60 * 1000);

    const record: MockAuthRecord = {
      authId: params.authId,
      productCode: params.productCode,
      status: params.autoApprove ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING,
      purpose: params.purpose,
      totalQuota: params.totalQuota,
      usedQuota: 0,
      applyTime: formatDate(now),
      approvalTime: params.autoApprove ? formatDate(now) : undefined,
      expireTime: formatDate(expireTime),
      validityDays: params.validityDays,
      extra: params.extra
    };

    this.authRecords.set(params.authId, record);
    return record;
  }

  getAuthRecord(authId: string): MockAuthRecord | undefined {
    return this.authRecords.get(authId);
  }

  getAuthRecordsByProduct(productCode: string): MockAuthRecord[] {
    const records: MockAuthRecord[] = [];
    for (const record of this.authRecords.values()) {
      if (record.productCode === productCode) {
        records.push(record);
      }
    }
    return records;
  }

  updateAuthStatus(authId: string, status: ApprovalStatus): boolean {
    const record = this.authRecords.get(authId);
    if (!record) return false;

    record.status = status;
    if (status === ApprovalStatus.APPROVED && !record.approvalTime) {
      record.approvalTime = formatDate(new Date());
    }
    return true;
  }

  consumeQuota(authId: string, amount: number = 1): boolean {
    const record = this.authRecords.get(authId);
    if (!record) return false;

    if (record.usedQuota + amount > record.totalQuota) {
      return false;
    }

    record.usedQuota += amount;
    return true;
  }

  refreshAuthStatus(authId: string): MockAuthRecord | undefined {
    const record = this.authRecords.get(authId);
    if (!record) return undefined;

    if (record.status === ApprovalStatus.APPROVED) {
      const expireDate = new Date(record.expireTime);
      if (expireDate < new Date()) {
        record.status = ApprovalStatus.EXPIRED;
      }
    }

    return record;
  }

  createResultRecord(params: {
    requestId: string;
    bizSerial: string;
    productCode: string;
    authId: string;
    requestParams: Record<string, any>;
    mockData?: Record<string, any>[];
  }): MockResultRecord {
    const maskedFields: MaskedFieldInfo[] = [
      { fieldName: 'phone', maskType: 'phone', maskRule: '前3后4中间脱敏', description: '手机号脱敏' },
      { fieldName: 'idCard', maskType: 'idcard', maskRule: '前6后4中间脱敏', description: '身份证号脱敏' },
      { fieldName: 'name', maskType: 'name', maskRule: '首字保留其余脱敏', description: '姓名脱敏' },
      { fieldName: 'email', maskType: 'email', maskRule: '首尾保留中间脱敏', description: '邮箱脱敏' }
    ];

    let list: Record<string, any>[];
    if (params.mockData && params.mockData.length > 0) {
      list = params.mockData.map(item => this.applyMasking(item, maskedFields));
    } else {
      list = this.generateMockData(156, maskedFields);
    }

    const record: MockResultRecord = {
      requestId: params.requestId,
      bizSerial: params.bizSerial,
      productCode: params.productCode,
      authId: params.authId,
      total: list.length,
      list,
      maskedFields,
      invokeTime: formatDate(new Date()),
      requestParams: params.requestParams
    };

    this.resultRecords.set(params.requestId, record);
    return record;
  }

  getResultRecord(requestId: string): MockResultRecord | undefined {
    return this.resultRecords.get(requestId);
  }

  getPaginatedResult(requestId: string, page: number, pageSize: number): {
    list: Record<string, any>[];
    total: number;
    totalPages: number;
    maskedFields: MaskedFieldInfo[];
  } | null {
    const record = this.resultRecords.get(requestId);
    if (!record) return null;

    const total = record.list.length;
    const totalPages = Math.ceil(total / pageSize);

    if (page > totalPages || total === 0) {
      return {
        list: [],
        total,
        totalPages,
        maskedFields: record.maskedFields
      };
    }

    const startIndex = (page - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, total);
    const list = record.list.slice(startIndex, endIndex);

    return {
      list,
      total,
      totalPages,
      maskedFields: record.maskedFields
    };
  }

  clear(): void {
    this.authRecords.clear();
    this.resultRecords.clear();
  }

  clearAuthRecords(): void {
    this.authRecords.clear();
  }

  clearResultRecords(): void {
    this.resultRecords.clear();
  }

  getAllAuthRecords(): MockAuthRecord[] {
    return Array.from(this.authRecords.values());
  }

  getAllResultRecords(): MockResultRecord[] {
    return Array.from(this.resultRecords.values());
  }

  private applyMasking(item: Record<string, any>, maskedFields: MaskedFieldInfo[]): Record<string, any> {
    const result = { ...item };
    for (const field of maskedFields) {
      if (result[field.fieldName]) {
        result[field.fieldName] = maskValue(String(result[field.fieldName]), field.maskType);
      }
    }
    return result;
  }

  private generateMockData(count: number, maskedFields: MaskedFieldInfo[]): Record<string, any>[] {
    const surnames = ['张', '李', '王', '刘', '陈', '杨', '黄', '赵', '周', '吴'];
    const names = ['伟', '芳', '娜', '秀英', '敏', '静', '丽', '强', '磊', '洋'];
    const regions = ['110101', '310101', '440101', '320102', '330102'];

    const list: Record<string, any>[] = [];
    for (let i = 0; i < count; i++) {
      const surname = surnames[i % surnames.length];
      const name = names[Math.floor(i / surnames.length) % names.length];
      const region = regions[i % regions.length];
      const phoneSuffix = String(8000 + i).padStart(4, '0');
      const idSuffix = String(1234 + i).padStart(4, '0');

      const item: Record<string, any> = {
        id: i + 1,
        name: surname + name,
        phone: `138${phoneSuffix}${phoneSuffix}`,
        idCard: `${region}19900101${idSuffix}`,
        email: `user${i + 1}@example.com`,
        age: 25 + (i % 30),
        registerDate: `2024-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`
      };

      list.push(this.applyMasking(item, maskedFields));
    }
    return list;
  }
}

export const mockStore = MockDataStore.getInstance();
