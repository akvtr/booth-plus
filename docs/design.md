# booth-plus 設計書

VRChat 向けアセットを BOOTH で探しやすくするための Chrome / Firefox 両対応の拡張機能。

## 1. スコープ

### MVP
| # | 機能 | 概要 |
|---|---|---|
| F1 | NG フィルタ | ショップ / キーワード(正規表現可) / タグに一致する商品を非表示・半透明化・折りたたみ |
| F2 | 購入済み・閲覧済みバッジ | ライブラリから購入済み ID を取得し、検索結果カードにバッジ表示。商品ページ訪問で閲覧済みに |
| F3 | 対応アバター判定 | 所持アバターを登録 → 各商品の対応アバターを推定し「✓ 桔梗対応」等のバッジ表示、非対応を減光 |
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
- 所持アバターをオプションで登録(同梱辞書から選択 + 自由入力)
- 辞書: `{ id, names: ["桔梗", "Kikyo", "ききょう"] }` の別名リスト。同梱 JSON をユーザーが追記可能
- 判定ソース(優先順): タグ → 商品名 → 説明文の「対応アバター」節
- 判定結果:
  - **対応**: 所持アバターに一致 → ティールの「✓ 桔梗対応」バッジ
  - **非対応**: 他アバター名は検出されたが所持アバターに一致しない → 減光
  - **不明**: アバター名が検出されない → 何もしない
- 汎用ツールや非対応衣装(例: タグ「非対応衣装」)は誤判定しやすいため「不明」扱いを既定とする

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
