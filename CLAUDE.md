# BEElog CLAUDE.md

## プロジェクト概要
10代のための課外活動メディア。
PWAとして運用。開発手順は `docs/development.md`、資料索引は `docs/README.md` を参照。残タスクはGitHub Issueと `docs/repository-audit.md` で確認する。

## 技術スタック
- Next.js 15
- Notion API（コンテンツ管理）
- PWA

## デザインシステム

### カラー
| トークン | HEX | 用途 |
|---|---|---|
| Ivory | #FFFFF0 | 背景・ベース |
| Navy | #092040 | テキスト・ヘッダー |
| Yellow | #FCBC2A | アクセント・CTA・ブランド |
| Persimmon | #D2452E | 「本日締切」のバッジだけ。上の文字は白（#FFFFFF） |

> グレーの文字は使わない。薄めた紺（`text-navy-sub`、`text-[#092040]/60` など）も灰色に見えるので使わず、補助の文字も紺の単色にし、大きさと太さで差をつける（`text-navy-sub` は管理画面だけ）。線は紺8%（`border-line`、hover は `border-line-strong`）。
> 柿色の上の文字は必ず白（4.53:1）。クリームは 4.49:1 で足りない。柿色を明るくしたり、文字を細くしたりしない。
> 赤（#EF4444）はお問い合わせフォームのエラー表示だけ。
> トークンの正は `src/app/globals.css` の `:root`、Tailwind からの名前は `tailwind.config.js`。

> 正規アイボリー = **#FFFFF0**。旧アイボリー値は全廃・使用禁止（#FFFFF0 に統一済み）。
> 例外: About リッチレイヤー専用の地色変数 `--paper: #fffef0` / `--paper-soft: #fffff6` は別系統として維持（#FFFFF0 に畳まない）。

### スタイル方針
- ネイビーカード枠線
- アイボリー背景
- アニメーションあり（UI改修済み）

### フォント
- 日本語: Noto Sans CJK JP
- Inter: **About リッチレイヤー専用**（`about/styles/` の一部見出しのみ）。本体UIでは使用禁止。

## 残タスク
- [ ] 内部リンク強化（SEOインデックス問題）
- [ ] 記事リライト

## コーディング規約
- コンポーネントはPascalCase
- Reactコンポーネントのファイル名は既存に合わせてPascalCase、lib等は既存に合わせてkebab-case
- Notionの記事取得・変換は `src/lib/notion.ts`、通信・期限・再試行は `src/lib/notion-fetch.ts`。画像APIも共通通信層を利用する。独立した運用スクリプトは別管理

## 禁止事項
- `any` 型の使用
- `console.log` のコミット混入
