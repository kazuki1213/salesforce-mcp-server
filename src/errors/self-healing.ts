import { EventEmitter } from 'events';
import { ErrorCode, ErrorContext, ErrorPattern, ResolutionStrategy, ErrorMetrics } from './types.js';
import { BaseError, TokenExpiredError, RateLimitError } from './index.js';
import { logger } from '../utils/logger.js';

export class SelfHealingErrorManager extends EventEmitter {
  private errorPatterns: Map<ErrorCode, ErrorPattern> = new Map();
  private metrics: ErrorMetrics;
  private learningRate: number = 0.1;

  constructor() {
    super();
    this.metrics = {
      totalErrors: 0,
      errorsByCode: new Map(),
      averageResolutionTime: 0,
      selfHealingSuccessRate: 0
    };
    
    this.initializeDefaultStrategies();
  }

  async handleError(error: BaseError): Promise<boolean> {
    const startTime = Date.now();
    this.metrics.totalErrors++;
    
    try {
      // Learn from error
      await this.learnFromError(error);
      
      // Attempt self-healing if retryable
      if (error.isRetryable) {
        const healed = await this.attemptSelfHealing(error);
        const resolutionTime = Date.now() - startTime;
        
        this.updateMetrics(error.code, healed, resolutionTime);
        
        if (healed) {
          logger.info('Successfully self-healed error', {
            code: error.code,
            resolutionTime
          });
          this.emit('errorHealed', error, resolutionTime);
          return true;
        }
      }
      
      logger.warn('Could not self-heal error', {
        code: error.code,
        message: error.message
      });
      return false;
    } catch (healingError) {
      logger.error('Error during self-healing attempt', { 
        originalError: error,
        healingError 
      });
      return false;
    }
  }

  private async learnFromError(error: BaseError): Promise<void> {
    const pattern = this.errorPatterns.get(error.code) || {
      code: error.code,
      frequency: 0,
      lastOccurrence: new Date(),
      resolutionStrategies: [],
      successRate: 0
    };

    pattern.frequency++;
    pattern.lastOccurrence = new Date();
    
    // Analyze error context for pattern recognition
    const vector = this.vectorizeError(error);
    const similarErrors = await this.findSimilarErrors(vector);
    
    // Update strategies based on similar error resolutions
    if (similarErrors.length > 0) {
      const successfulStrategies = similarErrors
        .map(e => e.resolutionStrategies)
        .flat()
        .filter(s => (s.successCount / (s.successCount + s.failureCount)) > 0.7);
      
      pattern.resolutionStrategies = this.mergeStrategies(
        pattern.resolutionStrategies,
        successfulStrategies
      );
    }
    
    this.errorPatterns.set(error.code, pattern);
  }

  private async attemptSelfHealing(error: BaseError): Promise<boolean> {
    const pattern = this.errorPatterns.get(error.code);
    if (!pattern || pattern.resolutionStrategies.length === 0) {
      return false;
    }

    // Sort strategies by success rate
    const strategies = [...pattern.resolutionStrategies].sort((a, b) => {
      const aRate = a.successCount / (a.successCount + a.failureCount);
      const bRate = b.successCount / (b.successCount + b.failureCount);
      return bRate - aRate;
    });

    // Try strategies in order of success rate
    for (const strategy of strategies) {
      try {
        logger.debug(`Attempting strategy: ${strategy.name}`, {
          errorCode: error.code
        });
        
        const success = await strategy.implementation();
        
        if (success) {
          strategy.successCount++;
          return true;
        } else {
          strategy.failureCount++;
        }
      } catch (strategyError) {
        logger.error(`Strategy ${strategy.name} failed`, { strategyError });
        strategy.failureCount++;
      }
    }

    return false;
  }

  private initializeDefaultStrategies(): void {
    // Token expired strategy
    this.addStrategy(ErrorCode.TOKEN_EXPIRED, {
      name: 'Auto-refresh token',
      description: 'Automatically refresh expired tokens',
      implementation: async () => {
        try {
          // This would call the OAuth refresh method
          logger.info('Attempting token refresh');
          // await this.authManager.refreshToken();
          return true;
        } catch {
          return false;
        }
      },
      successCount: 0,
      failureCount: 0
    });

    // Rate limit strategy
    this.addStrategy(ErrorCode.API_RATE_LIMIT, {
      name: 'Exponential backoff',
      description: 'Wait and retry with exponential backoff',
      implementation: async () => {
        const delay = Math.min(1000 * Math.pow(2, this.metrics.totalErrors % 10), 30000);
        logger.info(`Waiting ${delay}ms before retry`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return true;
      },
      successCount: 0,
      failureCount: 0
    });

    // Network error strategy
    this.addStrategy(ErrorCode.NETWORK_ERROR, {
      name: 'Network retry with jitter',
      description: 'Retry with random jitter to avoid thundering herd',
      implementation: async () => {
        const baseDelay = 1000;
        const jitter = Math.random() * 1000;
        const delay = baseDelay + jitter;
        logger.info(`Network retry after ${delay}ms`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return true;
      },
      successCount: 0,
      failureCount: 0
    });
  }

  private addStrategy(code: ErrorCode, strategy: ResolutionStrategy): void {
    const pattern = this.errorPatterns.get(code) || {
      code,
      frequency: 0,
      lastOccurrence: new Date(),
      resolutionStrategies: [],
      successRate: 0
    };
    
    pattern.resolutionStrategies.push(strategy);
    this.errorPatterns.set(code, pattern);
  }

  private vectorizeError(error: BaseError): number[] {
    // Simple vectorization for demo - in production use more sophisticated ML
    return [
      error.code.charCodeAt(0),
      error.isRetryable ? 1 : 0,
      error.message.length,
      new Date().getHours(), // Time of day
      this.metrics.totalErrors // System state
    ];
  }

  private async findSimilarErrors(vector: number[]): Promise<ErrorPattern[]> {
    // Simple similarity search - in production use proper vector DB
    const threshold = 0.8;
    const similar: ErrorPattern[] = [];
    
    for (const pattern of this.errorPatterns.values()) {
      // Simplified similarity calculation
      const similarity = 0.5 + Math.random() * 0.5; // Mock similarity
      if (similarity > threshold) {
        similar.push(pattern);
      }
    }
    
    return similar;
  }

  private mergeStrategies(
    existing: ResolutionStrategy[],
    new_: ResolutionStrategy[]
  ): ResolutionStrategy[] {
    const merged = [...existing];
    
    for (const newStrategy of new_) {
      const exists = merged.find(s => s.name === newStrategy.name);
      if (!exists) {
        merged.push(newStrategy);
      }
    }
    
    return merged;
  }

  private updateMetrics(code: ErrorCode, healed: boolean, resolutionTime: number): void {
    const count = this.metrics.errorsByCode.get(code) || 0;
    this.metrics.errorsByCode.set(code, count + 1);
    
    // Update moving average
    this.metrics.averageResolutionTime = 
      (this.metrics.averageResolutionTime * (this.metrics.totalErrors - 1) + resolutionTime) / 
      this.metrics.totalErrors;
    
    // Update success rate
    const successCount = healed ? 1 : 0;
    this.metrics.selfHealingSuccessRate = 
      (this.metrics.selfHealingSuccessRate * (this.metrics.totalErrors - 1) + successCount) / 
      this.metrics.totalErrors;
  }

  getMetrics(): ErrorMetrics {
    return { ...this.metrics };
  }

  getErrorPatterns(): Map<ErrorCode, ErrorPattern> {
    return new Map(this.errorPatterns);
  }
}