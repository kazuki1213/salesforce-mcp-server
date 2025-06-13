/**
 * Custom error classes for Salesforce operations
 */

export class SalesforceError extends Error {
  constructor(
    message: string,
    public errorCode?: string,
    public statusCode?: number,
    public details?: any
  ) {
    super(message);
    this.name = 'SalesforceError';
  }
}

export class SalesforceConnectionError extends SalesforceError {
  constructor(message: string, details?: any) {
    super(message, 'CONNECTION_ERROR', 503, details);
    this.name = 'SalesforceConnectionError';
  }
}

export class SalesforceAuthenticationError extends SalesforceError {
  constructor(message: string, details?: any) {
    super(message, 'AUTHENTICATION_ERROR', 401, details);
    this.name = 'SalesforceAuthenticationError';
  }
}

export class SalesforceQueryError extends SalesforceError {
  constructor(message: string, query?: string, details?: any) {
    super(message, 'QUERY_ERROR', 400, { query, ...details });
    this.name = 'SalesforceQueryError';
  }
}

export class SalesforceNotFoundError extends SalesforceError {
  constructor(resourceType: string, id: string) {
    super(`${resourceType} not found: ${id}`, 'NOT_FOUND', 404, { resourceType, id });
    this.name = 'SalesforceNotFoundError';
  }
}