# booth-plus 設計書

VRChat 向けアセットを BOOTH で探しやすくするための Chrome / Firefox 両対応の拡張機能。

## 1. スコープ

### MVP
| # | 機能 | 概要 | 状態 |
|---|---|---|---|
| F1 | NG フィルタ | ショップ / キーワード(正規表現可) / タグに一致する商品を非表示・半透明化・折りたたみ | タグ以外は実装済み |
| F2 | 購入済み・閲覧済みバッジ | ライブラリから購入済み ID を取得し、検索結果カードにバッジ表示。商品ページ訪問で閲覧済みに | 実装済み |
| F3 | 対応アバター判定 | 所持アバター(ライブラリから自動判定 + 手動追加)の商品 ID が説明欄にある商品に「✓ プラム」等のバッジ表示 | 実装済み |
| F4 | クイックプレビュー | カードからモーダルで画像・バリエーション価格・説明・タグを表示 | 実装済み |
| F5 | 無限スクロール | 次ページを自動読み込みしてグリッドに連結(F1〜F3 も適用) | 未実装 |

### MVP 以降に追加したもの
| # | 機能 | 概要 |
|---|---|---|
| F6 | ダークモード | BOOTH の全ページを暗い配色で表示。ライト / ダーク / システム(OS に従う)を切り替え |
| F7 | BOOTH の表示調整 | BOOTH 自体の欄(トップページの「注目のリンク」、「最近見た商品」)を既定で非表示にし、メニューで戻せる |
| F8 | 閲覧履歴ボタン | 非表示にした「最近見た商品」の代わりに、ヘッダーに閲覧履歴ページへのアイコンを置く |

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

### ヘッダーと BOOTH 自体の欄
- ヘッダー右のアイコン列(通知 / スキ！ / カート)は 52px 四方のセルに 24px のアイコン、色 `#171D26`。スキ！は `accounts.booth.pm/wish_lists` へのリンク。PC 向けの画面幅でだけ表示される
- 「最近見た商品」はヘッダー直下の `.recent_viewed_items_component`(トップ・検索・商品ページ)。「もっと見る」は `booth.pm/history`
- トップページの各欄は共通の `.market_section` で、見出しのクラスで区別する。「注目のリンク」は見出しに `.market-top-custom-small-banners-head` を持つ
- サムネイルなどの画像はすべてインラインの `background-image` か `<img>`(ダークモードで画像だけ反転し直すのに使う)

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

- **WXT + TypeScript**(Chrome MV3 / Firefox MV3 を単一ソースからビルド)。UI は UI ライブラリを使わず DOM API で組み立てる(当初案の Preact は不採用)
- 外部サーバーなし。データはすべてローカル保存。

```
booth-plus/
├─ entrypoints/
│  ├─ search.content.ts        # booth.pm / *.booth.pm (document_idle): F1, F2, F3, F4, F8, cards and menus
│  ├─ library.content.ts       # accounts.booth.pm/library: collect owned ids, library sync
│  ├─ darkMode.content.ts      # booth.pm / *.booth.pm (document_start): F6
│  └─ boothSections.content.ts # booth.pm (document_start): F7
├─ src/
│  ├─ booth/                   # site adapter (only place that knows DOM / URLs)
│  │  ├─ selectors.ts
│  │  ├─ card.ts               # card element -> ItemCard (legacy, modern and shop page cards)
│  │  ├─ itemJson.ts           # /items/{id}.json client + types
│  │  ├─ itemPage.ts           # item page HTML (description numbers for F3)
│  │  └─ urls.ts
│  ├─ features/                # ngFilter, itemBadges, avatarCompatibility, quickPreview, darkMode, boothSections, historyButton, ...
│  ├─ storage/                 # typed storage items and helpers
│  └─ ui/                      # card menu, Booth Plus menu, tokens.css, messages
└─ wxt.config.ts
```

- 未実装: F5 は `search.content.ts` に追加する。オプションページ(`entrypoints/options/`)は未作成
- ページの描画前に効かせたい見た目(F6 / F7)は `document_start` の小さなスクリプトに分け、ページの白いちらつきや、隠す欄が一瞬見えるのを防ぐ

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

### 3.2 商品 JSON 取得(F1 タグ・F4 で使う予定。未実装)
- background の単一キューで実行。同時 2 件、リクエスト間隔 ≥ 300ms
- 画面内に入ったカードのみ取得(`IntersectionObserver`)
- IndexedDB にキャッシュ(TTL 7 日)。タグ・説明冒頭・バリエーションのみ保存
- 取得前の状態ではカードを「判定中」とせず、そのまま表示(チラつき防止)
- 実装済みの F3 は商品 JSON ではなく商品ページの HTML を content script から取得している(4. F3 参照)

### 3.3 ストレージ
| 保存先 | 内容 |
|---|---|
| `storage.sync` | 設定(`settings`)、NG ルール、手動の所持アバター、アバターの表示名と並び順、テーマ(`theme`)、BOOTH の欄の表示(`showFeaturedLinks` / `showRecentlyViewed`) |
| `storage.local` | 購入済み ID、閲覧済み ID(上限付き LRU)、自動判定した所持アバター、最終同期日時、除外ショップの表示名、説明欄の数値キャッシュ(F3) |
| IndexedDB | 商品 JSON キャッシュ(未実装) |

- 早く読みたい値(テーマ、BOOTH の欄の表示)は `settings` に入れず個別の項目にしている。`document_start` のスクリプトが小さな値 1 つだけを読めば済み、既存の `settings` に項目を足したときの移行も要らない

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
- 表示: 一致したらサムネイル左下に「✓ プラム」(複数なら「他N体」)。非対応の減光はしない(説明欄の他の ID がアバターかどうか分からないため)
- 優先度: バッジに名前を出すアバターは、メニューの所持アバター一覧の並び順で決める。一覧はドラッグで並べ替えられ、順序は `sync:avatarOrder` に保存。まだ並べていない(新しく同期・追加した)アバターは並べたものの後ろに入り、既存のバッジを勝手に置き換えない
- 一覧: バッジにマウスを乗せると、対応している所持アバターを優先度順にすべて上向きに表示する。サムネイルが中身を切り抜くので、高さに上限を付けてスクロールさせる。バッジがマウス操作を受けるため、バッジ上のクリックでは商品ページを開かない
- 限界: 対応表を画像やタグだけで示す商品は判定できない

### F4 クイックプレビュー
- 開き方: サムネイル右下の目のアイコン(カードにマウスを乗せたときだけ表示)、またはカードにマウスを乗せて Space キー。右上は B+ ボタン、左上と左下はバッジが使うため右下に置く(当初案の右上から変更)。入力欄で文字を打っている間の Space は奪わない
- 内容: 画像(大きな表示 + 小さな画像の一覧、矢印・←→ キー・一覧のクリックで切り替え、端で折り返す)、商品名、ショップ、価格、売り切れ / 販売終了、スキ数、バリエーション別価格(名前のない 1 種類だけのときは省く)、対応している所持アバター(F3 の判定済みの結果。未判定なら出さない)、タグ、説明冒頭、「商品ページを開く」
- 画像: 商品 JSON の `images[].original`(元サイズ)を大きな表示に、`images[].resized`(72px 四方)を一覧に使う
- 取得: 開いたときに商品 JSON を 1 件取得し、ページを開いている間はメモリに残して使い回す(失敗した結果は残さず、次に開いたとき取り直す)。3.2 の IndexedDB キャッシュは未実装。別の商品を開き直した後に届いた古い応答は捨てる
- 閉じ方: ×、Esc、背景のクリック。開いている間はページのスクロールを止め、Tab のフォーカスをプレビュー内で循環させ、閉じたら元の要素にフォーカスを戻す
- 見た目: Shadow DOM 内のモーダル(白背景、角丸控えめ、ブランド赤のボタン)。ダークモードでは画像と色付きの部品に `--bp-dark-restore-filter` をかけ、背景の暗幕は `--bp-color-backdrop` をダークモード側で明るい色に差し替える(ページと一緒に反転して暗く見える)

### F5 無限スクロール
- `a[rel="next"]` の URL を fetch → `li.item-card` を抽出して既存 `ul` に追加
- ページ境界に「— 2 ページ目 —」区切りを挿入。`history.replaceState` で現在ページを URL に反映
- 元のページャーは末尾に残す(フォールバック)

### F6 ダークモード
- BOOTH には公式のダークテーマがないため、`<html>` に `invert(1) hue-rotate(180deg)` をかけてページ全体を反転し、色相を戻してブランド色を保つ。BOOTH のクラス名に依存しないので仕様変更に強い
- 反転後に `saturate(0.8) contrast(0.8)` をかけ、背景を純黒ではなく `#1A1A1A` に、BOOTH の青みがかった灰色を灰色寄りにする(眩しさと青みを抑える)
- 画像(`img` / `picture` / `video` / `canvas` / `iframe` / インラインの `background-image`)には逆のフィルタ(`contrast(1.25) saturate(1.25) hue-rotate(180deg) invert(1)`)をかけて元の色に戻す
- 拡張の色付きバッジ・ボタン(白文字)も逆のフィルタでライトモードと同じ見た目に戻す。逆フィルタは CSS 変数 `--bp-dark-restore-filter` で配り、Shadow DOM 内の部品にも届かせる(CSS 変数は Shadow DOM の境界を越えて継承される)。ダークモードでないときは変数が未定義なので何も起きない
- テーマ: ライト / ダーク / システム(既定。`prefers-color-scheme` に従い、OS の切り替えにも追従)。`sync:theme`
- メニュー内の選択中ボタン(濃い紺地)は反転したままにする。元に戻すと暗いパネルの上で見分けにくいため

### F7 BOOTH の表示調整
- 「注目のリンク」(トップページ)、「最近見た商品」(トップ・検索・商品ページ)を既定で非表示。メニューの「表示」タブで戻せる(`sync:showFeaturedLinks` / `sync:showRecentlyViewed`)
- `document_start` で非表示の `<style>` を最初から入れておき、設定を読んで表示なら外す。既定が非表示なので、読み込み前に一瞬見えることがない
- 欄の目印は `selectors.ts` にまとめ、CSS もそこから組み立てる

### F8 閲覧履歴ボタン
- ヘッダーのスキ！アイコンの左に時計アイコンを置き、`booth.pm/history` を開く。BOOTH のアイコンに大きさと色を合わせる
- ヘッダーは React で描かれるため、描き直されて消えたら `MutationObserver` で置き直す
- 限界: アイコン列は PC 向けの画面幅にしかないため、スマホ幅やショップページには出ない

## 5. UI 方針:BOOTH ネイティブ

- **インライン要素(バッジ・メニュー)**: light DOM に挿入し、BOOTH のフォントや配置に自然に馴染ませる。クラスは `bp-` プレフィックスの自前クラスとし、BOOTH のクラスは流用しない(仕様変更による崩れや見た目の混同を防ぐ)
- **モーダル・パネル**: Shadow DOM 内に描画し、上記のデザイントークンを CSS 変数として複製する
- **Booth Plus メニュー**: ヘッダーの検索バー横の「B+」ボタンから開く(検索バーがない画面では左下に浮かせる)。上部にテーマ切り替え、その下に「除外」「購入・閲覧」「所持アバター」「表示」のタブ。ヘッダーとタブは固定し、タブの中身だけをスクロールする。設定が変わって描き直しても、選んだタブとスクロール位置を保つ
- **設定 UI(当初案、未実装)**: オプションページに加え、検索ページのサイドバーにも「BOOTH+ 表示設定」セクションを BOOTH のフィルタ UI と同じ体裁で追加する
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
1. WXT 雛形 + サイトアダプタ + ストレージ(済)
2. F1(即時判定分)(済)
3. F2(済)
4. F5
5. 商品 JSON キュー / キャッシュ → F1(タグ)、F4
6. F3(済。名前の辞書は持たず、説明欄の商品 ID で判定する方式にした)
7. オプションページ、両ブラウザでの動作確認
