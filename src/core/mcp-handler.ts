import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { 
  CallToolRequestSchema, 
  ListToolsRequestSchema,
  McpError,
  ErrorCode as McpErrorCode
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { logger } from '../utils/logger.js';
import { SelfHealingErrorManager } from '../errors/self-healing.js';
import { BaseError } from '../errors/index.js';

export interface ToolHandler {
  name: string;
  description: string;
  inputSchema: z.ZodType<any>;
  execute: (params: any) => Promise<any>;
}

export class MCPHandler {
  private server: Server;
  private tools: Map<string, ToolHandler> = new Map();
  private errorManager: SelfHealingErrorManager;

  constructor() {
    this.server = new Server(
      {
        name: 'salesforce-mcp-server',
        version: '1.0.0'
      },
      {
        capabilities: {
          tools: {}
        }
      }
    );
    
    this.errorManager = new SelfHealingErrorManager();
    this.setupHandlers();
  }

  private setupHandlers(): void {
    // List tools handler
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      const tools = Array.from(this.tools.values()).map(tool => ({
        name: tool.name,
        description: tool.description,
        inputSchema: this.zodToJsonSchema(tool.inputSchema)
      }));

      return { tools };
    });

    // Call tool handler
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      
      try {
        const tool = this.tools.get(name);
        if (!tool) {
          throw new McpError(
            McpErrorCode.MethodNotFound,
            `Tool ${name} not found`
          );
        }

        // Validate input
        const validatedArgs = tool.inputSchema.parse(args);
        
        // Execute tool with error handling
        const result = await this.executeWithErrorHandling(
          () => tool.execute(validatedArgs),
          name
        );

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2)
            }
          ]
        };
      } catch (error) {
        logger.error('Tool execution failed', { tool: name, error });
        
        if (error instanceof z.ZodError) {
          throw new McpError(
            McpErrorCode.InvalidParams,
            `Invalid parameters: ${error.message}`
          );
        }
        
        throw new McpError(
          McpErrorCode.InternalError,
          error instanceof Error ? error.message : 'Unknown error'
        );
      }
    });
  }

  private async executeWithErrorHandling<T>(
    fn: () => Promise<T>,
    context: string
  ): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (error instanceof BaseError) {
        // Attempt self-healing
        const healed = await this.errorManager.handleError(error);
        
        if (healed) {
          // Retry after healing
          logger.info('Retrying after self-healing', { context });
          return await fn();
        }
      }
      
      throw error;
    }
  }

  registerTool(handler: ToolHandler): void {
    this.tools.set(handler.name, handler);
    logger.info('Registered tool', { name: handler.name });
  }

  private zodToJsonSchema(schema: z.ZodType<any>): any {
    // Simplified Zod to JSON Schema conversion
    // In production, use a proper library like zod-to-json-schema
    if (schema instanceof z.ZodObject) {
      const shape = schema.shape;
      const properties: any = {};
      const required: string[] = [];

      for (const [key, value] of Object.entries(shape)) {
        properties[key] = this.zodToJsonSchema(value as z.ZodType<any>);
        if (!value.isOptional()) {
          required.push(key);
        }
      }

      return {
        type: 'object',
        properties,
        required: required.length > 0 ? required : undefined
      };
    }

    if (schema instanceof z.ZodString) {
      return { type: 'string' };
    }

    if (schema instanceof z.ZodNumber) {
      return { type: 'number' };
    }

    if (schema instanceof z.ZodBoolean) {
      return { type: 'boolean' };
    }

    if (schema instanceof z.ZodArray) {
      return {
        type: 'array',
        items: this.zodToJsonSchema(schema.element)
      };
    }

    // Default fallback
    return { type: 'any' };
  }

  async start(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    
    logger.info('MCP Server started');
    
    // Graceful shutdown
    process.on('SIGINT', async () => {
      logger.info('Shutting down MCP Server');
      await this.server.close();
      process.exit(0);
    });
  }

  getErrorMetrics() {
    return this.errorManager.getMetrics();
  }
}