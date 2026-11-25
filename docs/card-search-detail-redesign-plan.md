# 活動カード・検索窓・詳細ページの作り直し：作業ステップ

> 履歴資料：#46の計画・実施記録です。記載中のポスター拡大機能は後続の#48で削除されています。現在の実装へ戻すための手順としては使用しないでください。

2026-11-10 確定。実装者（Codex）にそのまま渡すための作戦書。

- 行番号はすべて origin/main（738b492）のもの。
- 動きと装飾の整理（#42：矢印カプセル `ArrowCapsule`、主ボタン `PRIMARY_BUTTON_CLASS` ほか、`CloseButton`、`GlassButton`、`.text-link`、動きのトークン）は入っている前提。その部品とトークンを使う。
- 文字リンクの hover は「帯」ではなく、不透明度70%の `.text-link`（5b70344 で戻した）。

## 引き継ぎメモ（2026-11-12）

ステップ1〜15の実装は済み。ブランチ `feat/card-search-detail-redesign` を継続し、新しいブランチは作っていない。ステップ6〜15も1ステップ1コミット。実機や一部の手動確認は下記のとおり未実施で、実装完了と検証完了は区別する。

### 済んだステップ

| # | コミット | 内容 |
|---|---|---|
| 1 | e950c3e | 色と面のトークン |
| 2 | 92869a8 | 画像URLの組み立て |
| 3 | ef5b53b | 締切バッジ |
| 4 | c4324fd | カードA型 |
| 5 | 349f504 | カードB型と探すページの一覧 |
| 6 | 63ca990 | 絞り込み・URL・件数の共通化、学年OR、形式名修正 |
| 7 | 9ad1747 | 探すページの検索カプセル、選択肢、人気タグ |
| 8 | 452d9bc | トップPCの区切った検索窓 |
| 9 | faee5ed | 共通のモバイル全画面検索 |
| 10 | 9c88afc | sticky位置の共通化 |
| 11 | 07c7980 | 詳細上部、ポスター拡大、参加条件アイコン |
| 12 | e7e05a7 | 締切カレンダーと応募カード |
| 13 | 5430167 | 詳細の見出しと本文色 |
| 14 | b786350 | 未使用部品・アイコン削除 |
| 15 | 本コミット | 残りの文字・線・背景色を共通トークンへ |


「0. 始める前に」は済んでいる（`search/page.tsx` と `seo.ts` の変更は #45 で main に入った）。

### 行番号について

この文書の行番号は実装前の main（738b492）のもの。ステップ1〜5で次のファイルを触ったので、行番号はずれている。名前で探すこと。
`ActivityCard.tsx`、`DeadlineBadge.tsx`、`DeadlineBlock.tsx`、`MobileApplyButton.tsx`、`SearchClient.tsx`（一覧の ul だけ）、`TopPageClient.tsx`（`ScrollRow` と画像の指定）、`globals.css`、`cloudinary-url.ts`、`deadline.ts`、`posts/[slug]/page.tsx`（画像の指定だけ）、`api/notion-image/route.ts`、`search/page.tsx`（#45）。

### もうある部品（作り直さない）

- **色と面**（正は `globals.css` の `:root`、Tailwind の名前は `tailwind.config.js`）
  `bg-persimmon`、`text-navy-sub`、`border-line` / `border-line-strong`、`rounded-card`、`shadow-card`、`top-sticky`（＝ `--sticky-top`。ステップ10で使う）。紺と蜜色は `text-navy` / `bg-yellow`。
  不透明度つきの値なので `text-navy-sub/50` のような指定は重ねない。
- **画像**（`src/lib/cloudinary-url.ts`）
  `cloudinaryImage(url, "wide" | "square" | "full", 幅)`、`coverImageSrc(imageUrl, pageId, 形, 幅)`、`cloudinaryOgpImage`、`cloudinaryBodyImage`、`isCloudinaryUrl`、`IMAGE_WIDTH`（card 800 / thumb 400 / large 1600）。
  `toCloudinaryUrl`、`CARD_TRANSFORM`、`DETAIL_IMAGE_FULL_TRANSFORM` はもうない。
  ステップ11の「ポスター全体を見る」の元画像は `cloudinaryImage(url, "full", 2000)`。
- **締切**（`src/lib/deadline.ts`、`DeadlineBadge.tsx`）
  `getDeadlineStatus`、`hasDeadlineBadge`、`deadlineBadgeLabel`、`<DeadlineBadge status>`。8日以上先と締切なしは `null` を返す。
  `isDeadlineUrgent`、`deadlineCountLabel`、`DEADLINE_BADGE_*_CLASS` はもうない。
- **カード**（`ActivityCard.tsx`）
  `<ActivityCard post layout="tall" | "wide" imagePriority />`。tall が A型、wide が B型。
  画像の箱には `data-card-image` が付いている（`ScrollRow` の矢印の位置がこれを測っている。消さない）。

### この文書と違う作りにした点（戻さない）

- **探すページの2列は 1024px 以上から。** 768〜1023px は左の絞り込みで1枚が212pxしかなくなるので1列。
- **カードのキーボードフォーカスでは影を出さない。** 全体共通のフォーカス枠（紺の線＋蜜色の輪）が box-shadow で出るので、影を重ねると枠が消える。線が濃くなるのと画像の寄りは hover と同じ。
- **トップの横スクロール列**は、影が切れないよう `pt-4 -mt-3 pb-8 -mb-4 px-6 -mx-6` にしてある。余白を詰めると影とフォーカス枠が切れる。
- **スマホの固定バー**は、8日以上先だとバッジがなくボタンだけになる。日付は足さず、このままとする（持ち主に確認済み）。
- **本文中の画像**は、これまでの切り方（自動寄せ・幅1200）のまま変えていない。
- **カードの下の締切の行**は「締切 11月21日（土）」＋右にバッジ。締切なしは「随時募集」。

### 追加で確定したこと（2026-11-12、持ち主に確認済み）

1. **カードの影の濃さ。** `0 8px 24px 紺12%`（`--shadow-card`）で確定。
2. **B型サムネの切り方。** 正方形のままで確定。
3. **トップのスライダーの「おすすめ」と緑の「無料」バッジ。** 今回は残す。この作り直しの終了後、別で決める。
4. **スマホの固定応募バー。** 8日以上先は現状どおり、日付を足さず応募ボタンだけ。

### 確かめ方で分かったこと

- 本番ビルドの確認は `npm run build` のあと `npx next start -p 3100`（`.claude/launch.json` の `beelog-prod`）。
- ブラウザが裏に回っていると CSS の transition と IntersectionObserver が進まない。探すページのカードはフェードイン（`.fade-in-card`）が終わるまで見えないので、空に見えても壊れているとは限らない。
- 締切済みと締切なしの記事、本文に画像のある記事は、2026-11-12 時点の実データにない。この3つは画面で確かめられていない。
- ステップ1〜5で確かめられなかったこと：実機のスマホ、「動きを減らす」設定での動き。

### ステップ6〜15の確認記録

- 各ステップで `npx tsc --noEmit` と `npm run build` が通った。通信制約内のビルドでは `ENOTFOUND api.notion.com` が出たため、最後に通信制約外でも本番ビルドを実行し、Notion通信エラーなしで完了した。
- 375px・768px・1280pxで検索・詳細画面を確認。ステップ10は1280pxでナビ下端96px、締切カード上端116px（影の下端100pxから16px）を実測。
- ハイブリット12件、中学生のみ6件、中学生＋高校生のORで12件。URLの7種類のキー、往復変換、OR検索と件数の一致を一時的な検証コードで確認。
- トップで複数カテゴリと学年を選び、検索先に同じ条件が復元されることを確認。入力した検索語を絞り込み時もURLに含める。履歴からキーワード・学年・形式の復元と、Enterによる選択を確認。
- 全画面検索は探すページのみ4枚、トップは3枚。形式の変更で12件から4件に更新。キーワードの初期フォーカス、背景のinert化、閉じた後のフォーカス・スクロール復帰を確認。
- ポスター拡大、閉じるボタンへのフォーカス、Esc・×で閉じる、元リンクへのフォーカス復帰を確認。JSなしでも元画像のリンクになるHTMLを維持したが、JSを無効にしたブラウザでの動作は未確認。
- 締切なし・締切済み・来年の日付、応募URLなし、本文内応募ボタンのidはHTML生成の検証で確認。画面では来年の日付と、本文内応募ボタンの表示中に固定バーが隠れることを確認。
- 最終版の探すページで375px・768px・1280pxの画面幅と文書幅が一致し、横にはみ出さないことを確認。フッターの文字色は `rgba(9, 32, 64, 0.7)`。色の残存箇所は対象外のDだけで、DのAbout・お問い合わせ・グラフ定数は差分なし。
- **未確認**：iOS実機／シミュレータのキーボード表示、実機のタップ、OSの「動きを減らす」を有効にした動作、Spaceでの選択、すべてのTab移動とフォーカストラップ、開閉連打、IMEでの検索・記録タイミング、記録のサーバー到達、JS無効時の遷移、一部の欠損・長文・Notion本文（表・引用・トグル・コールアウト）の画面、管理画面の実データ表示。各コミットの説明にも未確認範囲を記載。

## 0. 始める前に

- origin/main から新しいブランチを切る。`content/about-faq` には #42 が入っていない。
- `content/about-faq` に `src/app/search/page.tsx` と `src/lib/seo.ts` の未コミットの変更がある。ステップ6・7が同じ `search/page.tsx` を触るので、先に片付けておく。

## 1. 確定した方針

### 色

| 名前 | 値 | 使いどころ |
|---|---|---|
| 蜜色 | #FCBC2A | アクセント、「あと○日」のバッジ |
| 紺 | #092040 | 文字、ボタン、アイコン |
| クリーム | #FFFFF0 | 背景 |
| 柿色 | #D2452E | 「本日締切」のバッジだけ。上の文字は白（#FFFFFF） |
| 紺70% | 紺を不透明度70%で | 補助の文字。グレーの文字は使わない |
| 線 | 紺8%（hover は35%） | カードの線、区切り線 |

実測したコントラスト（小さい文字の基準は 4.5:1）:

| 組み合わせ | 値 |
|---|---|
| 紺70%の文字（白地／クリーム地） | 6.12 ／ 6.10 |
| 柿色の地に白の文字 | 4.53（余裕は 0.03。柿色を明るくしたり文字を細くしたりしない） |
| 柿色の地にクリームの文字 | 4.49（不足。使わない） |
| 締切済みバッジ（紺8%の地に紺70%の文字） | 5.22 |

### 締切バッジ（カードと詳細ページで同じ）

| 残り日数 | 表示 |
|---|---|
| 8日以上 | バッジなし。日付の文字だけ |
| 1〜7日 | 蜜色の地に紺の文字で「あと○日」 |
| 当日 | 柿色の地に白の文字で「本日締切」（太字のまま） |
| 締切済み | 紺8%の地に紺70%の文字で「締切済み」 |
| 締切なし | バッジなし |

おすすめ・無料・季節（夏休みなど）のバッジは廃止。無料と季節はラベルに回す。

### カード

- 2つの形を同じ情報から作る。
  - A型：16:9の画像が上、情報が下。トップの各列、詳細ページの「関連する活動」「締切が近い活動」。
  - B型：文字が左、正方形のサムネが右。探すページの一覧。スマホ1列、PC 2列。
- 面：白の地、線（紺8%）、角丸16px。
- 情報：カテゴリ、タイトル、主催者、ラベル（対象学年・形式・無料・季節）、締切。
- 主催者名はカテゴリの横に並べない（タイトルの位置をそろえるため）。
- hover：線が紺35%になり影が出て、画像が1.04倍に寄る（`--dur-slow` / `--ease-enter`）。紺の円と VIEW MORE は廃止。

### 画像

- Notion の画像は、16:9で切り抜いた Cloudinary のURLになる（切り抜きはURLに指定を足す運用）。サイト側で切ったり周りを埋めたりしない。
- URLにすでに指定があるときは、最適化（`f_auto`、`q_auto`、幅）をその後ろにつなぐ。
- B型の正方形は、16:9のURLの後ろに `c_fill,ar_1:1,g_auto` をつないで作る。
- 指定のない古い画像は、中央で16:9に切って見せる（`c_fill,ar_16:9,g_center`）。
- 元画像は、URLから指定を外して作る。Notion に新しい項目は足さない。
- 2026-11-10 時点で、Notion のURLに切り抜き指定が入っているものは0件（一覧の32件すべてが素のURL）。

### 検索

- 学年を複数選んだときは「どれかに当てはまる」活動を出す。カテゴリも同じ。
- カテゴリと学年は複数選べる。選んだものは紺で塗る。
- 条件は、探すページの左の絞り込みとURLで共有する。
- トップ（PC）：区切った検索窓を、今の検索窓と同じ位置で差し替える。Hero のビジュアルとレイアウトは変えない。
- 探すページ：キーワードだけのカプセルと、その下に人気のタグ。
- モバイル：たたんだカプセルを押すと全画面で開く。形式と無料のみは、探すページで開いたときだけ4枚目のカードとして足す。
- 詳細ページの検索ボタン（FAB）とナビの虫眼鏡は、今のキーワードだけの形を残す。

### 詳細ページ

- 「ポスター全体を見る」はリンクで作り、JS が動くときだけその場で拡大する。
- 見出しの黄色い縦線はやめ、見出しの上に細い区切り線。
- 右の締切カードは白の地に線と影。締切は月と日のめくりカレンダーの形。

### 触らないと決めたもの

- お問い合わせフォームのエラーの赤（#EF4444）。サイトに残る赤はここだけ。
- 管理画面のグラフの色、線、地。
- About（`about.css`）のグレー。
- トップの Hero のビジュアルとレイアウト。
- LINE の緑（#06C755）。

## 2. 共通ルール

- 1ステップ＝1コミット。
- 色・動き・影はステップ1のトークンから選ぶ。その場で新しい値を作らない。
- hover は Tailwind の `hover:`（`hoverOnlyWhenSupported` が有効で、hover できる環境だけ効く）か `@media (hover: hover)` の中に書く。
- 開閉は入りと出の両方を決める。タイマーは後始末する。連打しても状態が崩れないこと。
- `any` と `console.log` は禁止。Notion へのアクセスは `lib/notion.ts` に置く。
- コンポーネントは PascalCase。
- 各ステップの最後に `npx tsc --noEmit` と `npm run build` を通す。テストの仕組みはない（package.json に jest も vitest もない）。ブラウザで 375px・768px・1280px を見る。
- キーボードのフォーカス枠が見えること、「動きを減らす」設定で動きが止まることを毎回確かめる。
- 確かめられなかったことは、コミットの説明に正直に書く。

## 3. 作業ステップ

順番は「カード、検索窓、詳細」。土台（1〜3）を先頭に、絞り込みの共通化（6）を検索窓の前に置いた。画像URLと締切バッジはカードと詳細の両方が使い、見た目を変えない整理を先に済ませると不具合の切り分けがしやすいため。

### ステップ1：色と面のトークンを足す（見た目は変えない）

- **内容：** 柿色、紺70%、線（紺8%／35%）、カードの影、角丸16px、sticky の top（`--navbar-h` ＋ 影4px ＋ 16px）を登録する。`CLAUDE.md` の色の表に柿色と「柿色の上の文字は白」を書き足す。
- **ファイル：** `tailwind.config.js`、`src/app/globals.css`、`CLAUDE.md`、`docs/design-system.md`
- **確認：** 全ページの見た目が変わっていないこと。

### ステップ2：画像URLの組み立てを作り直す

- **背景：** 今の `toCloudinaryUrl`（`src/lib/cloudinary-url.ts:23`）は、変換を `/image/upload/` の直後、つまり既存の指定の前に差し込む。方針と逆の順番。
- **内容：** `/image/upload/` と版番号（`v123`）の間を「すでにある指定」として読み取り、次の3つを返す関数にする。

| 欲しいもの | 指定がないURL | 指定があるURL |
|---|---|---|
| 16:9 | `b_white,c_fill,ar_16:9,g_center` ＋ `f_auto,q_auto,w_幅` | 既存の指定 ＋ `f_auto,q_auto,w_幅` |
| 正方形 | 上の16:9 ＋ `c_fill,ar_1:1,g_auto` ＋ 最適化 | 既存の指定 ＋ `c_fill,ar_1:1,g_auto` ＋ 最適化 |
| 元画像 | `b_white,c_limit,w_2000` ＋ `f_auto,q_auto` | 既存の指定を外して、左と同じ |

- **幅：** `next.config.ts` が `images.unoptimized: true` なので自動の出し分けは効かない。A型800、B型400、詳細1600の固定にする。
- **Cloudinary 以外のURL：** 今まで通り `/api/notion-image` 経由。CSS の `aspect-video` と `object-cover` は残し、16:9でない画像が来ても中央で切れるようにする。
- **ファイル：** `src/lib/cloudinary-url.ts`、`src/app/api/notion-image/route.ts`、`src/app/posts/[slug]/page.tsx`（OGP と JSON-LD の画像）、`src/app/components/ActivityCard.tsx`、`src/app/(site)/TopPageClient.tsx`
- **確認：**
  - 指定なしのURL、切り抜き指定つきのURL、日本語ファイル名のURL（実データに1件あり）で出力を目で確かめる。
  - 2回通しても同じURLになること。
  - 本文中の画像（`blockId` のほう）が今と変わらないこと。
  - 既存カードの切り方が自動寄せ（`g_auto`）から中央に変わるので、トップの見え方を確認する。
  - OGP（1200×630）が今まで通り出ること。

### ステップ3：締切バッジを新しいルールにする

- **内容：** 「1. 確定した方針」の締切バッジの表の通りにする。
- **ファイル：** `src/app/components/DeadlineBadge.tsx`、`src/lib/deadline.ts`、`src/app/components/MobileApplyButton.tsx`、`src/app/components/DeadlineBlock.tsx`
- **確認：**
  - 当日、1日前、7日前、8日前、締切済み、締切なしの6通り。
  - 当日バッジの文字が白（#FFFFFF）で太字であること。
  - 詳細ページとスマホの固定バーにも同じ部品が出ているので両方見る。

### ステップ4：カードA型

- **内容：**
  - 白の面、線、角丸16px。カテゴリ、タイトル、主催者、ラベル、締切の順。
  - 8日以上先は日付だけの文字にする。
  - おすすめ・無料・季節のバッジ、紺の円、VIEW MORE を削除する。
  - hover は線35%と影、画像1.04倍。
- **ファイル：** `src/app/components/ActivityCard.tsx`、`src/app/globals.css`（`.card-reveal` を削除）、`src/app/(site)/TopPageClient.tsx`
- **確認：**
  - 拡大は画像の外枠にかける（`FallbackImage` が画像自体に opacity の transition を持つため）。
  - トップの横スクロール列（`overflow-x-auto`）で影が切れないこと。
  - 左右の矢印が画像の縦中央にあること（`TopPageClient.tsx:261` が画像の高さから計算している）。
  - タイトルが1行と2行のカードを並べて、位置がずれないこと。
  - スマホでタップしたあと hover の見た目が残らないこと。
  - キーボードのフォーカスでも hover と同じ見た目になること。

### ステップ5：カードB型と探すページの一覧

- **内容：** 同じ部品に B型を足す。探すページの一覧はスマホ1列、PC 2列。
- **ファイル：** `src/app/components/ActivityCard.tsx`、`src/app/search/SearchClient.tsx`
- **確認：**
  - 長いタイトルと長い主催者名でサムネがつぶれないこと。
  - `card_click` の記録が送られること。
  - ページ送りとフェードイン（`.fade-in-card`）が今まで通り動くこと。

### ステップ6：絞り込みを1か所にまとめる（見た目は変えない）

- **内容：**
  - 新しい `lib/search-filters.ts` に、条件の型、URLから読む、URLへ書く、記事を絞る、件数を数える、を集める。今は `SearchClient.tsx` の中にURLから読む処理が2回、書く処理が1回ある。
  - 探すページはURLを正とする。トップとモバイルの全画面は手元の下書きを持ち、同じ関数でURLを作って移動する。
  - 学年は「どれかに当てはまる」に変える（`SearchClient.tsx:237` の `every` を `some` に）。
  - 形式の「ハイブリッド」（`src/constants/categories.ts:32`）を Notion の値「ハイブリット」と一致させる。今は選ぶと0件になる。
  - `FilterPanel` を `SearchInner` の外へ出す（`SearchClient.tsx:290`。描画のたびに作り直されている）。
- **ファイル：** 新規 `src/lib/search-filters.ts`、`src/app/search/SearchClient.tsx`、`src/lib/search-url.ts`（吸収して削除）、`src/app/components/Navbar.tsx`、`src/app/components/MobileSearchFab.tsx`、`src/constants/categories.ts`
- **確認：**
  - URLのパラメータ名（`q` `category` `grade` `format` `free` `tag` `page`）と個数を変えない。カテゴリ1つだけのときに index させる判定がこれに依存している（`src/app/search/page.tsx:20`）。
  - 戻るボタンと共有URLで条件が復元されること。
  - `filter_apply`（`source` 付き）と検索語の記録（入力が止まって1.5秒、変換中は送らない）が今まで通り送られること。
  - 形式でハイブリットを選ぶと12件前後が出ること。
  - 中学生と高校生を両方選ぶと、どちらか一方だけが対象の活動も出ること。

### ステップ7：探すページの検索窓と左の絞り込み

- **内容：**
  - キーワードだけのカプセル（右端に紺の丸いボタン、蜜色の虫眼鏡）。その下に人気のタグ。
  - 選択肢の部品 `FilterOptions` を作り、左の絞り込みで使う。選んだものは紺で塗る。
- **ファイル：** 新規 `src/app/components/SearchCapsule.tsx`、新規 `src/app/components/FilterOptions.tsx`、`src/app/search/SearchClient.tsx`、`src/app/search/page.tsx`（`getPopularTags` を呼ぶ）、`src/app/components/TagChip.tsx`
- **確認：**
  - 日本語入力の変換確定の Enter で検索が走らないこと。
  - JS が動かなくても `/search?q=` に進むこと。
  - 選択肢を Tab とスペースで操作でき、選択状態が読み上げに伝わること。
  - スマホの検索ボタン（FAB）は `id="search-box"` の要素を見て出し入れしている。id を残すこと。

### ステップ8：区切った検索窓をトップに置く

- **内容：** 白いカプセル（細い線と淡い影）をキーワード／カテゴリ／学年に分け、右端に紺の丸い虫眼鏡ボタン。各部分を押すとその選択肢だけが開く。今のトップ（PC）の検索窓と同じ位置で差し替える。レイアウトは変えない。
- **ファイル：** 新規 `src/app/components/SegmentedSearch.tsx`、`src/app/(site)/TopPageClient.tsx`、`src/app/globals.css`
- **確認：**
  - 外側クリックと Esc で閉じ、フォーカスが元の部分に戻ること。
  - 一度に開くのは1つだけ。
  - 複数選んで検索すると、探すページの左の絞り込みに同じ条件が入っていること。
  - 768px でも崩れないこと。
  - 人気のタグが今まで通り下に出ていること。

### ステップ9：モバイルの全画面検索

- **内容：**
  - たたんだカプセル（活動を探す／キーワード・カテゴリ・学年）を押すと全画面で開く。
  - キーワード・カテゴリ・学年のカードが縦に並び、一度に1つだけ開く。見出しは「何を探す？」「どんな活動？」「いま何年生？」。
  - 探すページで開いたときだけ、4枚目に「形式・無料のみ」のカードを足す。
  - 下に「すべてクリア」（`.text-link`）と「○件を見る」（`NAVY_BUTTON_CLASS` と蜜色の `ArrowCapsule`）。×は `CloseButton`。
  - 件数は `search-filters.ts` の同じ関数で数える。トップと探すページは全記事を画面側に持っている。
  - 探すページの絞り込み FAB とボトムシートは削除する。選択中の件数はたたんだカプセルに紺で出す。
  - トップと探すページでは、スクロール後の FAB もこの全画面を開く。FAB はページ側で出す。
  - 詳細ページの FAB（`MobileSearchFab`）とナビの虫眼鏡はキーワードだけのまま残す。
- **ファイル：** 新規 `src/app/components/MobileSearchOverlay.tsx`、`src/app/components/MobileSearchFab.tsx`、`src/app/search/SearchClient.tsx`、`src/app/(site)/TopPageClient.tsx`、`src/app/components/Navbar.tsx`（`inertOthers` を `lib` へ出して共用）、`src/app/globals.css`
- **確認：**
  - 開いた直後にキーワード欄へ入力できること。iOS はタップと同じ処理の中で focus しないとキーボードが出ない。実機か iOS シミュレータで見る。
  - 選ぶたびに件数が変わること。
  - 背景がスクロールせず、開閉で横にずれないこと（`body.menu-open` のやり方を共用する）。
  - Esc で閉じ、フォーカスが元のカプセルに戻ること。背景が読み上げと Tab の対象から外れること。
  - 開く・閉じるを連打しても状態が崩れないこと。
  - 探すページで、形式と無料のみが4枚目のカードから選べること。トップでは4枚目が出ないこと。

### ステップ10：sticky の top を直す

- **背景：** 1280px幅で実測。ナビのカプセル下端は96px、その下に影が4px。締切カードの上端（`md:top-24`）も96pxで、すき間が0。横は、カプセル 240〜1040px とカード 736〜1216px が重なる。画面幅がおよそ1900px以下で起きる。
- **内容：** 詳細の `md:top-24` と、探すページの `top-[calc(var(--navbar-h,73px)+16px)]` を、ステップ1の変数に置き換える。
- **ファイル：** `src/app/posts/[slug]/page.tsx`、`src/app/search/SearchClient.tsx`
- **確認：** 1280px でスクロールし、カード上端がカプセルの影（下端100px）より下にあること。本文が短い記事では、sticky の枠が終わるとカードがカプセルの下へ流れるが、これは仕様どおり。

### ステップ11：詳細ページの上部

- **内容：**
  - いちばん上に16:9の画像。右下に「ポスター全体を見る」（すりガラス）。元画像へのリンクとして作り、JS が動くときだけその場で拡大する。
  - その下にカテゴリ、タイトル、主催者。おすすめのバッジは削除。
  - 対象学年・形式・地域・参加費を白い小さなカード4つで横並び。
  - アイコンはインラインSVGに作り直す。今の `public/icons/*.svg` は黒で、画像として読んでいるので色を変えられない。`Dollar Bag.svg` は中身が埋め込み画像。
- **ファイル：** `src/app/posts/[slug]/page.tsx`、新規 `src/app/components/PosterLink.tsx`、新規 `src/app/components/ConditionIcon.tsx`、`src/app/components/GlassButton.tsx`（ピル形を足す）
- **確認：**
  - 画像がない記事で枠が出ないこと。
  - 拡大表示は Esc と×で閉じ、フォーカスが戻ること。
  - JS を切ってもリンクで元画像が開くこと。
  - 4つのカードは値が空（「-」）と長い値で崩れないこと。
  - OGP と JSON-LD の画像が変わっていないこと。

### ステップ12：締切カードとスマホの並び

- **内容：**
  - 白の面に線と影（太い紺の枠はやめる）。月と日のめくりカレンダー、横に日付とバッジ。その下に応募の主ボタン、「主催者のサイトに移動します」、シェア。
  - スマホは画像、タイトル、4つのカード、締切カードの順。固定の応募バーは今のまま。
- **ファイル：** `src/app/components/DeadlineBlock.tsx`、`src/app/components/ApplyActions.tsx`、`src/app/posts/[slug]/page.tsx`、`src/app/components/ClosedNotice.tsx`
- **確認：**
  - 締切なし（随時募集）、締切済み、応募URLなし、来年の締切の4通り。
  - 日付は `<time>` で読み上げに伝わること。
  - 本文中の応募ボタンの id（`apply-button-inline`）を残す。固定バーの出し入れがこれを見ている。
  - `apply_click` の `placement`（body／sidebar／mobile）が変わらないこと。

### ステップ13：見出しと本文の色

- **内容：** 見出しの黄色い縦線をやめ、見出しの上に細い区切り線。詳細ページ内のグレーの文字を紺70%にする（下の一覧の A）。
- **ファイル：** `src/app/posts/[slug]/page.tsx`
- **確認：** 日程、概要、詳細、タグの4見出しと、Notion 本文の見出し（`page.tsx:171`）。表、引用、トグル、コールアウトのある記事で読みやすさを見る。

### ステップ14：使わなくなったものを消す

- **内容：** `SearchField.tsx`、`DETAIL_IMAGE_FULL_TRANSFORM`、`.card-reveal`、`SEASON_TAGS` のバッジ用の色、使われなくなった `public/icons` を消す。
- **ファイル：** 上記と `src/constants/buttons.ts`、`src/constants/categories.ts`
- **確認：** 参照が残っていないこと。本番ビルドが通ること。

### ステップ15：残りのグレーと赤をまとめて直す

- **内容：** 下の一覧の B の残りと C を置き換える。D は触らない。
- **置き換えの決まり：** グレーの文字は紺70%。グレーの線は線のトークン（紺8%）。グレーの地は紺8%。
- **確認：** `gray-`、`#EF4444`、`#4ADE80`、`#F59E0B` を検索して、D 以外に残っていないこと。

## 4. グレーと赤の洗い出し

Tailwind の `red-` 系クラスはどこにも使われていない。赤は #EF4444 の5か所だけ。

### A. 詳細ページ（ステップ11〜13で消える）

| 場所 | 今 |
|---|---|
| `posts/[slug]/page.tsx:176, 181, 183, 215, 256` | 本文・リスト・表の文字 `text-gray-700` |
| `posts/[slug]/page.tsx:192, 643` | 引用・概要 `text-gray-600` |
| `posts/[slug]/page.tsx:205, 280, 321, 571, 611, 624, 669` | 注記・ラベル・主催者・日付 `text-gray-500` |
| `posts/[slug]/page.tsx:142` | インラインコードの地 `bg-gray-100`（紺8%に） |
| `posts/[slug]/page.tsx:186` | コードブロック `bg-gray-900 text-green-400`（紺の地にクリームの文字に） |
| `posts/[slug]/page.tsx:566, 579` | おすすめバッジの線、画像の地 |

### B. カード・検索・締切の部品（ステップ3〜12で消える）

| 場所 | 今 |
|---|---|
| `components/ActivityCard.tsx:69, 84, 88` | おすすめの線、主催者、締切の文字（グレーと赤） |
| `components/ActivityCard.tsx:70, 75` | 季節 #F59E0B、無料 #4ADE80 |
| `components/DeadlineBadge.tsx:6, 8` | 締切間近の赤、締切済みのグレー |
| `components/DeadlineBlock.tsx:13`、`components/ApplyActions.tsx:26` | 締切済みの日付、「主催者のサイトに移動します」 |
| `search/SearchClient.tsx:371` | 絞り込み件数の赤丸（FAB ごと消える） |
| `search/SearchClient.tsx:380` | ボトムシートの黒い幕（シートごと消える） |
| `search/SearchClient.tsx:484, 504` | 結果ゼロのときの補助の文字 |

### C. それ以外（ステップ15で直す）

| 場所 | 今 | 置き換え |
|---|---|---|
| `components/Footer.tsx:87` | 区切り線 `border-gray-200` | 線のトークン |
| `components/Footer.tsx:89〜91` | コピーライトとリンク `text-gray-400` | 紺70% |
| `components/LineInlineCta.tsx:12`、`components/ClosedNotice.tsx:20` | 説明文 `text-gray-600` | 紺70% |
| `posts/[slug]/not-found.tsx:41` | 説明文 `text-gray-600` | 紺70% |
| `constants/buttons.ts:36` | 締切済みの無効ボタン `bg-gray-200 text-gray-500` | 紺8%の地に紺70% |
| `(site)/TopPageClient.tsx:365, 371` | 区切り線 `border-gray-100` | 線のトークン |
| `(site)/admin/page.tsx`、`AdminSummary.tsx`、`AdminCharts.tsx` | 文字のグレー（`text-gray-400/500/600`、約30か所） | 紺70% |

### D. 触らないもの

| 場所 | 今 | 理由 |
|---|---|---|
| `(site)/contact/ContactForm.tsx:16, 326` | エラーの赤 #EF4444 | 柿色は「本日締切だけ」の色。エラーは赤のまま残す |
| `(site)/admin/metrics.ts:6〜8` | グラフの線の色（応募クリック、絞り込み、目盛り） | 文字ではなくデータの色。紺70%にすると「閲覧」の紺と見分けにくい |
| 管理画面の線と地（`border-gray-200`、`bg-gray-100`、`divide-gray-*`） | 枠と区切り | 自分だけが見る画面 |
| `(site)/about/about.css`（`--gray-panel`、`--gray-bubble`、#111 など） | チャットの吹き出し | About は別系統。メッセージアプリの見た目を模した色 |
| `(site)/TopPageClient.tsx:122〜129, 167, 175, 177` | スライダーのおすすめ・無料バッジ、黒いグラデーション、グレーの仮の地 | Hero のビジュアルは今回の対象外 |
| `constants/buttons.ts:33` | LINE の緑 #06C755 | LINE のブランド色 |
