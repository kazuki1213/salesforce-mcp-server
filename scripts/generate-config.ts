#!/usr/bin/env tsx
/**
 * Configuration generator for Claude Desktop
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import readline from 'readline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      resolve(answer);
    });
  });
}

async function main() {
  console.log('🔧 Salesforce MCP Server Configuration Generator\n');

  // Check if .env exists
  const envPath = path.join(projectRoot, '.env');
  let envConfig: Record<string, string> = {};

  if (fs.existsSync(envPath)) {
    console.log('📄 Found existing .env file\n');
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const [key, value] = line.split('=');
      if (key && value) {
        envConfig[key.trim()] = value.trim();
      }
    });
  }

  // Collect Salesforce credentials
  console.log('Please provide your Salesforce credentials:\n');

  const instanceUrl = await question(
    `Salesforce Instance URL (${envConfig.SF_INSTANCE_URL || 'https://login.salesforce.com'}): `
  ) || envConfig.SF_INSTANCE_URL || 'https://login.salesforce.com';

  const username = await question(
    `Salesforce Username${envConfig.SF_USERNAME ? ` (${envConfig.SF_USERNAME})` : ''}: `
  ) || envConfig.SF_USERNAME;

  const password = await question(
    `Salesforce Password${envConfig.SF_PASSWORD ? ' (using existing)' : ''}: `
  ) || envConfig.SF_PASSWORD;

  const token = await question(
    `Salesforce Security Token${envConfig.SF_TOKEN ? ' (using existing)' : ''}: `
  ) || envConfig.SF_TOKEN || '';

  // Update .env file
  const newEnvContent = `
SF_INSTANCE_URL=${instanceUrl}
SF_USERNAME=${username}
SF_PASSWORD=${password}
SF_TOKEN=${token}
LOG_LEVEL=info
`.trim();

  fs.writeFileSync(envPath, newEnvContent);
  console.log('\n✅ Updated .env file');

  // Generate Claude Desktop config
  const claudeConfig = {
    mcpServers: {
      "salesforce-mcp": {
        command: "node",
        args: [path.join(projectRoot, "dist", "index.js")],
        cwd: projectRoot,
        env: {
          SF_INSTANCE_URL: instanceUrl,
          SF_USERNAME: username,
          SF_PASSWORD: password,
          SF_TOKEN: token
        }
      }
    }
  };

  // Save config to project directory
  const configPath = path.join(projectRoot, 'claude_desktop_config.json');
  fs.writeFileSync(configPath, JSON.stringify(claudeConfig, null, 2));
  console.log(`✅ Generated claude_desktop_config.json`);

  // Determine Claude Desktop config location
  let claudeConfigDir: string;
  switch (os.platform()) {
    case 'darwin':
      claudeConfigDir = path.join(os.homedir(), 'Library', 'Application Support', 'Claude');
      break;
    case 'win32':
      claudeConfigDir = path.join(process.env.APPDATA || '', 'Claude');
      break;
    default:
      claudeConfigDir = path.join(os.homedir(), '.config', 'Claude');
  }

  console.log(`\n📋 Next steps:\n`);
  console.log(`1. Build the server:`);
  console.log(`   npm run build\n`);
  console.log(`2. Copy the configuration to Claude Desktop:`);
  console.log(`   cp "${configPath}" "${path.join(claudeConfigDir, 'claude_desktop_config.json')}"\n`);
  console.log(`3. Restart Claude Desktop\n`);
  console.log(`4. Use natural language to interact with Salesforce:`);
  console.log(`   - "Show me all accounts created this month"`);
  console.log(`   - "Create a new opportunity for Acme Corp"`);
  console.log(`   - "Update contact email for John Doe"`);

  // Test connection option
  const testConnection = await question('\nWould you like to test the Salesforce connection now? (y/n): ');
  
  if (testConnection.toLowerCase() === 'y') {
    console.log('\n🔍 Testing Salesforce connection...');
    try {
      // Dynamic import to avoid top-level await issues
      const jsforce = await import('jsforce');
      const conn = new jsforce.default.Connection({
        loginUrl: instanceUrl
      });
      
      await conn.login(username, password + token);
      console.log('✅ Successfully connected to Salesforce!');
      console.log(`   Instance: ${conn.instanceUrl}`);
      console.log(`   User ID: ${conn.userInfo?.id}`);
      
      await conn.logout();
    } catch (error: any) {
      console.error('❌ Connection failed:', error.message);
      console.log('\nPlease check your credentials and try again.');
    }
  }

  rl.close();
}

main().catch(error => {
  console.error('Error:', error);
  rl.close();
  process.exit(1);
});