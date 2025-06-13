/**
 * Intelligent Caching Service with Predictive Capabilities
 */

import NodeCache from 'node-cache';
import { logger } from '../utils/logger.js';
import { CacheEntry, CacheStats } from '../types/api.js';

export class CacheService {
  private cache: NodeCache;
  private stats: CacheStats;
  private accessPatterns: Map<string, number[]>;
  private predictiveCache: Map<string, any>;

  constructor(options?: { stdTTL?: number; checkperiod?: number }) {
    this.cache = new NodeCache({
      stdTTL: options?.stdTTL || 300, // 5 minutes default
      checkperiod: options?.checkperiod || 60,
      useClones: false // Better performance
    });

    this.stats = {
      hits: 0,
      misses: 0,
      predictedHits: 0,
      size: 0,
      evictions: 0
    };

    this.accessPatterns = new Map();
    this.predictiveCache = new Map();

    // Listen to cache events
    this.cache.on('set', (key) => {
      this.stats.size = this.cache.keys().length;
      logger.debug(`Cache set: ${key}`);
    });

    this.cache.on('del', (key) => {
      this.stats.size = this.cache.keys().length;
      this.stats.evictions++;
      logger.debug(`Cache evicted: ${key}`);
    });
  }

  /**
   * Get value from cache
   */
  async get<T>(key: string): Promise<T | undefined> {
    try {
      // Track access pattern
      this.trackAccess(key);

      // Check predictive cache first
      if (this.predictiveCache.has(key)) {
        const predicted = this.predictiveCache.get(key);
        this.predictiveCache.delete(key);
        this.stats.predictedHits++;
        this.stats.hits++;
        logger.debug(`Predictive cache hit: ${key}`);
        return predicted;
      }

      const value = this.cache.get<T>(key);
      
      if (value !== undefined) {
        this.stats.hits++;
        
        // Predict next likely queries
        this.predictNextQueries(key);
        
        return value;
      }

      this.stats.misses++;
      return undefined;
    } catch (error) {
      logger.error('Cache get error', error);
      return undefined;
    }
  }

  /**
   * Set value in cache
   */
  async set<T>(key: string, value: T, ttl?: number): Promise<boolean> {
    try {
      return this.cache.set(key, value, ttl || 300);
    } catch (error) {
      logger.error('Cache set error', error);
      return false;
    }
  }

  /**
   * Delete from cache
   */
  async del(key: string): Promise<number> {
    try {
      return this.cache.del(key);
    } catch (error) {
      logger.error('Cache delete error', error);
      return 0;
    }
  }

  /**
   * Invalidate cache entries matching pattern
   */
  async invalidatePattern(pattern: string): Promise<number> {
    try {
      const regex = new RegExp(pattern.replace('*', '.*'));
      const keys = this.cache.keys();
      const toDelete = keys.filter(key => regex.test(key));
      
      if (toDelete.length > 0) {
        return this.cache.del(toDelete);
      }
      
      return 0;
    } catch (error) {
      logger.error('Cache invalidate pattern error', error);
      return 0;
    }
  }

  /**
   * Clear all cache
   */
  async clear(): Promise<void> {
    this.cache.flushAll();
    this.predictiveCache.clear();
    this.accessPatterns.clear();
    this.resetStats();
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    return {
      ...this.stats,
      size: this.cache.keys().length
    };
  }

  /**
   * Track access patterns for predictive caching
   */
  private trackAccess(key: string): void {
    const now = Date.now();
    
    if (!this.accessPatterns.has(key)) {
      this.accessPatterns.set(key, []);
    }
    
    const patterns = this.accessPatterns.get(key)!;
    patterns.push(now);
    
    // Keep only recent accesses (last hour)
    const oneHourAgo = now - 3600000;
    const recentPatterns = patterns.filter(time => time > oneHourAgo);
    this.accessPatterns.set(key, recentPatterns);
  }

  /**
   * Predict and pre-fetch likely next queries
   */
  private predictNextQueries(currentKey: string): void {
    // Simple prediction based on common patterns
    const predictions = this.generatePredictions(currentKey);
    
    predictions.forEach(prediction => {
      if (!this.cache.has(prediction.key) && !this.predictiveCache.has(prediction.key)) {
        // In a real implementation, this would trigger a background fetch
        logger.debug(`Predicted next query: ${prediction.key}`);
      }
    });
  }

  /**
   * Generate predictions based on patterns
   */
  private generatePredictions(key: string): Array<{ key: string; probability: number }> {
    const predictions: Array<{ key: string; probability: number }> = [];
    
    // Pattern 1: If querying an Account, likely to query related Contacts
    if (key.startsWith('Account:')) {
      const accountId = key.split(':')[1];
      predictions.push({
        key: `query:SELECT * FROM Contact WHERE AccountId = '${accountId}'`,
        probability: 0.8
      });
    }
    
    // Pattern 2: If querying Opportunities, likely to query Account details
    if (key.includes('Opportunity')) {
      predictions.push({
        key: key.replace('Opportunity', 'Account'),
        probability: 0.7
      });
    }
    
    // Pattern 3: Sequential ID patterns
    const idMatch = key.match(/([a-zA-Z0-9]{15,18})$/);
    if (idMatch) {
      const id = idMatch[1];
      const objectType = key.split(':')[0];
      
      // Predict related object queries
      predictions.push({
        key: `${objectType}:related:${id}`,
        probability: 0.6
      });
    }
    
    return predictions.filter(p => p.probability > 0.5);
  }

  /**
   * Pre-warm cache with frequently accessed data
   */
  async warmUp(entries: Array<{ key: string; value: any; ttl?: number }>): Promise<void> {
    logger.info(`Warming up cache with ${entries.length} entries`);
    
    for (const entry of entries) {
      await this.set(entry.key, entry.value, entry.ttl);
    }
  }

  /**
   * Get cache entry details
   */
  async getEntry(key: string): Promise<CacheEntry | undefined> {
    const value = this.cache.get(key);
    if (!value) return undefined;

    const ttl = this.cache.getTtl(key);
    const patterns = this.accessPatterns.get(key) || [];
    
    return {
      key,
      value,
      timestamp: Date.now(),
      ttl: ttl || 0,
      hits: patterns.length,
      predicted: this.predictiveCache.has(key)
    };
  }

  /**
   * Reset statistics
   */
  private resetStats(): void {
    this.stats = {
      hits: 0,
      misses: 0,
      predictedHits: 0,
      size: 0,
      evictions: 0
    };
  }
}