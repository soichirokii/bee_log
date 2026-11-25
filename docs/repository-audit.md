# リポジトリ整理監査

調査日：2026-11-25 JST。対象：[soichirokii/bee_log](https://github.com/soichirokii/bee_log)。基準main：`6c5164ae467c2f9567b294e057e2a8b7f83e71e0`（#73マージ後）。この文書は調査時点のスナップショット。

作業前の`git status --short`は空。既存の`/Users/soichiro/bee_log`を使用し、`chore/repository-audit`で作業。mainへの直接変更、既存の未コミット変更の操作、Notion・Supabase・GASへの書込、ブランチ削除は行っていない。

## 分類と実施範囲

**A：安全に整理できる／B：調査・検証してから整理する／C：現状維持する。** Aのブランチも削除は候補提示のみ。

| 項目 | A | B | C |
|---|---|---|---|
| ブランチ | remote16件、localのみ1件、古い追跡参照1件が整理候補 | 削除直前のheadと新規PRを再確認 | main、今回の監査ブランチ |
| PR・Issue | 既存の未マージPRは0件と記録 | #66参加費確認、#67地域別締切 | 未解決Issueは閉じず保持 |
| 不要ファイル・古いコード | 確実に不要と断定できた実装ファイルなし | 運用スクリプト・GASの配備状況、export単位の解析 | 使用中UI・public・PWA・SQL・比較画像 |
| 重複・責務 | 現在の役割を開発ガイドへ記載 | 大型ページ、SQL再定義と適用順序 | 締切・検索・画像の既存共通処理 |
| docs | 索引、履歴注記、ルート移動前の壊れたパス修正 | 古い実測値、SQL適用状態、未実施計画の再確認 | 原調査記録、比較画像、SQL |
| README | 初期テンプレートを実構成・検証手順へ更新 | 将来のlint・CI運用 | 既存ルート・機能 |
| ESLint・TS・回帰 | 実行結果とlint未整備を明記 | ESLint設定、CI、main保護 | 既存テスト・型設定 |
| 依存 | 利用先を記録 | sharpの直接宣言、Recharts更新、lint依存の活用 | 現在のmanifestとlockfile |
| 環境変数・秘密 | 名前・用途・副作用の文書化、漏洩形式の検査 | 配備先設定、GAS資格情報、DB権限 | env非追跡、サーバー秘密の分離 |

## 全ブランチとmainへの取込

fetch後に`git ls-remote --heads origin`で全17 remote branchを確認。main以外の16件を下表に記載。ローカルmainはorigin/mainと一致。remoteのHEADはmainへの参照。

「遅れ/未マージ」は`git rev-list --left-right --count origin/main...<ref>`。「全体/固有ファイル差」は`git diff --name-only origin/main <ref>`と`git diff --name-only origin/main...<ref>`の件数。全体差にはmainで後から追加された変更を含むため、件数だけで未マージとは判定しない。remote＋localの行はhead SHA一致を確認。

| ブランチ | 存在 | head | 用途 | 遅れ/未マージ | 全体/固有ファイル差 | PR・根拠 | 分類 |
|---|---|---|---|---|---|---|---|
| `feat/card-search-detail-redesign` | remote＋local | `5767644` | カード・検索・詳細UI | 54/0 | 72/0 | [#46](https://github.com/soichirokii/bee_log/pull/46) merged・祖先 | A |
| `feat/category-listing-copy` | remote＋local | `174173a` | カテゴリ別紹介文 | 26/0 | 52/0 | [#59](https://github.com/soichirokii/bee_log/pull/59) merged・祖先 | A |
| `feat/closed-annual-official-link` | remote＋local | `e59243a` | 締切済み毎年開催記事の公式リンク | 33/0 | 59/0 | [#56](https://github.com/soichirokii/bee_log/pull/56) merged・祖先 | A |
| `feat/deadline-time` | remoteのみ | `0932a37` | 時刻付き締切 | 20/0 | 37/0 | [#61](https://github.com/soichirokii/bee_log/pull/61) merged・祖先 | A |
| `feat/meta-description-facts` | remote＋local | `5d99710` | 検索説明文の事実情報 | 31/0 | 59/0 | [#57](https://github.com/soichirokii/bee_log/pull/57) merged・祖先 | A |
| `feat/social-traffic` | remote＋local | `7c3d24c` | SNS流入と管理集計 | 24/0 | 42/0 | [#71](https://github.com/soichirokii/bee_log/pull/71) merged・祖先 | A |
| `fix/about-contact-cta-height` | localのみ・remote削除済み | `f17a283` | AboutのCTA高さ | 53/1 | 71/1 | [#47](https://github.com/soichirokii/bee_log/pull/47) merged・パッチ同等 | A |
| `fix/camp-in-person-filter` | remote＋local | `1ff97b0` | 対面フィルターと宿泊・キャンプ | 41/0 | 63/0 | [#53](https://github.com/soichirokii/bee_log/pull/53) merged・祖先 | A |
| `fix/event-performer` | remoteのみ | `cb9b82e` | 構造化データperformer | 24/0 | 52/0 | [#63](https://github.com/soichirokii/bee_log/pull/63) merged・祖先 | A |
| `fix/line-notify-jst` | remoteのみ | `fea601b` | LINE締切JST・募集終了除外 | 24/0 | 51/0 | [#62](https://github.com/soichirokii/bee_log/pull/62) merged・祖先 | A |
| `fix/llms-deadline-jst` | remoteのみ | `d95dca2` | llms全文の締切JST | 24/0 | 51/0 | [#60](https://github.com/soichirokii/bee_log/pull/60) merged・祖先 | A |
| `fix/mobile-parity` | remote＋local | `a84218f` | スマホとPCの表示調整 | 51/1 | 67/8 | [#49](https://github.com/soichirokii/bee_log/pull/49) merged・パッチ同等 | A |
| `fix/notion-site-consistency` | remote＋local | `483e699` | Notionの形式・日程と表示の整合 | 47/0 | 66/0 | [#50](https://github.com/soichirokii/bee_log/pull/50) merged・祖先 | A |
| `fix/published-date` | remote＋local | `d77a565` | 公開日による掲載・新着判定 | 43/0 | 64/0 | [#52](https://github.com/soichirokii/bee_log/pull/52) merged・祖先 | A |
| `fix/restore-line-popup` | remote＋local | `dd28d42` | LINEポップアップ復元 | 1/0 | 0/0 | [#73](https://github.com/soichirokii/bee_log/pull/73) merged・祖先 | A |
| `fix/schedule-label-and-meta-description` | remote＋local | `839c310` | 日程ラベル・説明文の段落 | 45/0 | 65/0 | [#51](https://github.com/soichirokii/bee_log/pull/51) merged・祖先 | A |
| `fix/search-metadata-in-head` | remote＋local | `6a3e469` | クローラー向けhead内メタデータ | 28/0 | 58/0 | [#58](https://github.com/soichirokii/bee_log/pull/58) merged・祖先 | A |

- `main`：remote/localとも基準SHA、遅れ0／未マージ0、C。
- `chore/repository-audit`：今回の専用ブランチ、C。mainから分岐して資料変更だけを積む。
- `origin/docs/research-records`：`d34dd93`、遅れ3／未マージ0、全体4／固有0。#72で取込済みだがremote実体は既にない。A・古い追跡参照のみ整理候補。fetchはpruneせず、参照を残している。

### コミットIDが異なる2件

`fix/mobile-parity`の唯一の未マージコミット`a84218f`は8ファイルの変更。mainの`279759b`（#49）とパッチ同等で、`git cherry origin/main origin/fix/mobile-parity`は`- a84218f...`。local `fix/about-contact-cta-height`の唯一の未マージコミット`f17a283`も#47で取込済み、`git cherry origin/main fix/about-contact-cta-height`は`- f17a283...`。

この2件は祖先判定だけでは未マージに見えるが、全未マージコミットのパッチ同等性とPRのmerged_atを併せて確認し、独自の未反映パッチなしと判定。その他の削除候補はmainの祖先で未マージ0件。

**削除は一切していない。** 実行する場合は再fetchし、remote head・ローカルhead・新規PRを再確認。パッチ同等の2件は`git branch --merged`だけで判断しない。この記録は将来のコミットの削除許可ではない。

## PR・Issue・CI

GitHub REST APIで全PRをページング確認。調査時点のopen PRは0、closedで未マージも0。今回作成するDraft PRはこの数に含めない。

- [#66 未確認参加費4件](https://github.com/soichirokii/bee_log/issues/66)：B。対象年度の公式根拠が必要。空欄を無料と推測しない。
- [#67 SDGs QUEST地域別締切](https://github.com/soichirokii/bee_log/issues/67)：B。複数地域と単一締切の設計・運営判断が必要。
- #68 Notion通信はclosed、#69・#70取込済み。新しい独立クライアントを重ねない。
- `.github/workflows/`なし。GitHub Actionsのrun総数0、基準mainのstatusはVercel success。Vercel成功だけでは回帰テストの実行を保証しない。
- mainのbranch APIは`protected: false`。保護ルール・必須チェックはB。設定は変更しない。

## 不要ファイル・重複・責務

追跡ファイル、相対import・`@/` alias・動的import、publicアセットと運用スクリプトの参照を調査。`src/app/components/`・`src/components/`・`src/lib/`でimport元がないファイルは見つからず、public全ファイルにもコード・manifest等の参照がある。これはexport単位・実行経路全体の網羅的な未使用解析ではない。

- **C**：`LineInlineCta`は#73後もスマホ記事本文で使用。`FallbackImage`も使用中で、フォルダ数を減らすためだけに移動しない。
- **C**：`date.ts`はJST変換、`deadline.ts`は締切状態、`use-deadline-status.ts`はブラウザ再評価。`search-filters.ts`は共通条件・URL処理。`cloudinary-url.ts`は配信用URL、`cloudinary.ts`はサーバーアップロード。似た名前でも責務が違う。
- **B**：`posts/[slug]/page.tsx`（669行）は取得・metadata・構造化データ・本文ブロック・関連活動を持つ。`SearchClient.tsx`（479行）はURL同期・条件・計測・UI、`TopPageClient.tsx`（392行）はHero・カルーセル・検索・カード、`admin-stats.ts`（441行）は集計。分割には挙動の検証が先。今回は編集しない。
- **B**：`notion.ts`（463行）は記事変換・取得・更新、`notion-fetch.ts`は通信・期限・再試行。画像APIも共通通信層を使う。運用スクリプトとGASには独立通信があり、外部配備を確認せず統合しない。
- **B**：`track_schema.sql`と`tracking_v2.sql`が`record_event`を、`admin_views.sql`と`tracking_v2.sql`が`filter_apply_stats`を再定義。後者に古いSQL再実行で定義が戻る注意あり。単純な重複削除ではなく、実DBと適用履歴を確認する。
- **C**：GAS、画像移行、Notion計測、SQL、Phase 2比較画像は外部利用または履歴根拠がある。最終使用状況を確認せず削除しない。
- **C**：`.next`・`node_modules`・`.vercel`・`tsconfig.tsbuildinfo`・`.DS_Store`・ローカルenvは非追跡。リポジトリ整理のためにユーザーのローカル生成物を削除しない。

## docs・README

**Aとして実施**：READMEの初期テンプレート、`app/page.tsx`という場所、Geistの説明、複数パッケージマネージャー例を実構成・Node24・npm・検証へ置換。開発ガイドと資料索引を追加。`CLAUDE.md`の「残タスクはSEO」断定・ファイル名規約・Notion層説明を修正。

**Aとして実施**：Phase 2のLINE配置は#73で一部復元したこと、再設計のポスター拡大は#48で削除済みであること、毎年開催候補は2026-11-22の記録であることを注記。デザイン資料のAbout・トップ・管理画面等のルート移動前パスを修正。

**B／Cで保持**：デザイン資料は2026-08-12抽出と後日追記が混在。contact設計、次期調査、Phase 1・2は歴史資料として索引で区別。計画・実施・比較の重なりを削ると根拠が失われるため本文は保持。現行CSSへの全数再計測や過去の外部データ再検証はしていない。

## 依存パッケージ

`npm ci --ignore-scripts`でlockfileから復元。最初はローカルhappy-dom欠落で応募テストが失敗したが復元後に成功。manifest／lockfileの変更なし。

| パッケージ | 利用先・判断 |
|---|---|
| next・react・react-dom | App Router、UI、portal、テスト描画。C |
| @next/third-parties・@vercel/analytics | layout・応募ボタンの計測。C |
| @supabase/supabase-js | server-onlyクライアント。C |
| cloudinary | 画像API・移行。C |
| gsap | Aboutアニメーション。C |
| recharts | 管理画面グラフ。C。インストール時に2系deprecated警告あり、3系移行はB |
| typescript・@types/node・@types/react・@types/react-dom | 型検証とTSXローダー。文字列importがなくても必要。C |
| tailwindcss・postcss・autoprefixer | CSSビルド処理系。C |
| dotenv・ts-node | 画像運用スクリプトとnpmコマンド。C |
| happy-dom | 応募ボタン回帰。C |
| eslint・eslint-config-next | 設定不在で有効活用できていない。B。削除より設定導入を検討 |
| sharp（直接宣言なし） | replace-cover-imagesが直接import、Nextの推移依存に依存。B。運用スクリプト検証後に直接宣言を検討 |

`npm ls --depth=0`ではsharpのWASM関連2件がextraneous表示。プラットフォーム依存のローカル状態で、不要ソース依存とは即断しない。推移依存の安全性全件・最新版比較・大規模アップグレードは未実施。

## 環境変数・秘密情報

- **A・確認済み**：追跡`.env*`なし。gitignoreはenv・pem・Vercel・生成物を除外。vercelignoreにもアップロード対象許可リストと資格情報除外がある。
- **A・検査済み**：全ローカル／追跡ブランチの到達可能履歴962 blobで代表的なNotion・Supabase・GitHub・AWSキー、秘密鍵形式、現在の主要ローカルサーバートークンとの完全一致を検査し候補0件。秘密値は出力しない。未知の形式・到達不能履歴・未取得の削除済みbranch・外部ログの安全性を保証するものではない。
- **C**：サーバートークンにNEXT_PUBLIC_なし、Supabaseはserver-only。admin／Cron／import APIの認証は維持。
- **B**：ローカルenvにはADMINの2変数、Turnstileの2変数、CONTACT_IP_HASH_SECRET、LINE_ADMIN_USER_IDがない。本番未設定の証拠ではなく、配備先の実設定確認が必要。
- **B**：GASはプレースホルダー方式。配備先の資格情報・トリガー・ログは未確認。Script Properties等を検討するが本整理では変更しない。
- **B**：Cloudinaryモジュールはserver-only明示なし（運用スクリプトも直接利用）。現行参照はサーバー／運用用途だが、クライアントへの誤import防止は検討余地あり。

全変数名・用途・更新処理は[開発ガイド](development.md)に記載。本番設定・権限変更・外部書込・通知は実行していない。

## 検証結果

| 検証 | 結果 |
|---|---|
| Node.js | v24.13.1 |
| 依存復元 | `npm ci --ignore-scripts`成功。lockfile変更なし |
| TypeScript | `npx tsc --noEmit --incremental false`成功 |
| 締切回帰 | `npm run check:deadline`成功 |
| 応募UI回帰 | `npm run check:apply-button`成功、11項目 |
| Notion通信回帰 | `npm run check:notion-fetch`成功、55項目。fetch差替えで実通信なし |
| 本番ビルド | `npm run build`成功、65ページ生成。Notion読取のみ |
| メタデータ回帰 | `npm run check:bot-metadata -- http://localhost:3107`成功。Googlebotスマホ／PC・GPTBot × 通常検索／カテゴリ／キーワードの9組。検証用サーバーは停止済み |
| ESLint | `npx eslint .`失敗（exit 2）：ESLint 9の設定ファイルなし。設定未整備は既存状態で、ビルドはlintをスキップ |
| 差分・リンク | `git diff --check`成功。新規資料とデザイン資料のローカルファイルリンクを確認 |

最初のサンドボックス内ビルドは`api.notion.com`のDNS解決失敗で再試行していたため停止。ネットワーク許可を得た実行環境で一度再ビルドし成功した。コードを変更して失敗を回避してはいない。

ビルド時に親ディレクトリの別lockfileを検出してworkspace root推定警告あり。今回そのlockfileやNext設定は変更していない。画面の目視・全操作E2E、問い合わせ送信・画像更新・Cron、実DB／本番env／GAS配備先は未検証。アプリコードを変更しない資料整理のため、外部書込を伴う確認は実施しない。

## 整理前後と次の方針

| 整理前 | このPRの整理後 |
|---|---|
| 初期README | 実構成・環境・検証の入口 |
| 資料の現行／履歴が不明瞭 | 索引と履歴注記 |
| ブランチ名だけでは削除判断困難 | head・差分・未マージ数・PR・同等パッチを記録 |
| lint・CI・副作用の説明が分散 | ガイドに現在の状態と制約を明示 |

アプリコード・public・SQL・依存の削除／移動は0件。機能を変更しない資料整備のみ。

1. このDraft PRをレビューする。
2. 別途承認されたタイミングで候補branchのheadを再照合して整理。監査branchはレビュー中なので保持。
3. 別PRでESLint設定と既存違反を把握し、型とオフライン回帰をCIへ組み込む。実Notionを読むビルドと分け、main保護を検討。ローカルビルドのworkspace root推定警告（親ディレクトリの別lockfileを検出）も、別プロジェクトのlockfileを消さず設定の要否を検討する。
4. #66・#67は公式情報確認・データ設計として進める。今回Notion変更なし。
5. 本番env・GAS・DB適用状態を読取で照合してからSQL移行管理、sharp直接依存、Recharts更新を個別PRで検討。
6. 大型ファイルの分割は変更需要と回帰検証が揃った場合に限定。行数・フォルダ数だけで大規模に作り直さない。

## #74マージ後のブランチ再検証（2026-11-25 JST）

#74は文書9ファイルのみで、head `8855b8f71ff093433cf7653d1c6f86085f5442b4`のVercel／Vercel Preview Comments成功と前回の型・回帰・ビルド結果を確認し、Draft解除後にマージした。マージコミット：`5805e7c5ba2b9d2455b058264b4920040d1b7db8`。以下はそのmainに対する再検証であり、上の初回監査表は履歴として残す。

fetch後の実remote HEADとlocal HEAD、mainとの差分、全未マージコミットのgit cherry、open PRのhead/base参照を確認。作業開始時の未コミット変更は0件。git worktree listはこのリポジトリの1件のみで、現在はCI専用ブランチをcheckoutしている。候補ブランチを使用する作業ツリーはない。今回の未コミット変更はCI専用ブランチの実装だけ。未保存のエディター内容や別端末の作業まではGitから確認できない。

「遅れ/未マージ」はorigin/main...ref。祖先以外の2件は全未マージパッチが同等（git cherryの+が0件）。remoteとlocalが両方ある行は完全SHA一致。open PRは全件取得した時点で0件、候補へのhead/base参照も0件。

| ブランチ | remote HEAD | local HEAD | 遅れ/未マージ | 取込根拠 | open PR参照 | 最終判定 |
|---|---|---|---|---|---|---|
| `chore/repository-audit` | `8855b8f71ff093433cf7653d1c6f86085f5442b4` | `8855b8f71ff093433cf7653d1c6f86085f5442b4` | 1/0 | 祖先 | なし | 削除可能候補 |
| `feat/card-search-detail-redesign` | `57676447368c7b6ad3b7ce9d967dd06eaa481f81` | `57676447368c7b6ad3b7ce9d967dd06eaa481f81` | 56/0 | 祖先 | なし | 削除可能候補 |
| `feat/category-listing-copy` | `174173a2915866388c44651ffa0fa5e8fa541da1` | `174173a2915866388c44651ffa0fa5e8fa541da1` | 28/0 | 祖先 | なし | 削除可能候補 |
| `feat/closed-annual-official-link` | `e59243abcb8cfbd111ad7b625865be86895f3d3b` | `e59243abcb8cfbd111ad7b625865be86895f3d3b` | 35/0 | 祖先 | なし | 削除可能候補 |
| `feat/deadline-time` | `0932a37236b9f4be36b3f62690578a612adc5aeb` | なし | 22/0 | 祖先 | なし | 削除可能候補 |
| `feat/meta-description-facts` | `5d99710931a412117e09963fcf5feb46cbbdb0e9` | `5d99710931a412117e09963fcf5feb46cbbdb0e9` | 33/0 | 祖先 | なし | 削除可能候補 |
| `feat/social-traffic` | `7c3d24c0bb95f9feb0c3733402d3ae4a74357932` | `7c3d24c0bb95f9feb0c3733402d3ae4a74357932` | 26/0 | 祖先 | なし | 削除可能候補 |
| `fix/about-contact-cta-height` | なし | `f17a2837376072f8d9f532706517a92a2fd1f261` | 55/1 | 全1件パッチ同等（+なし） | なし | 削除可能候補 |
| `fix/camp-in-person-filter` | `1ff97b09dda86ee87a59014c46ece3572ff3d4a1` | `1ff97b09dda86ee87a59014c46ece3572ff3d4a1` | 43/0 | 祖先 | なし | 削除可能候補 |
| `fix/event-performer` | `cb9b82e40d74f347beb973d8856a2eab2ff4882c` | なし | 26/0 | 祖先 | なし | 削除可能候補 |
| `fix/line-notify-jst` | `fea601bee52d5da9d2f0dd8bedfe8e76b0a56a73` | なし | 26/0 | 祖先 | なし | 削除可能候補 |
| `fix/llms-deadline-jst` | `d95dca22513fd67e71988677117e9e20803fa834` | なし | 26/0 | 祖先 | なし | 削除可能候補 |
| `fix/mobile-parity` | `a84218fe08ce43f3cbdae29f5072f66a348f965a` | `a84218fe08ce43f3cbdae29f5072f66a348f965a` | 53/1 | 全1件パッチ同等（+なし） | なし | 削除可能候補 |
| `fix/notion-site-consistency` | `483e699bd7376dc015549174c9c6f78a0b0e2a3b` | `483e699bd7376dc015549174c9c6f78a0b0e2a3b` | 49/0 | 祖先 | なし | 削除可能候補 |
| `fix/published-date` | `d77a5652daf8791a67ea068d4f0ffa050bc21ec5` | `d77a5652daf8791a67ea068d4f0ffa050bc21ec5` | 45/0 | 祖先 | なし | 削除可能候補 |
| `fix/restore-line-popup` | `dd28d42ecc834b09ba38686fb35db79fffc0c7fb` | `dd28d42ecc834b09ba38686fb35db79fffc0c7fb` | 3/0 | 祖先 | なし | 削除可能候補 |
| `fix/schedule-label-and-meta-description` | `839c3109d1aebb937e10108e0f15f2c8e3880dc8` | `839c3109d1aebb937e10108e0f15f2c8e3880dc8` | 47/0 | 祖先 | なし | 削除可能候補 |
| `fix/search-metadata-in-head` | `6a3e469b4eaaa987ad3af73cd843b1bf80b7af6f` | `6a3e469b4eaaa987ad3af73cd843b1bf80b7af6f` | 30/0 | 祖先 | なし | 削除可能候補 |

監査対象だったremote16件とlocalのみ1件はすべて候補として確定。今回マージ済みとなったchore/repository-audit（remote＋local）も追加候補。origin/docs/research-recordsはremote実体なし、mainの祖先のままで、古い追跡参照だけが整理候補。mainと新しいchore/eslint-pr-checksは保持する。

**ブランチ・追跡参照は一切削除していない。** 今回の一覧確定後に作業が増える可能性があるため、将来実際に削除するときは再照合する。
