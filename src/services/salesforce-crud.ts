/**
 * Salesforce CRUD Service
 * Provides intuitive API for Salesforce object operations
 */

import jsforce from 'jsforce';
import { 
  SalesforceObject, 
  Account, 
  Contact, 
  Opportunity,
  Lead,
  QueryResult,
  CRUDResponse 
} from '../types/salesforce.js';
import { ApiError } from '../types/api.js';
import { logger } from '../utils/logger.js';
import { CacheService } from './cache-service.js';

export class SalesforceCRUDService {
  private connection: jsforce.Connection;
  private cache: CacheService;

  constructor(connection: jsforce.Connection, cache: CacheService) {
    this.connection = connection;
    this.cache = cache;
  }

  /**
   * Create a new Salesforce record
   */
  async create<T extends SalesforceObject>(
    objectType: string, 
    data: Partial<T>
  ): Promise<CRUDResponse> {
    try {
      logger.info(`Creating ${objectType} record`, { data });
      
      const result = await this.connection.sobject(objectType).create(data as any);
      
      // Invalidate relevant cache entries
      await this.cache.invalidatePattern(`${objectType}:*`);
      
      return {
        id: result.id,
        success: result.success,
        errors: result.errors
      };
    } catch (error) {
      logger.error(`Error creating ${objectType}`, error);
      throw this.handleError(error);
    }
  }

  /**
   * Read a Salesforce record by ID
   */
  async read<T extends SalesforceObject>(
    objectType: string, 
    id: string,
    fields?: string[]
  ): Promise<T> {
    try {
      const cacheKey = `${objectType}:${id}:${fields?.join(',')}`;
      
      // Check cache first
      const cached = await this.cache.get<T>(cacheKey);
      if (cached) {
        logger.debug(`Cache hit for ${cacheKey}`);
        return cached;
      }

      logger.info(`Reading ${objectType} record`, { id, fields });
      
      let query = this.connection.sobject(objectType).retrieve(id);
      
      if (fields && fields.length > 0) {
        query = query.select(fields);
      }
      
      const result = await query as T;
      
      // Cache the result
      await this.cache.set(cacheKey, result, 300); // 5 minutes TTL
      
      return result;
    } catch (error) {
      logger.error(`Error reading ${objectType}`, error);
      throw this.handleError(error);
    }
  }

  /**
   * Update a Salesforce record
   */
  async update<T extends SalesforceObject>(
    objectType: string, 
    id: string,
    data: Partial<T>
  ): Promise<CRUDResponse> {
    try {
      logger.info(`Updating ${objectType} record`, { id, data });
      
      const recordToUpdate = { ...data, Id: id };
      const result = await this.connection.sobject(objectType).update(recordToUpdate as any);
      
      // Invalidate cache
      await this.cache.invalidatePattern(`${objectType}:${id}:*`);
      await this.cache.invalidatePattern(`query:${objectType}:*`);
      
      return {
        id: result.id,
        success: result.success,
        errors: result.errors
      };
    } catch (error) {
      logger.error(`Error updating ${objectType}`, error);
      throw this.handleError(error);
    }
  }

  /**
   * Delete a Salesforce record
   */
  async delete(objectType: string, id: string): Promise<CRUDResponse> {
    try {
      logger.info(`Deleting ${objectType} record`, { id });
      
      const result = await this.connection.sobject(objectType).destroy(id);
      
      // Invalidate cache
      await this.cache.invalidatePattern(`${objectType}:${id}:*`);
      await this.cache.invalidatePattern(`query:${objectType}:*`);
      
      return {
        id: result.id,
        success: result.success,
        errors: result.errors
      };
    } catch (error) {
      logger.error(`Error deleting ${objectType}`, error);
      throw this.handleError(error);
    }
  }

  /**
   * Query Salesforce records
   */
  async query<T extends SalesforceObject>(
    soql: string,
    options?: { 
      maxFetch?: number; 
      autoFetch?: boolean;
      includeDeleted?: boolean;
    }
  ): Promise<QueryResult<T>> {
    try {
      const cacheKey = `query:${soql}:${JSON.stringify(options)}`;
      
      // Check cache
      const cached = await this.cache.get<QueryResult<T>>(cacheKey);
      if (cached) {
        logger.debug(`Cache hit for query: ${soql}`);
        return cached;
      }

      logger.info(`Executing SOQL query`, { soql, options });
      
      let query = this.connection.query<T>(soql);
      
      if (options?.maxFetch) {
        query = query.maxFetch(options.maxFetch);
      }
      
      if (options?.autoFetch !== undefined) {
        query = query.autoFetch(options.autoFetch);
      }
      
      const result = await query;
      
      const queryResult: QueryResult<T> = {
        totalSize: result.totalSize,
        done: result.done,
        records: result.records,
        nextRecordsUrl: result.nextRecordsUrl
      };
      
      // Cache the result
      await this.cache.set(cacheKey, queryResult, 120); // 2 minutes TTL
      
      return queryResult;
    } catch (error) {
      logger.error('Error executing query', error);
      throw this.handleError(error);
    }
  }

  /**
   * Batch operations for better performance
   */
  async batch(operations: Array<{
    method: 'insert' | 'update' | 'upsert' | 'delete';
    objectType: string;
    records: any[];
    externalIdField?: string;
  }>): Promise<any[]> {
    try {
      logger.info('Executing batch operations', { 
        operationCount: operations.length 
      });

      const results = [];

      for (const op of operations) {
        let result;
        
        switch (op.method) {
          case 'insert':
            result = await this.connection
              .sobject(op.objectType)
              .create(op.records);
            break;
          case 'update':
            result = await this.connection
              .sobject(op.objectType)
              .update(op.records);
            break;
          case 'upsert':
            if (!op.externalIdField) {
              throw new Error('External ID field required for upsert');
            }
            result = await this.connection
              .sobject(op.objectType)
              .upsert(op.records, op.externalIdField);
            break;
          case 'delete':
            const ids = op.records.map(r => r.Id || r);
            result = await this.connection
              .sobject(op.objectType)
              .destroy(ids as string[]);
            break;
        }
        
        results.push(result);
        
        // Invalidate cache for affected object types
        await this.cache.invalidatePattern(`${op.objectType}:*`);
      }

      return results;
    } catch (error) {
      logger.error('Error in batch operation', error);
      throw this.handleError(error);
    }
  }

  /**
   * Convenience methods for common objects
   */
  accounts = {
    create: (data: Partial<Account>) => this.create<Account>('Account', data),
    read: (id: string, fields?: string[]) => this.read<Account>('Account', id, fields),
    update: (id: string, data: Partial<Account>) => this.update<Account>('Account', id, data),
    delete: (id: string) => this.delete('Account', id),
    query: (soql: string) => this.query<Account>(soql)
  };

  contacts = {
    create: (data: Partial<Contact>) => this.create<Contact>('Contact', data),
    read: (id: string, fields?: string[]) => this.read<Contact>('Contact', id, fields),
    update: (id: string, data: Partial<Contact>) => this.update<Contact>('Contact', id, data),
    delete: (id: string) => this.delete('Contact', id),
    query: (soql: string) => this.query<Contact>(soql)
  };

  opportunities = {
    create: (data: Partial<Opportunity>) => this.create<Opportunity>('Opportunity', data),
    read: (id: string, fields?: string[]) => this.read<Opportunity>('Opportunity', id, fields),
    update: (id: string, data: Partial<Opportunity>) => this.update<Opportunity>('Opportunity', id, data),
    delete: (id: string) => this.delete('Opportunity', id),
    query: (soql: string) => this.query<Opportunity>(soql)
  };

  leads = {
    create: (data: Partial<Lead>) => this.create<Lead>('Lead', data),
    read: (id: string, fields?: string[]) => this.read<Lead>('Lead', id, fields),
    update: (id: string, data: Partial<Lead>) => this.update<Lead>('Lead', id, data),
    delete: (id: string) => this.delete('Lead', id),
    query: (soql: string) => this.query<Lead>(soql)
  };

  /**
   * Handle and transform errors
   */
  private handleError(error: any): ApiError {
    const apiError: ApiError = {
      code: error.errorCode || 'UNKNOWN_ERROR',
      message: error.message || 'An unknown error occurred',
      details: error,
      timestamp: new Date().toISOString()
    };

    if (error.name === 'INVALID_FIELD') {
      apiError.code = 'INVALID_FIELD';
      apiError.message = 'Invalid field referenced in query or operation';
    } else if (error.name === 'INSUFFICIENT_ACCESS') {
      apiError.code = 'INSUFFICIENT_ACCESS';
      apiError.message = 'Insufficient access rights for this operation';
    }

    return apiError;
  }
}