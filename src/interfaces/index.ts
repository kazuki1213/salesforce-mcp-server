/**
 * Type definitions for Salesforce MCP Server
 */

// Salesforce configuration
export interface SalesforceConfig {
  instanceUrl: string;
  username: string;
  password: string;
  token: string;
  version: string;
}

// Tool parameters
export interface ListAccountsParams {
  limit?: number;
}

export interface GetAccountParams {
  id: string;
}

export interface QuerySOQLParams {
  query: string;
}

// Salesforce responses
export interface SalesforceQueryResult<T = any> {
  totalSize: number;
  done: boolean;
  records: T[];
}

export interface SalesforceAccount {
  Id: string;
  Name: string;
  Type?: string;
  Industry?: string;
  AnnualRevenue?: number;
  NumberOfEmployees?: number;
  attributes?: {
    type: string;
    url: string;
  };
}

// MCP response format
export interface MCPResponse {
  content: Array<{
    type: 'text';
    text: string;
  }>;
}

// Error response
export interface ErrorResponse {
  error: string;
  message: string;
  errorCode?: string;
  details?: any;
}

// Service interfaces
export interface ISalesforceService {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  queryAccounts(limit: number): Promise<SalesforceQueryResult<SalesforceAccount>>;
  getAccount(id: string): Promise<SalesforceAccount>;
  executeQuery<T = any>(query: string): Promise<SalesforceQueryResult<T>>;
}

export interface IConfigService {
  getSalesforceConfig(): SalesforceConfig;
  validate(): void;
}