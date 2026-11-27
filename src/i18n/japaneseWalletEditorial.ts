/** Current wallet terminology. Protocol names remain literal product names. */
export const JAPANESE_WALLET_EDITORIAL: Readonly<Record<string, string>> = {
  Navigate: "メニュー",
  Daily: "日常の操作",
  Grow: "資産運用",
  Governance: "ガバナンス",
  Send: "送金",
  Receive: "受け取り",
  Recipient: "送金先",
  "Send Points": "ポイントを送る",
  "Send offline payment": "オフラインで支払う",
  "Send to online wallet": "オンラインウォレットへ送金",
  "Transfer assets via Torii": "Torii経由で資産を送金",
  Amount: "金額",
  "Available balance": "利用可能な残高",
  "Balances unavailable": "残高を取得できません",
  "Unable to load wallet balances.": "ウォレットの残高を読み込めません。",
  "Amount exceeds available {label} ({amount} {symbol}).":
    "金額が利用可能な{label}（{amount} {symbol}）を超えています。",
  "{label} must be greater than zero.":
    "{label}は0より大きい値にしてください。",
  "Account registration": "アカウント登録",
  "Account {accountId} saved locally.":
    "アカウント {accountId} をこのデバイスに保存しました。",
  "Active account": "使用中のアカウント",
  "Add another wallet": "ウォレットを追加",
  "Address copied.": "アドレスをコピーしました。",
  "Address copy failed.": "アドレスをコピーできませんでした。",
  Advanced: "詳細設定",
  "Advanced settings": "詳細設定",
  "Advanced wallet details": "ウォレットの詳細情報",
  "Technical details": "技術情報",
  "Wallet technical details": "ウォレットの技術情報",
  "Approve connection?": "接続を承認しますか？",
  "Approve request": "リクエストを承認",
  "Approve signing request?": "署名リクエストを承認しますか？",
  "Approving…": "承認中…",
  "Asset ID": "資産ID",
  "Asset transfers": "資産の送金",
  "Block height": "ブロック高",
  "Check & Save": "確認して保存",
  "Checking endpoint identity…": "サーバーの識別情報を確認中…",
  "Checking…": "確認中…",
  "Choose a destination": "移動先を選択",
  "Clipboard access failed. Copy the phrase manually.":
    "クリップボードを使用できません。フレーズを手動でコピーしてください。",
  Close: "閉じる",
  "Copy address": "アドレスをコピー",
  "Copy phrase": "フレーズをコピー",
  "Create wallet": "ウォレットを作成",
  "Confirm that you stored the recovery phrase.":
    "リカバリーフレーズを保存したことを確認してください。",
  "Confirming the endpoint matches the configured network.":
    "サーバーが設定済みのネットワークと一致することを確認しています。",
  "Default endpoint restored.": "既定のサーバーに戻しました。",
  Endpoint: "サーバー",
  "Endpoint identity could not be verified. Reads remain available.":
    "サーバーの識別情報を確認できませんでした。読み取り機能は利用できます。",
  "Endpoint identity verified and saved.":
    "サーバーの識別情報を確認し、設定を保存しました。",
  "Endpoint saved in read-only mode: {message}":
    "読み取り専用でサーバーを保存しました：{message}",
  "Endpoint saved.": "サーバー設定を保存しました。",
  "Enter a recovery phrase.": "リカバリーフレーズを入力してください。",
  "Enter a valid Torii endpoint URL.":
    "有効なToriiサーバーのURLを入力してください。",
  "Failed to render QR.": "QRコードを表示できませんでした。",
  From: "送金元",
  "Generate recovery phrase": "リカバリーフレーズを生成",
  "Generate your account keys, store a recovery phrase, and save the wallet locally.":
    "アカウントの鍵を生成し、リカバリーフレーズを保管して、ウォレットをこのデバイスに保存します。",
  "Governance writes": "ガバナンスの操作",
  "Invalid recovery phrase": "リカバリーフレーズが無効です",
  "IrohaConnect approved.": "IrohaConnectの接続を承認しました。",
  "IrohaConnect connection rejected.": "IrohaConnectの接続を拒否しました。",
  "IrohaConnect request": "IrohaConnectのリクエスト",
  "Last checked": "最終確認",
  "Load recovery phrase": "リカバリーフレーズを読み込む",
  Missing: "なし",
  "Network connection is unavailable. Reload and try again.":
    "ネットワークに接続できません。再読み込みして、もう一度お試しください。",
  "No active wallet": "使用中のウォレットはありません",
  "No assets found for this account.": "このアカウントに資産はありません。",
  "No saved wallets yet. Complete the wallet setup form to add one.":
    "保存済みのウォレットはありません。設定フォームからウォレットを追加してください。",
  "Not observed": "未確認",
  "Not provided": "未指定",
  "Open settings": "設定を開く",
  "Open wallet": "ウォレットを開く",
  "Payment details": "送金の詳細",
  Present: "あり",
  "QR share failed.": "QRコードを共有できませんでした。",
  "QR shared.": "QRコードを共有しました。",
  "Read only": "読み取り専用",
  Ready: "準備完了",
  "Recovery Phrase": "リカバリーフレーズ",
  "Recovery phrase": "リカバリーフレーズ",
  "Recovery Phrase Length": "リカバリーフレーズの単語数",
  "Recovery phrase must contain 12 or 24 words.":
    "リカバリーフレーズは12単語または24単語で入力してください。",
  "Backup Recovery Phrase": "リカバリーフレーズをバックアップ",
  Refresh: "更新",
  "Refreshing…": "更新中…",
  "Request type": "リクエストの種類",
  "Restore from recovery phrase": "リカバリーフレーズから復元",
  "Restore wallet": "ウォレットを復元",
  "Restore your wallet from a recovery phrase and save it locally.":
    "リカバリーフレーズからウォレットを復元し、このデバイスに保存します。",
  "Restoring…": "復元中…",
  "Review connection details before approving.":
    "承認する前に接続の詳細を確認してください。",
  "Review the exact request before allowing the connected app to use this wallet.":
    "接続先のアプリにウォレットの使用を許可する前に、リクエストの内容を確認してください。",
  "Review the requesting app details before allowing it to send wallet requests.":
    "ウォレットへのリクエストを許可する前に、接続を求めているアプリの詳細を確認してください。",
  "Save without checking": "確認せずに保存",
  "Saved Wallets": "保存済みウォレット",
  "Scan a wallet-role QR from an app to connect it to this wallet. Every signing request still requires your approval.":
    "アプリに表示されたウォレット接続用QRコードを読み取って接続します。署名リクエストは毎回承認が必要です。",
  "Scan payment QR": "支払い用QRコードを読み取る",
  "Secure OS-backed key storage is unavailable on this device.":
    "このデバイスでは、OSが提供する安全な鍵の保管機能を利用できません。",
  "Select a signing algorithm supported by this wallet.":
    "このウォレットに対応する署名アルゴリズムを選択してください。",
  "Share QR": "QRコードを共有",
  "Signing payload preview": "署名対象データのプレビュー",
  "Skip to content": "本文へ移動",
  "Staking writes": "ステーキングの操作",
  "Subscription writes": "サブスクリプションの操作",
  Supported: "対応",
  "The active endpoint does not advertise IrohaConnect session writes.":
    "現在のサーバーでは、IrohaConnectセッションの操作への対応を確認できません。",
  "No supported wallet signing algorithm is available.":
    "ウォレットに対応する署名アルゴリズムを利用できません。",
  "This endpoint does not advertise the required asset transfer operation.":
    "このサーバーでは、必要な資産送金操作への対応を確認できません。",
  "This wallet is saved locally. Balances stay empty until the account appears on-chain or receives an asset.":
    "ウォレットはこのデバイスに保存されています。アカウントがチェーンに登録されるか、資産を受け取ると残高が表示されます。",
  "Transaction failed.": "取引に失敗しました。",
  "Transfer finalized": "送金が確定しました",
  "Transfer finalized in block {height}: {hash}":
    "ブロック {height} で送金が確定しました：{hash}",
  "Unable to inspect endpoint identity.":
    "サーバーの識別情報を確認できません。",
  Unavailable: "利用できません",
  "Wait for endpoint capability inspection to finish.":
    "サーバーの対応機能の確認が終わるまでお待ちください。",
  "Waiting for wallet request...": "ウォレットへのリクエストを待っています…",
  "Wallet details": "ウォレットの詳細",
  "Wallet name": "ウォレット名",
  "Wallet token": "ウォレットトークン",
  "Wallet {accountId} restored locally.":
    "ウォレット {accountId} をこのデバイスに復元しました。",
  "Writes are blocked until the endpoint identity is verified.":
    "サーバーの識別情報を確認するまで、書き込み操作は利用できません。",
  "Writes blocked": "書き込み操作は利用できません",
  "Write these words down in order. They restore your wallet.":
    "これらの単語を順番どおりに書き留めてください。ウォレットの復元に必要です。",
  Torii: "Torii",
  "Torii Connection": "Torii接続",
  "Torii connection is required.": "Toriiへの接続が必要です。",
  "Torii control deck": "Torii管理画面",
  "Torii responded successfully.": "Toriiから応答を受信しました。",
  "Torii unavailable": "Toriiに接続できません",
  "Torii URL": "ToriiのURL",
  "Modern Torii-connected wallet": "Toriiに接続するウォレット",
  "No response from Torii.": "Toriiから応答がありません。",
  "Metrics unavailable. Check Torii status.":
    "統計情報を取得できません。Toriiの接続状況を確認してください。",
  "Allowances come from Torii offline policies. Sync to refresh remaining amounts and expiry.":
    "利用枠はToriiのオフラインポリシーに基づきます。同期すると残りの金額と有効期限が更新されます。",
  "Register a hardware-backed offline wallet (e.g., macOS Secure Enclave) to keep your offline keys safer. Registration stays on-device; no data is sent to Torii.":
    "オフライン用の鍵を保護するため、macOS Secure Enclaveなどを使用するウォレットを登録します。登録情報はこのデバイスに保存され、Toriiには送信されません。",
};
