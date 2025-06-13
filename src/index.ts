#!/usr/bin/env node
/**
 * Salesforce MCP Server
 * Main entry point for the Model Context Protocol server
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import dotenv from 'dotenv';
import jsforce from 'jsforce';

// Load environment variables
dotenv.config();

let sfConnection: jsforce.Connection | null = null;

// Initialize Salesforce connection
async function initializeSalesforce(): Promise<void> {
  const instanceUrl = process.env.SF_INSTANCE_URL || 'https://login.salesforce.com';
  const username = process.env.SF_USERNAME;
  const password = process.env.SF_PASSWORD;
  const token = process.env.SF_TOKEN || '';

  if (!username || !password) {
    throw new Error('Missing Salesforce credentials. Please set SF_USERNAME and SF_PASSWORD in .env file.');
  }

  sfConnection = new jsforce.Connection({
    loginUrl: instanceUrl,
    version: process.env.SF_API_VERSION || '58.0'
  });

  await sfConnection.login(username, password + token);
}

// Main server implementation
async function main() {
  // Try to initialize Salesforce connection
  try {
    await initializeSalesforce();
    process.stderr.write('Successfully connected to Salesforce\n');
  } catch (error: any) {
    process.stderr.write(`Warning: ${error.message}\n`);
    process.stderr.write('Server will start but tools will return connection errors\n');
  }

  // Create MCP server
  const server = new Server(
    {
      name: 'salesforce-mcp',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // Define available tools
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: 'listAccounts',
        description: 'List Salesforce Accounts',
        inputSchema: {
          type: 'object',
          properties: {
            limit: { 
              type: 'number', 
              description: 'Maximum number of accounts to return (default: 10, max: 200)',
              default: 10,
              minimum: 1,
              maximum: 200
            }
          }
        }
      },
      {
        name: 'getAccount',
        description: 'Get Salesforce Account by ID',
        inputSchema: {
          type: 'object',
          properties: {
            id: { 
              type: 'string', 
              description: 'Salesforce Account ID (15 or 18 characters)',
              pattern: '^[a-zA-Z0-9]{15,18}$'
            }
          },
          required: ['id']
        }
      },
      {
        name: 'querySOQL',
        description: 'Execute a SOQL query',
        inputSchema: {
          type: 'object',
          properties: {
            query: { 
              type: 'string', 
              description: 'SOQL query (e.g., "SELECT Id, Name FROM Account LIMIT 10")'
            }
          },
          required: ['query']
        }
      }
    ]
  }));

  // Handle tool execution
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    // Check if connected to Salesforce
    if (!sfConnection) {
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            error: 'Not connected to Salesforce',
            message: 'Please check your credentials in the .env file',
            details: {
              hasUsername: !!process.env.SF_USERNAME,
              hasPassword: !!process.env.SF_PASSWORD,
              instanceUrl: process.env.SF_INSTANCE_URL || 'Using default'
            }
          }, null, 2)
        }]
      };
    }

    try {
      switch (name) {
        case 'listAccounts': {
          const limit = Math.min(args?.limit || 10, 200);
          const result = await sfConnection.query(
            `SELECT Id, Name, Type, Industry, AnnualRevenue, NumberOfEmployees 
             FROM Account 
             ORDER BY CreatedDate DESC 
             LIMIT ${limit}`
          );
          
          return {
            content: [{
              type: 'text',
              text: JSON.stringify({
                totalSize: result.totalSize,
                records: result.records
              }, null, 2)
            }]
          };
        }

        case 'getAccount': {
          if (!args?.id) {
            return {
              content: [{
                type: 'text',
                text: JSON.stringify({
                  error: 'Missing required parameter: id'
                }, null, 2)
              }]
            };
          }

          const account = await sfConnection.sobject('Account').retrieve(args.id);
          
          if (!account || !account.Id) {
            return {
              content: [{
                type: 'text',
                text: JSON.stringify({
                  error: 'Account not found',
                  id: args.id
                }, null, 2)
              }]
            };
          }
          
          return {
            content: [{
              type: 'text',
              text: JSON.stringify(account, null, 2)
            }]
          };
        }

        case 'querySOQL': {
          if (!args?.query) {
            return {
              content: [{
                type: 'text',
                text: JSON.stringify({
                  error: 'Missing required parameter: query'
                }, null, 2)
              }]
            };
          }

          const result = await sfConnection.query(args.query);
          
          return {
            content: [{
              type: 'text',
              text: JSON.stringify({
                query: args.query,
                totalSize: result.totalSize,
                records: result.records
              }, null, 2)
            }]
          };
        }

        default:
          return {
            content: [{
              type: 'text',
              text: JSON.stringify({
                error: `Unknown tool: ${name}`
              }, null, 2)
            }]
          };
      }
    } catch (error: any) {
      // Return detailed error information
      const errorResponse: any = {
        error: 'Salesforce API Error',
        message: error.message
      };

      if (error.errorCode) {
        errorResponse.errorCode = error.errorCode;
      }

      // Add helpful context for common errors
      if (error.errorCode === 'INVALID_SESSION_ID') {
        errorResponse.help = 'Session expired. Please restart the server.';
      } else if (error.errorCode === 'INVALID_FIELD') {
        errorResponse.help = 'Check that all field names in your query are valid.';
      } else if (error.message?.includes('INSUFFICIENT_ACCESS')) {
        errorResponse.help = 'Your Salesforce user lacks permission to access this data.';
      }

      return {
        content: [{
          type: 'text',
          text: JSON.stringify(errorResponse, null, 2)
        }]
      };
    }
  });

  // Start the server
  const transport = new StdioServerTransport();
  await server.connect(transport);
  
  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    if (sfConnection) {
      try {
        await sfConnection.logout();
      } catch (error) {
        // Ignore logout errors
      }
    }
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    if (sfConnection) {
      try {
        await sfConnection.logout();
      } catch (error) {
        // Ignore logout errors
      }
    }
    process.exit(0);
  });
}

// Run the server
main().catch((error) => {
  process.stderr.write(`Fatal error: ${error.message}\n`);
  process.exit(1);
});