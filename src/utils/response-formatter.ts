/**
 * Response Formatter Utility
 * Standardizes API responses for consistency
 */

import { ApiResponse, ApiError, ResponseMetadata } from '../types/api.js';
import { v4 as uuidv4 } from 'crypto';

export class ResponseFormatter {
  private static apiVersion = '1.0.0';

  /**
   * Create successful response
   */
  static success<T>(data: T, metadata?: Partial<ResponseMetadata>): ApiResponse<T> {
    return {
      success: true,
      data,
      metadata: this.createMetadata(metadata)
    };
  }

  /**
   * Create error response
   */
  static error(
    code: string, 
    message: string, 
    details?: any,
    metadata?: Partial<ResponseMetadata>
  ): ApiResponse {
    const error: ApiError = {
      code,
      message,
      details,
      timestamp: new Date().toISOString()
    };

    return {
      success: false,
      error,
      metadata: this.createMetadata(metadata)
    };
  }

  /**
   * Create paginated response
   */
  static paginated<T>(
    data: T[],
    page: number,
    pageSize: number,
    totalCount: number,
    metadata?: Partial<ResponseMetadata>
  ): ApiResponse<{
    items: T[];
    pagination: {
      page: number;
      pageSize: number;
      totalCount: number;
      totalPages: number;
      hasNext: boolean;
      hasPrevious: boolean;
    };
  }> {
    const totalPages = Math.ceil(totalCount / pageSize);
    
    return {
      success: true,
      data: {
        items: data,
        pagination: {
          page,
          pageSize,
          totalCount,
          totalPages,
          hasNext: page < totalPages,
          hasPrevious: page > 1
        }
      },
      metadata: this.createMetadata(metadata)
    };
  }

  /**
   * Create batch response
   */
  static batch<T>(
    results: Array<{ success: boolean; data?: T; error?: ApiError }>,
    metadata?: Partial<ResponseMetadata>
  ): ApiResponse<{
    succeeded: number;
    failed: number;
    results: typeof results;
  }> {
    const succeeded = results.filter(r => r.success).length;
    const failed = results.length - succeeded;

    return {
      success: failed === 0,
      data: {
        succeeded,
        failed,
        results
      },
      metadata: this.createMetadata(metadata)
    };
  }

  /**
   * Transform Salesforce errors
   */
  static fromSalesforceError(error: any): ApiResponse {
    let code = 'SALESFORCE_ERROR';
    let message = 'An error occurred while processing your request';

    if (error.errorCode) {
      code = error.errorCode;
    }

    if (error.message) {
      message = error.message;
    }

    // Map common Salesforce errors
    const errorMapping: Record<string, { code: string; message: string }> = {
      'INVALID_SESSION_ID': {
        code: 'AUTH_EXPIRED',
        message: 'Your session has expired. Please re-authenticate.'
      },
      'INSUFFICIENT_ACCESS': {
        code: 'PERMISSION_DENIED',
        message: 'You do not have permission to perform this action.'
      },
      'INVALID_FIELD': {
        code: 'INVALID_REQUEST',
        message: 'One or more fields in your request are invalid.'
      },
      'ENTITY_IS_DELETED': {
        code: 'NOT_FOUND',
        message: 'The requested record has been deleted.'
      },
      'REQUIRED_FIELD_MISSING': {
        code: 'VALIDATION_ERROR',
        message: 'Required fields are missing from your request.'
      }
    };

    const mapped = errorMapping[code];
    if (mapped) {
      code = mapped.code;
      message = mapped.message;
    }

    return this.error(code, message, error);
  }

  /**
   * Create response metadata
   */
  private static createMetadata(partial?: Partial<ResponseMetadata>): ResponseMetadata {
    const startTime = partial?.processingTime ? Date.now() - partial.processingTime : Date.now();
    
    return {
      timestamp: new Date().toISOString(),
      requestId: partial?.requestId || uuidv4(),
      processingTime: Date.now() - startTime,
      cached: partial?.cached || false,
      apiVersion: this.apiVersion,
      ...partial
    };
  }

  /**
   * Compress large responses
   */
  static compress<T>(response: ApiResponse<T>): ApiResponse<T> {
    // In a real implementation, this would compress large data
    // For now, we'll just add a flag
    if (JSON.stringify(response.data).length > 10000) {
      response.metadata = {
        ...response.metadata,
        compressed: true
      } as ResponseMetadata & { compressed: boolean };
    }

    return response;
  }

  /**
   * Add HATEOAS links
   */
  static withLinks<T>(
    response: ApiResponse<T>,
    links: Record<string, string>
  ): ApiResponse<T & { _links: typeof links }> {
    return {
      ...response,
      data: {
        ...response.data,
        _links: links
      } as T & { _links: typeof links }
    };
  }

  /**
   * Format for specific content types
   */
  static format<T>(response: ApiResponse<T>, contentType: string): any {
    switch (contentType) {
      case 'application/json':
        return response;
      
      case 'application/xml':
        // XML formatting would go here
        return this.toXML(response);
      
      case 'text/csv':
        // CSV formatting for tabular data
        return this.toCSV(response);
      
      default:
        return response;
    }
  }

  /**
   * Convert to XML (simplified)
   */
  private static toXML(response: ApiResponse): string {
    // Simplified XML conversion
    return `<?xml version="1.0" encoding="UTF-8"?>
<response>
  <success>${response.success}</success>
  ${response.data ? `<data>${JSON.stringify(response.data)}</data>` : ''}
  ${response.error ? `<error>
    <code>${response.error.code}</code>
    <message>${response.error.message}</message>
  </error>` : ''}
</response>`;
  }

  /**
   * Convert to CSV (for array data)
   */
  private static toCSV(response: ApiResponse): string {
    if (!response.data || !Array.isArray(response.data)) {
      return '';
    }

    const data = response.data;
    if (data.length === 0) return '';

    // Get headers from first object
    const headers = Object.keys(data[0]);
    const csv = [
      headers.join(','),
      ...data.map(row => 
        headers.map(header => 
          JSON.stringify(row[header as keyof typeof row])
        ).join(',')
      )
    ].join('\n');

    return csv;
  }
}