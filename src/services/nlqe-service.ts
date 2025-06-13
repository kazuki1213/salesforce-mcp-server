/**
 * Natural Language Query Engine (NLQE) Service
 * Converts natural language queries to SOQL
 */

import { 
  NLQueryRequest, 
  NLQueryResponse, 
  InterpretedQuery,
  QueryCondition,
  ExecutionPlan 
} from '../types/api.js';
import { logger } from '../utils/logger.js';
import { SOQLOptimizer } from './soql-optimizer.js';

export class NLQEService {
  private queryPatterns: Map<RegExp, (match: RegExpMatchArray) => Partial<InterpretedQuery>>;
  private optimizer: SOQLOptimizer;

  constructor(optimizer: SOQLOptimizer) {
    this.optimizer = optimizer;
    this.queryPatterns = this.initializePatterns();
  }

  /**
   * Process natural language query
   */
  async processQuery(request: NLQueryRequest): Promise<NLQueryResponse> {
    try {
      logger.info('Processing NL query', { query: request.query });

      // Interpret the natural language query
      const interpreted = await this.interpretQuery(request.query);
      
      // Optimize the generated SOQL
      const optimizedSoql = await this.optimizer.optimize(interpreted.soql);
      interpreted.soql = optimizedSoql;

      // Generate execution plan
      const executionPlan = this.generateExecutionPlan(interpreted);

      // Generate suggestions based on context
      const suggestions = this.generateSuggestions(request);

      return {
        query: request.query,
        interpretedQuery: interpreted,
        results: [], // Results would be filled by the CRUD service
        suggestions,
        executionPlan
      };
    } catch (error) {
      logger.error('Error processing NL query', error);
      throw error;
    }
  }

  /**
   * Interpret natural language to SOQL components
   */
  private async interpretQuery(query: string): Promise<InterpretedQuery> {
    const normalizedQuery = query.toLowerCase().trim();
    
    // Try to match against patterns
    for (const [pattern, handler] of this.queryPatterns) {
      const match = normalizedQuery.match(pattern);
      if (match) {
        const partial = handler(match);
        return this.buildInterpretedQuery(partial);
      }
    }

    // Fallback to keyword-based interpretation
    return this.keywordBasedInterpretation(normalizedQuery);
  }

  /**
   * Initialize query patterns
   */
  private initializePatterns(): Map<RegExp, (match: RegExpMatchArray) => Partial<InterpretedQuery>> {
    const patterns = new Map<RegExp, (match: RegExpMatchArray) => Partial<InterpretedQuery>>();

    // Pattern: "show me all [object] where [condition]"
    patterns.set(
      /show me all (\w+)s?\s+where\s+(.+)/i,
      (match) => ({
        object: this.normalizeObjectName(match[1]),
        conditions: this.parseConditions(match[2])
      })
    );

    // Pattern: "get [object] with [field] = [value]"
    patterns.set(
      /get (\w+)s?\s+with\s+(\w+)\s*=\s*['"]?([^'"]+)['"]?/i,
      (match) => ({
        object: this.normalizeObjectName(match[1]),
        conditions: [{
          field: match[2],
          operator: '=',
          value: match[3]
        }]
      })
    );

    // Pattern: "[object] created/modified [time range]"
    patterns.set(
      /(\w+)s?\s+(created|modified)\s+(today|yesterday|this week|this month|last month)/i,
      (match) => ({
        object: this.normalizeObjectName(match[1]),
        conditions: [{
          field: match[2] === 'created' ? 'CreatedDate' : 'LastModifiedDate',
          operator: '>=',
          value: this.parseTimeRange(match[3])
        }]
      })
    );

    // Pattern: "top [number] [object] by [field]"
    patterns.set(
      /top\s+(\d+)\s+(\w+)s?\s+by\s+(\w+)/i,
      (match) => ({
        object: this.normalizeObjectName(match[2]),
        fields: ['Id', 'Name', match[3]],
        soql: `SELECT Id, Name, ${match[3]} FROM ${this.normalizeObjectName(match[2])} ORDER BY ${match[3]} DESC LIMIT ${match[1]}`
      })
    );

    // Pattern: "[object] with amount/revenue > [number]"
    patterns.set(
      /(\w+)s?\s+with\s+(amount|revenue|value)\s*([><=]+)\s*\$?(\d+(?:k|m|b)?)/i,
      (match) => {
        const value = this.parseNumericValue(match[4]);
        const fieldMap: Record<string, string> = {
          'amount': 'Amount',
          'revenue': 'AnnualRevenue',
          'value': 'Amount'
        };
        
        return {
          object: this.normalizeObjectName(match[1]),
          conditions: [{
            field: fieldMap[match[2].toLowerCase()] || 'Amount',
            operator: match[3],
            value: value
          }]
        };
      }
    );

    // Pattern: "my [object]" (owned by current user)
    patterns.set(
      /my\s+(\w+)s?/i,
      (match) => ({
        object: this.normalizeObjectName(match[1]),
        conditions: [{
          field: 'OwnerId',
          operator: '=',
          value: 'USER_ID' // Would be replaced with actual user ID
        }]
      })
    );

    return patterns;
  }

  /**
   * Keyword-based interpretation fallback
   */
  private keywordBasedInterpretation(query: string): InterpretedQuery {
    const words = query.split(/\s+/);
    let object = 'Account'; // Default object
    const conditions: QueryCondition[] = [];
    const fields: string[] = ['Id', 'Name'];

    // Detect object type
    const objectKeywords = ['account', 'contact', 'opportunity', 'lead', 'case'];
    for (const word of words) {
      const normalized = word.toLowerCase().replace(/s$/, '');
      if (objectKeywords.includes(normalized)) {
        object = this.normalizeObjectName(normalized);
        break;
      }
    }

    // Detect common conditions
    if (query.includes('open') && object === 'Opportunity') {
      conditions.push({
        field: 'IsClosed',
        operator: '=',
        value: false
      });
    }

    if (query.includes('won') && object === 'Opportunity') {
      conditions.push({
        field: 'IsWon',
        operator: '=',
        value: true
      });
    }

    if (query.includes('high') && (query.includes('priority') || query.includes('value'))) {
      if (object === 'Case') {
        conditions.push({
          field: 'Priority',
          operator: '=',
          value: 'High'
        });
      } else if (object === 'Opportunity') {
        conditions.push({
          field: 'Amount',
          operator: '>',
          value: 100000
        });
      }
    }

    // Build SOQL
    let soql = `SELECT ${fields.join(', ')} FROM ${object}`;
    if (conditions.length > 0) {
      const whereClause = conditions
        .map(c => `${c.field} ${c.operator} ${this.formatValue(c.value)}`)
        .join(' AND ');
      soql += ` WHERE ${whereClause}`;
    }

    return {
      soql,
      object,
      fields,
      conditions,
      confidence: 0.7 // Lower confidence for keyword-based interpretation
    };
  }

  /**
   * Build complete interpreted query
   */
  private buildInterpretedQuery(partial: Partial<InterpretedQuery>): InterpretedQuery {
    const object = partial.object || 'Account';
    const fields = partial.fields || this.getDefaultFields(object);
    const conditions = partial.conditions || [];

    // Build SOQL if not provided
    let soql = partial.soql;
    if (!soql) {
      soql = `SELECT ${fields.join(', ')} FROM ${object}`;
      if (conditions.length > 0) {
        const whereClause = conditions
          .map(c => `${c.field} ${c.operator} ${this.formatValue(c.value)}`)
          .join(` ${c.logic || 'AND'} `);
        soql += ` WHERE ${whereClause}`;
      }
    }

    return {
      soql,
      object,
      fields,
      conditions,
      confidence: partial.confidence || 0.9
    };
  }

  /**
   * Generate execution plan
   */
  private generateExecutionPlan(interpreted: InterpretedQuery): ExecutionPlan {
    const steps: string[] = [];
    const optimizations: string[] = [];
    let estimatedTime = 100; // Base time in ms

    // Analysis steps
    steps.push(`1. Parse natural language query`);
    steps.push(`2. Identify object type: ${interpreted.object}`);
    
    if (interpreted.conditions.length > 0) {
      steps.push(`3. Apply ${interpreted.conditions.length} filter condition(s)`);
      estimatedTime += interpreted.conditions.length * 50;
    }

    steps.push(`4. Select fields: ${interpreted.fields.join(', ')}`);
    steps.push(`5. Execute SOQL: ${interpreted.soql}`);

    // Optimization analysis
    if (interpreted.conditions.some(c => c.field.includes('Index'))) {
      optimizations.push('Using indexed fields for faster query');
      estimatedTime *= 0.5;
    }

    if (interpreted.fields.length < 5) {
      optimizations.push('Selective field projection reduces data transfer');
      estimatedTime *= 0.8;
    }

    return {
      steps,
      estimatedTime: Math.round(estimatedTime),
      optimizations
    };
  }

  /**
   * Generate query suggestions
   */
  private generateSuggestions(request: NLQueryRequest): string[] {
    const suggestions: string[] = [];
    const query = request.query.toLowerCase();

    // Context-based suggestions
    if (query.includes('account')) {
      suggestions.push('Show me accounts with open opportunities');
      suggestions.push('Get accounts created this month');
      suggestions.push('Find high-value accounts');
    }

    if (query.includes('opportunity')) {
      suggestions.push('Show opportunities closing this month');
      suggestions.push('Get won opportunities this quarter');
      suggestions.push('Find opportunities by stage');
    }

    if (query.includes('contact')) {
      suggestions.push('Show contacts by account');
      suggestions.push('Get contacts with email bounced');
      suggestions.push('Find decision maker contacts');
    }

    // Add refinement suggestions
    if (!query.includes('limit')) {
      suggestions.push(`${request.query} limit 10`);
    }

    if (!query.includes('order by')) {
      suggestions.push(`${request.query} ordered by created date`);
    }

    return suggestions.slice(0, 5); // Return top 5 suggestions
  }

  /**
   * Helper methods
   */
  private normalizeObjectName(name: string): string {
    const objectMap: Record<string, string> = {
      'account': 'Account',
      'contact': 'Contact',
      'opportunity': 'Opportunity',
      'lead': 'Lead',
      'case': 'Case',
      'campaign': 'Campaign',
      'task': 'Task',
      'event': 'Event'
    };

    return objectMap[name.toLowerCase()] || name;
  }

  private getDefaultFields(object: string): string[] {
    const fieldMap: Record<string, string[]> = {
      'Account': ['Id', 'Name', 'Type', 'Industry', 'AnnualRevenue'],
      'Contact': ['Id', 'Name', 'Email', 'Phone', 'Title'],
      'Opportunity': ['Id', 'Name', 'Amount', 'CloseDate', 'StageName'],
      'Lead': ['Id', 'Name', 'Company', 'Email', 'Status'],
      'Case': ['Id', 'CaseNumber', 'Subject', 'Status', 'Priority']
    };

    return fieldMap[object] || ['Id', 'Name'];
  }

  private parseConditions(conditionString: string): QueryCondition[] {
    // Simple condition parser - would be more sophisticated in production
    const conditions: QueryCondition[] = [];
    const parts = conditionString.split(/\s+and\s+/i);

    for (const part of parts) {
      const match = part.match(/(\w+)\s*([><=]+)\s*['"]?([^'"]+)['"]?/);
      if (match) {
        conditions.push({
          field: match[1],
          operator: match[2],
          value: match[3]
        });
      }
    }

    return conditions;
  }

  private parseTimeRange(range: string): string {
    const now = new Date();
    const ranges: Record<string, () => string> = {
      'today': () => new Date().toISOString().split('T')[0],
      'yesterday': () => {
        const date = new Date(now);
        date.setDate(date.getDate() - 1);
        return date.toISOString().split('T')[0];
      },
      'this week': () => {
        const date = new Date(now);
        date.setDate(date.getDate() - date.getDay());
        return date.toISOString().split('T')[0];
      },
      'this month': () => {
        return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      },
      'last month': () => {
        return new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0];
      }
    };

    return ranges[range]?.() || range;
  }

  private parseNumericValue(value: string): number {
    const multipliers: Record<string, number> = {
      'k': 1000,
      'm': 1000000,
      'b': 1000000000
    };

    const match = value.match(/(\d+(?:\.\d+)?)\s*([kmb])?/i);
    if (match) {
      const num = parseFloat(match[1]);
      const multiplier = multipliers[match[2]?.toLowerCase()] || 1;
      return num * multiplier;
    }

    return parseFloat(value) || 0;
  }

  private formatValue(value: any): string {
    if (typeof value === 'string') {
      return `'${value}'`;
    } else if (typeof value === 'boolean') {
      return value.toString();
    } else if (value instanceof Date) {
      return value.toISOString();
    }
    return value.toString();
  }
}