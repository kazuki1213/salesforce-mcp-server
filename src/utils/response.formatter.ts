/**
 * Response Formatter
 * Formats responses for MCP protocol
 */

import { MCPResponse, ErrorResponse } from '../interfaces/index.js';
import { SalesforceError } from '../errors/salesforce.error.js';

export class ResponseFormatter {
  static success(data: any): MCPResponse {
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(data, null, 2)
      }]
    };
  }

  static error(error: unknown): MCPResponse {
    const errorResponse: ErrorResponse = this.formatError(error);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(errorResponse, null, 2)
      }]
    };
  }

  private static formatError(error: unknown): ErrorResponse {
    if (error instanceof SalesforceError) {
      return {
        error: error.name,
        message: error.message,
        errorCode: error.errorCode,
        details: error.details
      };
    }

    if (error instanceof Error) {
      return {
        error: 'InternalError',
        message: error.message
      };
    }

    return {
      error: 'UnknownError',
      message: String(error)
    };
  }

  static formatQueryResult<T>(result: any, query?: string): any {
    const formatted: any = {
      totalSize: result.totalSize,
      records: result.records
    };

    if (query) {
      formatted.query = query;
    }

    return formatted;
  }
}