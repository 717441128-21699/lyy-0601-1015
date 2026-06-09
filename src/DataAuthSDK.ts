import { configManager } from './config';
import { mockStore } from './mockStore';
import {
  RunMode,
  ApprovalStatus,
  ErrorCode,
  SDKConfig,
  ApplyAuthParams,
  ApplyAuthResult,
  RenewAuthParams,
  RenewAuthResult,
  RevokeAuthParams,
  RevokeAuthResult,
  QuotaInfo,
  CredentialValidResult,
  InvokeParams,
  InvokeResult,
  ReadResultParams,
  PaginatedResult,
  CallSummary,
  SDKResponse,
  MaskedFieldInfo,
  SummaryFilter,
  SummaryExportResult,
  ProductFieldConfig,
  FieldInfo,
  RetryConfig
} from './types';
import {
  generateBizSerial,
  generateRequestId,
  generateAuthId,
  validateRequiredParams,
  buildError,
  formatDate,
  isExpired,
  filterSummaries,
  paginateSummaries,
  exportSummaries,
  exportSummariesAsJSON,
  exportSummariesAsCSV,
  sleep
} from './utils';

class DataAuthSDK {
  private callSummaries: CallSummary[] = [];

  init(config: SDKConfig): void {
    const { valid, missingFields } = validateRequiredParams(config, ['baseUrl', 'appId', 'appSecret']);
    if (!valid) {
      throw new Error(`初始化参数缺失: ${missingFields.join(', ')}`);
    }
    configManager.init(config);
    mockStore.clear();
    this.clearCallSummaries();

    if (config.mockConfig?.productFieldConfigs) {
      for (const productCode of Object.keys(config.mockConfig.productFieldConfigs)) {
        mockStore.setProductFieldConfig(config.mockConfig.productFieldConfigs[productCode]);
      }
    }
  }

  updateConfig(config: Partial<SDKConfig>): void {
    configManager.update(config);
  }

  setMode(mode: RunMode): void {
    configManager.setMode(mode);
  }

  getMode(): RunMode {
    return configManager.getMode();
  }

  clearMockData(): void {
    mockStore.clear();
  }

  setProductFieldConfig(config: ProductFieldConfig): void {
    mockStore.setProductFieldConfig(config);
  }

  getProductFieldConfig(productCode: string): ProductFieldConfig | undefined {
    return mockStore.getProductFieldConfig(productCode);
  }

  async renewAuth(params: RenewAuthParams): Promise<SDKResponse<RenewAuthResult>> {
    const startTime = Date.now();
    const bizSerial = generateBizSerial();
    const requestId = generateRequestId();

    try {
      const { valid, missingFields } = validateRequiredParams(params, ['authId', 'extendDays']);
      if (!valid) {
        return {
          success: false,
          error: buildError(
            ErrorCode.PARAM_INVALID,
            `续期参数缺失: ${missingFields.join(', ')}`,
            requestId,
            bizSerial
          )
        };
      }

      if (params.extendDays <= 0) {
        return {
          success: false,
          error: buildError(
            ErrorCode.PARAM_INVALID,
            '续期天数必须大于0',
            requestId,
            bizSerial
          )
        };
      }

      const mode = configManager.getMode();
      let result: RenewAuthResult;

      if (mode === RunMode.REAL) {
        result = await this.realRequest<RenewAuthResult>(
          '/api/auth/renew',
          {
            method: 'POST',
            body: JSON.stringify({ ...params, bizSerial, requestId })
          },
          requestId,
          bizSerial
        );
      } else {
        result = await this.mockRenewAuth(params);
      }

      this.recordCallSummary({
        bizSerial,
        requestId,
        productCode: result.productCode,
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
        requestId,
        productCode: '',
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

  private async mockRenewAuth(params: RenewAuthParams): Promise<RenewAuthResult> {
    const mockConfig = configManager.getMockConfig();
    await sleep(mockConfig.mockDelayMs || 100);

    const record = mockStore.getAuthRecord(params.authId);
    if (!record) {
      throw new Error(`授权记录不存在: ${params.authId}`);
    }

    if (record.status === ApprovalStatus.REVOKED) {
      throw new Error('已撤销的授权无法续期');
    }

    const previousExpireTime = record.expireTime;
    const updatedRecord = mockStore.renewAuth(params.authId, params.extendDays, params.reason);

    if (!updatedRecord) {
      throw new Error('续期失败');
    }

    return {
      authId: params.authId,
      productCode: updatedRecord.productCode,
      status: updatedRecord.status,
      previousExpireTime,
      newExpireTime: updatedRecord.expireTime,
      validityDays: updatedRecord.validityDays,
      message: `授权续期成功，延长 ${params.extendDays} 天`
    };
  }

  async revokeAuth(params: RevokeAuthParams): Promise<SDKResponse<RevokeAuthResult>> {
    const startTime = Date.now();
    const bizSerial = generateBizSerial();
    const requestId = generateRequestId();

    try {
      const { valid, missingFields } = validateRequiredParams(params, ['authId']);
      if (!valid) {
        return {
          success: false,
          error: buildError(
            ErrorCode.PARAM_INVALID,
            `撤销参数缺失: ${missingFields.join(', ')}`,
            requestId,
            bizSerial
          )
        };
      }

      const mode = configManager.getMode();
      let result: RevokeAuthResult;

      if (mode === RunMode.REAL) {
        result = await this.realRequest<RevokeAuthResult>(
          '/api/auth/revoke',
          {
            method: 'POST',
            body: JSON.stringify({ ...params, bizSerial, requestId })
          },
          requestId,
          bizSerial
        );
      } else {
        result = await this.mockRevokeAuth(params);
      }

      this.recordCallSummary({
        bizSerial,
        requestId,
        productCode: result.productCode,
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
        requestId,
        productCode: '',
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

  private async mockRevokeAuth(params: RevokeAuthParams): Promise<RevokeAuthResult> {
    const mockConfig = configManager.getMockConfig();
    await sleep(mockConfig.mockDelayMs || 100);

    const record = mockStore.getAuthRecord(params.authId);
    if (!record) {
      throw new Error(`授权记录不存在: ${params.authId}`);
    }

    const updatedRecord = mockStore.revokeAuth(params.authId, params.reason);
    if (!updatedRecord) {
      throw new Error('撤销失败');
    }

    return {
      authId: params.authId,
      productCode: updatedRecord.productCode,
      status: updatedRecord.status,
      revokeTime: updatedRecord.revokeTime!,
      message: '授权已撤销'
    };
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

      const mode = configManager.getMode();
      let result: ApplyAuthResult;

      if (mode === RunMode.REAL) {
        result = await this.realRequest<ApplyAuthResult>(
          '/api/auth/apply',
          {
            method: 'POST',
            body: JSON.stringify({
              ...params,
              bizSerial,
              requestId
            })
          },
          requestId,
          bizSerial
        );
      } else {
        result = await this.mockApplyAuth(params);
      }

      this.recordCallSummary({
        bizSerial,
        requestId,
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
        requestId,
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

  private async mockApplyAuth(params: ApplyAuthParams): Promise<ApplyAuthResult> {
    const mockConfig = configManager.getMockConfig();
    await new Promise(resolve => setTimeout(resolve, mockConfig.approvalDelayMs || 100));

    const authId = generateAuthId();
    const record = mockStore.createAuthRecord({
      authId,
      productCode: params.productCode,
      purpose: params.purpose,
      validityDays: params.validityDays,
      totalQuota: mockConfig.defaultTotalQuota || 1000,
      autoApprove: mockConfig.autoApprove !== false,
      extra: params.extra
    });

    return {
      authId: record.authId,
      productCode: record.productCode,
      status: record.status,
      approvalTime: record.approvalTime,
      expireTime: record.expireTime,
      message: record.status === ApprovalStatus.APPROVED
        ? '授权申请已通过'
        : record.status === ApprovalStatus.PENDING
          ? '授权审批中，请稍后重试'
          : '授权申请已提交'
    };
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

      const mode = configManager.getMode();
      let result: QuotaInfo;

      if (mode === RunMode.REAL) {
        result = await this.realRequest<QuotaInfo>(
          '/api/quota/query',
          {
            method: 'POST',
            body: JSON.stringify({ authId, productCode, bizSerial, requestId })
          },
          requestId,
          bizSerial
        );
      } else {
        result = await this.mockQueryQuota(authId, productCode);
      }

      if (isExpired(result.expireTime)) {
        this.recordCallSummary({
          bizSerial,
          requestId,
          productCode,
          authId,
          invokeTime: formatDate(new Date()),
          success: true,
          costTime: Date.now() - startTime,
          responseCode: ErrorCode.AUTH_EXPIRED,
          responseMessage: '授权已过期'
        });

        return { success: true, data: result };
      }

      this.recordCallSummary({
        bizSerial,
        requestId,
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
        requestId,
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

  private async mockQueryQuota(authId: string, productCode: string): Promise<QuotaInfo> {
    const mockConfig = configManager.getMockConfig();
    await new Promise(resolve => setTimeout(resolve, mockConfig.mockDelayMs || 100));

    const record = mockStore.refreshAuthStatus(authId);
    if (!record) {
      throw new Error(`授权记录不存在: ${authId}`);
    }

    if (record.productCode !== productCode) {
      throw new Error(`产品编号不匹配: 期望 ${record.productCode}, 实际 ${productCode}`);
    }

    return {
      authId: record.authId,
      productCode: record.productCode,
      totalQuota: record.totalQuota,
      usedQuota: record.usedQuota,
      remainingQuota: record.totalQuota - record.usedQuota,
      expireTime: record.expireTime
    };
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

      const mode = configManager.getMode();
      let result: CredentialValidResult;

      if (mode === RunMode.REAL) {
        result = await this.realRequest<CredentialValidResult>(
          '/api/credential/validate',
          {
            method: 'POST',
            body: JSON.stringify({ authId, productCode, bizSerial, requestId })
          },
          requestId,
          bizSerial
        );
      } else {
        result = await this.mockValidateCredential(authId, productCode);
      }

      this.recordCallSummary({
        bizSerial,
        requestId,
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
        requestId,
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

  private async mockValidateCredential(authId: string, productCode: string): Promise<CredentialValidResult> {
    const mockConfig = configManager.getMockConfig();
    await new Promise(resolve => setTimeout(resolve, mockConfig.mockDelayMs || 100));

    const record = mockStore.refreshAuthStatus(authId);
    if (!record) {
      return {
        valid: false,
        authId,
        productCode,
        status: ApprovalStatus.REJECTED,
        message: '授权记录不存在'
      };
    }

    if (record.productCode !== productCode) {
      return {
        valid: false,
        authId,
        productCode,
        status: ApprovalStatus.REJECTED,
        message: '产品编号不匹配'
      };
    }

    let valid = true;
    let message = '凭证有效';

    if (record.status === ApprovalStatus.REVOKED) {
      valid = false;
      message = '授权已被撤销';
    } else if (record.status === ApprovalStatus.EXPIRED || (record.expireTime && isExpired(record.expireTime))) {
      valid = false;
      record.status = ApprovalStatus.EXPIRED;
      message = '授权已过期，请重新申请';
    } else if (record.status === ApprovalStatus.REJECTED) {
      valid = false;
      message = '授权申请已被拒绝';
    } else if (record.status === ApprovalStatus.PENDING) {
      valid = false;
      message = '授权审批中，请稍后重试';
    } else if (record.status === ApprovalStatus.APPROVED) {
      valid = true;
      message = '凭证有效';
    }

    return {
      valid,
      authId: record.authId,
      productCode: record.productCode,
      status: record.status,
      expireTime: record.expireTime,
      message
    };
  }

  async invoke(params: InvokeParams): Promise<SDKResponse<InvokeResult>> {
    const startTime = Date.now();
    const bizSerial = params.bizSerial || generateBizSerial();
    let requestId = generateRequestId();
    let retryCount = 0;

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

      if (configManager.isIdempotentEnabled() && params.bizSerial) {
        const idempotentRecord = mockStore.getIdempotentRecord(bizSerial);
        if (idempotentRecord) {
          const resultRecord = mockStore.getResultRecord(idempotentRecord.requestId);
          if (resultRecord) {
            this.recordCallSummary({
              bizSerial,
              requestId: idempotentRecord.requestId,
              productCode: params.productCode,
              authId: params.authId,
              invokeTime: formatDate(new Date()),
              success: true,
              costTime: Date.now() - startTime,
              responseCode: ErrorCode.IDEMPOTENT_HIT,
              responseMessage: '幂等命中，返回历史结果'
            });

            return {
              success: true,
              data: {
                requestId: idempotentRecord.requestId,
                bizSerial,
                data: {
                  total: resultRecord.total,
                  requestId: idempotentRecord.requestId
                },
                maskedFields: resultRecord.maskedFields
              }
            };
          }
        }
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
      if (quotaResult.data.remainingQuota <= 0) {
        return {
          success: false,
          error: buildError(
            ErrorCode.QUOTA_EXCEEDED,
            '调用额度已用尽，请申请增加额度',
            requestId,
            bizSerial,
            {
              totalQuota: quotaResult.data.totalQuota,
              usedQuota: quotaResult.data.usedQuota,
              remainingQuota: 0
            }
          )
        };
      }

      const mode = configManager.getMode();
      let result: InvokeResult;

      if (mode === RunMode.REAL) {
        result = await this.invokeWithRetry(
          params,
          requestId,
          bizSerial
        );
      } else {
        result = await this.mockInvoke(params, requestId, bizSerial);
      }

      if (configManager.isIdempotentEnabled() && params.bizSerial) {
        const idempotentConfig = configManager.getIdempotentConfig();
        const expireAtMs = Date.now() + (idempotentConfig.expireSeconds || 86400) * 1000;
        mockStore.setIdempotentRecord(bizSerial, {
          requestId: result.requestId,
          productCode: params.productCode,
          authId: params.authId,
          expireAt: expireAtMs
        });
      }

      this.recordCallSummary({
        bizSerial,
        requestId: result.requestId,
        productCode: params.productCode,
        authId: params.authId,
        invokeTime: formatDate(new Date()),
        success: true,
        costTime: Date.now() - startTime,
        responseCode: ErrorCode.SUCCESS,
        retryCount
      });

      return { success: true, data: result };
    } catch (error) {
      const errorInfo = this.handleError(error, requestId, bizSerial);
      this.recordCallSummary({
        bizSerial,
        requestId,
        productCode: params.productCode,
        authId: params.authId,
        invokeTime: formatDate(new Date()),
        success: false,
        costTime: Date.now() - startTime,
        responseCode: errorInfo.code,
        responseMessage: errorInfo.message,
        retryCount
      });
      return { success: false, error: errorInfo };
    }
  }

  private async invokeWithRetry(
    params: InvokeParams,
    requestId: string,
    bizSerial: string
  ): Promise<InvokeResult> {
    const retryConfig = configManager.getRetryConfig();
    const maxRetries = retryConfig.maxRetries || 0;
    const retryDelayMs = retryConfig.retryDelayMs || 1000;
    const retryableErrorCodes = retryConfig.retryableErrorCodes || [];

    let lastError: unknown;
    let quotaConsumed = false;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        if (attempt > 0) {
          await sleep(retryDelayMs * attempt);
        }

        if (!quotaConsumed) {
          mockStore.consumeQuota(params.authId, 1);
          quotaConsumed = true;
        }

        const result = await this.realRequest<InvokeResult>(
          '/api/invoke',
          {
            method: 'POST',
            body: JSON.stringify({
              ...params,
              bizSerial,
              requestId
            })
          },
          requestId,
          bizSerial
        );

        return result;
      } catch (error) {
        lastError = error;
        const errorInfo = this.handleError(error, requestId, bizSerial);

        if (attempt === maxRetries) {
          break;
        }

        if (!retryableErrorCodes.includes(errorInfo.code)) {
          break;
        }
      }
    }

    if (quotaConsumed && lastError) {
      mockStore.getAuthRecord(params.authId);
    }

    throw lastError;
  }

  private async mockInvoke(
    params: InvokeParams,
    requestId: string,
    bizSerial: string
  ): Promise<InvokeResult> {
    const mockConfig = configManager.getMockConfig();
    await sleep(mockConfig.mockDelayMs || 100);

    if (!mockStore.consumeQuota(params.authId, 1)) {
      throw new Error('调用额度不足');
    }

    const resultRecord = mockStore.createResultRecord({
      requestId,
      bizSerial,
      productCode: params.productCode,
      authId: params.authId,
      requestParams: params.requestParams,
      mockData: mockConfig.mockResultData
    });

    return {
      requestId,
      bizSerial,
      data: {
        total: resultRecord.total,
        requestId
      },
      maskedFields: resultRecord.maskedFields
    };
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

      const mode = configManager.getMode();
      let result: PaginatedResult;

      if (mode === RunMode.REAL) {
        result = await this.realRequest<PaginatedResult>(
          '/api/result/query',
          {
            method: 'POST',
            body: JSON.stringify({
              ...params,
              page,
              pageSize,
              bizSerial,
              requestId
            })
          },
          requestId,
          bizSerial
        );
      } else {
        result = await this.mockReadResult(params, page, pageSize);
      }

      this.recordCallSummary({
        bizSerial,
        requestId,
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
        requestId,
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

  private async mockReadResult(
    params: ReadResultParams,
    page: number,
    pageSize: number
  ): Promise<PaginatedResult> {
    const mockConfig = configManager.getMockConfig();
    await sleep(mockConfig.mockDelayMs || 100);

    const resultRecord = mockStore.getResultRecord(params.requestId);
    if (!resultRecord) {
      const fieldConfig = mockStore.getProductFieldConfig('');
      const maskedFields = fieldConfig?.maskedFields || [];

      return {
        list: [],
        total: 0,
        page,
        pageSize,
        totalPages: 0,
        maskedFields
      };
    }

    const paginatedData = mockStore.getPaginatedResult(params.requestId, page, pageSize);
    if (!paginatedData) {
      return {
        list: [],
        total: 0,
        page,
        pageSize,
        totalPages: 0,
        maskedFields: resultRecord.maskedFields
      };
    }

    return {
      list: paginatedData.list,
      total: paginatedData.total,
      page,
      pageSize,
      totalPages: paginatedData.totalPages,
      maskedFields: paginatedData.maskedFields
    };
  }

  getCallSummaries(filter?: SummaryFilter): CallSummary[] {
    if (!filter) {
      return [...this.callSummaries];
    }
    return filterSummaries(this.callSummaries, filter);
  }

  filterSummaries(filter: SummaryFilter): { total: number; filtered: number; summaries: CallSummary[] } {
    return paginateSummaries(this.callSummaries, filter);
  }

  exportSummaries(filter: SummaryFilter = {}): SummaryExportResult {
    return exportSummaries(this.callSummaries, filter);
  }

  exportSummariesAsJSON(filter: SummaryFilter = {}): string {
    return exportSummariesAsJSON(this.callSummaries, filter);
  }

  exportSummariesAsCSV(filter: SummaryFilter = {}): string {
    return exportSummariesAsCSV(this.callSummaries, filter);
  }

  clearCallSummaries(): void {
    this.callSummaries = [];
  }

  generateBizSerial(): string {
    return generateBizSerial();
  }

  private async realRequest<T>(
    path: string,
    options: RequestInit,
    requestId: string,
    bizSerial: string
  ): Promise<T> {
    const config = configManager.getConfig();
    const url = `${config.baseUrl}${path}`;
    const timeout = config.timeout || 30000;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-App-Id': config.appId,
      'X-App-Secret': config.appSecret,
      'X-Request-Id': requestId,
      'X-Biz-Serial': bizSerial,
      ...(options.headers as Record<string, string> || {})
    };

    if (config.debug) {
      console.log(`[DataAuthSDK] 请求: ${url}`, { method: options.method, headers, body: options.body });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        let errorDetails: Record<string, any> = { status: response.status };

        try {
          const errorBody = await response.json();
          if (errorBody.message) {
            errorMessage = errorBody.message;
          }
          errorDetails = { ...errorDetails, ...errorBody };
        } catch {
          const textBody = await response.text();
          if (textBody) {
            errorDetails.body = textBody;
          }
        }

        throw Object.assign(new Error(errorMessage), { status: response.status, details: errorDetails });
      }

      const result = await response.json();

      if (config.debug) {
        console.log(`[DataAuthSDK] 响应:`, result);
      }

      if (result.success === false) {
        throw new Error(result.error?.message || '接口返回失败');
      }

      return (result.data ?? result) as T;
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw Object.assign(new Error(`请求超时 (${timeout}ms)`), { code: 'TIMEOUT' });
        }
        if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
          throw Object.assign(new Error('网络连接失败'), { code: 'NETWORK_ERROR' });
        }
      }
      throw error;
    }
  }

  private handleError(error: unknown, requestId: string, bizSerial: string) {
    if (error instanceof Error) {
      const err = error as any;
      if (err.code === 'TIMEOUT') {
        return buildError(ErrorCode.TIMEOUT_ERROR, error.message, requestId, bizSerial);
      }
      if (err.code === 'NETWORK_ERROR') {
        return buildError(ErrorCode.NETWORK_ERROR, error.message, requestId, bizSerial);
      }
      if (err.status) {
        return buildError(ErrorCode.HTTP_ERROR, error.message, requestId, bizSerial, err.details);
      }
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
