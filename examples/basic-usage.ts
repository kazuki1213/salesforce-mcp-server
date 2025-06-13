/**
 * Basic usage examples for Salesforce MCP Server
 */

// Example 1: Natural Language Queries
// In Claude Desktop, you can simply type:

/*
"Show me all opportunities closing this month"
"Get accounts created in the last 7 days"
"Find contacts without email addresses"
"List top 10 opportunities by amount"
*/

// Example 2: CRUD Operations via Natural Language
/*
"Create a new account called Acme Corporation in the Technology industry"
"Update the phone number for contact John Doe to 555-1234"
"Delete the opportunity named 'Old Deal'"
"Create a new opportunity for Acme Corp worth $50,000 closing next month"
*/

// Example 3: Complex Queries
/*
"Show me all accounts with open opportunities worth more than $100k"
"Find contacts who haven't been contacted in the last 30 days"
"Get opportunities in negotiation stage for accounts in California"
"List accounts with no activities in the past quarter"
*/

// Example 4: Using the MCP Server programmatically
import { SalesforceMCP } from '../src/index.js';

async function examples() {
  // Initialize connection
  const mcp = new SalesforceMCP({
    instanceUrl: process.env.SF_INSTANCE_URL!,
    username: process.env.SF_USERNAME!,
    password: process.env.SF_PASSWORD!,
    token: process.env.SF_TOKEN!
  });

  // Natural language query
  const accounts = await mcp.tools.querySOQL({
    query: "Show me all accounts created this month",
    useNaturalLanguage: true
  });

  // Direct CRUD operations
  const newAccount = await mcp.tools.createAccount({
    name: "Example Corp",
    type: "Customer",
    industry: "Technology",
    annualRevenue: 1000000
  });

  // Update account
  await mcp.tools.updateAccount({
    id: newAccount.data.id,
    data: {
      Website: "https://example.com"
    }
  });

  // Query with relationships
  const accountsWithContacts = await mcp.tools.querySOQL({
    query: "SELECT Name, (SELECT Name, Email FROM Contacts) FROM Account LIMIT 10"
  });

  // Get metadata
  const accountMetadata = await mcp.resources.read('salesforce://metadata/Account');

  // Use prompts for guided workflows
  const customObjectPrompt = await mcp.prompts.get('create-custom-object', {
    objectPurpose: 'tracking customer feedback',
    relationships: 'Account, Contact'
  });
}

// Example 5: Batch Operations
async function batchExample() {
  const mcp = new SalesforceMCP(/* config */);

  // Create multiple contacts
  const contacts = [
    { firstName: "John", lastName: "Doe", email: "john@example.com" },
    { firstName: "Jane", lastName: "Smith", email: "jane@example.com" },
    { firstName: "Bob", lastName: "Johnson", email: "bob@example.com" }
  ];

  for (const contact of contacts) {
    await mcp.tools.createContact(contact);
  }

  // Query and update in bulk
  const opportunities = await mcp.tools.querySOQL({
    query: "SELECT Id, StageName FROM Opportunity WHERE CloseDate = THIS_MONTH"
  });

  for (const opp of opportunities.data.results) {
    if (opp.StageName === 'Prospecting') {
      await mcp.tools.updateOpportunity({
        id: opp.Id,
        data: { StageName: 'Qualification' }
      });
    }
  }
}

// Example 6: Error Handling
async function errorHandlingExample() {
  const mcp = new SalesforceMCP(/* config */);

  try {
    await mcp.tools.createContact({
      // Missing required field lastName
      firstName: "John",
      email: "john@example.com"
    });
  } catch (error) {
    // The MCP server will return a structured error response
    console.error('Error:', error);
    // {
    //   success: false,
    //   error: {
    //     code: 'VALIDATION_ERROR',
    //     message: 'Required fields are missing from your request',
    //     details: { fields: ['lastName'] }
    //   }
    // }
  }
}

// Example 7: Using Predictive Caching
async function cachingExample() {
  const mcp = new SalesforceMCP(/* config */);

  // First query - might take 200ms
  const account = await mcp.tools.getAccount({
    id: '001xx000003DHP1',
    fields: ['Name', 'Industry', 'AnnualRevenue']
  });

  // The MCP server predicts you might need related contacts
  // This query returns instantly from predictive cache
  const contacts = await mcp.tools.querySOQL({
    query: `SELECT Name, Email FROM Contact WHERE AccountId = '${account.data.Id}'`
  });

  // Cache statistics are available in the response metadata
  console.log('Cache hit:', contacts.metadata.cached);
}

// Example 8: Query Optimization
async function optimizationExample() {
  const mcp = new SalesforceMCP(/* config */);

  // Natural language query gets automatically optimized
  const result = await mcp.tools.querySOQL({
    query: "Show me all opportunities",  // Would normally return thousands
    useNaturalLanguage: true
  });

  // The server automatically:
  // - Adds LIMIT to prevent huge result sets
  // - Selects only essential fields
  // - Uses indexed fields in WHERE clause
  // - Returns optimization details
  console.log('Optimizations applied:', result.data.executionPlan.optimizations);
}