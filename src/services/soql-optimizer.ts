/**
 * SOQL Query Optimizer
 * Optimizes SOQL queries for better performance
 */

import { logger } from '../utils/logger.js';

export class SOQLOptimizer {
  private indexedFields: Map<string, Set<string>>;
  private queryStats: Map<string, QueryStatistics>;

  constructor() {
    this.indexedFields = this.initializeIndexedFields();
    this.queryStats = new Map();
  }

  /**
   * Optimize SOQL query
   */
  async optimize(soql: string): Promise<string> {
    logger.debug('Optimizing SOQL', { original: soql });

    let optimized = soql;

    // Apply optimization rules
    optimized = this.optimizeFieldSelection(optimized);
    optimized = this.optimizeWhereClause(optimized);
    optimized = this.optimizeOrderBy(optimized);
    optimized = this.addQueryHints(optimized);

    // Track query statistics
    this.trackQueryStats(soql, optimized);

    logger.debug('SOQL optimized', { optimized });
    return optimized;
  }

  /**
   * Optimize field selection
   */
  private optimizeFieldSelection(soql: string): string {
    // Remove SELECT * and replace with specific fields
    if (soql.includes('SELECT *')) {
      const objectMatch = soql.match(/FROM\s+(\w+)/i);
      if (objectMatch) {
        const object = objectMatch[1];
        const defaultFields = this.getEssentialFields(object);
        soql = soql.replace('SELECT *', `SELECT ${defaultFields.join(', ')}`);
      }
    }

    // Remove duplicate fields
    const selectMatch = soql.match(/SELECT\s+(.+?)\s+FROM/i);
    if (selectMatch) {
      const fields = selectMatch[1].split(',').map(f => f.trim());
      const uniqueFields = [...new Set(fields)];
      if (uniqueFields.length < fields.length) {
        soql = soql.replace(selectMatch[1], uniqueFields.join(', '));
      }
    }

    return soql;
  }

  /**
   * Optimize WHERE clause
   */
  private optimizeWhereClause(soql: string): string {
    const whereMatch = soql.match(/WHERE\s+(.+?)(?:\s+ORDER\s+BY|\s+LIMIT|\s+GROUP\s+BY|$)/i);
    if (!whereMatch) return soql;

    let whereClause = whereMatch[1];
    const objectMatch = soql.match(/FROM\s+(\w+)/i);
    const object = objectMatch ? objectMatch[1] : '';

    // Reorder conditions to put indexed fields first
    const conditions = this.parseConditions(whereClause);
    const indexedConditions: string[] = [];
    const nonIndexedConditions: string[] = [];

    for (const condition of conditions) {
      const field = this.extractFieldFromCondition(condition);
      if (field && this.isIndexedField(object, field)) {
        indexedConditions.push(condition);
      } else {
        nonIndexedConditions.push(condition);
      }
    }

    // Combine with indexed fields first
    const optimizedWhere = [...indexedConditions, ...nonIndexedConditions].join(' AND ');
    soql = soql.replace(whereClause, optimizedWhere);

    return soql;
  }

  /**
   * Optimize ORDER BY clause
   */
  private optimizeOrderBy(soql: string): string {
    const orderByMatch = soql.match(/ORDER\s+BY\s+(.+?)(?:\s+LIMIT|$)/i);
    if (!orderByMatch) return soql;

    const orderByClause = orderByMatch[1];
    const objectMatch = soql.match(/FROM\s+(\w+)/i);
    const object = objectMatch ? objectMatch[1] : '';

    // Check if ordering by indexed field
    const field = orderByClause.split(/\s+/)[0];
    if (!this.isIndexedField(object, field)) {
      // Suggest adding index or using different field
      logger.warn(`ORDER BY on non-indexed field: ${field}`);
    }

    return soql;
  }

  /**
   * Add query hints for optimization
   */
  private addQueryHints(soql: string): string {
    // Add LIMIT if not present and no aggregation
    if (!soql.match(/LIMIT\s+\d+/i) && !soql.match(/COUNT|SUM|AVG|MAX|MIN/i)) {
      // Default limit to prevent large result sets
      soql += ' LIMIT 200';
    }

    // Add WITH SECURITY_ENFORCED for better performance
    if (!soql.includes('WITH') && !soql.includes('SYSTEM_MODE')) {
      soql = soql.replace(/^SELECT/, 'SELECT /*+ WITH SECURITY_ENFORCED */');
    }

    return soql;
  }

  /**
   * Initialize indexed fields mapping
   */
  private initializeIndexedFields(): Map<string, Set<string>> {
    const indexed = new Map<string, Set<string>>();

    // Common indexed fields across objects
    const commonIndexed = new Set(['Id', 'Name', 'CreatedDate', 'LastModifiedDate', 'OwnerId']);

    // Object-specific indexed fields
    indexed.set('Account', new Set([...commonIndexed, 'AccountNumber', 'Type', 'Industry']));
    indexed.set('Contact', new Set([...commonIndexed, 'Email', 'AccountId']));
    indexed.set('Opportunity', new Set([...commonIndexed, 'CloseDate', 'StageName', 'AccountId']));
    indexed.set('Lead', new Set([...commonIndexed, 'Email', 'Status', 'Company']));
    indexed.set('Case', new Set([...commonIndexed, 'CaseNumber', 'Status', 'Priority']));

    return indexed;
  }

  /**
   * Get essential fields for an object
   */
  private getEssentialFields(object: string): string[] {
    const essentialFields: Record<string, string[]> = {
      'Account': ['Id', 'Name', 'Type', 'OwnerId'],
      'Contact': ['Id', 'Name', 'Email', 'AccountId'],
      'Opportunity': ['Id', 'Name', 'Amount', 'CloseDate', 'StageName'],
      'Lead': ['Id', 'Name', 'Company', 'Status'],
      'Case': ['Id', 'CaseNumber', 'Subject', 'Status']
    };

    return essentialFields[object] || ['Id', 'Name'];
  }

  /**
   * Check if field is indexed
   */
  private isIndexedField(object: string, field: string): boolean {
    const objectIndexes = this.indexedFields.get(object);
    return objectIndexes ? objectIndexes.has(field) : false;
  }

  /**
   * Parse conditions from WHERE clause
   */
  private parseConditions(whereClause: string): string[] {
    // Simple parser - splits by AND/OR while preserving the operators
    const conditions: string[] = [];
    const parts = whereClause.split(/\s+(AND|OR)\s+/i);
    
    let currentCondition = parts[0];
    for (let i = 1; i < parts.length; i += 2) {
      conditions.push(currentCondition.trim());
      if (i + 1 < parts.length) {
        currentCondition = parts[i + 1];
      }
    }
    if (currentCondition) {
      conditions.push(currentCondition.trim());
    }

    return conditions;
  }

  /**
   * Extract field name from condition
   */
  private extractFieldFromCondition(condition: string): string | null {
    const match = condition.match(/^\s*(\w+)\s*[><=!]/);
    return match ? match[1] : null;
  }

  /**
   * Track query statistics for learning
   */
  private trackQueryStats(original: string, optimized: string): void {
    const key = this.normalizeQuery(original);
    
    if (!this.queryStats.has(key)) {
      this.queryStats.set(key, {
        count: 0,
        totalTime: 0,
        avgTime: 0,
        optimizations: []
      });
    }

    const stats = this.queryStats.get(key)!;
    stats.count++;
    
    // Track what optimizations were applied
    if (original !== optimized) {
      stats.optimizations.push({
        timestamp: new Date(),
        changes: this.diffQueries(original, optimized)
      });
    }
  }

  /**
   * Normalize query for statistics
   */
  private normalizeQuery(query: string): string {
    return query
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/['"]\w+['"]/g, '?') // Replace literals with placeholders
      .trim();
  }

  /**
   * Calculate query differences
   */
  private diffQueries(original: string, optimized: string): string[] {
    const changes: string[] = [];

    if (original.includes('SELECT *') && !optimized.includes('SELECT *')) {
      changes.push('Replaced SELECT * with specific fields');
    }

    if (!original.includes('LIMIT') && optimized.includes('LIMIT')) {
      changes.push('Added LIMIT clause');
    }

    if (original !== optimized && optimized.includes('/*+')) {
      changes.push('Added query hints');
    }

    return changes;
  }

  /**
   * Get optimization suggestions
   */
  async getSuggestions(soql: string): Promise<string[]> {
    const suggestions: string[] = [];
    const objectMatch = soql.match(/FROM\s+(\w+)/i);
    const object = objectMatch ? objectMatch[1] : '';

    // Check for SELECT *
    if (soql.includes('SELECT *')) {
      suggestions.push('Avoid SELECT *, specify only required fields');
    }

    // Check for missing LIMIT
    if (!soql.includes('LIMIT')) {
      suggestions.push('Add LIMIT clause to prevent large result sets');
    }

    // Check WHERE clause fields
    const whereMatch = soql.match(/WHERE\s+(.+?)(?:\s+ORDER\s+BY|\s+LIMIT|$)/i);
    if (whereMatch) {
      const conditions = this.parseConditions(whereMatch[1]);
      for (const condition of conditions) {
        const field = this.extractFieldFromCondition(condition);
        if (field && !this.isIndexedField(object, field)) {
          suggestions.push(`Consider filtering by indexed field instead of ${field}`);
        }
      }
    }

    return suggestions;
  }
}

interface QueryStatistics {
  count: number;
  totalTime: number;
  avgTime: number;
  optimizations: Array<{
    timestamp: Date;
    changes: string[];
  }>;
}