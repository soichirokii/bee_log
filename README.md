# BEE log

10代のための課外活動メディア。Notionの公開記事を取得し、活動の検索・詳細表示・応募先への案内を提供するNext.jsアプリです。

## 開発を始める

Node.js **24.x**（`.nvmrc`）とnpmを使用します。依存関係は`package-lock.json`で固定します。

```bash
npm ci
# .env.local に必要な設定を用意する（docs/development.md 参照）
npm run dev
```

[http://localhost:3000](http://localhost:3000)を開きます。記事取得にはNotionの読取権限が必要です。認証情報はGitへ追加しません。

## 構成

| 場所 | 役割 |
|---|---|
| `src/app/(site)/` | トップ、About、お問い合わせ、規約、管理画面。括弧内はURLに含まれない |
| `src/app/search/`・`src/app/posts/[slug]/` | 活動検索・記事詳細 |
| `src/app/api/` | 計測、問い合わせ、画像、LINE通知、自動非公開API |
| `src/app/components/`・`src/components/` | UI部品。後者には共通の画像フォールバック |
| `src/lib/`・`src/constants/`・`src/types/` | Notion通信、締切、検索、計測などのロジック・定義 |
| `public/` | ロゴ、PWA、OGPなどの静的アセット |
| `scripts/` | 回帰チェック・計測・画像の運用スクリプト |
| `docs/` | 開発案内、設計資料、変更記録、手動適用SQL |
| `notion-form-submit.gs` | Google Forms→Notion登録用のGAS。Next.jsとは別の実行環境 |

主な構成はNext.js 15／React 19／TypeScript／Tailwind CSS 3、Notion API、Cloudinary、Supabase、LINE、Vercelです。フォントとデザイントークンの現在値は`src/app/layout.tsx`・`src/app/globals.css`・`tailwind.config.js`を参照してください。

## 検証

```bash
npm run lint
npm run typecheck
npm run check:deadline
npm run check:apply-button
npm run check:admin-todos
npm run check:site-logic
npm run check:notion-fetch
npm run build
# ビルド成功後、別ターミナルで npm run start -- -p 3100
npm run check:bot-metadata -- http://localhost:3100
```

`check:notion-fetch`までの5つの回帰チェックは実Notionへ通信しません。ビルドはNotionを読み取ります。`check:bot-metadata`は起動中のサイトを読み取ります。

`npm run lint`はESLint 9＋Next.js 15の推奨設定でリポジトリを検査し、警告も失敗として扱います。`npm run typecheck`は`next typegen`でルート型を生成してからTypeScriptを検証するため、事前ビルドは不要です。

GitHub Actionsはmain向けPRでlint・型チェック・この5つの回帰チェックを実行します。認証情報は使わず、Notionへ実通信しません。本番ビルドとメタデータ確認はNotion読取に依存するため、このCIには含めません。ビルド時のlintスキップ設定は維持し、lintを独立したチェックで保証します。

## ドキュメント

- [開発・環境変数・運用時の注意](docs/development.md)
- [資料の索引と読み方](docs/README.md)
- [リポジトリ整理監査・ブランチ判定](docs/repository-audit.md)

デプロイ関連の設定は`next.config.ts`・`vercel.json`・`.vercelignore`にあります。画像移行、GAS、Cron、SQLには外部データを変更する処理があります。実行前に用途と影響を確認してください。
