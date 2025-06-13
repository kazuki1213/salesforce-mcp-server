#!/bin/bash

echo "🚀 Salesforce MCP Server Setup"
echo "=============================="
echo ""

# Check if .env exists
if [ -f .env ]; then
    echo "⚠️  Found existing .env file"
    read -p "Do you want to update it? (y/N): " update_env
    if [[ ! "$update_env" =~ ^[Yy]$ ]]; then
        echo "Using existing configuration."
        SKIP_ENV=true
    fi
else
    echo "Creating .env file..."
    cp .env.example .env 2>/dev/null || touch .env
fi

if [ "$SKIP_ENV" != "true" ]; then
    # Collect Salesforce credentials
    echo ""
    echo "Please provide your Salesforce credentials:"
    echo ""

    read -p "Salesforce Instance URL (default: https://login.salesforce.com): " input_url
    SF_INSTANCE_URL=${input_url:-https://login.salesforce.com}

    read -p "Salesforce Username (email): " SF_USERNAME
    read -sp "Salesforce Password: " SF_PASSWORD
    echo ""
    read -p "Salesforce Security Token (optional): " SF_TOKEN

    # Update .env file
    cat > .env << EOF
SF_INSTANCE_URL=$SF_INSTANCE_URL
SF_USERNAME=$SF_USERNAME
SF_PASSWORD=$SF_PASSWORD
SF_TOKEN=$SF_TOKEN
LOG_LEVEL=info
EOF

    echo ""
    echo "✅ Updated .env file"
fi

# Install dependencies
echo ""
echo "Installing dependencies..."
npm install

# Build the project
echo ""
echo "Building the project..."
npm run build

# Get the current directory
CURRENT_DIR=$(pwd)

# Create Claude Desktop config
echo ""
echo "Creating Claude Desktop configuration..."

CLAUDE_CONFIG='{
  "mcpServers": {
    "salesforce": {
      "command": "node",
      "args": ["'$CURRENT_DIR'/dist/server.js"],
      "env": {
        "SF_INSTANCE_URL": "'$SF_INSTANCE_URL'",
        "SF_USERNAME": "'$SF_USERNAME'",
        "SF_PASSWORD": "'$SF_PASSWORD'",
        "SF_TOKEN": "'$SF_TOKEN'"
      }
    }
  }
}'

echo "$CLAUDE_CONFIG" > claude_desktop_config.json
echo "✅ Created claude_desktop_config.json"

# Detect OS and show instructions
echo ""
echo "📋 Next Steps:"
echo "=============="
echo ""

if [[ "$OSTYPE" == "darwin"* ]]; then
    CONFIG_DIR="$HOME/Library/Application Support/Claude"
    echo "1. Copy the configuration to Claude Desktop:"
    echo "   cp claude_desktop_config.json \"$CONFIG_DIR/claude_desktop_config.json\""
elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "win32" ]]; then
    CONFIG_DIR="%APPDATA%\\Claude"
    echo "1. Copy the configuration to Claude Desktop:"
    echo "   copy claude_desktop_config.json \"$CONFIG_DIR\\claude_desktop_config.json\""
else
    CONFIG_DIR="$HOME/.config/Claude"
    echo "1. Copy the configuration to Claude Desktop:"
    echo "   cp claude_desktop_config.json \"$CONFIG_DIR/claude_desktop_config.json\""
fi

echo ""
echo "2. Restart Claude Desktop"
echo ""
echo "3. Try these commands in Claude:"
echo "   - \"Show me all accounts\""
echo "   - \"Create a contact named John Doe\""
echo "   - \"Query opportunities closing this month\""
echo ""
echo "✨ Setup complete!"