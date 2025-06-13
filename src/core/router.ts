import { z } from 'zod';
import { MCPHandler, ToolHandler } from './mcp-handler.js';
import { SalesforceOAuth } from '../auth/oauth.js';
import { ZeroKnowledgeAuthBridge } from '../auth/zero-knowledge.js';
import { logger } from '../utils/logger.js';

export class MessageRouter {
  private mcpHandler: MCPHandler;
  private authManager: SalesforceOAuth;
  private zkBridge: ZeroKnowledgeAuthBridge;

  constructor() {
    this.mcpHandler = new MCPHandler();
    this.authManager = new SalesforceOAuth();
    this.zkBridge = new ZeroKnowledgeAuthBridge();
    
    this.registerDefaultTools();
  }

  private registerDefaultTools(): void {
    // Authentication tool
    this.mcpHandler.registerTool({
      name: 'salesforce_auth',
      description: 'Authenticate with Salesforce using username/password or JWT',
      inputSchema: z.object({
        method: z.enum(['password', 'jwt']),
        credentials: z.object({
          username: z.string(),
          password: z.string().optional(),
          securityToken: z.string().optional(),
          privateKey: z.string().optional(),
          clientId: z.string().optional()
        })
      }),
      execute: async (params) => {
        if (params.method === 'password') {
          return await this.authManager.authenticateWithPassword({
            username: params.credentials.username,
            password: params.credentials.password!,
            securityToken: params.credentials.securityToken,
            clientId: '',
            clientSecret: ''
          });
        } else {
          return await this.authManager.authenticateWithJWT(
            params.credentials.privateKey!,
            params.credentials.clientId!,
            params.credentials.username
          );
        }
      }
    });

    // Query tool
    this.mcpHandler.registerTool({
      name: 'salesforce_query',
      description: 'Execute SOQL query on Salesforce',
      inputSchema: z.object({
        query: z.string(),
        allRecords: z.boolean().optional()
      }),
      execute: async (params) => {
        const conn = this.authManager.getConnection();
        
        if (params.allRecords) {
          return await conn.queryMore(params.query);
        } else {
          return await conn.query(params.query);
        }
      }
    });

    // Create record tool
    this.mcpHandler.registerTool({
      name: 'salesforce_create',
      description: 'Create a new record in Salesforce',
      inputSchema: z.object({
        objectType: z.string(),
        fields: z.record(z.any())
      }),
      execute: async (params) => {
        const conn = this.authManager.getConnection();
        return await conn.sobject(params.objectType).create(params.fields);
      }
    });

    // Update record tool
    this.mcpHandler.registerTool({
      name: 'salesforce_update',
      description: 'Update an existing record in Salesforce',
      inputSchema: z.object({
        objectType: z.string(),
        id: z.string(),
        fields: z.record(z.any())
      }),
      execute: async (params) => {
        const conn = this.authManager.getConnection();
        return await conn.sobject(params.objectType).update({
          Id: params.id,
          ...params.fields
        });
      }
    });

    // Delete record tool
    this.mcpHandler.registerTool({
      name: 'salesforce_delete',
      description: 'Delete a record from Salesforce',
      inputSchema: z.object({
        objectType: z.string(),
        id: z.string()
      }),
      execute: async (params) => {
        const conn = this.authManager.getConnection();
        return await conn.sobject(params.objectType).destroy(params.id);
      }
    });

    // Describe object tool
    this.mcpHandler.registerTool({
      name: 'salesforce_describe',
      description: 'Get metadata about a Salesforce object',
      inputSchema: z.object({
        objectType: z.string()
      }),
      execute: async (params) => {
        const conn = this.authManager.getConnection();
        return await conn.sobject(params.objectType).describe();
      }
    });

    // Zero-knowledge auth tool
    this.mcpHandler.registerTool({
      name: 'zk_auth_shard',
      description: 'Shard credentials using zero-knowledge authentication',
      inputSchema: z.object({
        credentials: z.object({
          username: z.string(),
          password: z.string(),
          clientId: z.string(),
          clientSecret: z.string(),
          securityToken: z.string().optional()
        })
      }),
      execute: async (params) => {
        const shards = await this.zkBridge.shardCredentials(params.credentials);
        return {
          message: 'Credentials sharded successfully',
          totalShards: shards.length,
          threshold: 3
        };
      }
    });

    logger.info('Default tools registered', {
      tools: Array.from(this.mcpHandler['tools'].keys())
    });
  }

  registerCustomTool(tool: ToolHandler): void {
    this.mcpHandler.registerTool(tool);
  }

  async start(): Promise<void> {
    await this.mcpHandler.start();
  }
}