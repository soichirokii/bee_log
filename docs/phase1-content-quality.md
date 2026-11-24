# Phase 1 掲載情報の品質改善記録

実施日：2026-11-24（JST）。基準main：12484a0b161b55237818dd35d35be97a5ad1c1d6。
調査レポート全文とmainを照合し、対象実装に差がないことを確認。公開39件の締切・活動期間・概要・参加費・対象を再取得して問題候補を確認した。全公式募集要項の精査を完了したという記録ではない。

## 実施済みNotion修正

このPRは**実施済みデータ修正の監査記録**であり、マージ時にデータを変更するコードを含まない。公開状態を更新するリクエストは一度も送信していない。更新後の読み取りで公開39件のページ集合が更新前と一致することも確認。

| 活動／Notionページ | 項目 | 変更前 | 変更後 | 公式根拠 |
|---|---|---|---|---|
| [Diamond Challenge](https://www.notion.so/3f8cca3653a881d58d1ee41a800e70a4) | 応募締切 | 2027-01-14（日付のみ） | 2027-01-14T17:00:00-05:00（JST 1/15 7:00、保存結果UTC 1/14 22:00） | [2027募集要項](https://diamondchallenge.org/competition/)の1/14 5PM EST。活動期間の日本時間とも一致 |
| [Stanford e-Japan](https://www.notion.so/422cca3653a88148887fff0c25ee0dc7) | 参加費 | 空欄 | 無料（受講料。パソコン・インターネット環境は各自で用意） | [公式FAQ](https://spice.fsi.stanford.edu/stanford-e-japan-frequently-asked-questions)で受講料と必要環境を確認 |
| [知的探究研修](https://www.notion.so/422cca3653a881b6824bd930538efd80) | 主催者 | 空欄 | 株式会社JTB（企画実施）／一般社団法人Glocal Academy（研修運営）／一般社団法人次世代教育ネットワーキング機構（監修） | [公式案内](https://www.edunet.or.jp/support/studentevent/ChitekitankyuSeries/)と[2026パンフレット](https://www.edunet.or.jp/vc-files/Chitekitankyu/2026/chitekitannkyuu2026.pdf)。役割を区別し大学を主催者と推測しない |

3ページ・3項目を変更。Diamondのis_datetimeも時刻付きに設定。他の概要・活動期間・費用・公開フラグ等は変更していない。通常のNotion反映により公開サイトへ反映され得るが、本番デプロイは実施していない。

## 参加費未設定5件の判定

| 活動 | 結果 | 確認した公式URL・未解決理由 |
|---|---|---|
| Stanford e-Japan | 無料を確認し修正済み | 上記FAQ |
| Diamond Challenge | 空欄維持 | https://diamondchallenge.org/competition/ ：free resourcesは教材についての記述。大会参加費や渡航費まで無料とする根拠ではない |
| SDGs QUESTみらい甲子園 | 空欄維持 | https://sdgs.ac/faq_cat/faqcat-entry 、https://sdgs.ac/entryform ：取得範囲で費用の明示を確認できず。別ワークショップの無料表記を流用しない |
| JUMP NEXT | 空欄維持 | https://jump.agventurelab.or.jp/ ：募集要項・Q&Aの取得文に費用明示なし |
| Photonics Challenge | 空欄維持 | https://www.gpi.ac.jp/social/pc/pc2027/ ：募集要項に費用明示を確認できず。別セミナー／観覧の無料表記を流用しない |

未確認4件は主催者への確認が必要。今回は問い合わせ送信や推測による補完はしていない。

## その他の確認・保留

- Stanford授業頻度：一般紹介ページは月3〜4回だが、[2027春の応募ページ](https://spicestanford.smapply.io/prog/stanford_e-japan/)は月2〜3回、土曜13:00〜14:30。現登録が当該募集と一致するため変更不要。締切もPST 12/31 23:59と一致。
- METAGRI：[公式](https://student-challenge-2026.metagri-labo.com/)は大学・大学院・短大・専門・高専の18歳以上。中高生へ対象を広げない。公開状態も維持。
- SDGs QUEST：地域別に12/1と12/10の締切があり、現登録は遅い方の12/10。現行スキーマは単一締切のため全地域を一つの値で正確には表せない。本文には地域別締切がある。12/1経過後に一部地域で応募不可となるリスクを残件として記録し、早い方へ一律変更・公開終了はしていない。
- 知的探究研修の参加費39,800円は公式案内と一致。追加費用の内訳をさらに変更する必要性は今回判断せず、費用欄は維持。

## 検証

- Notion更新3件は警告なしで成功。更新後のSQLで締切UTC値、参加費、主催者を確認。
- 公開39件のURL集合が更新前後で一致。
- コード変更なし。型チェック／回帰テスト／ビルドの基準コードはPhase 2と同じmain。`npx tsc --noEmit`、`check:deadline`、`check:apply-button`（11項目）、`npm run build`、本番ビルドでの`check:bot-metadata -- http://localhost:3101`はすべて成功。
- 確認元にない費用・募集対象・公開状態を変更しない。

## 最終レビュー（2026-11-24）

- GitHub head `425b2e395d765c32a941868195ac74b48741dd3c` とローカル一致。mainも基準から変更なし。本PRは監査記録のみで、ランタイム変更を含まない。
- 対象3ページを再取得し、DiamondのUTC 2027/1/14 22:00、Stanfordの無料表記、知的探究研修の役割付き主催者が記録どおりであることを確認。公式募集・FAQ・2026パンフレットと一致。パンフレット1ページ目を目視し、JTB企画実施／Glocal Academy研修運営／次世代教育ネットワーキング機構監修を確認。
- この最終レビューではNotionの再更新や公開状態変更を行っていない。未確認参加費4件とSDGs QUESTの地域別締切は上記の残件を維持。
- 独立ブランチで型チェック、締切テスト、応募ボタン11項目、本番ビルドを再実行して成功（57ページ生成）。SEOコードの変更なし。Phase 2との同一データ比較でトップのItemList37項目も一致。
- 判定：実施済み3項目の監査記録としてマージ可。Phase 1の全残件が解消したという判定ではない。マージ／本番デプロイは実施していない。
