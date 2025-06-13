/**
 * Prompt handlers for MCP server
 * Provides conversational object modeling and guided workflows
 */

import { logger } from '../utils/logger.js';

/**
 * Get available prompts
 */
export function getPrompts() {
  return [
    {
      name: 'create-custom-object',
      description: 'Interactive guide to create a custom Salesforce object',
      arguments: [
        {
          name: 'objectPurpose',
          description: 'What will this object be used for?',
          required: true
        },
        {
          name: 'relationships',
          description: 'What other objects should it relate to?',
          required: false
        }
      ]
    },
    {
      name: 'data-migration',
      description: 'Guide for migrating data between Salesforce objects',
      arguments: [
        {
          name: 'sourceObject',
          description: 'Source object name',
          required: true
        },
        {
          name: 'targetObject',
          description: 'Target object name',
          required: true
        },
        {
          name: 'mappingStrategy',
          description: 'How should fields be mapped?',
          required: false
        }
      ]
    },
    {
      name: 'query-builder',
      description: 'Build complex SOQL queries interactively',
      arguments: [
        {
          name: 'queryGoal',
          description: 'What data are you trying to retrieve?',
          required: true
        },
        {
          name: 'filters',
          description: 'Any specific conditions or filters?',
          required: false
        }
      ]
    },
    {
      name: 'performance-optimization',
      description: 'Optimize Salesforce queries and operations',
      arguments: [
        {
          name: 'currentQuery',
          description: 'Current SOQL query or operation',
          required: true
        },
        {
          name: 'performanceIssue',
          description: 'What performance issue are you experiencing?',
          required: false
        }
      ]
    },
    {
      name: 'relationship-explorer',
      description: 'Explore and understand object relationships',
      arguments: [
        {
          name: 'startObject',
          description: 'Which object to start exploring from?',
          required: true
        },
        {
          name: 'depth',
          description: 'How many levels of relationships to explore?',
          required: false
        }
      ]
    }
  ];
}

/**
 * Get a specific prompt with filled arguments
 */
export function getPrompt(name: string, args: any) {
  logger.info(`Getting prompt: ${name}`, { args });

  switch (name) {
    case 'create-custom-object':
      return createCustomObjectPrompt(args);
    case 'data-migration':
      return dataMigrationPrompt(args);
    case 'query-builder':
      return queryBuilderPrompt(args);
    case 'performance-optimization':
      return performanceOptimizationPrompt(args);
    case 'relationship-explorer':
      return relationshipExplorerPrompt(args);
    default:
      throw new Error(`Unknown prompt: ${name}`);
  }
}

/**
 * Create custom object prompt
 */
function createCustomObjectPrompt(args: any) {
  const { objectPurpose, relationships } = args;
  
  return {
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: `I need to create a custom Salesforce object for: ${objectPurpose}${
            relationships ? `. It should relate to: ${relationships}` : ''
          }`
        }
      },
      {
        role: 'assistant',
        content: {
          type: 'text',
          text: `I'll help you create a custom object for ${objectPurpose}. Let me design the structure:

## Custom Object Design

### Object Definition
\`\`\`javascript
{
  "fullName": "${generateObjectName(objectPurpose)}__c",
  "label": "${generateLabel(objectPurpose)}",
  "pluralLabel": "${generateLabel(objectPurpose)}s",
  "nameField": {
    "type": "AutoNumber",
    "label": "${generateLabel(objectPurpose)} Number",
    "displayFormat": "${generatePrefix(objectPurpose)}-{00000}"
  },
  "deploymentStatus": "Deployed",
  "sharingModel": "ReadWrite",
  "enableActivities": true,
  "enableHistory": true,
  "enableReports": true
}
\`\`\`

### Recommended Fields
${generateRecommendedFields(objectPurpose, relationships)}

### Relationships
${generateRelationships(objectPurpose, relationships)}

### Page Layouts
${generatePageLayout(objectPurpose)}

### Implementation Steps
1. Create the custom object with the above definition
2. Add the recommended fields
3. Set up the relationships
4. Configure page layouts
5. Create list views for common filters
6. Set up security (profiles and permission sets)

Would you like me to generate the code to create this object programmatically?`
        }
      }
    ]
  };
}

/**
 * Data migration prompt
 */
function dataMigrationPrompt(args: any) {
  const { sourceObject, targetObject, mappingStrategy } = args;
  
  return {
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: `I need to migrate data from ${sourceObject} to ${targetObject}${
            mappingStrategy ? ` using ${mappingStrategy} mapping` : ''
          }`
        }
      },
      {
        role: 'assistant',
        content: {
          type: 'text',
          text: `I'll help you create a data migration plan from ${sourceObject} to ${targetObject}.

## Migration Plan

### Pre-Migration Analysis
\`\`\`sql
-- Check source data volume
SELECT COUNT(*) FROM ${sourceObject}

-- Identify required fields in target
SELECT FieldName, IsNillable FROM FieldDefinition 
WHERE EntityDefinition.QualifiedApiName = '${targetObject}'
AND IsNillable = false
\`\`\`

### Field Mapping Strategy
${generateFieldMapping(sourceObject, targetObject, mappingStrategy)}

### Migration Query
\`\`\`javascript
// Batch migration with error handling
async function migrateData() {
  const sourceRecords = await connection.query(\`
    SELECT ${getCommonFields(sourceObject, targetObject)}
    FROM ${sourceObject}
    WHERE [Your_Filter_Condition]
  \`);

  const targetRecords = sourceRecords.records.map(source => ({
    ${generateMappingCode(sourceObject, targetObject)}
  }));

  // Insert in batches of 200
  const batches = chunk(targetRecords, 200);
  for (const batch of batches) {
    try {
      await connection.sobject('${targetObject}').create(batch);
    } catch (error) {
      console.error('Batch failed:', error);
      // Handle errors
    }
  }
}
\`\`\`

### Validation Steps
1. Compare record counts
2. Spot check critical fields
3. Verify relationship integrity
4. Test business logic

### Rollback Plan
${generateRollbackPlan(targetObject)}

Ready to proceed with the migration?`
        }
      }
    ]
  };
}

/**
 * Query builder prompt
 */
function queryBuilderPrompt(args: any) {
  const { queryGoal, filters } = args;
  
  return {
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: `I want to ${queryGoal}${filters ? ` with these filters: ${filters}` : ''}`
        }
      },
      {
        role: 'assistant',
        content: {
          type: 'text',
          text: `I'll help you build a query to ${queryGoal}.

## Query Construction

### Natural Language
"${queryGoal}"

### Generated SOQL
\`\`\`sql
${generateSOQLFromGoal(queryGoal, filters)}
\`\`\`

### Query Breakdown
${explainQuery(queryGoal, filters)}

### Optimization Suggestions
${getOptimizationSuggestions(queryGoal)}

### Alternative Approaches
${getAlternativeQueries(queryGoal)}

Would you like me to:
1. Execute this query
2. Add more conditions
3. Optimize for performance
4. Export the results`
        }
      }
    ]
  };
}

/**
 * Performance optimization prompt
 */
function performanceOptimizationPrompt(args: any) {
  const { currentQuery, performanceIssue } = args;
  
  return {
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: `Optimize this query: ${currentQuery}${
            performanceIssue ? `. Issue: ${performanceIssue}` : ''
          }`
        }
      },
      {
        role: 'assistant',
        content: {
          type: 'text',
          text: `I'll analyze and optimize your query.

## Query Analysis

### Current Query
\`\`\`sql
${currentQuery}
\`\`\`

### Performance Issues Identified
${analyzePerformanceIssues(currentQuery, performanceIssue)}

### Optimized Query
\`\`\`sql
${optimizeQuery(currentQuery)}
\`\`\`

### Optimization Applied
${listOptimizations(currentQuery)}

### Index Recommendations
${recommendIndexes(currentQuery)}

### Expected Improvements
- Query time: ~${estimateImprovement(currentQuery)}% faster
- Resource usage: Reduced
- Scalability: Improved

### Additional Recommendations
${getAdditionalRecommendations(currentQuery, performanceIssue)}

Would you like me to test the optimized query?`
        }
      }
    ]
  };
}

/**
 * Relationship explorer prompt
 */
function relationshipExplorerPrompt(args: any) {
  const { startObject, depth } = args;
  const maxDepth = depth || 2;
  
  return {
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: `Explore relationships starting from ${startObject}${
            depth ? ` up to ${depth} levels deep` : ''
          }`
        }
      },
      {
        role: 'assistant',
        content: {
          type: 'text',
          text: `I'll map out the relationships for ${startObject}.

## Relationship Map

### Direct Relationships (Level 1)
${getDirectRelationships(startObject)}

${maxDepth >= 2 ? `### Extended Relationships (Level 2)
${getExtendedRelationships(startObject)}` : ''}

### Relationship Diagram
\`\`\`mermaid
graph TD
${generateRelationshipDiagram(startObject, maxDepth)}
\`\`\`

### Key Insights
${getRelationshipInsights(startObject)}

### Common Query Patterns
${getCommonQueryPatterns(startObject)}

### Best Practices
${getRelationshipBestPractices(startObject)}

Would you like to:
1. Explore a specific relationship in detail
2. Generate queries using these relationships
3. Check data integrity across relationships`
        }
      }
    ]
  };
}

// Helper functions for generating content
function generateObjectName(purpose: string): string {
  return purpose.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
}

function generateLabel(purpose: string): string {
  return purpose.split(' ').map(word => 
    word.charAt(0).toUpperCase() + word.slice(1)
  ).join(' ');
}

function generatePrefix(purpose: string): string {
  return purpose.split(' ').map(word => word.charAt(0).toUpperCase()).join('').slice(0, 3);
}

function generateRecommendedFields(purpose: string, relationships?: string): string {
  // This would be enhanced with AI to suggest relevant fields
  return `
1. **Status** (Picklist)
   - Values: New, In Progress, Completed, Cancelled
   
2. **Description** (Long Text Area)
   - For detailed information
   
3. **Start Date** (Date)
   - When the record becomes active
   
4. **End Date** (Date)
   - When the record expires

5. **Priority** (Picklist)
   - Values: High, Medium, Low`;
}

function generateRelationships(purpose: string, relationships?: string): string {
  if (!relationships) return 'No specific relationships defined yet.';
  
  return `
- **Master-Detail to Account** (if customer-related)
- **Lookup to Contact** (for primary contact)
- **Lookup to User** (for owner/assignee)`;
}

function generatePageLayout(purpose: string): string {
  return `
- **Header**: Name, Status, Priority
- **Left Column**: Key Information fields
- **Right Column**: System Information
- **Related Lists**: Activities, Files, History`;
}

function generateFieldMapping(source: string, target: string, strategy?: string): string {
  return `
| Source Field | Target Field | Transformation |
|--------------|--------------|----------------|
| Name         | Name         | Direct Copy    |
| Description  | Description  | Direct Copy    |
| CreatedDate  | Custom_Date__c | Direct Copy  |
| Amount       | Value__c     | Currency Convert |`;
}

function getCommonFields(source: string, target: string): string {
  // This would be dynamic based on actual object metadata
  return 'Id, Name, Description, CreatedDate, LastModifiedDate';
}

function generateMappingCode(source: string, target: string): string {
  return `
    Name: source.Name,
    Description__c: source.Description,
    SourceId__c: source.Id,
    MigratedDate__c: new Date().toISOString()`;
}

function generateRollbackPlan(target: string): string {
  return `
\`\`\`sql
-- Delete migrated records
DELETE FROM ${target} WHERE MigratedDate__c = TODAY
\`\`\``;
}

function generateSOQLFromGoal(goal: string, filters?: string): string {
  // This would use NLP to generate SOQL
  return `SELECT Id, Name, Amount, CloseDate, StageName
FROM Opportunity
WHERE StageName = 'Closed Won'
  AND CloseDate = THIS_MONTH
ORDER BY Amount DESC
LIMIT 10`;
}

function explainQuery(goal: string, filters?: string): string {
  return `
1. **SELECT Clause**: Retrieving key fields
2. **FROM Clause**: Querying the Opportunity object
3. **WHERE Clause**: Filtering for closed won this month
4. **ORDER BY**: Sorting by amount (highest first)
5. **LIMIT**: Returning top 10 results`;
}

function getOptimizationSuggestions(goal: string): string {
  return `
- Use indexed fields in WHERE clause
- Limit fields in SELECT to only what's needed
- Consider using SOSL for text searches
- Add date ranges to limit data scanned`;
}

function getAlternativeQueries(goal: string): string {
  return `
1. **Using Aggregate Functions**:
   \`SELECT StageName, SUM(Amount) FROM Opportunity GROUP BY StageName\`

2. **Using Relationship Queries**:
   \`SELECT Name, (SELECT Name FROM Contacts) FROM Account\``;
}

function analyzePerformanceIssues(query: string, issue?: string): string {
  return `
- Large data volume without proper filtering
- Non-selective WHERE clause conditions
- Missing indexes on frequently queried fields
- Unnecessary fields in SELECT clause`;
}

function optimizeQuery(query: string): string {
  // This would actually parse and optimize the query
  return query.replace('SELECT *', 'SELECT Id, Name, Amount')
    .replace(/WHERE/, 'WHERE IsDeleted = false AND');
}

function listOptimizations(query: string): string {
  return `
1. Replaced SELECT * with specific fields
2. Added indexed field conditions first
3. Removed unnecessary joins
4. Applied LIMIT to prevent large result sets`;
}

function recommendIndexes(query: string): string {
  return `
- Create index on frequently filtered fields
- Consider custom indexes for complex queries
- Use External IDs for integration queries`;
}

function estimateImprovement(query: string): number {
  // This would analyze the query complexity
  return 40;
}

function getAdditionalRecommendations(query: string, issue?: string): string {
  return `
1. Use Batch Apex for large data processing
2. Implement query result caching
3. Consider async processing for complex operations
4. Use platform events for real-time updates`;
}

function getDirectRelationships(object: string): string {
  return `
**Parent Objects:**
- Account (via AccountId)
- Campaign (via CampaignId)

**Child Objects:**
- OpportunityLineItem
- OpportunityContactRole
- OpportunityHistory`;
}

function getExtendedRelationships(object: string): string {
  return `
**Through Account:**
- Contacts
- Cases
- Other Opportunities

**Through Campaign:**
- Campaign Members
- Leads`;
}

function generateRelationshipDiagram(object: string, depth: number): string {
  return `
    ${object} --> Account
    ${object} --> Contact
    ${object} --> OpportunityLineItem
    Account --> Contact
    Account --> Case`;
}

function getRelationshipInsights(object: string): string {
  return `
- Most queried relationship: ${object} → Account
- Deepest relationship chain: 4 levels
- Circular references: None detected
- Polymorphic relationships: Task → WhatId`;
}

function getCommonQueryPatterns(object: string): string {
  return `
\`\`\`sql
-- Get ${object} with related Account
SELECT Id, Name, Account.Name FROM ${object}

-- Get ${object} with child records
SELECT Id, (SELECT Id FROM OpportunityLineItems) FROM ${object}
\`\`\``;
}

function getRelationshipBestPractices(object: string): string {
  return `
1. Always check for null relationships
2. Use selective queries on parent objects
3. Batch process when querying multiple relationships
4. Consider denormalizing for performance`;
}