export interface SalesforceCredentials {
  clientId: string;
  clientSecret: string;
  username: string;
  password: string;
  securityToken?: string;
  loginUrl?: string;
}

export interface SalesforceTokens {
  accessToken: string;
  refreshToken?: string;
  instanceUrl: string;
  id: string;
  issuedAt: string;
  signature: string;
}

export interface AuthConfig {
  loginUrl: string;
  apiVersion: string;
  maxRetries: number;
  retryDelay: number;
}

export interface SecretShard {
  index: number;
  data: string;
  checksum: string;
}

export interface ZKProof {
  commitment: string;
  challenge: string;
  response: string;
  timestamp: number;
}