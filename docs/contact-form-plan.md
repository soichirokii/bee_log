# お問い合わせフォーム実装計画（/contact・/privacy・/terms）

- 作成日: 2026-09-28（同日更新: Supabase 東京移行の反映、保存期間の自動削除、About ボタンの矢印）
- 対象ブランチ: 1本のPRで出す（/contact、/privacy、/terms、フッター、About導線、sitemap、アクセス記録の保存期間対応を同時に入れる）
- 実装担当: Codex（このファイルだけで作業できるように書いている）

> **完了済み（記録のみ。このPRの作業ではない）**: 2026-09-28、Supabase をムンバイ（`ap-south-1`）の旧プロジェクトから東京（`ap-northeast-1`）の新プロジェクトへ移行した。データ移行も済み、本番の `/api/track` は東京のプロジェクトに記録している。移行時に記録が失敗した原因は、`SUPABASE_URL` の末尾に `/rest/v1` が付いていたこと（§5 の注意を参照）。

---

## 0. このPRでやること（スコープ）

1. お問い合わせフォーム `/contact` を新設する（Core Layer）。
2. 送信内容を Supabase の新テーブル `contacts` に保存する。
3. 保存できたら、運営者本人のLINEに「種類」と「名前」だけを push 通知する。
4. スパム対策として Cloudflare Turnstile、honeypot、IPハッシュによるレート制限を入れる。
5. プライバシーポリシー `/privacy` と利用規約 `/terms` を新設する（文面は §8）。
6. フッターの `mailto:` を廃止し、`/contact`・`/privacy`・`/terms` へのリンクに置き換える。
7. About の最下部に「ご連絡はこちら」ボタンを置く（Rich Layer、アニメーションなし）。
8. sitemap に `/contact`・`/privacy`・`/terms` を追加する。
9. アクセス記録（`events`）を1年で自動削除し、管理画面の集計が欠けないよう日別・時間帯別の集計を退避する（§4.6）。

やらないこと: 自動返信メール、管理画面での問い合わせ一覧、FAQ本体（About に差し込み口だけ用意する）。

---

## 1. 決定事項

| 項目 | 決定内容 |
|---|---|
| 受け口 | APIルート `src/app/api/contact/route.ts`（Server Action は使わない） |
| 保存先 | Supabase `public.contacts`（service_role でサーバーからのみ書き込む） |
| 通知 | LINE Messaging API の **push**（`/v2/bot/message/push`）で運営者本人に送る。**broadcast は使わない** |
| 通知内容 | 問い合わせの**種類と名前だけ**。本文・メールアドレス・所属・活動URLは載せない |
| 自動返信 | なし |
| 項目 | 種類（掲載依頼／情報の誤り報告／取材・提携／その他）、名前、メール、所属（任意）、本文、プライバシーポリシーへの同意。**掲載依頼のときだけ**活動URL欄を表示し、必須にする |
| スパム対策 | Turnstile、honeypot、レート制限の3つ |
| IPの扱い | HMAC-SHA256 でハッシュ化した値だけを保存し、**12時間で削除**する（ポリシー上の約束は「24時間以内」） |
| 保存期間 | すべて pg_cron で自動削除する（§4.4）。問い合わせは対応完了（`status = 'done'`）から1年、`spam` は30日、IPハッシュは毎時（12時間より古いもの）、アクセス記録（`events`）は1年 |
| Supabase のリージョン | 東京（`ap-northeast-1`）。移行は完了済み。ポリシー §5 の「外国での保存」から Supabase を外す |
| フッター | `mailto:` は完全に廃止し、メールアドレスは載せない。`/contact`・`/privacy`・`/terms` へリンクする |
| About導線 | Rich Layer で作る。Figma `YtIm6lZhufpIMsuoKaGVIA` の node `424:1011` にある「ご連絡はこちら」ボタン。矢印は**右向き**（Figma で変更済み）。アニメーションは付けない |
| About の並び | 「それがBEE logです。」→（FAQ：今回は置かない）→ お問い合わせボタン → フッター。FAQ はあとからボタンの前に差し込めるようにする |
| sitemap | `/contact`・`/privacy`・`/terms` を追加する |

---

## 2. 現状コードの確認結果（実装の前提）

| 対象 | 現状 | 影響 |
|---|---|---|
| `src/app/api/line-notify/route.ts` | Vercel Cron（毎週金曜）専用の GET ハンドラ。L82 で `message/broadcast` を直接 `fetch` している（**友だち全員に届く**）。送信処理は関数に切り出されていない | そのまま使うと問い合わせが読者全員に届く。送信処理を `src/lib/line.ts` に切り出し、push を追加する |
| `src/lib/supabase.ts` | `server-only`、service_role のシングルトン。環境変数がないと `null` を返す | そのまま使える。ただし `/api/track` のように `null` のとき黙って成功を返すのは不可。問い合わせでは 500 を返す |
| `docs/db/track_schema.sql` の `record_event` | `events` に1行入れるのと同時に、`activity_stats`・`tag_stats` のカウンタを `+1` している。両テーブルは `events` を参照しない（外部キーも集計ビューでもない） | `events` を消しても両テーブルの値は減らない |
| `activity_stats`・`tag_stats` を読む箇所 | `src/lib/admin-stats.ts`（活動ランキング、応募率、人気タグ）と `src/lib/notion.ts` の `getTrackedPopularTags`（サイトの人気タグ、6時間キャッシュ） | **影響なし** |
| `docs/db/admin_views.sql` のビュー | `events_daily`（日別推移・KPI・ファネル）、`events_hourly`（曜日×時間帯のヒートマップ）、`filter_apply_stats`（フィルターの内訳）は、どれも `events` をその都度集計している | **影響あり**。1年より古い分が消え、管理画面の「全期間」が「直近1年」になる。対策は §4.6 |
| 本番の計測開始日 | 2026-08-24 | 最初に削除が走るのは 2027-08-24 ごろ。それまでは実害がないが、退避の仕組みは削除ジョブと同時に入れる |
| Server Action | `"use server"` の使用は0件。サーバー処理はすべて Route Handler | Route Handler に揃える |
| `next.config.ts` の CSP | `script-src` に `https://challenges.cloudflare.com` がない。`frame-src` が未指定で `default-src 'self'` にフォールバックする | このままだと Turnstile が表示されない。CSP の変更が必要 |
| `src/app/components/Footer.tsx` L58-61 | 「お問い合わせ」列が `mailto:beelog.jp@gmail.com` のみ | `/contact` へのリンクに置き換える。メールアドレスは `src/`・`public/`・`docs/` のどこにもほかに出てこない |
| `src/app/about/AboutContent.tsx` | 最後のセクションは `story-panel`（L297-357）で、その直後が `</main>` と `<Footer />`（L360） | story-panel の後ろに新しいセクションを追加する |
| `src/app/about/about.css` | `.panel { min-height: 832px }`（900px以下は `100svh`）。`.story-panel` の中身は absolute 配置で、`.story-closing` は `top: 554px` | 新しいセクションには `.panel` を付けない（最小高さが付いてしまうため） |
| `src/app/about/aboutAnimations.ts` L56 | `[data-reveal]` が付いた要素を GSAP でフェードインさせている | 「アニメーションなし」なので、ボタンには `data-reveal` を付けない |
| `src/app/sitemap.ts` | トップ、`/search`、`/about`、記事ページのみ | 3ページを追加する |
| `/privacy`・`/terms` | 存在しない（404） | このPRで新設する |
| LINE友だち情報の保存 | webhook のルート、follow イベントの処理、LINE のユーザーIDを保存するテーブル・カラム、いずれも**なし**（`src/`・`scripts/`・`docs/db/*.sql`・`vercel.json`・`notion-form-submit.gs` を確認） | プライバシーポリシーの【要確認】行は、取得していない旨の記述に置き換える（§8.1） |

---

## 3. 処理の流れ（`POST /api/contact`）

上から順に実行し、途中で失敗したらその時点でレスポンスを返す。

| # | 処理 | 失敗時のレスポンス |
|---|---|---|
| 1 | `Origin` ヘッダーが `BASE_URL`（`src/constants/site.ts`）と一致するか確認する。開発時は `http://localhost:3000` も許可する | 403 |
| 2 | JSON をパースする | 400 |
| 3 | honeypot（`website` フィールド）に値が入っていたら、**保存も通知もせず**成功を返す | 200 `{ ok: true }`（bot には成功に見せる） |
| 4 | 入力をバリデーションする（§3.1）。`src/lib/contact.ts` の共通関数を使い、クライアントとサーバーで同じルールにする | 400 `{ ok: false, errors: { field: message } }` |
| 5 | IP を取得してハッシュ化し、RPC `contact_rate_check` を呼ぶ（§4.3） | 429 |
| 6 | Turnstile のトークンを siteverify で検証する（§3.3） | 403 |
| 7 | `getSupabase()` が `null` なら失敗。`contacts` に insert し、`id` を返す | 500 |
| 8 | `after()`（`next/server`）で LINE に push し、成功したら `notified_at` を更新する。LINE の失敗ではレスポンスを変えない | なし |
| 9 | 成功を返す | 200 `{ ok: true }` |

- Supabase とLINEのエラー詳細はレスポンスに含めない。`console.log` も使わない（CLAUDE.md の禁止事項）。エラーを残す必要がある場合は `console.error` を使う。
- レート制限（5）を Turnstile（6）より先に置くのは、siteverify の呼び出し回数を抑えるため。Turnstile に失敗した送信も回数に数える。

### 3.1 バリデーション

| フィールド | ルール |
|---|---|
| `kind` | `listing` / `correction` / `partnership` / `other` のいずれか |
| `name` | trim 後 1〜100字。改行・タブなどは空白1つにまとめる（LINE 通知に偽の行を混ぜられないように。全角スペースは残す） |
| `email` | trim 後 1〜254字で、簡易的なメール形式（`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`） |
| `organization` | 任意。trim 後 0〜200字。空文字なら `null` にする |
| `activityUrl` | `kind === 'listing'` のときは必須で、`http:` か `https:` の URL、2048字以内。それ以外の種類のときは**送られてきても捨てて** `null` にする |
| `message` | trim 後 1〜5000字 |
| `privacyAgreed` | `true` であること。`privacy_agreed_at` はサーバー側の現在時刻で記録する |
| `turnstileToken` | 空でない文字列で、2048字以内（Cloudflare の上限） |
| `website` | honeypot。空文字であること |

種類の表示名は `src/lib/contact.ts` に定数で持つ。

```ts
export const CONTACT_KINDS = [
  { value: "listing", label: "掲載依頼" },
  { value: "correction", label: "情報の誤り報告" },
  { value: "partnership", label: "取材・提携" },
  { value: "other", label: "その他" },
] as const;
```

### 3.2 LINE 通知

- `src/lib/line.ts` に次の2関数を作る。どちらも `LINE_CHANNEL_ACCESS_TOKEN` を使い、失敗したら例外を投げる（呼び出し側で扱う）。
  - `pushLineText(to: string, text: string): Promise<void>`：`POST https://api.line.me/v2/bot/message/push`、body は `{ to, messages: [{ type: "text", text }] }`
  - `broadcastLineText(text: string): Promise<void>`：`POST https://api.line.me/v2/bot/message/broadcast`（line-notify から移すだけ）
- 通知先は `LINE_ADMIN_USER_ID`。未設定なら通知を飛ばす（保存は成功扱いのまま）。
- 本文のテンプレート（**種類と名前以外は載せない**）:

```
📩 BEE log お問い合わせ
種類：掲載依頼
お名前：〇〇
内容はSupabaseのcontactsテーブルで確認
```

- push も broadcast も、LINE公式アカウントの同じ月間無料メッセージ枠を消費する。枠を使い切ると push が失敗するが、DB への保存を正本とし、`notified_at IS NULL` の行で通知漏れを確認できるようにしておく。

### 3.3 Turnstile

- クライアント: `next/script` で `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` を読み込み、`window.turnstile.render()` でウィジェットを描画する。新しい依存パッケージは追加しない。`window.turnstile` の型は `global.d.ts` に最小限で定義する（`any` は使わない）。
- 送信のたびにトークンを使い切るので、送信が失敗したら `window.turnstile.reset()` を呼ぶ。
- サーバー: `src/lib/turnstile.ts` の `verifyTurnstile(token, remoteIp)` から `POST https://challenges.cloudflare.com/turnstile/v0/siteverify`（form-urlencoded で `secret`・`response`・`remoteip`）を呼ぶ。`success === true` を確認し、本番では `hostname` が `www.beelog-jp.com` であることも確認する。
- 失敗の理由はログに残す。siteverify が HTTP エラーなら `console.error`（状態コード）、検証で弾いたら `console.warn`（`error-codes`）、ホスト名が違えば `console.warn`（ホスト名）。トークンや入力値は出さない。
- ローカル開発では Cloudflare 公式のテスト鍵を使う（site `1x00000000000000000000AA` / secret `1x0000000000000000000000000000000AA`）。

---

## 4. データベース

SQL はすべてファイルに書き、**ユーザーが東京の Supabase プロジェクトの SQL Editor で実行する**（Codex は実行しない）。ファイルの分け方と実行順は次のとおり。

| 順 | ファイル | 中身 | 既存のものへの影響 |
|---|---|---|---|
| 1 | `docs/db/events_retention_schema.sql`（新規） | §4.6 の退避テーブル2つと `purge_old_events()` | なし（新しいものを作るだけ） |
| 2 | `docs/db/admin_views.sql`（書き換え） | §4.6 の `events_daily`・`events_hourly` の新しい定義 | 2つのビューを置き換える（列の名前・型・並びは同じ。ビューはデータを持たない） |
| 3 | `docs/db/contact_schema.sql`（新規） | §4.1〜§4.3 と §4.5 | なし |
| 4 | `docs/db/tracking_access_lockdown.sql`（新規） | §4.7。計測テーブルと集計ビューへの anon / authenticated の権限を外す | 権限と RLS だけを変える。データには触れない |
| 5 | `docs/db/retention_cron.sql`（新規） | §4.4 の pg_cron ジョブ3本（問い合わせ、IPハッシュ、アクセス記録） | `events` の削除は1年より古い行だけ。計測開始は 2026-08-24 なので、2027-08 まで何も消えない |

- どのファイルも何度実行しても同じ結果になるように書く（`if not exists`・`create or replace`・同名の `cron.schedule` は上書き）。
- **`docs/db/track_schema.sql` は東京の DB では再実行しない。** 既存の `events`・`activity_stats`・`tag_stats`・`record_event` を作ったファイルで、流すと本番の `record_event` をファイルの定義で上書きしてしまう。新しい DB を一から作るときだけ、1 の前に流す。

### 4.1 テーブル

```sql
-- BEE log contact form schema. Run this file in the Supabase SQL Editor.

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('listing', 'correction', 'partnership', 'other')),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 254),
  organization text null check (organization is null or char_length(organization) <= 200),
  activity_url text null check (activity_url is null or char_length(activity_url) <= 2048),
  message text not null check (char_length(message) between 1 and 5000),
  privacy_agreed_at timestamptz not null,
  privacy_policy_version text not null,
  status text not null default 'new' check (status in ('new', 'in_progress', 'done', 'spam')),
  resolved_at timestamptz null,
  notified_at timestamptz null,
  constraint contacts_activity_url_only_for_listing check (kind = 'listing' or activity_url is null)
);

create index if not exists contacts_created_at_idx on public.contacts (created_at desc);
create index if not exists contacts_status_resolved_at_idx on public.contacts (status, resolved_at);

create table if not exists public.contact_rate_limits (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists contact_rate_limits_ip_hash_created_at_idx
  on public.contact_rate_limits (ip_hash, created_at);
```

- `privacy_policy_version` には、アプリ側の定数 `PRIVACY_POLICY_VERSION`（施行日の文字列、例: `"2026-09-28"`）を入れる。ポリシーを改定したときに、どの版に同意したかが分かる。
- 「掲載依頼なら活動URLは必須」は API 側で検証する。DB は「掲載依頼以外には活動URLが入らない」ことだけを保証する。
- IP ハッシュは `contacts` には**保存しない**。

### 4.2 対応完了日時（`resolved_at`）の自動記録

ダッシュボードで `status` を手で変更したときに、`resolved_at` が自動で入るようにする。1年後の削除はこの日時を基準にする。

```sql
create or replace function public.contacts_set_resolved_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status in ('done', 'spam') then
    if old.status is distinct from new.status then
      new.resolved_at := now();
    end if;
  else
    new.resolved_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists contacts_set_resolved_at on public.contacts;
create trigger contacts_set_resolved_at
  before update of status on public.contacts
  for each row execute function public.contacts_set_resolved_at();
```

### 4.3 レート制限 RPC

- 上限: **同じIPハッシュから10分に3件、12時間に10件まで**。
- ハッシュ: `HMAC-SHA256(CONTACT_IP_HASH_SECRET, 正規化したIP)` の16進数文字列。pepper なしの SHA-256 は IPv4 の総当たりで元に戻せるので使わない。
- IP の取得: `x-forwarded-for` の先頭の値（Vercel が上書きするので信頼できる）。なければ `x-real-ip`。どちらもなければ `"unknown"` として扱う（全員が同じバケットに入るが、開発環境でしか起きない）。
- 正規化: IPv4 はそのまま使う。IPv6 は先頭の `/64`（最初の4グループ）に丸める。同じ回線でアドレスを変えながら送る手口を防ぐため。

```sql
create or replace function public.contact_rate_check(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recent_10m integer;
  v_recent_12h integer;
begin
  -- 同じIPハッシュからの同時送信で上限をすり抜けないようにする
  perform pg_advisory_xact_lock(hashtext(p_ip_hash));

  delete from contact_rate_limits where created_at < now() - interval '12 hours';

  select
    count(*) filter (where created_at > now() - interval '10 minutes'),
    count(*)
  into v_recent_10m, v_recent_12h
  from contact_rate_limits
  where ip_hash = p_ip_hash
    and created_at > now() - interval '12 hours';

  if v_recent_10m >= 3 or v_recent_12h >= 10 then
    return false;
  end if;

  insert into contact_rate_limits (ip_hash) values (p_ip_hash);
  return true;
end;
$$;

revoke all on function public.contact_rate_check(text) from public, anon, authenticated;
grant execute on function public.contact_rate_check(text) to service_role;
```

### 4.4 保存期間の自動削除（pg_cron）

**案の比較**

| 案 | 内容 | 評価 |
|---|---|---|
| A. 手動削除 | 月に1回、SQL Editor で delete を実行する | 件数が少ないうちは回せるが、忘れた時点でポリシー違反になる。さらに IP ハッシュは RPC 内の削除だけに頼ると、**送信がない期間は古い行が残り続け**、「24時間以内に削除」を守れない |
| B. pg_cron（**採用**） | Supabase の DB 内で定期的に delete を実行する | アプリのコード・Vercel Cron・環境変数を増やさずに済む。Supabase の無料プランでも使える。IP ハッシュの削除も同じ仕組みで保証できる |
| C. Vercel Cron と API ルート | `vercel.json` に cron を追加し、専用のルートで delete する | コードと認証の範囲が増えるだけで、B より良い点がない |

**決定: B。** ダッシュボードの Database → Extensions（または Integrations → Cron）で `pg_cron` を有効にしてから、`docs/db/retention_cron.sql` を実行する。中身は次のとおり。

```sql
-- BEE log retention jobs. Enable the pg_cron extension first, then run this file
-- after events_retention_schema.sql, admin_views.sql, contact_schema.sql and tracking_access_lockdown.sql.

-- 対応完了から1年たった問い合わせを毎日 03:15 JST（18:15 UTC）に削除
select cron.schedule(
  'contacts-retention',
  '15 18 * * *',
  $$
    delete from public.contacts
    where status = 'done' and resolved_at < now() - interval '1 year';
    delete from public.contacts
    where status = 'spam' and resolved_at < now() - interval '30 days';
  $$
);

-- IPハッシュを毎時削除（最大でも約13時間で消える）
select cron.schedule(
  'contact-rate-limits-cleanup',
  '0 * * * *',
  $$ delete from public.contact_rate_limits where created_at < now() - interval '12 hours'; $$
);

-- 1年より古いアクセス記録を、集計を退避してから毎日 03:30 JST（18:30 UTC）に削除（§4.6）
select cron.schedule(
  'events-retention',
  '30 18 * * *',
  $$ select public.purge_old_events(); $$
);
```

- `spam` に振り分けた行は30日で消す（いたずらの中身を1年も持つ必要はないため）。ポリシーの「対応が終わってから1年」は上限なので、早く消す分には矛盾しない。
- `new` や `in_progress` のまま放置した行は消えない。対応が終わったら `done` にすることを運用ルールにする。

### 4.5 RLS

```sql
alter table public.contacts enable row level security;
alter table public.contact_rate_limits enable row level security;
revoke all on public.contacts from anon, authenticated;
revoke all on public.contact_rate_limits from anon, authenticated;
```

- ポリシーは**1つも作らない**。anon / authenticated は読み書きできず、サーバーの service_role（RLS の対象外）だけが扱える。
- 読むのは今のところ Supabase ダッシュボードだけ。将来 `/admin` に一覧を出す場合も、Basic 認証の中から service_role で読む。
- §4.6 で新しく作る `events_daily_archive`・`events_hourly_archive` にも、同じく RLS を有効にしてポリシーを作らない。
- `contact_rate_limits.id` のシーケンスからも anon / authenticated の権限を外す。`contacts` には service_role の権限を明示的に付ける（Supabase の既定の権限に頼らない）。
- 既存の計測テーブル（`events`・`activity_stats`・`tag_stats`）の権限は §4.7 で締める。

### 4.6 アクセス記録（`events`）の1年削除と集計の退避

**影響の確認結果**（§2 の表も参照）

| 集計 | 使っている場所 | 元データ | 1年削除の影響 |
|---|---|---|---|
| `activity_stats` | 管理画面の活動ランキング・応募率 | `record_event` が加算するカウンタ | なし |
| `tag_stats` | サイトの人気タグ（`getTrackedPopularTags`）、管理画面の人気タグ | 同上 | なし |
| `events_daily` | 管理画面の KPI、ファネル、日別推移（期間切り替え 7日/30日/90日/全期間） | `events` をその都度集計 | 「全期間」が直近1年になる |
| `events_hourly` | 管理画面の曜日×時間帯ヒートマップ（「全期間」表記） | 同上 | 直近1年になる |
| `filter_apply_stats` | 管理画面のフィルター内訳（「全期間」表記） | 同上 | 直近1年になる |

**対策**

- `events_daily` と `events_hourly` は、削除する前に件数だけを退避テーブルへ足し込み、ビューで「退避分 + 残っている `events`」を合算する。件数だけなので匿名IDも中身も残らない。
- `filter_apply_stats` は退避**しない**。キーワードは利用者が自由に入力した文字列で、個人が分かる内容が入りうるため、ポリシーどおり1年で消す。管理画面の表記を「全期間」から「直近1年」に変える。
- 削除は JST の日付の区切りで行う（1日の途中で切らない）。退避テーブルの同じ日付に二重に足し込まないため。`events.created_at` は `default now()` なので、削除済みの日付に後から行が増えることはない。

`docs/db/events_retention_schema.sql`（新規）の SQL:

```sql
-- Aggregates moved out of public.events before rows older than one year are purged.
-- Only counts are kept; session IDs and metadata are not.
create table if not exists public.events_daily_archive (
  event_date date not null,
  event_type text not null,
  event_count bigint not null,
  primary key (event_date, event_type)
);

create table if not exists public.events_hourly_archive (
  dow integer not null,
  hour integer not null,
  event_type text not null,
  event_count bigint not null,
  primary key (dow, hour, event_type)
);

alter table public.events_daily_archive enable row level security;
alter table public.events_hourly_archive enable row level security;
revoke all on public.events_daily_archive from anon, authenticated;
revoke all on public.events_hourly_archive from anon, authenticated;

create or replace function public.purge_old_events()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  -- 1年前の日の 00:00 JST。これより前の行を消す
  v_cutoff timestamptz :=
    (date_trunc('day', now() at time zone 'Asia/Tokyo') - interval '1 year') at time zone 'Asia/Tokyo';
begin
  -- cron と手動実行が重なっても、同じ行を二重に退避しない
  perform pg_advisory_xact_lock(hashtext('purge_old_events'));

  insert into events_daily_archive (event_date, event_type, event_count)
  select (created_at at time zone 'Asia/Tokyo')::date, event_type, count(*)
  from events
  where created_at < v_cutoff
  group by 1, 2
  on conflict (event_date, event_type) do update
    set event_count = events_daily_archive.event_count + excluded.event_count;

  insert into events_hourly_archive (dow, hour, event_type, event_count)
  select
    extract(dow from (created_at at time zone 'Asia/Tokyo'))::int,
    extract(hour from (created_at at time zone 'Asia/Tokyo'))::int,
    event_type,
    count(*)
  from events
  where created_at < v_cutoff
  group by 1, 2, 3
  on conflict (dow, hour, event_type) do update
    set event_count = events_hourly_archive.event_count + excluded.event_count;

  delete from events where created_at < v_cutoff;
end;
$$;

revoke all on function public.purge_old_events() from public, anon, authenticated;
```

`docs/db/admin_views.sql` の `events_daily` と `events_hourly` を次の定義に置き換える（列名と型は今と同じなので、`src/lib/admin-stats.ts` は変更不要）。`filter_apply_stats` と末尾の `grant` はそのまま。

```sql
create or replace view public.events_daily as
select event_date, event_type, sum(event_count)::bigint as event_count
from (
  select
    (created_at at time zone 'Asia/Tokyo')::date as event_date,
    event_type,
    count(*)::bigint as event_count
  from public.events
  group by 1, 2
  union all
  select event_date, event_type, event_count
  from public.events_daily_archive
) as combined
group by 1, 2;

create or replace view public.events_hourly as
select dow, hour, event_type, sum(event_count)::bigint as event_count
from (
  select
    extract(dow from (created_at at time zone 'Asia/Tokyo'))::int as dow,
    extract(hour from (created_at at time zone 'Asia/Tokyo'))::int as hour,
    event_type,
    count(*)::bigint as event_count
  from public.events
  group by 1, 2, 3
  union all
  select dow, hour, event_type, event_count
  from public.events_hourly_archive
) as combined
group by 1, 2, 3;
```

- `admin_views.sql` の先頭コメントに「`events_retention_schema.sql` の退避テーブルを作ってから実行する」と書き足す。
- `src/app/admin/AdminCharts.tsx` のフィルター内訳のカード（`title="フィルター適用の内訳"`）の `note` を `"全期間"` から `"直近1年"` に変える。ほかのカードの表記は変えない。

---

### 4.7 計測テーブルと集計ビューの権限を締める（`docs/db/tracking_access_lockdown.sql`）

Supabase は `public` に作ったテーブル・ビューに、既定で anon / authenticated の読み書きの権限を付ける。`events`・`activity_stats`・`tag_stats` には RLS もないため、anon キーがあれば中身（フィルター内訳の検索キーワードを含む）を読み書きできる状態になっている。

**止めてもサイトに影響がないことの確認（2026-09-28、実コード）**

| 確認 | 結果 |
|---|---|
| Supabase のクライアント | `src/lib/supabase.ts` の1か所だけ。`server-only` で、`SUPABASE_SERVICE_ROLE_KEY` で作っている |
| anon キー | コード（`src/`・`scripts/`・`notion-form-submit.gs`・`vercel.json`）にも `.env.local` にも出てこない。`NEXT_PUBLIC_SUPABASE_*` もない |
| 使っている箇所 | `/api/track`（`record_event`）、`src/lib/notion.ts`（`tag_stats`）、`src/lib/admin-stats.ts`（`activity_stats`・`tag_stats`・3つのビュー）、`/api/contact`。すべて `getSupabase()` 経由の service_role |
| service_role | RLS の対象外。権限はこのファイルで明示的に付け直すので、移行で既定の権限が抜けていても動く |
| `record_event`・`purge_old_events` | security definer でテーブルの所有者として動くので、RLS の影響を受けない |

**やること**

- 3テーブルから anon / authenticated の権限を外し、RLS を有効にする（ポリシーは作らない）。`events.id` のシーケンスの権限も外す。
- 3つのビューから anon / authenticated の権限を外し、`security_invoker = on` にする。Security Advisor の「security definer view」の警告が消える。**Postgres 15 以上が必要**（§10 の実行前の確認を参照）。
- ビューが service_role の権限で元のテーブルを読むようになるので、`events`・退避テーブル2つ・`activity_stats`・`tag_stats` と3つのビューに service_role の `select` を付ける。
- 最後の `select` で、8つすべてが `anon_select = false`・`authenticated_select = false`・`service_role_select = true` になっていることを確認する。

## 5. 環境変数

| 変数 | 状態 | 用途 | 設定先 |
|---|---|---|---|
| `SUPABASE_URL` | 既存（東京のプロジェクトに差し替え済み） | 保存 | Vercel / `.env.local` |
| `SUPABASE_SERVICE_ROLE_KEY` | 既存 | 保存 | 同上 |
| `LINE_CHANNEL_ACCESS_TOKEN` | 既存 | push 送信 | 同上 |
| `LINE_ADMIN_USER_ID` | **新規** | 通知先。LINE Developers のチャネル「基本設定」にある「あなたのユーザーID」（`U` で始まる）。事前に bot を友だち追加しておく | 同上 |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | **新規** | ウィジェット表示 | 同上（開発はテスト鍵） |
| `TURNSTILE_SECRET_KEY` | **新規** | siteverify | 同上（開発はテスト鍵） |
| `CONTACT_IP_HASH_SECRET` | **新規** | IP ハッシュの pepper。`openssl rand -base64 32` で生成する | 同上 |

**`SUPABASE_URL` の注意**: 値は `https://<project-ref>.supabase.co` だけにし、末尾に `/rest/v1` を付けない。supabase-js が自分で `/rest/v1` を足すため、二重になってすべての読み書きが失敗する（東京移行のときに起きた障害の原因）。

Turnstile のサイトを作るときは、ホスト名に `www.beelog-jp.com`・`beelog-jp.com`・`localhost` を登録する。

---

## 6. 影響するファイル

**新規**

| ファイル | 内容 |
|---|---|
| `docs/db/contact_schema.sql` | §4.1〜§4.3 と §4.5 の SQL（テーブル、トリガー、RPC、RLS） |
| `docs/db/events_retention_schema.sql` | §4.6 の退避テーブル2つと `purge_old_events()` |
| `docs/db/tracking_access_lockdown.sql` | §4.7 の権限の締め直し |
| `docs/db/retention_cron.sql` | §4.4 の pg_cron ジョブ3本 |
| `src/lib/line.ts` | `pushLineText` / `broadcastLineText`（`import "server-only"`） |
| `src/lib/contact.ts` | `CONTACT_KINDS`、入力の型、`validateContactInput()`、`PRIVACY_POLICY_VERSION`。クライアントでも読み込むので `server-only` にはしない |
| `src/lib/contact-server.ts` | `hashClientIp()`（`crypto` の HMAC、`import "server-only"`） |
| `src/lib/turnstile.ts` | `verifyTurnstile()`（`import "server-only"`） |
| `src/app/api/contact/route.ts` | §3 のハンドラ |
| `src/app/contact/page.tsx` | metadata（title「お問い合わせ」、canonical `/contact`）と見出し。フォーム本体を読み込む |
| `src/app/contact/ContactForm.tsx` | `"use client"` のフォーム（コンポーネント名は PascalCase） |
| `src/app/privacy/page.tsx` | プライバシーポリシー（§8.1 の文面） |
| `src/app/terms/page.tsx` | 利用規約（§8.2 の文面） |

**変更**

| ファイル | 変更内容 |
|---|---|
| `next.config.ts` | CSP の `script-src` に `https://challenges.cloudflare.com` を追加し、`frame-src 'self' https://challenges.cloudflare.com` を新設する |
| `src/app/api/line-notify/route.ts` | L82-94 の `fetch` を `broadcastLineText(text)` に置き換える（動作は変えない） |
| `src/app/components/Footer.tsx` | L58-61 の `mailto:` を `<Link href="/contact">お問い合わせ</Link>` に置き換える。下段の `©2026 BEE log` の行に `/privacy`・`/terms` へのリンクを追加する |
| `src/app/about/AboutContent.tsx` | story-panel（L297-357）の直後に、FAQ の差し込み口とお問い合わせセクションを追加する（§7.3） |
| `src/app/about/about.css` | お問い合わせセクションとボタンのスタイルを追加する（§7.3） |
| `src/app/sitemap.ts` | `/contact`・`/privacy`・`/terms` を追加する（`changeFrequency: "yearly"`、`priority: 0.3`） |
| `global.d.ts` | `window.turnstile` の最小限の型定義 |
| `docs/db/admin_views.sql` | `events_daily`・`events_hourly` を退避分と合算する定義に置き換える（§4.6） |
| `src/app/admin/AdminCharts.tsx` | フィルター内訳のカードの `note` を「直近1年」に変える（§4.6） |

---

## 7. UI 仕様

### 7.1 `/contact`（Core Layer、`docs/design-system.md` の §0〜§12 に従う）

- 背景は `bg-[#FFFFF0]`、文字は `text-[#092040]`。新しい arbitrary 値は追加しない。Inter は使わない。
- 入力欄: `border-2 border-[#092040] bg-[#FFFFF0] rounded-xl px-4 py-3`。フォーカス時はグローバルの `:focus-visible`（黄色のアウトライン）に任せる。
- 種類の選択: ラジオボタンを、カテゴリタグと同じ見た目（`CATEGORY_TAG_CLASS` に準じる pill）で並べる。選択中は `bg-[#FCBC2A]`。
- 活動URL欄: 種類が「掲載依頼」のときだけ描画する。ほかの種類に切り替えたら値を消す。
- 送信ボタン: トップCTAと同じ形（`bg-[#FCBC2A] text-[#092040] font-bold rounded-full shadow-[0_4px_0_#092040] border-2 border-[#092040]`、押すと沈む、`motion-reduce` に対応）。送信中は `disabled` にし、ラベルを「送信中」にする。
- 同意チェック: 「[プライバシーポリシー](/privacy)に同意する」。リンクは新しいタブで開かない。
- honeypot: `<input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true">` を `absolute -left-[9999px]` などで画面外に置く。`display:none` にはしない（bot が見分けるため）。
- エラーは各欄の下に `text-[#EF4444] text-xs` で表示し、`aria-describedby` でつなぐ。
- 文言は常体で、事実だけを書く（design-system §2）。
  - 導入: 「お気軽にご連絡ください」
  - 完了: 「送信が完了しました！担当者より返信させていただきます🐝」（同じページ内でフォームと置き換える）
  - 429: 「短い時間に送信が続いたため受け付けを止めている。時間をおいて送信できる。」
  - 500: 「送信できなかった。時間をおいてもう一度送信できる。」
- 見出しは `h1`「お問い合わせ」を1つだけ置く。

### 7.2 `/privacy`・`/terms`（Core Layer）

- 本文はTSXで静的に書く（Markdown のパーサーは追加しない）。`h1` を1つ、各章は `h2`、箇条書きは `ul`/`li`。
- 本文の幅は `max-w-3xl`、行間は `leading-relaxed`、横の余白はモバイル `px-[5vw]`、PC `md:px-16`。
- 見出しの左に黄色いバー（記事本文の `h2` と同じ `w-1 h-6 bg-[#FCBC2A]`）を付けてもよい。
- metadata に title と canonical（`/privacy`・`/terms`）を設定する。
- 本文中の「お問い合わせフォーム（https://www.beelog-jp.com/contact）」は `/contact` への `Link` にする。

### 7.3 About 下部の導線（Rich Layer、`docs/design-system.md` §13 に従う）

**構造**: story-panel の直後に、独立したセクションを追加する。FAQ は将来このセクションの**前に**別の `<section>` として差し込む。

```tsx
        </section>{/* ── Story ここまで ── */}

        {/* ── FAQ（未実装。追加するときはここに <section className="faq-panel ..."> を置く）── */}

        {/* ── Contact ── */}
        <section className="grid-panel contact-panel" aria-label="お問い合わせ">
          <Link href="/contact" className="contact-cta">
            ご連絡はこちら
            <svg aria-hidden="true" ...>{/* 右向きの塗り矢印 */}</svg>
          </Link>
        </section>
      </main>

      <Footer />
```

- **並び順**: story-panel → （FAQ）→ お問い合わせボタン → 黄色の帯（`brand-ribbon`「BEE log｜10代のための探究メディア」）→ フッター。帯はもともと story-panel の下端に absolute で重ねていたが、フッターの直上に固定する方針なので、story-panel から出してお問い合わせセクションの後ろに置く（`brand-ribbon-footer` で `position: relative`）。
- `.panel` クラスは**付けない**（`min-height: 832px` / `100svh` が付いて間延びするため）。背景は `.grid-panel` を再利用し、story-panel の方眼とつなげる。
- **スクロール演出は付けない。** `data-reveal` を付けない、GSAP の対象にしない。hover / active は実装後の依頼で他のボタンと揃えた（跳ね返りイージング 0.3s、hover で `translateY(-2px) scale(1.04)` と矢印を右へ 4px、active で `translateY(1px) scale(0.97)`、`prefers-reduced-motion` で無効）。影は付けない。
- `box-shadow` は使わない（Rich Layer は影を使わない）。
- 色は `var(--yellow)` の塗りに `var(--navy)` の文字。`about.css` の既存変数だけを使う。
- ボタンの寸法・フォント・角丸・矢印アイコンは、**実装時に Figma MCP の `get_design_context`（fileKey `YtIm6lZhufpIMsuoKaGVIA`、nodeId `424:1011`）で正確な値を取得する。** 下はスクリーンショット（1280×832）から読み取った概算で、確定値ではない。
  - 幅は約530px の pill 型（角丸は `999px`）で、中央に配置。実装後の依頼で約75%（400×84、文字 27.5px）に縮めた
  - 文字は太字の Navy で「ご連絡はこちら」、右に Navy の塗りの**右向き**矢印（2026-09-28 に Figma で下向きから変更済み）。絵文字の ➡ は使わず、SVG で描く
  - Figma のフレーム（1280×832）の下端でボタンが切れているため、高さと下の余白はスクリーンショットからは分からない
- Figma ではボタンが story-panel と同じフレーム内（`.story-closing` の下）にある。セクションを分けても見た目が近くなるよう、`.contact-panel` の上の余白を詰める（必要なら 900px 超に限り `.story-panel` の下の余白を調整する）。モバイル（900px / 560px のブレークポイント）での幅もあわせて確認する。
- `:focus-visible` のアウトラインが見えることを確認する（グローバルの黄色アウトラインは黄色のボタンの上だと見えにくいので、ボタンだけ `outline-color: var(--navy)` にする）。

---

## 8. 文面（確認結果を反映済み）

### 8.1 プライバシーポリシー（`/privacy`）

> 施行日は、このPRを本番にマージする日に合わせる。`PRIVACY_POLICY_VERSION` も同じ日付にする。

```
# プライバシーポリシー

BEE log（以下「当サイト」）は、利用者の情報を以下の方針で取り扱います。

## 1. 取得する情報
当サイトは、次の情報を取得することがあります。
- アクセス情報：閲覧した活動のページ、クリックした活動や応募ボタン、検索キーワードや絞り込みの条件、シェア・LINE友だち追加・Googleカレンダー追加のボタンの利用などの利用状況。あわせて、最初に開いたページ、どのサイトから来たか（参照元のドメイン名）、SNS や広告のリンクに付いた流入元の情報（UTM パラメータ）を記録します。これらは、ブラウザ内（ローカルストレージ）に保存するランダムな匿名のIDにひも付けて記録します。当サイトのデータベースには、IPアドレスやブラウザ情報（ユーザーエージェント）を保存しません。
- アクセス解析の情報：Vercel Web Analytics により、閲覧されたページ、参照元、国、端末やブラウザの種類などを、Cookieを使わずに集計しています。閲覧されたページのURLには、検索キーワードや絞り込みの条件が含まれることがあります。
- Google アナリティクスによる情報：当サイトは、Google LLC が提供する Google アナリティクスを使って利用状況を分析しています。Google アナリティクスは Cookie を使い、閲覧したページ、応募ボタンのクリック、参照元、端末やブラウザの種類、IPアドレスから推定したおおよその地域などの情報を Google に送ります。検索ページのURLには検索キーワードや絞り込みの条件が入るため、これらも Google に送られることがあります。当サイトが、これらの情報から利用者個人を特定することはありません。
- お問い合わせフォームで入力された情報：問い合わせの種類、お名前、メールアドレス、所属（任意）、活動のURL（掲載依頼の場合）、本文、プライバシーポリシーに同意した日時
- 不正な送信を防ぐための情報：お問い合わせの送信時に、IPアドレスを元に戻せない形に変換した値を一時的に記録します。IPアドレスそのものは保存しません。

## 2. 利用目的
取得した情報は、次の目的に使います。
- 当サイトの改善、人気の活動やタグの集計
- 1回の訪問の中でどう検索し、どの活動を開き、応募ボタンを押したかという流れの確認（匿名のIDにひも付いた記録を使い、個人を特定する目的では使いません）
- お問い合わせへの返信と、その対応の記録
- いたずらや大量送信などの不正利用の防止

## 3. 保存期間
- アクセス情報：記録から1年たったら削除します。日ごとの閲覧数など、匿名のIDとひも付かない集計の数値は、その後も保存します。
- お問い合わせの内容：対応が終わってから1年たったら削除します。
- 不正防止のために変換したIPアドレスの値：24時間以内に削除します。
- Google アナリティクスの情報：Google のサーバーで14か月保存され、その後削除されます。

## 4. 利用しているサービス
当サイトは次の外部サービスを利用しています。各サービスでの情報の扱いは、それぞれのプライバシーポリシーをご確認ください。
- Vercel（サイトの配信、アクセス解析）
- Google アナリティクス（アクセス解析）
- Supabase（利用状況とお問い合わせ内容の保存）
- Cloudflare Turnstile（お問い合わせフォームのいたずら送信対策）
- Cloudinary（活動の画像の配信）
- LINE（お知らせの配信、運営者へのお問い合わせ通知。通知には問い合わせの種類とお名前だけを送り、本文やメールアドレスは送りません。LINE公式アカウントの友だち登録に関する情報（LINEのユーザーIDなど）は、当サイトでは取得・保存していません）
- メールサービス（お問い合わせへの返信。お名前、メールアドレス、お問い合わせの内容を扱います）
- Notion（掲載情報の管理）

Google アナリティクスによる情報の収集を止めたい場合は、ブラウザの設定で Cookie を無効にするか、Google が提供するオプトアウトアドオン（https://tools.google.com/dlpage/gaoptout?hl=ja）を利用してください。Google での情報の扱いは「Google のサービスを使用するサイトやアプリから収集した情報の Google による使用」（https://policies.google.com/technologies/partner-sites?hl=ja）で確認できます。

## 5. 外国でのデータの保存
当サイトが利用している一部のサービスでは、データが日本の外にあるサーバーで保存・処理されます。
- Vercel、Cloudflare、Cloudinary、Google：アメリカなどのサーバーで処理されることがあります。
各国の個人情報保護の制度については、個人情報保護委員会のウェブサイトで確認できます。

## 6. 第三者への提供
法令にもとづく場合を除き、本人の同意なく個人情報を第三者に提供しません。

## 7. 未成年の方へ
当サイトは10代の方の利用も想定しています。お問い合わせフォームで個人情報を送る場合は、必要に応じて保護者の方と相談してください。

## 8. 開示・訂正・削除
ご自身の情報の確認・訂正・削除を希望する場合は、下記の窓口までご連絡ください。当サイトがお預かりしている個人情報のご本人から請求があったときは、運営者の氏名と住所も遅滞なくお答えします。

## 9. 改定
本ポリシーは必要に応じて改定し、このページで公表します。

## 10. お問い合わせ窓口
お問い合わせフォーム（https://www.beelog-jp.com/contact）からご連絡ください。

制定日：2026年9月28日／改定日：2026年12月29日
```

**改定履歴**

| 版（`PRIVACY_POLICY_VERSION`） | 変更 |
|---|---|
| 2026-09-28.2 | Adobe Fonts の削除（#15）に合わせ、§4・§5 から Adobe を外した |
| 2026-10-29 | GA4 の導入（#36）に合わせ、§1・§3・§4・§5 に Google アナリティクスと Cookie の記載を追加。§1 アクセス情報に応募ボタン・シェア・最初のページ・参照元のドメイン名・UTM を追加。§7 の「中高生」を「10代の方」に変更 |
| 2026-12-29 | §1 に LINE・カレンダーのボタンの記録と、検索キーワードがアクセス解析に渡りうることを追加。§2 に訪問ごとの探し方の確認（/admin の探し方のログ、#111）、§4 に返信用のメールサービス、§8 に運営者の氏名・住所の請求への回答を追加。利用規約も同じ日に改定（§3 に引用・リンク・検索エンジンとAI検索の参照、§4 に画像・掲載の取り下げの窓口） |

**元の文面からの変更点と根拠**

| 箇所 | 変更 | 根拠（実コード） |
|---|---|---|
| §1 アクセス情報 | 「閲覧したページ」を「閲覧した活動のページ」に変更 | `page_view` を送っているのは記事ページの `TrackPageView`（`src/app/components/TrackPageView.tsx`）だけ |
| §1 アクセス情報 | 「参照元」を削除し、「検索キーワードや絞り込みの条件」を追加 | 自前の計測（`src/lib/track.ts`、`/api/track`）は参照元を送っていない。一方で検索ページは `filter_apply` でキーワードと絞り込み条件を `metadata` に保存している（`src/app/search/SearchClient.tsx` L164-171） |
| §1 アクセス情報 | 匿名IDがローカルストレージにあることを明記。「保存しません」の主語を「当サイトのデータベース」に限定 | セッションIDは `localStorage` の `beelog_sid`（`src/lib/track.ts`）。IP は Vercel の配信の過程では処理される |
| §1 | 「アクセス解析の情報」を追加 | `src/app/layout.tsx` で `@vercel/analytics` の `<Analytics />` を全ページに読み込んでいる。参照元はこちらで集計されている |
| §1 LINE の行 | 【要確認】の行を削除し、§4 の LINE の項目に「取得・保存していない」と明記 | webhook、follow イベントの処理、ユーザーIDを保存するテーブルのいずれもない。LINE の処理は週次の broadcast（`/api/line-notify`）だけ |
| §2 | 「LINEでの活動情報のお知らせ」を削除 | 当サイトが取得した情報を配信に使っていない（broadcast は友だち全員に一斉に送り、宛先の情報を持たない）。配信のことは §4 に書いてある |
| §3 | 「アクセス情報」の保存期間を追加し、1年とした | このPRで `events` を1年で消す pg_cron ジョブを入れる（§4.6）。`activity_stats`・`tag_stats`・退避テーブルは匿名IDを持たない件数だけなので残し、その旨を書いた |
| §5 | Supabase の行（インドでの保存）を削除 | 2026-09-28 に東京（`ap-northeast-1`）のプロジェクトへ移行済み。ほかのサービスの記述は変えない |
| §4 | Cloudinary と Adobe Fonts を追加 | カバー画像は `res.cloudinary.com` からブラウザに直接配信している（`src/lib/cloudinary-url.ts`）。見出しのフォントは `use.typekit.net` を全ページで読み込んでいる（`src/app/layout.tsx` L115-116）。どちらも閲覧者のIPアドレスなどが各社に届く |
| §5 | Cloudinary と Adobe を追加 | §4 と同じ |

確認済みで**変更不要**の点: Google Fonts は `next/font` で自前配信なので外部通信は起きない。記事本文の画像は `/api/notion-image` を経由するので、閲覧者が Notion と直接通信することはない。Cookie は使っていない（`document.cookie` の使用は0件。2026-10-29 の GA4 導入以降は、GA が Cookie を使う）。窓口のURL `https://www.beelog-jp.com/contact` は `BASE_URL` と一致している。

### 8.2 利用規約（`/terms`）

実装と食い違う記述はなかったので、元の文面のまま使う。

```
# 利用規約

この規約は、BEE log（以下「当サイト」）の利用条件を定めるものです。当サイトを利用した時点で、この規約に同意したものとみなします。

## 1. 掲載情報について
当サイトに掲載している活動情報は、主催者の公式情報などをもとに作成しています。正確さには注意していますが、締切日・参加条件・費用などが変更されている場合があります。応募の前に、必ず主催者の公式ページで最新情報を確認してください。

## 2. 応募・参加について
各活動への応募・参加は、利用者と主催者との間で行われます。当サイトは応募や参加の結果、主催者とのトラブルについて責任を負いません。

## 3. 禁止事項
次の行為を禁止します。
- 当サイトのコンテンツを無断で転載・複製・販売すること
- 当サイトの運営を妨げる行為（過度な自動アクセスなど）
- お問い合わせフォームへのいたずらや大量送信
- 法令や公序良俗に反する行為

次のことは、禁止事項に当たりません。
- 出典として当サイトの名前かURLを示した、著作権法で認められる範囲の引用
- 当サイトのページへのリンクや、SNSでの共有
- 検索エンジンやAI検索が、当サイトの情報を読み取り、出典を示して紹介すること（サイトの運営を妨げない範囲に限ります）

## 4. 著作権
当サイトの文章・デザイン・ロゴなどの著作権は、当サイトまたは正当な権利者に帰属します。各活動の画像や名称の権利は、それぞれの主催者に帰属します。

主催者など権利をお持ちの方で、画像や掲載の修正・取り下げを希望する場合は、お問い合わせフォーム（https://www.beelog-jp.com/contact）からご連絡ください。内容を確認して対応します。

## 5. 外部リンク
当サイトから移動した外部サイトの内容について、当サイトは責任を負いません。

## 6. サービスの変更・停止
当サイトは、予告なく内容の変更や運営の停止を行うことがあります。

## 7. 規約の変更
この規約は必要に応じて変更し、このページで公表します。

## 8. お問い合わせ
お問い合わせフォーム（https://www.beelog-jp.com/contact）からご連絡ください。

制定日：2026年9月28日／改定日：2026年12月29日
```

---

## 9. 実装手順（Codex 向け）

各ステップの終わりに `npx tsc --noEmit` を通すこと。

1. **SQL を用意する**: §4 冒頭の表どおりに5ファイルを作る・書き換える（`events_retention_schema.sql`、`admin_views.sql` の2ビューの置き換え、`contact_schema.sql`、`tracking_access_lockdown.sql`、`retention_cron.sql`）。`track_schema.sql` は変更しない。**実行はユーザーが行う。**
2. **LINE の送信処理を切り出す**: `src/lib/line.ts` を作り、`src/app/api/line-notify/route.ts` の broadcast を `broadcastLineText()` に置き換える。レスポンスの形とエラー時の 500 は今のまま保つ。
3. **共通ロジックを作る**: `src/lib/contact.ts`（定数、型、`validateContactInput()`、`PRIVACY_POLICY_VERSION`）、`src/lib/contact-server.ts`（`getClientIp()`、`hashClientIp()`、IPv6 の `/64` 丸め）、`src/lib/turnstile.ts`（`verifyTurnstile()`）。
4. **API を作る**: `src/app/api/contact/route.ts` を §3 の順序どおりに実装する。LINE の push は `after()` の中で呼び、成功したら `contacts.notified_at` を更新する。
5. **CSP を更新する**: `next.config.ts` の `script-src` に `https://challenges.cloudflare.com` を追加し、`frame-src 'self' https://challenges.cloudflare.com` を新設する。
6. **フォームを作る**: `src/app/contact/page.tsx` と `ContactForm.tsx` を §7.1 のとおりに作る。
7. **ポリシーと規約のページを作る**: `src/app/privacy/page.tsx` と `src/app/terms/page.tsx` を、§8 の文面で §7.2 のとおりに作る。**文面は一字も変えない。**
8. **導線を追加する**:
   - `Footer.tsx`: `mailto:` を削除して `/contact` へのリンクにする。下段に `/privacy`「プライバシーポリシー」と `/terms`「利用規約」を追加する（既存のリンクと同じ `hover:opacity-70 transition-opacity`、`text-xs`）。
   - `AboutContent.tsx` と `about.css`: §7.3 のとおり。先に Figma の `get_design_context` で寸法を取得する。
   - `sitemap.ts`: 3ページを追加する。
9. **管理画面の表記を直す**: `AdminCharts.tsx` のフィルター内訳の `note` を「直近1年」にする（§4.6）。
10. **検証する**:
   - `grep -rn "console.log\|: any\|as any" src` で新しいヒットがないこと。`grep -rn "mailto:\|beelog.jp@gmail" src` が0件であること。
   - `npm run build` が通ること。
   - `npm run dev` と Turnstile のテスト鍵で、curl から次を確認する: Origin の不一致で 403 / 不正な JSON で 400 / 各フィールドのバリデーションで 400 / 掲載依頼以外で送った `activityUrl` が `null` で保存される / honeypot に値があると 200 が返り、行が増えない / 10分以内の4回目の送信で 429 / Turnstile の失敗で 403（テスト用の「必ず失敗する」secret `2x0000000000000000000000000000000AA` を使う） / 正常系で 200 が返り、`contacts` に1行増える。
   - ブラウザで `/contact` を開き、ウィジェットが表示されること、コンソールに CSP 違反が出ないこと、種類の切り替えで活動URL欄が出たり消えたりすること、送信完了の表示を確認する。
   - `/about` の最下部でボタンの見た目が Figma と一致し、アニメーションがないこと、`/contact` に移動できることを確認する。PC 幅とモバイル幅（375px）の両方で確認する。
   - `/privacy`・`/terms`・`/sitemap.xml` を確認する。`/privacy` の §3 が「1年」、§5 に Supabase の行がないこと。
   - `/admin` を開き、各グラフが今までどおり表示され、フィルター内訳だけ「直近1年」になっていること（ビューの定義は SQL をユーザーが実行するまで変わらないので、ここでは表記だけを見る）。

**守ること**（CLAUDE.md と `docs/design-system.md` より）: `any` を使わない。`console.log` をコミットしない。Core Layer で新しい arbitrary 値を増やさない。Core Layer で Inter を使わない。Core と Rich の表現を混ぜない。文章でダッシュを2本以上つなげない。

---

## 10. ユーザー側の作業（Codex では行わない）

| # | 作業 | タイミング | 状態 |
|---|---|---|---|
| 0 | Supabase を東京（`ap-northeast-1`）に移行し、`SUPABASE_URL`（末尾の `/rest/v1` なし）と `SUPABASE_SERVICE_ROLE_KEY` を差し替える | 実装前 | **完了（2026-09-28）** |
| 1 | Cloudflare で Turnstile のサイトを作成し、site key と secret を取得する | 実装前 | 未 |
| 2 | LINE Developers で自分のユーザーIDを確認し、bot を友だち追加しておく | 実装前 | 未 |
| 3 | `CONTACT_IP_HASH_SECRET` を生成する | 実装前 | 未 |
| 4 | §5 の**新規**の環境変数4つを Vercel（Production / Preview）と `.env.local` に設定する | マージ前 | 未 |
| 5 | 東京のプロジェクトの SQL Editor で、5ファイルを1つずつ順に実行する（手順は下の §10.1） | マージ前 | **完了（2026-09-28）** |
| 6 | 実行後の確認（§10.1 の「実行後」）。件数は減らず、`cron.job` は3件、記事を開くと `events` が増え、`/admin` も従来どおり表示 | 5 の直後 | **完了（2026-09-28）** |
| 7 | ポリシーと規約の制定日、`PRIVACY_POLICY_VERSION` を実際のマージ日に合わせる | マージ直前 | **完了**（2026-09-28 にマージする前提で、2026-09-28 のまま） |
| 8 | 本番で1件テスト送信し、LINE に届くことと `contacts` に保存されることを確認する。確認後、その行を削除する | マージ後 | 未 |
| 9 | 翌日、SQL Editor で `select * from cron.job_run_details order by start_time desc limit 10;` を実行し、3つのジョブが `succeeded` になっていることを確認する | マージの翌日 | 未 |

### 10.1 SQL の実行手順（東京のプロジェクト）

**実行前にやっておくこと**

1. SQL Editor で `select version();` を実行し、**PostgreSQL 15 以上**であることを確認する。4 の `security_invoker` に必要。14 以下なら、4 の「3. Admin views」のうち `alter view ... set (security_invoker = on)` の3行を消してから実行する（権限は締まるが、Advisor の警告は残る）。
2. Database → Extensions（または Integrations → Cron）で **`pg_cron` を有効にする**。5 に必要。
3. `docs/db/track_schema.sql` は**実行しない**（今朝の移行で入っている `record_event` などを上書きするため）。
4. 念のため、今の件数を控えておく: `select (select count(*) from events) as events, (select count(*) from activity_stats) as activity_stats, (select count(*) from tag_stats) as tag_stats;`

**実行順**（1ファイルずつ、エラーがないことを確かめてから次へ。エラーが出たファイルは丸ごと取り消されるので、途中まで反映されることはない）

1. `docs/db/events_retention_schema.sql`
2. `docs/db/admin_views.sql`
3. `docs/db/contact_schema.sql`
4. `docs/db/tracking_access_lockdown.sql`（最後の `select` の結果で、8行すべてが anon=false・authenticated=false・service_role=true になっていること）
5. `docs/db/retention_cron.sql`

**実行後**

- 「実行前」の4と同じ件数の `select` を流し、件数が減っていないこと。
- `select jobname, schedule from cron.job;` で `contacts-retention`・`contact-rate-limits-cleanup`・`events-retention` の3件があること。
- 本番の `/admin` を開き、グラフと人気タグが今までどおり出ること。記事ページを1つ開いたあと、`events` の件数が1増えること（`/api/track` が動いていることの確認）。
- Security Advisor を開き、`events`・`activity_stats`・`tag_stats` と3つのビューの警告が消えていること。

## 11. 保留・任意の検討事項

- **利用規約 §3 と `llms.txt`**: `src/app/llms.txt` と `llms-full.txt` で、AI 向けにコンテンツを公開している。規約の「無断で転載・複製」と正面から矛盾はしないが、AI による要約や引用を明示的に認めたい場合は、例外の一文を検討する。
