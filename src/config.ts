import { SDKConfig, RunMode, MockConfig, RetryConfig, IdempotentConfig, ErrorCode } from './types';

class ConfigManager {
  private config: SDKConfig | null = null;
  private static instance: ConfigManager;

  private constructor() {}

  static getInstance(): ConfigManager {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager();
    }
    return ConfigManager.instance;
  }

  init(config: SDKConfig): void {
    const defaultMockConfig: MockConfig = {
      defaultTotalQuota: 1000,
      autoApprove: true,
      approvalDelayMs: 100,
      mockDelayMs: 100
    };

    const defaultRetryConfig: RetryConfig = {
      maxRetries: 3,
      retryDelayMs: 1000,
      retryableStatusCodes: [500, 502, 503, 504],
      retryableErrorCodes: [
        ErrorCode.NETWORK_ERROR,
        ErrorCode.TIMEOUT_ERROR,
        ErrorCode.HTTP_ERROR
      ]
    };

    const defaultIdempotentConfig: IdempotentConfig = {
      enabled: true,
      expireSeconds: 24 * 60 * 60
    };

    this.config = {
      timeout: 30000,
      debug: false,
      mode: RunMode.MOCK,
      ...config,
      mockConfig: {
        ...defaultMockConfig,
        ...config.mockConfig
      },
      retryConfig: {
        ...defaultRetryConfig,
        ...config.retryConfig
      },
      idempotentConfig: {
        ...defaultIdempotentConfig,
        ...config.idempotentConfig
      }
    };
  }

  getConfig(): SDKConfig {
    if (!this.config) {
      throw new Error('SDK 未初始化，请先调用 init 方法');
    }
    return this.config;
  }

  getMode(): RunMode {
    return this.getConfig().mode || RunMode.MOCK;
  }

  setMode(mode: RunMode): void {
    if (this.config) {
      this.config.mode = mode;
    }
  }

  getMockConfig(): MockConfig {
    const config = this.getConfig();
    return config.mockConfig || {};
  }

  getRetryConfig(): RetryConfig {
    const config = this.getConfig();
    return config.retryConfig || {};
  }

  getIdempotentConfig(): IdempotentConfig {
    const config = this.getConfig();
    return config.idempotentConfig || {};
  }

  isIdempotentEnabled(): boolean {
    const config = this.getIdempotentConfig();
    return config.enabled !== false;
  }

  update(config: Partial<SDKConfig>): void {
    if (this.config) {
      this.config = {
        ...this.config,
        ...config,
        mockConfig: {
          ...this.config.mockConfig,
          ...config.mockConfig
        },
        retryConfig: {
          ...this.config.retryConfig,
          ...config.retryConfig
        },
        idempotentConfig: {
          ...this.config.idempotentConfig,
          ...config.idempotentConfig
        }
      };
    }
  }

  isInitialized(): boolean {
    return this.config !== null;
  }
}

export const configManager = ConfigManager.getInstance();
