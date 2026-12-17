# ドキュメント索引

現在の開発手順は[開発・運用ガイド](development.md)、整理の判定と検証結果は[リポジトリ監査](repository-audit.md)を参照。

## 現在の実装を読む

- [デザインシステム](design-system.md)：方針と過去の実測値が混在。冒頭の抽出日は2026-08-12、その後の追記あり。現行トークンは`src/app/globals.css`と`tailwind.config.js`、Aboutは専用CSSを確認する。
- [Notion API安定化](notion-api-reliability.md)：#69・#70で取り込まれた経緯と計測記録。ライブの運用値ではない。
- `db/`：計測・問い合わせ・保持期間・権限制御・SNS集計のSQL。実DBへの適用状態は未確認。`track_schema.sql`と`tracking_v2.sql`、`admin_views.sql`は同名関数／ビューの再定義があり、まとめて再実行しない。削除や統合には実DBとの照合が必要。

## 計画・実施記録として保存する

| 資料 | 読み方 |
|---|---|
| [カード・検索・詳細の再設計](card-search-detail-redesign-plan.md) | #46の計画・実施記録。ポスター拡大は後続#48で削除済み |
| [お問い合わせ計画](contact-form-plan.md) | #10の設計・適用記録。現在のAPI・環境変数は実装と開発ガイドで確認 |
| [部品の品質ベンチマーク（2026-12-16）](ui-quality-benchmark-2026-12.md) | Linear・Stripe・Apple・Airbnb の実測値と各ガイドラインの作法、BEElog との差。数値は調査時点 |
| [次期アップデート調査](major-update-research-plan.md) | 調査時点の数値と提案。承認済みの実装一覧ではない |
| [毎年開催候補（2026-11-22）](annual-candidates-2026-11-22.md) | 当時の掲載状態と候補。「明日締切」等は当時の表現。現在値として流用しない |
| [Phase 1品質改善](phase1-content-quality.md) | 過去のNotion修正記録と保留事項。現在のデータを確認した記録ではない。未解決#66・#67あり |
| [Phase 2モバイル改善](phase2-mobile-discovery.md) | #65の記録。トップ／検索のLINE本文内配置は後続#73でポップアップへ戻した |

これらの資料の内容の重なりは計画→実施→検証という履歴でもある。重複して見える箇所を削除して根拠を失わないよう、今回の整理では索引・注意書き・リンクだけを整える。
