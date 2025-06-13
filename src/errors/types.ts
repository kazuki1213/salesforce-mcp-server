export enum ErrorCode {
  // Authentication errors
  AUTH_FAILED = 'AUTH_FAILED',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  TOKEN_REFRESH_FAILED = 'TOKEN_REFRESH_FAILED',
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  
  // API errors
  API_RATE_LIMIT = 'API_RATE_LIMIT',
  API_TIMEOUT = 'API_TIMEOUT',
  API_SERVER_ERROR = 'API_SERVER_ERROR',
  API_BAD_REQUEST = 'API_BAD_REQUEST',
  
  // Data errors
  DATA_NOT_FOUND = 'DATA_NOT_FOUND',
  DATA_VALIDATION_FAILED = 'DATA_VALIDATION_FAILED',
  DATA_INTEGRITY_ERROR = 'DATA_INTEGRITY_ERROR',
  
  // System errors
  SYSTEM_ERROR = 'SYSTEM_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR'
}

export interface ErrorContext {
  code: ErrorCode;
  message: string;
  details?: any;
  timestamp: string;
  requestId?: string;
  userId?: string;
  action?: string;
}

export interface ErrorPattern {
  code: ErrorCode;
  frequency: number;
  lastOccurrence: Date;
  resolutionStrategies: ResolutionStrategy[];
  successRate: number;
}

export interface ResolutionStrategy {
  name: string;
  description: string;
  implementation: () => Promise<boolean>;
  successCount: number;
  failureCount: number;
}

export interface ErrorMetrics {
  totalErrors: number;
  errorsByCode: Map<ErrorCode, number>;
  averageResolutionTime: number;
  selfHealingSuccessRate: number;
}