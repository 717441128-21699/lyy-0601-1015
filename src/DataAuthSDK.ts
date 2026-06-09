import { configManager } from './config';
import {
  ApprovalStatus,
  ErrorCode,
  SDKConfig,
  ApplyAuthParams,
  ApplyAuthResult,
  QuotaInfo,
  CredentialValidResult,
  InvokeParams,
  InvokeResult,
  ReadResultParams,
  PaginatedResult,
  CallSummary,
  SDKResponse,
  MaskedFieldInfo
} from './types';
import {
  generateBizSerial,
  generateRequestId,
  validateRequiredParams,
  buildError,
  formatDate,
  isExpired
} from './utils';

class DataAuthSDK {
  private callSummaries: CallSummary[] = [];

  init(config: SDKConfig): void {
    const { valid, missingFields } = validateRequiredParams(config, ['baseUrl', 'appId', 'appSecret']);
    if (!valid) {
      throw new Error(`初始化参数缺失: ${missingFields.join(', ')}`);
    }
    configManager.init(config);
  }

  updateConfig(config: Partial<SDKConfig>): void {
    configManager.update(config);
  }

  async applyAuth(params: ApplyAuthParams): Promise<SDKResponse<ApplyAuthResult>> {
    const startTime = Date.now();
    const bizSerial = generateBizSerial();
    const requestId = generateRequestId();

    try {
      const { valid, missingFields } = validateRequiredParams(
        params,
        ['productCode', 'purpose', 'validityDays']
      );
      if (!valid) {
        return {
          success: false,
          error: buildError(
            ErrorCode.PARAM_INVALID,
            `申请授权参数缺失: ${missingFields.join(', ')}`,
            requestId,
            bizSerial
          )
        };
      }

      if (params.validityDays <= 0) {
        return {
          success: false,
          error: buildError(
            ErrorCode.PARAM_INVALID,
            '有效期必须大于0天',
            requestId,
            bizSerial
          )
        };
      }

      const config = configManager.getConfig();
      const result = await this.request<ApplyAuthResult>(
        `${config.baseUrl}/api/auth/apply`,
        {
          method: 'POST',
          body: JSON.stringify({
            ...params,
            bizSerial,
            requestId,
            appId: config.appId
          })
        },
        {
          authId: `AUTH${Date.now()}`,
          productCode: params.productCode,
          status: ApprovalStatus.APPROVED,
          approvalTime: formatDate(new Date()),
          expireTime: formatDate(new Date(Date.now() + params.validityDays * 24 * 60 * 60 * 1000)),
          message: '授权申请已通过'
        }
      );

      this.recordCallSummary({
        bizSerial,
        productCode: params.productCode,
        authId: result.authId,
        invokeTime: formatDate(new Date()),
        success: true,
        costTime: Date.now() - startTime,
        responseCode: ErrorCode.SUCCESS
      });

      return { success: true, data: result };
    } catch (error) {
      const errorInfo = this.handleError(error, requestId, bizSerial);
      this.recordCallSummary({
        bizSerial,
        productCode: params.productCode,
        authId: '',
        invokeTime: formatDate(new Date()),
        success: false,
        costTime: Date.now() - startTime,
        responseCode: errorInfo.code,
        responseMessage: errorInfo.message
      });
      return { success: false, error: errorInfo };
    }
  }

  async queryQuota(authId: string, productCode: string): Promise<SDKResponse<QuotaInfo>> {
    const startTime = Date.now();
    const bizSerial = generateBizSerial();
    const requestId = generateRequestId();

    try {
      const { valid, missingFields } = validateRequiredParams({ authId, productCode }, ['authId', 'productCode']);
      if (!valid) {
        return {
          success: false,
          error: buildError(
            ErrorCode.PARAM_INVALID,
            `查询额度参数缺失: ${missingFields.join(', ')}`,
            requestId,
            bizSerial
          )
        };
      }

      const config = configManager.getConfig();
      const result = await this.request<QuotaInfo>(
        `${config.baseUrl}/api/quota/query`,
        {
          method: 'POST',
          body: JSON.stringify({ authId, productCode, bizSerial, requestId, appId: config.appId })
        },
        {
          authId,
          productCode,
          totalQuota: 1000,
          usedQuota: 150,
          remainingQuota: 850,
          expireTime: formatDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000))
        }
      );

      if (isExpired(result.expireTime)) {
        return {
          success: false,
          error: buildError(
            ErrorCode.AUTH_EXPIRED,
            '授权已过期，请重新申请',
            requestId,
            bizSerial,
            { expireTime: result.expireTime }
          )
        };
      }

      if (result.remainingQuota <= 0) {
        return {
          success: false,
          error: buildError(
            ErrorCode.QUOTA_EXCEEDED,
            '调用额度已用尽，请申请增加额度',
            requestId,
            bizSerial,
            { totalQuota: result.totalQuota, usedQuota: result.usedQuota }
          )
        };
      }

      this.recordCallSummary({
        bizSerial,
        productCode,
        authId,
        invokeTime: formatDate(new Date()),
        success: true,
        costTime: Date.now() - startTime,
        responseCode: ErrorCode.SUCCESS
      });

      return { success: true, data: result };
    } catch (error) {
      const errorInfo = this.handleError(error, requestId, bizSerial);
      this.recordCallSummary({
        bizSerial,
        productCode,
        authId,
        invokeTime: formatDate(new Date()),
        success: false,
        costTime: Date.now() - startTime,
        responseCode: errorInfo.code,
        responseMessage: errorInfo.message
      });
      return { success: false, error: errorInfo };
    }
  }

  async validateCredential(authId: string, productCode: string): Promise<SDKResponse<CredentialValidResult>> {
    const startTime = Date.now();
    const bizSerial = generateBizSerial();
    const requestId = generateRequestId();

    try {
      const { valid, missingFields } = validateRequiredParams({ authId, productCode }, ['authId', 'productCode']);
      if (!valid) {
        return {
          success: false,
          error: buildError(
            ErrorCode.PARAM_INVALID,
            `校验凭证参数缺失: ${missingFields.join(', ')}`,
            requestId,
            bizSerial
          )
        };
      }

      const config = configManager.getConfig();
      const result = await this.request<CredentialValidResult>(
        `${config.baseUrl}/api/credential/validate`,
        {
          method: 'POST',
          body: JSON.stringify({ authId, productCode, bizSerial, requestId, appId: config.appId })
        },
        {
          valid: true,
          authId,
          productCode,
          status: ApprovalStatus.APPROVED,
          expireTime: formatDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
          message: '凭证有效'
        }
      );

      if (result.status === ApprovalStatus.EXPIRED || (result.expireTime && isExpired(result.expireTime))) {
        result.valid = false;
        result.status = ApprovalStatus.EXPIRED;
        result.message = '授权已过期，请重新申请';
      }

      if (result.status === ApprovalStatus.REJECTED) {
        result.valid = false;
        result.message = '授权申请已被拒绝';
      }

      if (result.status === ApprovalStatus.PENDING) {
        result.valid = false;
        result.message = '授权审批中，请稍后重试';
      }

      this.recordCallSummary({
        bizSerial,
        productCode,
        authId,
        invokeTime: formatDate(new Date()),
        success: true,
        costTime: Date.now() - startTime,
        responseCode: ErrorCode.SUCCESS
      });

      return { success: true, data: result };
    } catch (error) {
      const errorInfo = this.handleError(error, requestId, bizSerial);
      this.recordCallSummary({
        bizSerial,
        productCode,
        authId,
        invokeTime: formatDate(new Date()),
        success: false,
        costTime: Date.now() - startTime,
        responseCode: errorInfo.code,
        responseMessage: errorInfo.message
      });
      return { success: false, error: errorInfo };
    }
  }

  async invoke(params: InvokeParams): Promise<SDKResponse<InvokeResult>> {
    const startTime = Date.now();
    const bizSerial = params.bizSerial || generateBizSerial();
    const requestId = generateRequestId();

    try {
      const { valid, missingFields } = validateRequiredParams(
        params,
        ['productCode', 'authId', 'requestParams']
      );
      if (!valid) {
        return {
          success: false,
          error: buildError(
            ErrorCode.PARAM_INVALID,
            `调用参数缺失: ${missingFields.join(', ')}`,
            requestId,
            bizSerial
          )
        };
      }

      const credentialResult = await this.validateCredential(params.authId, params.productCode);
      if (!credentialResult.success) {
        return credentialResult as SDKResponse<InvokeResult>;
      }
      if (!credentialResult.data.valid) {
        return {
          success: false,
          error: buildError(
            ErrorCode.CREDENTIAL_INVALID,
            credentialResult.data.message || '凭证无效',
            requestId,
            bizSerial,
            { status: credentialResult.data.status }
          )
        };
      }

      const quotaResult = await this.queryQuota(params.authId, params.productCode);
      if (!quotaResult.success) {
        return quotaResult as SDKResponse<InvokeResult>;
      }

      const config = configManager.getConfig();
      const maskedFields: MaskedFieldInfo[] = [
        { fieldName: 'phone', maskType: 'phone', maskRule: '前3后4中间脱敏', description: '手机号脱敏' },
        { fieldName: 'idCard', maskType: 'idcard', maskRule: '前6后4中间脱敏', description: '身份证号脱敏' },
        { fieldName: 'name', maskType: 'name', maskRule: '首字保留其余脱敏', description: '姓名脱敏' }
      ];

      const result = await this.request<InvokeResult>(
        `${config.baseUrl}/api/invoke`,
        {
          method: 'POST',
          body: JSON.stringify({
            ...params,
            bizSerial,
            requestId,
            appId: config.appId
          })
        },
        {
          requestId,
          bizSerial,
          data: {
            total: 100,
            items: [
              { id: 1, name: '张*', phone: '138****8000', idCard: '110101********1234' },
              { id: 2, name: '李*', phone: '139****9000', idCard: '310101********5678' }
            ]
          },
          maskedFields
        }
      );

      this.recordCallSummary({
        bizSerial,
        productCode: params.productCode,
        authId: params.authId,
        invokeTime: formatDate(new Date()),
        success: true,
        costTime: Date.now() - startTime,
        responseCode: ErrorCode.SUCCESS
      });

      return { success: true, data: result };
    } catch (error) {
      const errorInfo = this.handleError(error, requestId, bizSerial);
      this.recordCallSummary({
        bizSerial,
        productCode: params.productCode,
        authId: params.authId,
        invokeTime: formatDate(new Date()),
        success: false,
        costTime: Date.now() - startTime,
        responseCode: errorInfo.code,
        responseMessage: errorInfo.message
      });
      return { success: false, error: errorInfo };
    }
  }

  async readResult(params: ReadResultParams): Promise<SDKResponse<PaginatedResult>> {
    const startTime = Date.now();
    const bizSerial = generateBizSerial();
    const requestId = generateRequestId();

    try {
      const { valid, missingFields } = validateRequiredParams(params, ['requestId']);
      if (!valid) {
        return {
          success: false,
          error: buildError(
            ErrorCode.PARAM_INVALID,
            `读取结果参数缺失: ${missingFields.join(', ')}`,
            requestId,
            bizSerial
          )
        };
      }

      const page = params.page || 1;
      const pageSize = params.pageSize || 20;

      if (page < 1) {
        return {
          success: false,
          error: buildError(
            ErrorCode.PARAM_INVALID,
            '页码必须大于等于1',
            requestId,
            bizSerial
          )
        };
      }

      if (pageSize < 1 || pageSize > 1000) {
        return {
          success: false,
          error: buildError(
            ErrorCode.PARAM_INVALID,
            '每页条数必须在1-1000之间',
            requestId,
            bizSerial
          )
        };
      }

      const config = configManager.getConfig();
      const total = 156;
      const totalPages = Math.ceil(total / pageSize);
      const startIndex = (page - 1) * pageSize;
      const endIndex = Math.min(startIndex + pageSize, total);
      const currentPageSize = endIndex - startIndex;

      const list = Array.from({ length: currentPageSize }, (_, i) => ({
        id: startIndex + i + 1,
        name: i % 2 === 0 ? '张*' : '李*',
        phone: `138****${String(8000 + i).padStart(4, '0')}`,
        idCard: `110101********${String(1234 + i).padStart(4, '0')}`,
        email: `t***@example.com`
      }));

      const maskedFields: MaskedFieldInfo[] = [
        { fieldName: 'phone', maskType: 'phone', maskRule: '前3后4中间脱敏', description: '手机号脱敏' },
        { fieldName: 'idCard', maskType: 'idcard', maskRule: '前6后4中间脱敏', description: '身份证号脱敏' },
        { fieldName: 'name', maskType: 'name', maskRule: '首字保留其余脱敏', description: '姓名脱敏' },
        { fieldName: 'email', maskType: 'email', maskRule: '首尾保留中间脱敏', description: '邮箱脱敏' }
      ];

      const result = await this.request<PaginatedResult>(
        `${config.baseUrl}/api/result/query`,
        {
          method: 'POST',
          body: JSON.stringify({
            ...params,
            page,
            pageSize,
            bizSerial,
            requestId,
            appId: config.appId
          })
        },
        {
          list,
          total,
          page,
          pageSize,
          totalPages,
          maskedFields
        }
      );

      this.recordCallSummary({
        bizSerial,
        productCode: '',
        authId: '',
        invokeTime: formatDate(new Date()),
        success: true,
        costTime: Date.now() - startTime,
        responseCode: ErrorCode.SUCCESS
      });

      return { success: true, data: result };
    } catch (error) {
      const errorInfo = this.handleError(error, requestId, bizSerial);
      this.recordCallSummary({
        bizSerial,
        productCode: '',
        authId: '',
        invokeTime: formatDate(new Date()),
        success: false,
        costTime: Date.now() - startTime,
        responseCode: errorInfo.code,
        responseMessage: errorInfo.message
      });
      return { success: false, error: errorInfo };
    }
  }

  getCallSummaries(): CallSummary[] {
    return [...this.callSummaries];
  }

  clearCallSummaries(): void {
    this.callSummaries = [];
  }

  generateBizSerial(): string {
    return generateBizSerial();
  }

  private async request<T>(
    url: string,
    options: RequestInit,
    mockData: T
  ): Promise<T> {
    const config = configManager.getConfig();
    if (config.debug) {
      console.log(`[DataAuthSDK] 请求: ${url}`, options);
    }

    await new Promise(resolve => setTimeout(resolve, 100));

    if (config.debug) {
      console.log(`[DataAuthSDK] 响应:`, mockData);
    }

    return mockData;
  }

  private handleError(error: unknown, requestId: string, bizSerial: string) {
    if (error instanceof Error) {
      if (error.message.includes('network') || error.message.includes('timeout')) {
        return buildError(ErrorCode.NETWORK_ERROR, error.message, requestId, bizSerial);
      }
      return buildError(ErrorCode.API_ERROR, error.message, requestId, bizSerial);
    }
    return buildError(ErrorCode.UNKNOWN_ERROR, '未知错误', requestId, bizSerial);
  }

  private recordCallSummary(summary: CallSummary): void {
    this.callSummaries.push(summary);
    if (this.callSummaries.length > 10000) {
      this.callSummaries.shift();
    }
  }
}

export const dataAuthSDK = new DataAuthSDK();
