/**
 * Tool handlers for MCP server
 */

import { SalesforceCRUDService } from '../services/salesforce-crud.js';
import { NLQEService } from '../services/nlqe-service.js';
import { ResponseFormatter } from '../utils/response-formatter.js';
import { logger } from '../utils/logger.js';
import { 
  Account, 
  Contact, 
  Opportunity 
} from '../types/salesforce.js';

/**
 * Account handlers
 */
export async function handleGetAccount(
  crudService: SalesforceCRUDService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const { id, fields } = args;
    const account = await crudService.accounts.read(id, fields);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(account), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in getAccount', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}

export async function handleCreateAccount(
  crudService: SalesforceCRUDService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const accountData: Partial<Account> = {
      Name: args.name,
      Type: args.type,
      Industry: args.industry,
      AnnualRevenue: args.annualRevenue,
      Phone: args.phone,
      Website: args.website
    };

    const result = await crudService.accounts.create(accountData);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(result), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in createAccount', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}

export async function handleUpdateAccount(
  crudService: SalesforceCRUDService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const { id, data } = args;
    const result = await crudService.accounts.update(id, data);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(result), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in updateAccount', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}

export async function handleDeleteAccount(
  crudService: SalesforceCRUDService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const { id } = args;
    const result = await crudService.accounts.delete(id);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(result), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in deleteAccount', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}

/**
 * Contact handlers
 */
export async function handleGetContact(
  crudService: SalesforceCRUDService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const { id, fields } = args;
    const contact = await crudService.contacts.read(id, fields);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(contact), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in getContact', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}

export async function handleCreateContact(
  crudService: SalesforceCRUDService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const contactData: Partial<Contact> = {
      FirstName: args.firstName,
      LastName: args.lastName,
      Email: args.email,
      Phone: args.phone,
      AccountId: args.accountId,
      Title: args.title
    };

    const result = await crudService.contacts.create(contactData);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(result), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in createContact', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}

export async function handleUpdateContact(
  crudService: SalesforceCRUDService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const { id, data } = args;
    const result = await crudService.contacts.update(id, data);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(result), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in updateContact', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}

export async function handleDeleteContact(
  crudService: SalesforceCRUDService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const { id } = args;
    const result = await crudService.contacts.delete(id);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(result), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in deleteContact', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}

/**
 * Opportunity handlers
 */
export async function handleGetOpportunity(
  crudService: SalesforceCRUDService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const { id, fields } = args;
    const opportunity = await crudService.opportunities.read(id, fields);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(opportunity), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in getOpportunity', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}

export async function handleCreateOpportunity(
  crudService: SalesforceCRUDService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const opportunityData: Partial<Opportunity> = {
      Name: args.name,
      AccountId: args.accountId,
      Amount: args.amount,
      CloseDate: args.closeDate,
      StageName: args.stageName,
      Probability: args.probability
    };

    const result = await crudService.opportunities.create(opportunityData);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(result), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in createOpportunity', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}

export async function handleUpdateOpportunity(
  crudService: SalesforceCRUDService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const { id, data } = args;
    const result = await crudService.opportunities.update(id, data);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(result), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in updateOpportunity', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}

export async function handleDeleteOpportunity(
  crudService: SalesforceCRUDService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const { id } = args;
    const result = await crudService.opportunities.delete(id);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(result), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in deleteOpportunity', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}

/**
 * Query handler with natural language support
 */
export async function handleQuerySOQL(
  crudService: SalesforceCRUDService,
  nlqeService: NLQEService,
  args: any
): Promise<{ content: any[] }> {
  try {
    const { query, useNaturalLanguage, maxResults } = args;
    
    // Auto-detect natural language if not specified
    const isNaturalLanguage = useNaturalLanguage !== undefined 
      ? useNaturalLanguage 
      : !query.trim().toUpperCase().startsWith('SELECT');

    let results;
    let responseData;

    if (isNaturalLanguage) {
      // Process as natural language query
      logger.info('Processing natural language query', { query });
      
      const nlResponse = await nlqeService.processQuery({
        query,
        options: { maxResults }
      });

      // Execute the generated SOQL
      const queryResult = await crudService.query(
        nlResponse.interpretedQuery.soql,
        { maxFetch: maxResults }
      );

      responseData = {
        naturalLanguageQuery: query,
        interpretation: nlResponse.interpretedQuery,
        results: queryResult.records,
        totalSize: queryResult.totalSize,
        suggestions: nlResponse.suggestions,
        executionPlan: nlResponse.executionPlan
      };
    } else {
      // Execute as direct SOQL
      logger.info('Executing SOQL query', { query });
      
      const queryResult = await crudService.query(query, { maxFetch: maxResults });
      
      responseData = {
        soqlQuery: query,
        results: queryResult.records,
        totalSize: queryResult.totalSize,
        done: queryResult.done
      };
    }

    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.success(responseData), null, 2)
      }]
    };
  } catch (error) {
    logger.error('Error in querySOQL', error);
    return {
      content: [{
        type: 'text',
        text: JSON.stringify(ResponseFormatter.fromSalesforceError(error), null, 2)
      }]
    };
  }
}