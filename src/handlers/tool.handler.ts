/**
 * Tool Handler
 * Handles MCP tool requests
 */

import { 
  ListAccountsParams, 
  GetAccountParams, 
  QuerySOQLParams,
  MCPResponse
} from '../interfaces/index.js';
import { ISalesforceService } from '../interfaces/index.js';
import { ResponseFormatter } from '../utils/response.formatter.js';

export class ToolHandler {
  constructor(private salesforceService: ISalesforceService) {}

  async handleListAccounts(params: ListAccountsParams): Promise<MCPResponse> {
    try {
      const limit = params.limit || 10;
      const result = await this.salesforceService.queryAccounts(limit);
      
      return ResponseFormatter.success(
        ResponseFormatter.formatQueryResult(result)
      );
    } catch (error) {
      return ResponseFormatter.error(error);
    }
  }

  async handleGetAccount(params: GetAccountParams): Promise<MCPResponse> {
    try {
      if (!params.id) {
        throw new Error('Missing required parameter: id');
      }

      const account = await this.salesforceService.getAccount(params.id);
      return ResponseFormatter.success(account);
    } catch (error) {
      return ResponseFormatter.error(error);
    }
  }

  async handleQuerySOQL(params: QuerySOQLParams): Promise<MCPResponse> {
    try {
      if (!params.query) {
        throw new Error('Missing required parameter: query');
      }

      const result = await this.salesforceService.executeQuery(params.query);
      
      return ResponseFormatter.success(
        ResponseFormatter.formatQueryResult(result, params.query)
      );
    } catch (error) {
      return ResponseFormatter.error(error);
    }
  }
}