# Salesforce MCP Server - Quick Start Guide

## 🚀 5分で動作確認

### 1. インストール（完了済み）
```bash
cd salesforce-mcp-server
npm install
```

### 2. 動作テスト
```bash
./run.sh
# または
npm run dev
```

### 3. Claude Desktop設定

#### macOSの場合:
```bash
# 設定ファイルの場所
~/Library/Application Support/Claude/claude_desktop_config.json
```

以下の内容をコピー＆ペースト:
```json
{
  "mcpServers": {
    "salesforce": {
      "command": "/Users/kazuki.nozawa/Projects/Claude-Code-Communication/salesforce-mcp-server/run.sh",
      "args": [],
      "env": {
        "SF_INSTANCE_URL": "https://login.salesforce.com",
        "SF_USERNAME": "your-username@example.com",
        "SF_PASSWORD": "your-password",
        "SF_TOKEN": "your-security-token"
      }
    }
  }
}
```

**重要**: `command`のパスは絶対パスで指定してください。

### 4. Claude Desktopを再起動

### 5. 動作確認
Claude Desktopで以下を試してください:
- "Salesforceのアカウント一覧を表示して"
- "新しい連絡先を作成して"

## 🛠️ トラブルシューティング

### "spawn node ENOENT"エラーの場合
- run.shスクリプトを使用（既に設定済み）
- またはnodeの絶対パスを指定

### サーバーが起動しない場合
```bash
# 手動で動作確認
./run.sh
# ログを確認
```

### Salesforce接続エラーの場合
- 現在はデモモードで動作
- 実際の接続には.envファイルの設定が必要

## 📝 利用可能なツール
- **getAccount**: アカウント情報取得
- **listAccounts**: 全アカウント一覧  
- **createContact**: 連絡先作成
- **queryDemo**: 自然言語クエリ

## ✅ 成功！
これでSalesforce MCP Serverが使用可能です！