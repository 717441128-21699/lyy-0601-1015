import { SDKConfig, RunMode, MockConfig } from './types';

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

    this.config = {
      timeout: 30000,
      debug: false,
      mode: RunMode.MOCK,
      ...config,
      mockConfig: {
        ...defaultMockConfig,
        ...config.mockConfig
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

  update(config: Partial<SDKConfig>): void {
    if (this.config) {
      this.config = {
        ...this.config,
        ...config,
        mockConfig: {
          ...this.config.mockConfig,
          ...config.mockConfig
        }
      };
    }
  }

  isInitialized(): boolean {
    return this.config !== null;
  }
}

export const configManager = ConfigManager.getInstance();
