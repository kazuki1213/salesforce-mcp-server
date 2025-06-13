/**
 * Configuration Service
 * Manages all configuration for the Salesforce MCP Server
 */

import dotenv from 'dotenv';
import { IConfigService, SalesforceConfig } from '../interfaces/index.js';

export class ConfigService implements IConfigService {
  private config: SalesforceConfig;

  constructor() {
    // Load environment variables
    dotenv.config();

    this.config = {
      instanceUrl: process.env.SF_INSTANCE_URL || 'https://test.salesforce.com',
      username: process.env.SF_USERNAME || '',
      password: process.env.SF_PASSWORD || '',
      token: process.env.SF_TOKEN || '',
      version: process.env.SF_API_VERSION || '58.0'
    };
  }

  getSalesforceConfig(): SalesforceConfig {
    return { ...this.config };
  }

  validate(): void {
    const errors: string[] = [];

    if (!this.config.username) {
      errors.push('SF_USERNAME is required');
    }

    if (!this.config.password) {
      errors.push('SF_PASSWORD is required');
    }

    if (errors.length > 0) {
      throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
    }
  }

  // Additional helper methods
  getLogLevel(): string {
    return process.env.LOG_LEVEL || 'info';
  }

  isProduction(): boolean {
    return process.env.NODE_ENV === 'production';
  }

  isDebugMode(): boolean {
    return process.env.DEBUG === 'true';
  }
}