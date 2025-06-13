/**
 * API types and interfaces for the MCP Server
 */

import { z } from 'zod';

// Base API Response
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: ApiError;
  metadata?: ResponseMetadata;
}

export interface ApiError {
  code: string;
  message: string;
  details?: any;
  timestamp: string;
}

export interface ResponseMetadata {
  timestamp: string;
  requestId: string;
  processingTime: number;
  cached?: boolean;
  apiVersion: string;
}

// Natural Language Query types
export interface NLQueryRequest {
  query: string;
  context?: QueryContext;
  options?: NLQueryOptions;
}

export interface QueryContext {
  previousQueries?: string[];
  userPreferences?: Record<string, any>;
  sessionId?: string;
}

export interface NLQueryOptions {
  maxResults?: number;
  includeRelated?: boolean;
  fields?: string[];
  orderBy?: string;
  timeRange?: {
    start?: string;
    end?: string;
  };
}

export interface NLQueryResponse {
  query: string;
  interpretedQuery: InterpretedQuery;
  results: any[];
  suggestions?: string[];
  executionPlan?: ExecutionPlan;
}

export interface InterpretedQuery {
  soql: string;
  object: string;
  fields: string[];
  conditions: QueryCondition[];
  confidence: number;
}

export interface QueryCondition {
  field: string;
  operator: string;
  value: any;
  logic?: 'AND' | 'OR';
}

export interface ExecutionPlan {
  steps: string[];
  estimatedTime: number;
  optimizations: string[];
}

// Request validation schemas
export const NLQueryRequestSchema = z.object({
  query: z.string().min(1).max(1000),
  context: z.object({
    previousQueries: z.array(z.string()).optional(),
    userPreferences: z.record(z.any()).optional(),
    sessionId: z.string().optional()
  }).optional(),
  options: z.object({
    maxResults: z.number().int().positive().max(2000).optional(),
    includeRelated: z.boolean().optional(),
    fields: z.array(z.string()).optional(),
    orderBy: z.string().optional(),
    timeRange: z.object({
      start: z.string().optional(),
      end: z.string().optional()
    }).optional()
  }).optional()
});

export const CRUDRequestSchema = z.object({
  object: z.string(),
  operation: z.enum(['create', 'read', 'update', 'delete', 'query']),
  data: z.any().optional(),
  id: z.string().optional(),
  query: z.string().optional(),
  options: z.object({
    fields: z.array(z.string()).optional(),
    limit: z.number().int().positive().optional(),
    offset: z.number().int().min(0).optional()
  }).optional()
});

// Cache types
export interface CacheEntry {
  key: string;
  value: any;
  timestamp: number;
  ttl: number;
  hits: number;
  predicted?: boolean;
}

export interface CacheStats {
  hits: number;
  misses: number;
  predictedHits: number;
  size: number;
  evictions: number;
}