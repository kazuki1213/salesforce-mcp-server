/**
 * Unit tests for SalesforceService
 */

import { SalesforceService } from '../salesforce.service';
import { SalesforceConfig } from '../../interfaces';
import {
  SalesforceConnectionError,
  SalesforceAuthenticationError,
  SalesforceQueryError,
  SalesforceNotFoundError
} from '../../errors/salesforce.error';

// Mock jsforce
jest.mock('jsforce');

describe('SalesforceService', () => {
  let service: SalesforceService;
  let mockConnection: any;
  
  const testConfig: SalesforceConfig = {
    instanceUrl: 'https://test.salesforce.com',
    username: 'test@example.com',
    password: 'password',
    token: 'token',
    version: '58.0'
  };

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Create mock connection
    mockConnection = {
      login: jest.fn().mockResolvedValue({ id: 'userId', organizationId: 'orgId' }),
      logout: jest.fn().mockResolvedValue(undefined),
      query: jest.fn(),
      sobject: jest.fn().mockReturnThis(),
      retrieve: jest.fn(),
      accessToken: 'mockToken'
    };

    // Mock jsforce.Connection
    const jsforce = require('jsforce');
    jsforce.Connection = jest.fn().mockImplementation(() => mockConnection);

    service = new SalesforceService(testConfig);
  });

  describe('connect', () => {
    it('should successfully connect to Salesforce', async () => {
      await service.connect();
      
      expect(mockConnection.login).toHaveBeenCalledWith(
        testConfig.username,
        testConfig.password + testConfig.token
      );
    });

    it('should throw SalesforceAuthenticationError on invalid login', async () => {
      mockConnection.login.mockRejectedValue({ 
        errorCode: 'INVALID_LOGIN',
        message: 'Invalid credentials'
      });

      await expect(service.connect()).rejects.toThrow(SalesforceAuthenticationError);
    });

    it('should throw SalesforceConnectionError on other errors', async () => {
      mockConnection.login.mockRejectedValue(new Error('Network error'));

      await expect(service.connect()).rejects.toThrow(SalesforceConnectionError);
    });
  });

  describe('disconnect', () => {
    it('should successfully disconnect', async () => {
      await service.connect();
      await service.disconnect();
      
      expect(mockConnection.logout).toHaveBeenCalled();
    });

    it('should ignore logout errors', async () => {
      await service.connect();
      mockConnection.logout.mockRejectedValue(new Error('Logout failed'));
      
      // Should not throw
      await expect(service.disconnect()).resolves.toBeUndefined();
    });
  });

  describe('isConnected', () => {
    it('should return true when connected', async () => {
      await service.connect();
      expect(service.isConnected()).toBe(true);
    });

    it('should return false when not connected', () => {
      expect(service.isConnected()).toBe(false);
    });

    it('should return false after disconnect', async () => {
      await service.connect();
      await service.disconnect();
      expect(service.isConnected()).toBe(false);
    });
  });

  describe('queryAccounts', () => {
    const mockAccounts = {
      totalSize: 2,
      done: true,
      records: [
        { Id: '001', Name: 'Account 1' },
        { Id: '002', Name: 'Account 2' }
      ]
    };

    beforeEach(async () => {
      await service.connect();
      mockConnection.query.mockResolvedValue(mockAccounts);
    });

    it('should query accounts with default limit', async () => {
      const result = await service.queryAccounts();
      
      expect(mockConnection.query).toHaveBeenCalledWith(
        expect.stringContaining('LIMIT 10')
      );
      expect(result).toEqual(mockAccounts);
    });

    it('should query accounts with custom limit', async () => {
      const result = await service.queryAccounts(50);
      
      expect(mockConnection.query).toHaveBeenCalledWith(
        expect.stringContaining('LIMIT 50')
      );
      expect(result).toEqual(mockAccounts);
    });

    it('should throw SalesforceConnectionError when not connected', async () => {
      await service.disconnect();
      
      await expect(service.queryAccounts()).rejects.toThrow(SalesforceConnectionError);
    });

    it('should throw SalesforceQueryError on query failure', async () => {
      mockConnection.query.mockRejectedValue(new Error('Query failed'));
      
      await expect(service.queryAccounts()).rejects.toThrow(SalesforceQueryError);
    });
  });

  describe('getAccount', () => {
    const mockAccount = {
      Id: '001',
      Name: 'Test Account',
      Type: 'Customer'
    };

    beforeEach(async () => {
      await service.connect();
      mockConnection.retrieve.mockResolvedValue(mockAccount);
    });

    it('should retrieve account by ID', async () => {
      const result = await service.getAccount('001');
      
      expect(mockConnection.sobject).toHaveBeenCalledWith('Account');
      expect(mockConnection.retrieve).toHaveBeenCalledWith('001');
      expect(result).toEqual(mockAccount);
    });

    it('should throw SalesforceNotFoundError when account not found', async () => {
      mockConnection.retrieve.mockResolvedValue({});
      
      await expect(service.getAccount('999')).rejects.toThrow(SalesforceNotFoundError);
    });

    it('should throw SalesforceNotFoundError on 404 error', async () => {
      mockConnection.retrieve.mockRejectedValue({ 
        errorCode: 'NOT_FOUND',
        statusCode: 404 
      });
      
      await expect(service.getAccount('999')).rejects.toThrow(SalesforceNotFoundError);
    });
  });

  describe('executeQuery', () => {
    const mockQueryResult = {
      totalSize: 1,
      done: true,
      records: [{ Id: '001', Name: 'Test' }]
    };

    beforeEach(async () => {
      await service.connect();
      mockConnection.query.mockResolvedValue(mockQueryResult);
    });

    it('should execute custom SOQL query', async () => {
      const query = 'SELECT Id, Name FROM Contact LIMIT 5';
      const result = await service.executeQuery(query);
      
      expect(mockConnection.query).toHaveBeenCalledWith(query);
      expect(result).toEqual(mockQueryResult);
    });

    it('should throw SalesforceQueryError on invalid query', async () => {
      mockConnection.query.mockRejectedValue(new Error('Invalid SOQL'));
      
      await expect(service.executeQuery('INVALID QUERY')).rejects.toThrow(SalesforceQueryError);
    });
  });
});