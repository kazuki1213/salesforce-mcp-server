import { ErrorCode, ErrorContext } from './types.js';

export * from './types.js';

export class BaseError extends Error {
  public readonly code: ErrorCode;
  public readonly context: ErrorContext;
  public readonly isRetryable: boolean;

  constructor(
    message: string,
    code: ErrorCode,
    context?: Partial<ErrorContext>,
    isRetryable: boolean = false
  ) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.isRetryable = isRetryable;
    this.context = {
      code,
      message,
      timestamp: new Date().toISOString(),
      ...context
    };
    
    Error.captureStackTrace(this, this.constructor);
  }
}

export class AuthenticationError extends BaseError {
  constructor(message: string, details?: any) {
    super(message, ErrorCode.AUTH_FAILED, { details }, false);
  }
}

export class TokenExpiredError extends BaseError {
  constructor(message: string = 'Token has expired') {
    super(message, ErrorCode.TOKEN_EXPIRED, {}, true);
  }
}

export class TokenRefreshError extends BaseError {
  constructor(message: string, details?: any) {
    super(message, ErrorCode.TOKEN_REFRESH_FAILED, { details }, true);
  }
}

export class RateLimitError extends BaseError {
  public readonly retryAfter: number;

  constructor(message: string, retryAfter: number) {
    super(message, ErrorCode.API_RATE_LIMIT, { retryAfter }, true);
    this.retryAfter = retryAfter;
  }
}

export class DataNotFoundError extends BaseError {
  constructor(entity: string, id: string) {
    super(
      `${entity} with id ${id} not found`,
      ErrorCode.DATA_NOT_FOUND,
      { entity, id },
      false
    );
  }
}

export class ValidationError extends BaseError {
  constructor(message: string, errors: any[]) {
    super(message, ErrorCode.DATA_VALIDATION_FAILED, { errors }, false);
  }
}

export class NetworkError extends BaseError {
  constructor(message: string, details?: any) {
    super(message, ErrorCode.NETWORK_ERROR, { details }, true);
  }
}

export class ConfigurationError extends BaseError {
  constructor(message: string, missingConfig?: string[]) {
    super(
      message,
      ErrorCode.CONFIGURATION_ERROR,
      { missingConfig },
      false
    );
  }
}