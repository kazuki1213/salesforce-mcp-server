import { Connection } from 'jsforce';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { SalesforceCredentials, SalesforceTokens, AuthConfig } from './types.js';
import { AuthenticationError, TokenRefreshError } from '../errors/index.js';
import { logger } from '../utils/logger.js';

const DEFAULT_AUTH_CONFIG: AuthConfig = {
  loginUrl: 'https://login.salesforce.com',
  apiVersion: '59.0',
  maxRetries: 3,
  retryDelay: 1000
};

export class SalesforceOAuth {
  private config: AuthConfig;
  private connection?: Connection;
  private tokens?: SalesforceTokens;

  constructor(config: Partial<AuthConfig> = {}) {
    this.config = { ...DEFAULT_AUTH_CONFIG, ...config };
  }

  async authenticateWithPassword(credentials: SalesforceCredentials): Promise<SalesforceTokens> {
    try {
      const conn = new Connection({
        loginUrl: credentials.loginUrl || this.config.loginUrl,
        version: this.config.apiVersion
      });

      const password = credentials.securityToken 
        ? `${credentials.password}${credentials.securityToken}`
        : credentials.password;

      await conn.login(credentials.username, password);

      this.connection = conn;
      this.tokens = {
        accessToken: conn.accessToken,
        instanceUrl: conn.instanceUrl,
        id: conn.userInfo?.id || '',
        issuedAt: new Date().toISOString(),
        signature: this.generateSignature(conn.accessToken)
      };

      logger.info('Successfully authenticated with Salesforce', {
        instanceUrl: conn.instanceUrl,
        userId: conn.userInfo?.id
      });

      return this.tokens;
    } catch (error) {
      logger.error('Authentication failed', { error });
      throw new AuthenticationError('Failed to authenticate with Salesforce', error);
    }
  }

  async authenticateWithJWT(privateKey: string, clientId: string, username: string): Promise<SalesforceTokens> {
    try {
      const jwtPayload = {
        iss: clientId,
        sub: username,
        aud: this.config.loginUrl,
        exp: Math.floor(Date.now() / 1000) + 300 // 5 minutes
      };

      const jwtToken = jwt.sign(jwtPayload, privateKey, { algorithm: 'RS256' });

      const conn = new Connection({
        oauth2: {
          loginUrl: this.config.loginUrl,
          clientId: clientId,
          privateKey: privateKey
        },
        version: this.config.apiVersion
      });

      await conn.authorize({ jwt: jwtToken });

      this.connection = conn;
      this.tokens = {
        accessToken: conn.accessToken,
        refreshToken: conn.refreshToken,
        instanceUrl: conn.instanceUrl,
        id: conn.userInfo?.id || '',
        issuedAt: new Date().toISOString(),
        signature: this.generateSignature(conn.accessToken)
      };

      logger.info('Successfully authenticated with JWT', {
        instanceUrl: conn.instanceUrl,
        userId: conn.userInfo?.id
      });

      return this.tokens;
    } catch (error) {
      logger.error('JWT authentication failed', { error });
      throw new AuthenticationError('Failed to authenticate with JWT', error);
    }
  }

  async refreshToken(): Promise<SalesforceTokens> {
    if (!this.connection || !this.tokens?.refreshToken) {
      throw new TokenRefreshError('No refresh token available');
    }

    try {
      await this.connection.oauth2.refreshToken(this.tokens.refreshToken);
      
      this.tokens = {
        ...this.tokens,
        accessToken: this.connection.accessToken,
        issuedAt: new Date().toISOString(),
        signature: this.generateSignature(this.connection.accessToken)
      };

      logger.info('Successfully refreshed token');
      return this.tokens;
    } catch (error) {
      logger.error('Token refresh failed', { error });
      throw new TokenRefreshError('Failed to refresh token', error);
    }
  }

  private generateSignature(token: string): string {
    return jwt.sign({ token }, process.env.MCP_SECRET_KEY || 'default-secret', {
      algorithm: 'HS256',
      expiresIn: '1h'
    });
  }

  getConnection(): Connection {
    if (!this.connection) {
      throw new AuthenticationError('Not authenticated');
    }
    return this.connection;
  }

  getTokens(): SalesforceTokens {
    if (!this.tokens) {
      throw new AuthenticationError('No tokens available');
    }
    return this.tokens;
  }

  isAuthenticated(): boolean {
    return !!this.connection && !!this.tokens;
  }
}