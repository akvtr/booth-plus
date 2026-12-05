# Booth Plus

BOOTH で VRChat 向けアセットを探しやすくするための、Chrome / Firefox 両対応のブラウザ拡張機能です。

> [!NOTE]
> 本拡張機能は**非公式**です。BOOTH および pixiv とは関係ありません。「BOOTH」は pixiv の商標です。

## AIに聞く

現代はあまりにも情報過多です。指先でマウスホイールを転がし続ける時代は終わりました。  

長く面白みのない文字を追う苦行は、お好みのAIエージェント（Claude Code / Codex / Antigravity など）に任せてしまいましょう。

```
次のREADMEを読んで、その内容を要約してください。
https://raw.githubusercontent.com/akvtr/booth-plus/refs/heads/main/README.md
```

---

## 機能

### ショップ・ワードの除外
- 商品カードにマウスを乗せると表示される **B+** ボタンから「このショップを除外」
- ショップページ(`{shop}.booth.pm`)のフォローボタン横の「このショップを除外」/「除外解除」
- 除外ワード(商品名に含まれる語)。`/正規表現/flags` 形式にも対応し、全角・半角、大文字・小文字は区別しません
- 除外した商品の表示は「非表示」(既定)「半透明」「折りたたみ」から選択できます
- 除外したショップのページでは、そのショップ自身の商品は隠しません

### 購入済み・閲覧済みの表示
- 商品カードのサムネイルに、入手方法に応じたバッジを表示します
  | ライブラリのタブ | バッジ |
  |---|---|
  | 購入 | 購入済み |
  | ギフト | 受取済み (ギフト) |
  | 無料ダウンロード | 取得済み (無料) |
- 所持している商品の記録
  - ライブラリ(`accounts.booth.pm/library`)を開くと、表示されている商品を自動で記録します
  - ライブラリ上部の「ライブラリを同期」で全ページを読み込み直します(約 1 リクエスト/秒)
  - 同期のときに、ライブラリをカテゴリ「3Dキャラクター」で絞り込んだ一覧も読み、所持アバターとして記録します(各タブ数ページ分のリクエストが増えるだけです)
- 閲覧済みの商品(商品ページを開いたもの)を一覧で薄く表示できます(既定はオフ)

### 所持アバターへの対応表示
- 商品の説明欄に所持アバターの商品 ID(`https://…booth.pm/items/7770415` のような商品URLを含む)が書かれている商品に「✓ プラム」のようなバッジを表示します
- 対応するアバターが複数あるときは「✓ プラム 他2体」のように 1 体だけ名前を表示します。バッジにマウスを乗せると、対応している所持アバターをすべて一覧で表示します。どのアバターを優先して表示するかは、メニューの所持アバター一覧をドラッグして並べ替えると決められます(上にあるほど優先)
- 所持アバターは、ライブラリの同期で自動判定したものと、メニューから手動で追加したものです
- 説明欄を読むために商品ページを取得します。画面に表示されたカードだけを 1 件ずつ(約 2 件/秒)取得し、結果は 7 日間ブラウザ内に保存して再利用します。所持アバターが 1 体もない間は取得しません
- 説明欄に ID を書かず、画像やタグだけで対応アバターを示している商品は判定できません
- ショップページ(`{shop}.booth.pm`)では、そのショップの商品だけが対象です

### クイックプレビュー
- 商品カードにマウスを乗せると、サムネイル右下に目のアイコンが出ます。クリックするか、カードにマウスを乗せたまま Space キーを押すと、商品ページを開かずにその場で詳細を表示します
- 表示する内容: 画像(←→ キーで切り替え)、価格、売り切れ・販売終了、スキ数、バリエーションごとの価格、対応している所持アバター、タグ、説明の冒頭
- Esc キー、×、背景のクリックで閉じます
- 開いたときに、その商品の情報を BOOTH から 1 件だけ取得します。同じページで開き直したときは取得しません

### セール中の商品を光らせる
- セール中の商品のサムネイルを、ゆっくり色が移り変わる虹色の細い枠で囲みます(既定はオン)
- ショップページ(`{shop}.booth.pm`)では画像と文字が 1 枚のカードになっているため、カード全体の縁を光らせます
- BOOTH にはセールの情報がないため、商品名に「セール」「SALE」「○%OFF」「割引」「値下げ」が含まれる商品を対象にします。「セール終了」や、数字のない「OFF」は対象外です
- OS で動きを減らす設定にしているとき(Windows の「アニメーション効果」オフ、macOS の「視差効果を減らす」など)は、色の移り変わりを止めます
- メニューの「表示」タブでオン・オフを切り替えられます

### 購入金額の集計
- 購入履歴(`accounts.booth.pm/orders`)の上部にある「購入金額を集計」で、これまでに支払った金額の合計を表示します
- 合計の下に年別の棒グラフと、選んだ年の月別の棒グラフを表示します。棒にマウスを乗せると金額が出ます
- 購入履歴の全ページと、各注文の詳細ページを読み込みます(1 件ずつ、応答のあと 0.15 秒待って次へ。約 250 件で 1 分強)。注文ごとの金額はブラウザ内に保存し、2 回目からは新しい注文の詳細だけを読み込みます
- 対象は支払済み・完了の注文で、金額は注文詳細の「お支払金額」です。未払い・キャンセルの注文は含めません

### ダークモード
- BOOTH のすべてのページ(`booth.pm` / `*.booth.pm`)を暗い配色で表示します
- メニューの「表示テーマ」で「ライト」「ダーク」「システム」(既定。OS の設定に従う)から選択できます
- BOOTH の CSS から色だけを暗い配色に置き換えた CSS を作って重ねます。ページ全体に色のフィルタをかけないので、スクロールなどの速さはライトと変わりません。商品画像の色もそのままです
- 置き換えには BOOTH の CSS ファイルの読み込みが必要です。結果はブラウザ内に保存し、次からはページを開いた時点で暗く表示します(BOOTH の CSS が更新された直後の 1 回だけ、明るい表示が一瞬見えることがあります)

### BOOTH の表示の調整
- トップページの「注目のリンク」(イベント・キャンペーンのバナー)を非表示にします(既定)。メニューの「表示」タブで表示に戻せます
- ヘッダー下の「最近見た商品」を非表示にします(既定)。代わりにヘッダーのスキ！アイコンの左に時計アイコンを置き、閲覧履歴(`booth.pm/history`)を開けるようにします。「表示」タブで元の表示に戻せます
  - 時計アイコンは、ヘッダーにアイコンが並ぶ PC 向けの画面幅の BOOTH のページにだけ表示されます
- ヘッダーの検索バーを角丸にして少し広げます
- ヘッダーの検索バーで検索すると、カテゴリ「3Dモデル」で絞り込んだ結果を開きます(既定)。絞り込みは検索結果の左のカテゴリから外せます。カテゴリのページで検索したときは BOOTH と同じくそのカテゴリのまま検索します。「表示」タブでオフにできます

### Booth Plus メニュー
ヘッダーの検索バー横(検索バーがない画面では左下)の **B+** ボタンから開きます。表示テーマ(ライト / ダーク / システム)はメニュー上部で切り替え、その他の設定は次のタブに分かれています。

| タブ | 内容 |
|---|---|
| 除外 | このページで除外している件数、除外した商品の表示方法、除外したショップ・ワードの一覧と解除、ワードの追加 |
| 購入・閲覧 | 購入済み・閲覧済みの表示設定、記録件数と最終同期日時 |
| 所持アバター | 所持アバターの一覧と手動での追加・削除、名前の変更、ドラッグでの並べ替え |
| 表示 | BOOTH 自体の表示の切り替え(「最近見た商品」、トップページの「注目のリンク」の表示)、セール中の商品を光らせるかどうか、検索を「3Dモデル」で絞り込むかどうか |

- 所持アバターは、ライブラリの同期で自動追加されたもの(「自動」)に加え、商品URLまたは商品 ID から手動で追加・削除できます
- アバターは商品名から取り出した短い名前(例: 「オリジナル3Dモデル「しなの」」→「しなの」)で表示します。「名前を変更」で書き換えられ、空欄にすると自動の名前に戻ります

### 対応ページ
| ページ | 対応内容 |
|---|---|
| 検索結果・商品一覧(`booth.pm`) | 除外、バッジ、対応アバター表示、カードの B+ ボタン、クイックプレビュー、セール中の商品の発光 |
| トップページ(フォロー中ショップの新着、おすすめ商品、注目商品) | 同上 |
| フォロー中ショップの新着一覧(`accounts.booth.pm/dashboard`) | 除外、バッジ、カードの B+ ボタン、クイックプレビュー、セール中の商品の発光(対応アバター表示は、別ドメインの商品ページを読めないため非対応) |
| ショップページ(`{shop}.booth.pm`) | 同上 + ショップの除外ボタン |
| 商品ページ | 閲覧済みとして記録 |
| ライブラリ(`accounts.booth.pm/library`) | 所持商品の記録・同期 |
| 購入履歴(`accounts.booth.pm/orders`) | 購入金額の集計 |

## プライバシー
- 設定・除外リスト・購入済み/閲覧済みの記録は、すべてブラウザ内(`storage.sync` / `storage.local`)に保存されます
- 外部サーバーへの送信は一切行いません
- BOOTH へのアクセスは、ユーザーが開いたページの読み取りと、「ライブラリを同期」を押したときのライブラリの読み込み、「購入金額を集計」を押したときの購入履歴と注文詳細の読み込み、所持アバターがあるときに画面に表示された商品の商品ページの読み込み、クイックプレビューを開いた商品の商品情報の読み込み、ダークモードのときに開いたページが使う CSS ファイルの読み込み(ファイルが変わったときだけ)のみです

### 権限
| 権限 | 用途 |
|---|---|
| `storage` | 設定と記録の保存 |
| `booth.pm` / `*.booth.pm` へのアクセス | 商品一覧・ショップページ・ライブラリでの表示変更と記録 |

## インストール(開発版)

ストアでは未公開です。ソースからビルドして読み込みます。

```sh
npm install
npm run build          # Chrome: .output/chrome-mv3
npm run build:firefox  # Firefox: .output/firefox-mv3
```

- **Chrome**: `chrome://extensions` でデベロッパーモードを有効にし、「パッケージ化されていない拡張機能を読み込む」で `.output/chrome-mv3` を選択
- **Firefox**: `about:debugging#/runtime/this-firefox` の「一時的なアドオンを読み込む」で `.output/firefox-mv3/manifest.json` を選択

## 開発

[WXT](https://wxt.dev/) + TypeScript で構築しています。Chrome / Firefox ともに Manifest V3 です。

| コマンド | 内容 |
|---|---|
| `npm run dev` | Chrome で開発用に起動(ホットリロード) |
| `npm run dev:firefox` | Firefox で開発用に起動 |
| `npm run compile` | 型チェック |
| `npm test` | ユニットテスト(Vitest + happy-dom) |
| `npm run test:e2e` | E2E テスト(Playwright。Chrome / Firefox 用にビルドし、拡張機能を読み込んだ各ブラウザで実行) |
| `npm run zip` / `npm run zip:firefox` | 配布用 zip の作成 |

### ディレクトリ構成
```
entrypoints/
  search.content.ts      # booth.pm / *.booth.pm: filtering, badges, menus
  dashboard.content.ts   # accounts.booth.pm/dashboard: the same features on followed shops' new items
  library.content.ts     # accounts.booth.pm/library: owned item recording and sync
  orders.content.ts      # accounts.booth.pm/orders: purchase total with yearly and monthly charts
  darkMode.content.ts    # booth.pm / *.booth.pm: dark theme, applied before the page paints
  boothSections.content.ts # booth.pm: hides BOOTH's own sections the user turned off
  searchCategory.content.ts # booth.pm: narrows header searches to the 3D model category
src/
  booth/                 # site adapter: the only place that knows BOOTH's DOM and URLs
  features/              # ngFilter, shopPageExclusion, ownedItems, itemBadges, seenItems, avatarCompatibility, darkMode, boothSections, historyButton, quickPreview, saleGlow, purchaseTotal, searchCategory
  storage/               # typed storage items and helpers
  ui/                    # card menu, Booth Plus menu, design tokens, messages
tests/                   # unit tests (Vitest)
e2e/                     # end-to-end tests (Playwright) against a local copy of BOOTH's header
docs/design.md           # design document
```

BOOTH の DOM 構造に依存する部分は `src/booth/selectors.ts` に集約しています。BOOTH 側の仕様変更で動かなくなった場合は、まずここを確認してください。