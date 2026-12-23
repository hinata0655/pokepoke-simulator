# ポケポケ対戦シミュレーター — Supabase認証セットアップ

## 実装内容
- メールアドレスとパスワードでの新規登録・ログイン
- メールによるパスワード再設定、ログアウト
- Supabase Authによるセッション保持とトークン自動更新
- ユーザー単位のクラウド保存（カード・デッキ・対戦履歴・自動対戦履歴）
- Row Level Security (RLS) によるユーザー間のデータ分離
- 初回ログイン時にブラウザ内データとクラウドデータを統合

## 初期設定が必要です
このリポジトリにはSupabaseプロジェクトURLと公開用キーがまだありません。以下の設定が終わるまではログインできません。

### 1. Supabaseプロジェクトを作成
1. https://supabase.com/ にログインし、New projectを選択。
2. Project Settings → API（またはConnect）を開く。
3. Project URLとpublishable key（旧anon public key）を控える。

**重要:** ブラウザに置いてよいのはProject URLとpublishable/anon public keyだけです。service_role key、secret key、DBパスワードは絶対に公開しないでください。

### 2. 接続情報
supabase-config.example.jsをsupabase-config.jsにコピーし、urlとanonKeyを設定してください。supabase-config.jsはGitへコミットしないでください（.gitignore設定済み）。

### 3. DBと権限
Supabase Dashboard → SQL Editorでsupabase-schema.sqlを実行してください。RLSが有効になり、ログインユーザーは自分のuser_idの行だけ読み書きできます。

### 4. Auth設定
Supabase Dashboard → Authentication → URL ConfigurationでSite URLとRedirect URLsに公開するGitHub Pages URLを設定してください。Email Providerを有効にし、メール確認を有効にした場合は確認メールのリンクを開きます。

### 5. GitHub Pagesへの設定
現状の静的Pagesでは、未追跡のローカル設定ファイルは自動公開されません。GitHub Actions Secrets等を使ってデプロイ時にsupabase-config.jsを生成する必要があります。公開キーでもRLSを必ず有効にしてください。

## 同期の仕様と制限
- データはuser_dataのJSONB列へユーザーごとに保存。
- 初回ログイン時はID単位で統合（ローカル側の値を優先）。
- 変更検出は約3秒間隔の簡易ポーリング。
- 同じアカウントを複数端末で同時編集した場合の競合解決は未実装。後から保存された変更が優先される可能性があります。
- localStorageのデータは同期完了まで端末内にも残ります。

## セキュリティ
- パスワードはアプリ独自のDBやlocalStorageに保存しません。Supabase Authへ直接渡します。
- セッション管理とトークン更新はSupabase JS SDKに任せます。
- service_role keyをブラウザへ置かないでください。
- RLSを有効にせず公開しないでください。
