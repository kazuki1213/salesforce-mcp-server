# Salesforce MCP Server - トラブルシューティング

## 🔧 Account情報が取得できない場合

### 1. 認証エラー (INVALID_LOGIN)
**症状**: "Invalid username, password, security token; or user locked out"

**解決方法**:
1. **セキュリティトークンを取得**
   - Salesforceにログイン
   - 設定 → 個人情報 → セキュリティトークンのリセット
   - メールで受信したトークンを`.env`の`SF_TOKEN`に設定

2. **.envファイルの設定例**
   ```env
   SF_INSTANCE_URL=https://test.salesforce.com  # Sandboxの場合
   # SF_INSTANCE_URL=https://login.salesforce.com  # 本番の場合
   SF_USERNAME=your-username@example.com
   SF_PASSWORD=your-password
   SF_TOKEN=your-security-token-from-email
   ```

3. **パスワードの確認**
   - 特殊文字が含まれる場合は正しくエスケープされているか確認

### 2. 権限エラー
**症状**: "insufficient access rights on cross-reference id"

**解決方法**:
- Salesforceユーザープロファイルで「APIの有効化」を確認
- オブジェクトレベルのセキュリティ設定を確認
- 必要な権限セットを割り当て

### 3. ネットワークエラー
**症状**: "getaddrinfo ENOTFOUND"

**解決方法**:
- インスタンスURLが正しいか確認
- プロキシ設定が必要な場合は環境変数を設定
- ファイアウォールがSalesforce APIをブロックしていないか確認

## 🏃 クイックテスト

### 接続テスト
```bash
# 接続状態を確認
node test-connection.js
```

### Claude Desktopでテスト
1. "testConnection"ツールを実行
2. エラーメッセージを確認
3. 必要な設定を調整

## 📝 デモモードでの動作

実際のSalesforce接続ができない場合でも、デモモードで基本機能を確認できます：

- **getAccount**: デモアカウントを返す
- **listAccounts**: デモアカウント一覧を返す
- **testConnection**: 接続状態と設定方法を表示

## 🆘 サポート

問題が解決しない場合：
1. エラーログを確認
2. .envファイルの設定を再確認
3. Salesforce管理者に権限を確認