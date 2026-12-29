# プライバシーポリシー / Privacy Policy

[日本語](#日本語) | [English](#english)

## 日本語

最終更新日: 2026年12月29日

Booth Plus は、BOOTH(`booth.pm`)で VRChat 向けアセットを探しやすくするための非公式のブラウザ拡張機能です。BOOTH および pixiv とは関係ありません。

**開発者がユーザーのデータを受け取ることはありません。** 開発者のサーバーはなく、アクセス解析や広告も使用していません。

### 扱うデータ

以下のデータを、拡張機能の機能を提供するためだけに使用します。

| データ | 用途 | 保存先 |
|---|---|---|
| 設定、除外したショップ・ワード、手動で追加したアバター、アバターの表示名と並び順 | 設定の反映 | `storage.sync` |
| 所持している商品の ID と入手方法、所持アバターの ID と名前、最終同期日時 | 購入済みの表示、対応アバターの表示 | `storage.local` |
| 注文番号、支払金額、注文日時、商品名、最終集計日時 | 購入金額の集計 | `storage.local` |
| 開いた商品ページの商品 ID(最大 5,000 件) | 閲覧済みの表示 | `storage.local` |
| 除外したショップの名前、画面の列幅 | メニューとレイアウトの表示 | `storage.local` |
| 商品の説明欄に含まれる番号(7 日間有効)、BOOTH の CSS から作ったダークモード用の CSS | 再読み込みの削減 | `storage.local` |

このほか、BOOTH のページや商品情報を、表示の変更やクイックプレビューのために読み取ります。パスワードやクレジットカード番号は収集しません。

### 保存と同期

- `storage.local` のデータは、お使いのブラウザ内にだけ保存されます。
- `storage.sync` のデータは、ブラウザの同期機能が有効な場合、ブラウザの提供元(Chrome は Google、Firefox は Mozilla)を通じて、同じアカウントでログインしているブラウザの間で同期されます。開発者はこのデータを見ることができません。

### 通信

拡張機能が通信する相手は、BOOTH とそのファイルを配信するサーバーだけです。ライブラリ、購入履歴、商品情報、次のページ、スキ数、CSS ファイルなど、機能に必要な情報を読み込みます。BOOTH への通信には、通常の閲覧と同じように BOOTH のログイン情報(Cookie)が含まれることがあります。拡張機能が Cookie の内容を読み取ったり保存したりすることはありません。

### 第三者への提供

ユーザーのデータを販売したり、第三者に提供したりすることはありません。広告、信用力の判断、融資の目的や、拡張機能の機能と関係のない目的にも使用しません。

Chrome ウェブストアの[ユーザーデータに関するポリシー](https://developer.chrome.com/docs/webstore/program-policies/)(限定的な使用の要件を含む)に従います。

### データの削除

- 設定、除外リスト、手動で追加したアバターは、Booth Plus メニューから変更・削除できます。
- 拡張機能を削除すると、ブラウザ内に保存されたデータも削除されます。同期されたデータの扱いは、ブラウザの同期機能に従います。

### 変更とお問い合わせ

内容を変更したときは、このページと最終更新日を更新します。ご質問は [GitHub の Issues](https://github.com/akvtr/booth-plus/issues) へお寄せください。Issues は公開されるため、個人情報は書かないでください。

---

## English

Last updated: 29 December 2026

Booth Plus is an unofficial browser extension that makes it easier to find VRChat assets on BOOTH (`booth.pm`). It is not affiliated with BOOTH or pixiv.

**The developer never receives your data.** There is no developer-run server, and the extension uses no analytics or advertising.

### Data the extension handles

The following data is used only to provide the extension's features.

| Data | Purpose | Stored in |
|---|---|---|
| Preferences, excluded shops and keywords, manually added avatars, avatar display names and order | Applying your preferences | `storage.sync` |
| IDs of items you own and how you obtained them, IDs and names of avatars you own, time of the last sync | Owned badges and avatar compatibility | `storage.local` |
| Order numbers, amounts paid, order dates and times, item names, time of the last total | Purchase totals | `storage.local` |
| IDs of items whose pages you opened (up to 5,000) | Marking viewed items | `storage.local` |
| Names of excluded shops, column widths | Menu and layout display | `storage.local` |
| Numbers found in item descriptions (valid for 7 days), dark-mode stylesheets generated from BOOTH's CSS | Avoiding repeated requests | `storage.local` |

The extension also reads BOOTH pages and item information to change how pages are displayed and to show quick previews. It does not collect passwords or credit card numbers.

### Storage and syncing

- Data in `storage.local` is stored only in your browser.
- If browser sync is enabled, data in `storage.sync` is synced between browsers signed in to the same account through your browser's provider (Google for Chrome, Mozilla for Firefox). The developer cannot see this data.

### Network requests

The extension communicates only with BOOTH and the servers that deliver its files. It loads what its features need, such as your library, order history, item information, further result pages, wish counts and stylesheets. As in normal browsing, requests to BOOTH may include your BOOTH sign-in cookies. The extension does not read or store the contents of those cookies.

### Sharing

Your data is never sold or shared with third parties. It is not used for advertising, for determining creditworthiness, for lending purposes, or for any purpose unrelated to the extension's features.

The use of information received from Google APIs will adhere to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/), including the Limited Use requirements.

### Deleting your data

- You can change preferences and delete exclusions and manually added avatars from the Booth Plus menu.
- Removing the extension also deletes the data stored in your browser. Synced data is handled by your browser's sync feature.

### Changes and contact

When this policy changes, this page and its date will be updated. Please send questions through [GitHub Issues](https://github.com/akvtr/booth-plus/issues). Issues are public, so do not include personal information.
