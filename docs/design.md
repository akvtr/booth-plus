# booth-plus 設計書

VRChat 向けアセットを BOOTH で探しやすくするための Chrome / Firefox 両対応の拡張機能。

## 1. スコープ

### MVP
| # | 機能 | 概要 |
|---|---|---|
| F1 | NG フィルタ | ショップ / キーワード(正規表現可) / タグに一致する商品を非表示・半透明化・折りたたみ |
| F2 | 購入済み・閲覧済みバッジ | ライブラリから購入済み ID を取得し、検索結果カードにバッジ表示。商品ページ訪問で閲覧済みに |
| F3 | 対応アバター判定 | 所持アバター(ライブラリから自動判定 + 手動追加)の商品 ID が説明欄にある商品に「✓ プラム 対応」等のバッジ表示 |
| F4 | クイックプレビュー | カードからモーダルで画像・バリエーション価格・説明・タグを表示 |
| F5 | 無限スクロール | 次ページを自動読み込みしてグリッドに連結(F1〜F3 も適用) |

### v2 以降
- 保存検索 + 新着通知 / 価格ウォッチ / omnibox・右クリック検索 / キーボードショートカット / 設定のエクスポート・インポート

### 対象外
- 検索条件プリセット(当初案 #5)

## 2. BOOTH 側の調査結果(2026-12-05 時点)

### URL
| ページ | URL |
|---|---|
| 検索 | `booth.pm/{lang}/search/{keyword}?page=N` |
| 一覧(条件付き) | `booth.pm/{lang}/items?q=&tags[]=&adult=&in_stock=&page=N` |
| 商品 | `booth.pm/{lang}/items/{id}` / ショップ配下 `{shop}.booth.pm/items/{id}` |
| 商品 JSON | `booth.pm/{lang}/items/{id}.json`(同一オリジンで取得可) |
| ライブラリ | `accounts.booth.pm/library?page=N`(1 ページ 20 件)、`/library/gifts`、`/library/free_downloads` |

### 検索結果カード(`li.item-card`、親は `ul.l-cards-5cols`、1 ページ 60 件)
カード自体の data 属性で以下が取得できる(追加リクエスト不要):

| 属性 | 内容 |
|---|---|
| `data-product-id` | 商品 ID |
| `data-product-brand` | ショップのサブドメイン |
| `data-product-name` | 商品名(省略なし) |
| `data-product-price` | 価格(数値) |
| `data-product-category` | カテゴリ ID |
| `data-product-event` | イベント(例: `bf-vrchat`) |

主な子要素: `.item-card__thumbnail`, `.item-card__summary`, `.item-card__category`, `.l-item-card-badge`, `.item-card__title`, `.item-card__shop-name`, `.price`, `.l-item-card-favorite`

**タグはカードに含まれない** → タグ NG / アバター判定には商品 JSON が必要。

### 商品 JSON の主なフィールド
`name, description, price, variations[{name,price,type}], tags[{name,url}], images[], shop{name,subdomain,url,verified}, category, is_adult, is_sold_out, is_end_of_sale, published_at, wish_lists_count`

### 商品ページの説明欄
- JSON の `description` は冒頭の本文だけで、見出し付きの説明ブロックを含まない。対応アバターの一覧は多くがこのブロックにあるため、F3 は商品ページの HTML を読む
- `booth.pm/{lang}/items/{id}` と `{shop}.booth.pm/items/{id}` でレイアウトが異なるが、説明文の要素は共通して `.autolink` / `.js-autolink` を持つ
- 商品ページ HTML は CORS を許可しない(他ショップのページからは取得不可)。商品 JSON は `*.booth.pm` からの CORS を許可する
- カテゴリ「3Dキャラクター」の ID は 208

### ライブラリのカテゴリ絞り込み
- `accounts.booth.pm/library?category=3D+Characters` で所持アバターだけが返る(結果は全件カテゴリ 208 であることを確認)。ギフト・無料ダウンロードのタブでも絞り込みは適用される

### ページャー
`div.pager nav ul li a.nav-item`、次ページは `a[rel="next"]`

### デザイントークン(computed style より)
| 用途 | 値 |
|---|---|
| 本文テキスト | `#252F3D` |
| ブランド赤(ボタン・リンク) | `#FC4D50` |
| 価格 | `#FF5C67` / 12px / 600 |
| バッジ(ティール) | `#1B7F8C` / 13px |
| カードタイトル | 13px / 400 |
| フォント | `-apple-system, BlinkMacSystemFont, Avenir, "Helvetica Neue", "Segoe UI", Arial, "ヒラギノ角ゴ ProN", "Hiragino Kaku Gothic ProN", メイリオ, Meiryo, sans-serif` |
| ヘッダー | sticky / 高さ 52px |

body に Tailwind 系ユーティリティクラスが付与されており、BOOTH は段階的にデザイン刷新中と推測 → クラス名依存は最小限にする。

## 3. アーキテクチャ

- **WXT + TypeScript + Preact**(Chrome MV3 / Firefox MV3 を単一ソースからビルド)
- 外部サーバーなし。データはすべてローカル保存。

```
booth-plus/
├─ entrypoints/
│  ├─ background.ts            # fetch queue, cache, library sync
│  ├─ search.content.ts        # search / item list pages: F1, F2, F3, F4, F5
│  ├─ item.content.ts          # item page: mark seen, avatar badge
│  ├─ library.content.ts       # accounts.booth.pm/library: collect owned ids
│  └─ options/                 # settings page (BOOTH-styled)
├─ src/
│  ├─ booth/                   # site adapter (only place that knows DOM / URLs)
│  │  ├─ selectors.ts
│  │  ├─ card.ts               # li.item-card -> ItemCard
│  │  ├─ itemJson.ts           # /items/{id}.json client + types
│  │  └─ urls.ts
│  ├─ features/                # ngFilter, ownedBadge, avatarMatch, quickPreview, infiniteScroll
│  ├─ storage/                 # typed schema, migrations
│  └─ ui/                      # BOOTH-native components + tokens.css
└─ wxt.config.ts
```

### 3.1 サイトアダプタ
各機能は DOM を直接触らず、以下だけを扱う。

```ts
interface ItemCard {
  id: number;
  shopSubdomain: string;
  name: string;
  price: number;
  categoryId: number;
  element: HTMLElement;
}
```

- 新規カードは `MutationObserver` で検出(F5 で追加された分も同じ経路で処理)
- セレクタ不一致時は機能を無効化し、オプション画面に「BOOTH の仕様変更により無効化中」と表示

### 3.2 商品 JSON 取得
- background の単一キューで実行。同時 2 件、リクエスト間隔 ≥ 300ms
- 画面内に入ったカードのみ取得(`IntersectionObserver`)
- IndexedDB にキャッシュ(TTL 7 日)。タグ・説明冒頭・バリエーションのみ保存
- 取得前の状態ではカードを「判定中」とせず、そのまま表示(チラつき防止)

### 3.3 ストレージ
| 保存先 | 内容 |
|---|---|
| `storage.sync` | 設定、NG ルール、所持アバター |
| `storage.local` | 購入済み ID、閲覧済み ID(上限付き LRU)、スキーマバージョン |
| IndexedDB | 商品 JSON キャッシュ |

### 3.4 権限
- 必須: `storage`、host `*://booth.pm/*`, `*://*.booth.pm/*`
- v2 で optional: `alarms`, `notifications`, `contextMenus`

## 4. 機能詳細

### F1 NG フィルタ
- 即時判定(カード属性のみ): ショップ、キーワード / 正規表現(商品名)
- 遅延判定(JSON 取得後): タグ
- 表示モード: 非表示 / 半透明 / 「NG: 1 件」折りたたみ(クリックで展開)
- カードのメニューから「このショップを NG」「このタグを NG」をワンクリック登録

### F2 購入済み・閲覧済み
- `library.content.ts`: ライブラリ各タブ(購入 / ギフト / 無料)を開いたとき表示中の商品 ID を記録
- 「ライブラリを同期」ボタン(ユーザー操作時のみ): 全ページを 1 req/秒で巡回
- バッジ: 「購入済み」はカード上部、「閲覧済み」はサムネイルの軽い減光(設定で切替)

### F3 対応アバター判定
- 判定基準: 商品の説明欄に所持アバターの商品 ID(商品URL内を含む)が書かれていれば対応とする。出品者は対応アバターを商品URL付きで列挙するのが通例(タグ「Plum対応」の 12 件中 10 件で確認、2026-12-05)。名前の辞書は持たない
- 所持アバター:
  - 自動: 「ライブラリを同期」で、各タブを `?category=3D+Characters` で絞り込んだ一覧も読み、その商品を記録(`local:detectedAvatars`、同期ごとに置き換え)。ライブラリには UI にない絞り込みがあり、日本語の `3Dキャラクター` でも同じ結果になる。名前はタイトルリンクの文字列(購入時の名前)
  - 手動: メニューから商品URL / ID で追加・削除(`sync:manualAvatars`)
- 説明欄の取得: 画面に入ったカード(`IntersectionObserver`)のみ、同一オリジンの商品ページを 1 件ずつ 500ms 間隔で取得。所持アバターがないとき、カテゴリ 208 のカードは取得しない
- キャッシュ: 説明欄の 5 桁以上の数値だけを `storage.local` に保存(TTL 7 日、最大 3000 件)
- 表示名: 商品名から短い名前を推定(「」『』の中身、定型の【】や「オリジナル3Dモデル」・バージョン・#タグ・英字の別名を除去。2026-12-05 の人気上位 120 件で約 9 割が妥当)。メニューで書き換え可能(`sync:avatarDisplayNames`)
- 表示: 一致したらサムネイル左下に「✓ プラム 対応」(複数なら「他N体」)。非対応の減光はしない(説明欄の他の ID がアバターかどうか分からないため)
- 限界: 対応表を画像やタグだけで示す商品は判定できない

### F4 クイックプレビュー
- サムネイル右上に「プレビュー」アイコン(ホバー時のみ表示)、またはカードで Space キー
- 内容: 画像カルーセル、バリエーション別価格、タグ、説明冒頭、スキ数、対応アバター判定結果
- BOOTH のモーダルと同じ見た目(白背景、角丸控えめ、ブランド赤のボタン「商品ページを開く」)

### F5 無限スクロール
- `a[rel="next"]` の URL を fetch → `li.item-card` を抽出して既存 `ul` に追加
- ページ境界に「— 2 ページ目 —」区切りを挿入。`history.replaceState` で現在ページを URL に反映
- 元のページャーは末尾に残す(フォールバック)

## 5. UI 方針:BOOTH ネイティブ

- **インライン要素(バッジ・メニュー)**: light DOM に挿入し、BOOTH のフォントや配置に自然に馴染ませる。クラスは `bp-` プレフィックスの自前クラスとし、BOOTH のクラスは流用しない(仕様変更による崩れや見た目の混同を防ぐ)
- **モーダル・パネル**: Shadow DOM 内に描画し、上記のデザイントークンを CSS 変数として複製する
- **設定 UI**: オプションページに加え、検索ページのサイドバーにも「BOOTH+ 表示設定」セクションを BOOTH のフィルタ UI と同じ体裁で追加する
- **識別性**: 拡張が追加した UI には小さな「B+」マークを付け、BOOTH 公式機能と誤認されないようにする(公開時の要件も兼ねる)

## 6. 公開に向けた留意点
- 名称: 「Booth Plus」。「BOOTH」は pixiv の商標のため、説明文・ストア掲載文で「非公式」を明記する
- プライバシーポリシー: データはローカルのみ、外部送信なし
- 各権限の用途説明、リモートコード不使用
- アクセス負荷: 自動取得は画面内カードのみ、キャッシュ必須、同期はユーザー操作時のみ
- 成人向け表示: BOOTH 側の設定を尊重し、拡張から変更しない
- 公開前に BOOTH 利用規約を確認

## 7. 成功基準(MVP)
- Chrome / Firefox の両方で、検索・一覧ページの F1〜F5 が動作する
- 無限スクロールで 5 ページ読み込んでも NG / バッジが全カードに適用される
- 商品 JSON のリクエストは画面内カード分のみで、再訪時はキャッシュが効く
- BOOTH のセレクタ変更をシミュレートした際、ページを壊さずに機能が無効化される

## 8. 実装順序
1. WXT 雛形 + サイトアダプタ + ストレージ
2. F1(即時判定分)
3. F2
4. F5
5. 商品 JSON キュー / キャッシュ → F1(タグ)、F4
6. F3(辞書の初期データ作成を含む)
7. オプションページ、両ブラウザでの動作確認
