import { SDKConfig } from './types';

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
    this.config = {
      timeout: 30000,
      debug: false,
      ...config
    };
  }

  getConfig(): SDKConfig {
    if (!this.config) {
      throw new Error('SDK 未初始化，请先调用 init 方法');
    }
    return this.config;
  }

  update(config: Partial<SDKConfig>): void {
    if (this.config) {
      this.config = { ...this.config, ...config };
    }
  }

  isInitialized(): boolean {
    return this.config !== null;
  }
}

export const configManager = ConfigManager.getInstance();
