# 開発・運用ガイド

## 実行環境と確認

Node.js 24.x、npm、`package-lock.json`を使う。初回は`npm ci`、通常開発は`npm run dev`。型・回帰・本番ビルドのコマンドは[README](../README.md#検証)を参照。

- `check:deadline`：JSTの日付／時刻／タイマー境界。実通信なし。
- `check:apply-button`：happy-domと実コンポーネントで応募ボタンを描画。実通信なし。
- `check:site-logic`：探すページのページ番号・月の名前、締切順、開催日の表示、Cronの認証。実通信なし。
- `check:notion-fetch`：fetchを差し替えて429・期限・並列・ページング・書込非再試行などを確認。実Notionへ通信しない。
- `check:bot-metadata`：起動中の本番ビルドのsitemapからカテゴリを選び、Googlebotスマホ／PCとGPTBotのhead内メタデータを確認。実コンテンツとNotion読取が必要。
- ビルドでは`generateStaticParams`などがNotionを読む。ネットワーク、API権限、一時的なレート制限でも失敗する。空データへ置き換えて成功扱いにしない。
- `npm run lint`はESLint 9のflat config（`eslint.config.mjs`）で`next/core-web-vitals`と`next/typescript`を検証。`--max-warnings=0`で警告も失敗する。`next.config.ts`の`ignoreDuringBuilds: true`は維持し、ビルドとは別に実行する。
- `npm run typecheck`は`next typegen && tsc --noEmit --incremental false`。未追跡の`next-env.d.ts`と`.next/types`がないfresh checkoutでもルート型を生成できる。記事取得・ページ生成は行わない。

## 環境変数

`.env.local`はGit対象外。値は共有資料、ログ、PRに貼らない。以下は**変数名と用途のみ**。本番の実設定や有効性を保証する一覧ではない。

| 変数 | 用途／必要な場面 |
|---|---|
| `NOTION_TOKEN`・`NOTION_DATABASE_ID` | 記事取得・静的生成。通常の開発とビルドで必要 |
| `NOTION_MAX_CONCURRENCY` | Notion読取のプロセス内同時数。既定値・上限は`notion-fetch.ts`を参照 |
| `NEXT_PUBLIC_BASE_URL` | 公開URL。未指定時の既定値は`src/constants/site.ts` |
| `NEXT_PUBLIC_GA_ID` | ブラウザ向けGA4測定ID。秘密情報ではない |
| `SUPABASE_URL`・`SUPABASE_SERVICE_ROLE_KEY` | サーバー側の計測保存、人気タグ、管理集計、問い合わせ。service roleは公開禁止 |
| `ADMIN_USER`・`ADMIN_PASSWORD` | `/admin`のBasic認証。未設定時は401 |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`・`TURNSTILE_SECRET_KEY` | 問い合わせフォームの表示・サーバー検証。公開キーと秘密キーを区別する |
| `CONTACT_IP_HASH_SECRET` | 問い合わせのIPハッシュ・レート制限 |
| `LINE_CHANNEL_ACCESS_TOKEN` | 週次LINE配信と問い合わせ通知 |
| `LINE_ADMIN_USER_ID` | 問い合わせの運営者宛通知。未設定時は通知しない |
| `CRON_SECRET` | Cron APIのBearer認証。未設定時も拒否 |
| `CLOUDINARY_CLOUD_NAME`・`CLOUDINARY_API_KEY`・`CLOUDINARY_API_SECRET` | 画像アップロード。既存画像の表示だけならアップロード資格情報は不要 |
| `IMPORT_API_TOKEN` | `/api/upload-image`の認証 |
| `VERCEL_ENV`・`NODE_ENV` | 実行環境が設定。計測保存、Turnstileのホスト検証、開発用CSPなどに影響 |
| `RUN_MODE`・`PLAN`・`OUT` | 画像運用スクリプトの実行モード・計画・出力先 |
| `BEE_NOTION_METRICS_FILE` | `measure-notion-fetch.cjs`の計測出力先 |

`NEXT_PUBLIC_`はブラウザへ埋め込まれる。トークン、service role、パスワード、秘密キーには付けない。`SUPABASE_SERVICE_ROLE_KEY`を使うクライアントは`server-only`で保護されている。

GASの`NOTION_TOKEN`・`NOTION_DATABASE_ID`は環境変数ではなく別スクリプト内のプレースホルダー。実配備先のトリガーや資格情報はこのリポジトリから確認できない。実値をソースへ書いてコミットせず、配備先のScript Properties等による管理を別途検討する。

## 読取と更新を分ける

| 対象 | 副作用／扱い |
|---|---|
| 通常のページ・ビルド | Notionの読取。書込関数はビルド経路から呼ばない |
| `src/lib/notion-fetch.ts` | 通信・期限・キュー・再試行。読取と書込を分離、書込は自動再試行しない |
| `src/lib/notion.ts` | 記事変換・取得・キャッシュとCron用の更新関数。呼出元まで確認する |
| `migrate-images` | **`RUN_MODE=dry`以外は更新モード**。通常検証として実行しない |
| `replace-cover-images` | `RUN_MODE`必須。`dry`でも外部読取とローカル保存あり、`apply`でCloudinary・Notionを更新 |
| `notion-form-submit.gs` | フォーム送信でNotionへ新規登録する。Next.jsの検証対象外 |
| `/api/unpublish-expired` | Notionの公開日補完・締切済み記事の非公開化。疎通確認として呼ばない |
| `/api/line-notify` | LINEへ外部送信。疎通確認として呼ばない |
| `/api/contact`・`/api/track`・`/api/upload-image` | DB保存・通知・画像アップロードあり。実データで自動検証しない |
| `docs/db/*.sql` | 本番DB向けの履歴・手動適用資料。全ファイルを順に流す仕組みではない |

`vercel.json`のCronはUTC指定。LINE通知は金曜00:00 UTC＝金曜09:00 JST、自動非公開は毎日15:05 UTC＝翌日00:05 JST。

## 変更の進め方

1. 作業ツリーと最新mainを確認し、専用ブランチを使う。未コミット変更を上書きしない。
2. 実装と歴史資料を区別する。現在の仕様の根拠はコード、過去の判断や検証はdocsの記録。
3. 変更に関係する回帰チェック、TypeScript、本番ビルドを実行し、必要なら本番サーバーのメタデータを確認する。
4. 成功／失敗／未確認を区別してDraft PRに記載。mainへの直接変更、外部データ更新、ブランチ削除は別の操作として扱う。

ブランチ整理は[監査](repository-audit.md)を参照。調査時にマージ済みでも、その後コミットが増えていないか削除直前に再確認する。

## PRチェックの実装

`.github/workflows/pr-checks.yml`はmain向けの`pull_request`で起動する（Draftも対象）。Node 24を`.nvmrc`から選び、次を順に実行する。

1. `npm ci --ignore-scripts --no-audit --no-fund`
2. `npm run lint`
3. `npm run typecheck`
4. `npm run check:deadline`
5. `npm run check:apply-button`
6. `npm run check:admin-todos`
7. `npm run check:site-logic`
8. `npm run check:notion-fetch`

Notion・Supabase・LINE等の認証情報は設定せず、Secretsも参照しない。Notion通信テストは自身でfetchをモックに置き換え、固定のダミートークンを使用する。`pull_request_target`は使わず、権限はcontents:read、checkoutの資格情報保持なし、公式ActionsをコミットSHA固定、同じPRの旧実行はキャンセル、タイムアウト10分。npmのlifecycle scriptsは実行しない（検証に必要なパッケージはこの条件で確認）。

本番ビルドは記事の静的生成に実Notionのデータ・読取資格情報が必要。fork PRへのSecrets提供、実データの埋め込み、空データを返してビルドを成功させる変更は行わず、Actionsには含めない。既存Vercelデプロイのビルドとは別のチェックとして扱う。ネットワークから独立した本番ビルドが必要になった場合は、データ層を変える前にfixture設計を別途検討する。

### lint導入時の違反と最小修正

初回は23エラー・3警告。22エラーはNotionテストの`useFakeClock`／`useRealClock`をReact Hookと判定したもの。`setFakeClock`／`setRealClock`へ名称のみ変更した。1エラーは意図的なCommonJSプリロードのrequireで、`.cjs`だけ`no-require-imports`を無効化した。

警告は、計測スクリプトでarguments経由で転送しているinitに理由付きの1行抑制、検索の不要なexhaustive-deps抑制の削除、Service Workerのバージョン定数を設定側で名前限定の除外として対応。Service Workerは内容変更で更新・activate処理が走るため、今回バイト列を維持した。Next設定・Hookの依存配列・検索ロジックは変更していない。結果は0エラー・0警告。

設定は[Next.js 15の公式ESLint手順](https://nextjs.org/docs/15/app/api-reference/config/eslint)のFlatCompat方式。`@eslint/eslintrc`は直接開発依存として宣言し、既存lockfileの3.3.6を維持する。生成物・Next自動宣言・ローカル設定を除き、src・scripts・public・ルートのJS/TS設定を検査する。GASは別実行環境で、このESLintの対象拡張子に含めない。

導入時のローカル検証では、Git対象ファイルだけの一時コピーを作り、env／node_modules／.next／next-env.d.tsを持たない状態から依存を復元して、CIと同じ手順を確認する。既存のローカルenvやビルド成果物を成功条件にしない。

検証結果（2026-11-25 JST）：一時コピーでのnpm ci、lint（0エラー・0警告）、ルート型生成＋TypeScript、締切回帰、応募UI回帰11項目、Notion通信回帰55項目がすべて成功。インストール後の検証は環境変数を最小限にし、Nodeのfetch・net・tls通信を拒否する一時フックを使って実行した。資格情報・既存成果物・実Notion通信がなくても通ることを確認済み。フックは検証用一時ファイルで、製品コードやCI設定には追加していない。Workflow YAMLの構文とPRトリガー・読取権限・8ステップも確認した。
