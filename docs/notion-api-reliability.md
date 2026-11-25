# Issue #68: 読取期限とビルド時の通信集中

検証日: 2026-11-24〜25 JST。ブランチ: `codex/notion-api-reliability`。

## 最新mainとの整理

作業開始時のmainは`81d92ab`だったが、作業中に別の[PR #69](https://github.com/soichirokii/bee_log/pull/69)がマージされた。今回の最終基準はその反映後の`91957a3a56a72577a86d51c1370b98e35349ac71`。

#69の`notion-fetch.ts`、Retry-After（秒/HTTP日付）、指数backoff+jitter、最大5試行・再試行待機合計40秒、同時2通信の設定、診断ログ、書込非再試行、slug一覧共有、generateStaticParamsの失敗伝播を再利用する。別の読取クライアントを重ねて実装しない。Issue #68は#69により既にclosedなので、このPRはその追加改善として関連付ける。

## 呼出元と残っていた課題

- generateStaticParams/sitemap/slug取得は公開全件一覧、トップ/検索/関連記事/llmsは別の募集中一覧を取得していた。React cacheは同一レンダー内、Next Data Cacheは指定されたfetchの保存キャッシュであり、全プロセスのロックではない。
- 記事本文はGET blocks childrenと子階層/ページング、次年度リンクやIDフォールバックはGET page。画像APIは独自のraw fetchを残していた。管理一覧はno-store。公開日/公開状態のPATCHは非再試行で、今回実データの更新はしていない。
- #69の待機予算40秒は再試行sleepだけで、通信・本文読取・キュー待機の時間上限がなかった。枠の解放もfetchのヘッダー到着時で、本文読取は枠外だった。
- プロセス内2通信でもNext.jsの複数ワーカーを合計すると上限は増える。実測でも最新mainは4 PID合計で最大5並列だった。

## 追加変更

1. **既存notion-fetchを拡張**
   - 全体期限90秒（キュー/再試行待機/通信を含む）、1通信10秒。本文読取まで枠を保持し、本文timeoutのAbortErrorも自分のtimeoutなら再試行する。
   - 別要求の開始を350ms以上空け、cooldown明けの集中も防ぐ。最大同時2本/既存NOTION_MAX_CONCURRENCY設定は維持する。
   - 同じpath/method/headers/body/cache指定で同時に来たreadはin-flight共有。JSONは呼出元ごとに複製。保存キャッシュを独自に永続化しない。signal付き要求は中止を共有しない。
   - アクセス遮断の429（public_api_request_blocked）は1回で停止。529等の本文retry_afterも使用。必要なRetry-Afterが予算超過なら短縮して再送しない。長いcooldownを別要求も無視しない。
   - 読取に許可するPOSTはDB queryだけ。PATCH等をnotionReadへ渡しても再試行/送信しない。notionWriteの非再試行を維持。
2. **キャッシュ/重複取得**
   - 公開一覧をunstable_cacheの60秒スナップショットで共有し、募集中一覧もそこから既存締切判定/昇順で導出。内側fetchはno-storeとし、二重TTLで古さが延びないよう保存は一層にする。
   - 本文blocksのnext.revalidate=60、人気タグ6時間、画像API1800秒、管理用no-storeは維持。締切判定は保存キャッシュ外。既存ページISRの60秒動作は変えない。
3. **ビルド/エラー伝播**
   - `experimental.cpus=1`、`staticGenerationMaxConcurrency=1`でビルド自体を制御。プロセス内キューが全workerに効くとは仮定しない。待機予算に合わせて静的ページ生成timeoutは180秒。
   - #69のgenerateStaticParams失敗伝播を維持し、metadataのErrorタイトルへの置換も除去。getPostByIdは実際の404だけnull（400も例外）。
   - 画像APIも既存読取処理を使い、障害を非公開/404に変換しない。親確認を含む画像要求には15秒の独立期限を設け、長時間待たせない。既存ID検証/非公開画像の保護を維持。

## 計測（ローカル実測）

同じ環境、公開43記事・61ページ生成。コールド比較は各ビルド前にこの作業worktreeの`.next`を削除。Node fetch直下で種類/PID/時刻/HTTP状態だけ記録した。認証・URL・ID・本文は保存しない。Next Data Cacheヒットは通信数に入らない。

| 指標 | 最新main #69 | 今回の追加改善 |
|---|---:|---:|
| Notion通信 | 48 | 44 |
| DB query | 5 | 1 |
| blocks GET | 43 | 43 |
| 最大並列（全PID統合） | 5 | 1 |
| 通信を観測したPID数 | 4 | 2 |
| 通信開始〜最終応答 | 14.810秒 | 25.165秒 |
| npm build実時間 | 42.01秒 | 44.49秒 |
| HTTP状態 | 全200 | 全200 |

2 PIDは準備/生成など別プロセスの通信を観測したという意味で、2 workerの同時通信ではない。全PIDの時刻を統合した最大並列が1であることを確認。API時間は延びるがビルド増加はこの単発比較で約2.5秒。時刻/API応答/OSキャッシュ等は完全統制しておらず平均値・保証値ではない。

参考履歴: #69反映前の`81d92ab`は91通信・最大20並列・35.48秒だった。この削減の大部分は既に#69で実装済みであり、今回だけの効果として扱わない。退避した独立クライアント試作は最終PRに含めない。

再現（計測先は試行ごとに別名）:

```sh
BEE_NOTION_METRICS_FILE=/tmp/beelog-metrics.jsonl \
NODE_OPTIONS="--require=$PWD/scripts/measure-notion-fetch.cjs" npm run build
node scripts/measure-notion-fetch.cjs /tmp/beelog-metrics.jsonl
```

## 検証

- `check:notion-fetch`: 55項目成功。既存Retry-After（秒/HTTP日付）、上限、認証/入力不備、5xx/通信、秘匿ログ、write非再試行、DB/blocksページング、slug検索に加え、共有/JSON独立性、350ms開始間隔、遮断429、本文retry_after、長いcooldownと全体期限、通信/本文timeout、キュー期限、400例外を検証。
- 型チェック、既存締切テスト、応募ボタン11項目成功。コールド本番ビルド61ページ成功。
- 実Nextビルドの各プロセス最初の3読取に偽429/Retry-After 1秒を注入。2プロセス合計6回から復帰し、61ページ生成成功（48.16秒）。最初の試行はNotionへ到達する前にGoogle Fontsの既存loaderエラーで止まったため、同じコードで1回だけ再実行して検証した。本物のNotionに過負荷はかけていない。
- 最終サーバーで同じ検索を3回繰り返し、追加Notion通信0件。保存キャッシュが実際に利用されることを確認。
- 最新mainが稼働する本番とローカルの4ルート（トップ、留学・国際カテゴリ検索、Stanford、Diamond）のタイトル/全JSON-LDが一致。Googlebotスマホ/PC・GPTBotのメタデータ回帰も全成功。
- Chrome375px/1440pxで最終コードのStanford記事・参加条件・締切・応募リンクを確認。画像APIは不正IDの400と公開記事画像の302を確認。外部応募フォームの送信なし。
- Vercel Previewの最終成否/ビルド時間はDraft PRの検証欄に記録する。通常ログでAPI件数/最大並列を測っていないため、ローカル値を転記しない。
- 本番・Notion更新は未実施。独立lintは既存設定でスキップされるため成功とは扱わない。

## 残る限界と反映時

- キュー/cooldown/in-flightはプロセス内だけ。別デプロイ・別Vercelインスタンス・ISR・管理操作の合計をグローバルには制限しない。複数ビルドを重ねないこと。
- 40秒の再試行待機予算、90秒全体期限を超える障害は失敗する。API障害を空一覧/404に置換しない。プラットフォームの実行期限が短いとそちらが先に終了する。
- Nextの並列設定はexperimental。インストール済み15.5.28の型とbuild/export実装を確認済みだが、Next更新時は実際のworker/通信並列を再計測する。
- 数千件規模では全件スナップショットのキャッシュ容量・取得時間も再検討が必要。100件ごとのページングは維持しているが無制限な規模を保証しない。
- Vercelの実API総数/並列は通常ログから取れない。上表をVercel実測と呼ばない。PreviewではCI、生成ページ、ビルドログ、表示を別に確認する。
- 反映時は共有一覧の新キャッシュキーでコールド取得が起きる。マージ/本番デプロイは今回行わない。

参照: [Issue #68](https://github.com/soichirokii/bee_log/issues/68)、[先行PR #69](https://github.com/soichirokii/bee_log/pull/69)、[Notion公式](https://developers.notion.com/reference/request-limits)、[Next公式](https://nextjs.org/docs/app/api-reference/config/next-config-js/staticGeneration)。
