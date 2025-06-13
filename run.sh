#!/bin/bash
# Salesforce MCP Server Runner - Real Connection

# Set PATH to include node
export PATH="/Users/kazuki.nozawa/.anyenv/envs/nodenv/versions/22.14.0/bin:$PATH"

# Change to script directory
cd "$(dirname "$0")"

# Check if .env file exists
if [ ! -f .env ]; then
    echo "Error: .env file not found!" >&2
    echo "Please create a .env file with:" >&2
    echo "  SF_USERNAME=your-salesforce-username" >&2
    echo "  SF_PASSWORD=your-salesforce-password" >&2
    echo "  SF_TOKEN=your-security-token" >&2
    echo "  SF_INSTANCE_URL=https://your-instance.salesforce.com" >&2
    exit 1
fi

# Load environment variables
source .env

# Validate required environment variables
if [ -z "$SF_USERNAME" ] || [ -z "$SF_PASSWORD" ]; then
    echo "Error: Missing required environment variables!" >&2
    echo "Please ensure SF_USERNAME and SF_PASSWORD are set in your .env file" >&2
    exit 1
fi

# Output to stderr to avoid interfering with JSON communication
echo "Connecting to Salesforce..." >&2
echo "Instance URL: ${SF_INSTANCE_URL:-https://login.salesforce.com}" >&2
echo "Username: $SF_USERNAME" >&2

# Run the main server
exec npx tsx src/index.ts