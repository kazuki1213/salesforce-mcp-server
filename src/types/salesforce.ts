/**
 * Salesforce object types and interfaces
 */

export interface SalesforceObject {
  Id: string;
  Name?: string;
  CreatedDate?: string;
  LastModifiedDate?: string;
  [key: string]: any;
}

export interface Account extends SalesforceObject {
  Type?: string;
  Industry?: string;
  AnnualRevenue?: number;
  NumberOfEmployees?: number;
  BillingAddress?: Address;
  ShippingAddress?: Address;
  Phone?: string;
  Website?: string;
}

export interface Contact extends SalesforceObject {
  FirstName?: string;
  LastName: string;
  Email?: string;
  Phone?: string;
  Title?: string;
  AccountId?: string;
  Department?: string;
  MailingAddress?: Address;
}

export interface Opportunity extends SalesforceObject {
  AccountId: string;
  Amount?: number;
  CloseDate: string;
  StageName: string;
  Probability?: number;
  Type?: string;
  LeadSource?: string;
  IsClosed?: boolean;
  IsWon?: boolean;
}

export interface Lead extends SalesforceObject {
  FirstName?: string;
  LastName: string;
  Company: string;
  Email?: string;
  Phone?: string;
  Status: string;
  Industry?: string;
  Rating?: string;
  ConvertedAccountId?: string;
  ConvertedContactId?: string;
  ConvertedOpportunityId?: string;
  IsConverted?: boolean;
}

export interface Address {
  street?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface QueryResult<T> {
  totalSize: number;
  done: boolean;
  records: T[];
  nextRecordsUrl?: string;
}

export interface CRUDResponse {
  id?: string;
  success: boolean;
  errors?: Array<{
    message: string;
    statusCode: string;
    fields?: string[];
  }>;
}

export interface BatchRequest {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  url: string;
  richInput?: any;
}

export interface BatchResponse {
  hasErrors: boolean;
  results: Array<{
    statusCode: number;
    result: any;
  }>;
}