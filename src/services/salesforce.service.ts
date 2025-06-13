/**
 * Salesforce Service
 * Handles all Salesforce API interactions
 */

import jsforce from 'jsforce';
import { 
  ISalesforceService, 
  SalesforceConfig, 
  SalesforceQueryResult,
  SalesforceAccount 
} from '../interfaces/index.js';
import {
  SalesforceConnectionError,
  SalesforceAuthenticationError,
  SalesforceQueryError,
  SalesforceNotFoundError
} from '../errors/salesforce.error.js';

export class SalesforceService implements ISalesforceService {
  private connection: jsforce.Connection | null = null;
  private config: SalesforceConfig;

  constructor(config: SalesforceConfig) {
    this.config = config;
  }

  async connect(): Promise<void> {
    try {
      this.connection = new jsforce.Connection({
        loginUrl: this.config.instanceUrl,
        version: this.config.version
      });

      await this.connection.login(
        this.config.username,
        this.config.password + this.config.token
      );
    } catch (error: any) {
      if (error.errorCode === 'INVALID_LOGIN') {
        throw new SalesforceAuthenticationError(
          'Invalid username, password, security token; or user locked out',
          { originalError: error.message }
        );
      }
      throw new SalesforceConnectionError(
        `Failed to connect to Salesforce: ${error.message}`,
        { originalError: error }
      );
    }
  }

  async disconnect(): Promise<void> {
    if (this.connection) {
      try {
        await this.connection.logout();
      } catch (error) {
        // Ignore logout errors
      } finally {
        this.connection = null;
      }
    }
  }

  isConnected(): boolean {
    return this.connection !== null && this.connection.accessToken !== null;
  }

  private ensureConnected(): void {
    if (!this.isConnected()) {
      throw new SalesforceConnectionError('Not connected to Salesforce');
    }
  }

  async queryAccounts(limit: number = 10): Promise<SalesforceQueryResult<SalesforceAccount>> {
    this.ensureConnected();

    try {
      const query = `
        SELECT Id, Name, Type, Industry, AnnualRevenue, NumberOfEmployees 
        FROM Account 
        LIMIT ${Math.min(limit, 2000)}
      `;
      
      const result = await this.connection!.query<SalesforceAccount>(query);
      
      return {
        totalSize: result.totalSize,
        done: result.done,
        records: result.records
      };
    } catch (error: any) {
      throw new SalesforceQueryError(
        `Failed to query accounts: ${error.message}`,
        'Account query',
        { originalError: error }
      );
    }
  }

  async getAccount(id: string): Promise<SalesforceAccount> {
    this.ensureConnected();

    try {
      const account = await this.connection!
        .sobject('Account')
        .retrieve(id) as SalesforceAccount;

      if (!account || !account.Id) {
        throw new SalesforceNotFoundError('Account', id);
      }

      return account;
    } catch (error: any) {
      if (error instanceof SalesforceNotFoundError) {
        throw error;
      }
      
      if (error.errorCode === 'NOT_FOUND' || error.statusCode === 404) {
        throw new SalesforceNotFoundError('Account', id);
      }

      throw new SalesforceQueryError(
        `Failed to retrieve account: ${error.message}`,
        `Account.retrieve(${id})`,
        { originalError: error }
      );
    }
  }

  async executeQuery<T = any>(query: string): Promise<SalesforceQueryResult<T>> {
    this.ensureConnected();

    try {
      const result = await this.connection!.query<T>(query);
      
      return {
        totalSize: result.totalSize,
        done: result.done,
        records: result.records
      };
    } catch (error: any) {
      throw new SalesforceQueryError(
        `Query failed: ${error.message}`,
        query,
        { originalError: error }
      );
    }
  }
}