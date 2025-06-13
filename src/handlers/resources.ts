/**
 * Resource handlers for MCP server
 * Provides metadata and relationship information
 */

import jsforce from 'jsforce';
import { logger } from '../utils/logger.js';

/**
 * Get object metadata with caching
 */
export async function getObjectMetadata(
  connection: jsforce.Connection,
  objectName: string
): Promise<any> {
  try {
    logger.info(`Fetching metadata for ${objectName}`);
    
    const metadata = await connection.sobject(objectName).describe();
    
    // Transform metadata for better readability
    return {
      name: metadata.name,
      label: metadata.label,
      labelPlural: metadata.labelPlural,
      keyPrefix: metadata.keyPrefix,
      custom: metadata.custom,
      createable: metadata.createable,
      updateable: metadata.updateable,
      deletable: metadata.deletable,
      queryable: metadata.queryable,
      searchable: metadata.searchable,
      fields: metadata.fields.map(field => ({
        name: field.name,
        label: field.label,
        type: field.type,
        length: field.length,
        required: !field.nillable && !field.defaultedOnCreate,
        unique: field.unique,
        createable: field.createable,
        updateable: field.updateable,
        filterable: field.filterable,
        sortable: field.sortable,
        groupable: field.groupable,
        relationshipName: field.relationshipName,
        referenceTo: field.referenceTo,
        picklistValues: field.picklistValues
      })),
      recordTypeInfos: metadata.recordTypeInfos,
      childRelationships: metadata.childRelationships.map(rel => ({
        object: rel.childSObject,
        field: rel.field,
        relationshipName: rel.relationshipName,
        cascadeDelete: rel.cascadeDelete
      })),
      urls: metadata.urls
    };
  } catch (error) {
    logger.error(`Error fetching metadata for ${objectName}`, error);
    throw error;
  }
}

/**
 * Get field definitions for an object
 */
export async function getFieldDefinitions(
  connection: jsforce.Connection,
  objectName: string
): Promise<any> {
  try {
    const metadata = await connection.sobject(objectName).describe();
    
    // Group fields by category
    const fieldsByCategory = {
      standard: [],
      custom: [],
      system: [],
      relationship: []
    };

    for (const field of metadata.fields) {
      const fieldInfo = {
        name: field.name,
        label: field.label,
        type: field.type,
        description: field.inlineHelpText || '',
        required: !field.nillable && !field.defaultedOnCreate,
        properties: {
          length: field.length,
          precision: field.precision,
          scale: field.scale,
          digits: field.digits,
          unique: field.unique,
          caseSensitive: field.caseSensitive,
          calculated: field.calculated,
          autoNumber: field.autoNumber,
          defaultValue: field.defaultValue,
          formula: field.calculatedFormula
        }
      };

      if (field.relationshipName) {
        fieldsByCategory.relationship.push({
          ...fieldInfo,
          relationship: {
            name: field.relationshipName,
            referenceTo: field.referenceTo,
            relationshipOrder: field.relationshipOrder,
            deleteConstraint: field.restrictedDelete ? 'Restrict' : 'SetNull'
          }
        });
      } else if (field.custom) {
        fieldsByCategory.custom.push(fieldInfo);
      } else if (field.name.endsWith('Id') || field.name.includes('Date') || field.name === 'OwnerId') {
        fieldsByCategory.system.push(fieldInfo);
      } else {
        fieldsByCategory.standard.push(fieldInfo);
      }
    }

    return fieldsByCategory;
  } catch (error) {
    logger.error(`Error fetching field definitions for ${objectName}`, error);
    throw error;
  }
}

/**
 * Get relationships between objects
 */
export async function getRelationships(
  connection: jsforce.Connection
): Promise<any> {
  try {
    logger.info('Fetching object relationships');
    
    // Get metadata for common objects
    const objects = ['Account', 'Contact', 'Opportunity', 'Lead', 'Case'];
    const relationships = {
      parentToChild: [],
      lookupRelationships: [],
      masterDetail: []
    };

    for (const objectName of objects) {
      try {
        const metadata = await connection.sobject(objectName).describe();
        
        // Parent to child relationships
        for (const childRel of metadata.childRelationships) {
          relationships.parentToChild.push({
            parent: objectName,
            child: childRel.childSObject,
            field: childRel.field,
            relationshipName: childRel.relationshipName,
            cascadeDelete: childRel.cascadeDelete
          });
        }

        // Lookup and Master-Detail relationships
        for (const field of metadata.fields) {
          if (field.type === 'reference' && field.referenceTo?.length > 0) {
            const relType = field.restrictedDelete ? 'masterDetail' : 'lookupRelationships';
            relationships[relType].push({
              from: objectName,
              to: field.referenceTo[0],
              field: field.name,
              relationshipName: field.relationshipName,
              required: !field.nillable,
              polymorphic: field.referenceTo.length > 1
            });
          }
        }
      } catch (error) {
        logger.warn(`Could not fetch metadata for ${objectName}`, error);
      }
    }

    // Create a relationship graph
    const graph = createRelationshipGraph(relationships);

    return {
      relationships,
      graph,
      statistics: {
        totalRelationships: 
          relationships.parentToChild.length + 
          relationships.lookupRelationships.length + 
          relationships.masterDetail.length,
        objectsCovered: objects.length
      }
    };
  } catch (error) {
    logger.error('Error fetching relationships', error);
    throw error;
  }
}

/**
 * Create a visual representation of relationships
 */
function createRelationshipGraph(relationships: any): any {
  const nodes = new Set<string>();
  const edges = [];

  // Add all objects as nodes
  for (const rel of relationships.parentToChild) {
    nodes.add(rel.parent);
    nodes.add(rel.child);
    edges.push({
      from: rel.parent,
      to: rel.child,
      type: 'parentChild',
      label: rel.relationshipName
    });
  }

  for (const rel of relationships.lookupRelationships) {
    nodes.add(rel.from);
    nodes.add(rel.to);
    edges.push({
      from: rel.from,
      to: rel.to,
      type: 'lookup',
      label: rel.field
    });
  }

  for (const rel of relationships.masterDetail) {
    nodes.add(rel.from);
    nodes.add(rel.to);
    edges.push({
      from: rel.from,
      to: rel.to,
      type: 'masterDetail',
      label: rel.field
    });
  }

  return {
    nodes: Array.from(nodes).map(name => ({ id: name, label: name })),
    edges
  };
}