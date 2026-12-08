# URL Vault（高密度タブマネージャー）

URLをサムネイル付きカードとして管理・整理するタブマネージャー。ブラウザのタブを大量に開きたくない場面で、URLを保存して視覚的に整理できます。

## 特徴

- **3階層の整理構造** — ウィンドウ → グループ → アイテム でURLを体系化
- **サムネイル付きカード表示** — クリップボードから画像を貼り付け（自動背景トリム・リサイズ・JPEG圧縮）
- **ドラッグ＆ドロップで並び替え** — 手動順のみドラッグ有効
- **ソート** — 手動順 / タイトル順 / 登録順（タイトル・登録順は昇順/降順トグル）
- **テキストフィルタ** — タイトルの部分一致でリアルタイム絞り込み
- **ウィンドウ・グループの管理** — フィルタボタン上で名前編集・削除（編集モード切替）
- **アイテム編集** — 編集モードでカードをクリックすると既存アイテムのタイトル・URL・画像を更新（sortOrder/createdAtは保持）
- **追加位置の切替** — 新規アイテムを先頭/末尾のいずれに追加するか切替可能（デフォルト先頭）
- **JSON形式のインポート/エクスポート** — データのバックアップと復元
- **2行ペースト対応** — タイトルとURLの2行テキストを一度に貼り付け
- **画像ペースト自動保存** — タイトル・URL入力済みの状態で画像を貼ると自動保存
- **あらすじ取得（漫画）** — Kindleドメインの漫画アイテムは楽天ブックスAPIからあらすじを自動取得（保存時および一括取得）
- **ASIN一括出力** — 選択中ウィンドウの複数グループからKindleのASINを抽出し、JSON配列でクリップボードにコピー
- **ダークテーマUI** — 高密度カードグリッドで最大表示領域を確保

## 使い方

### 基本フロー

1. 「① ウィンドウ枠作成」で大枠を作成（例：仕事、趣味）
2. 「② グループ作成」でウィンドウ内にグループを作成（例：ドキュメント、SNS）
3. 「③ アイテム登録」でタイトル・URLを入力して保存
4. カードをクリックすると新しいタブでURLを開きます

### 入力のショートカット

- **2行ペースト**: タイトル欄に `タイトル\nURL` を貼ると自動で分離される
- **Enterで保存**: タイトル・URL欄で Enter を押すと保存
- **画像ペースト**: タイトル・URL欄でも画像を貼り付け可能（テキストがある場合はテキスト優先）
- **保存後**: 自動でタイトル欄にフォーカスが戻る

### フィルタ・ソート

- 上部ナビのウィンドウ・グループボタンで絞り込み
- 「手動順 / タイトル順 / 登録順」で並び替え（再度押すと昇順/降順切替）
- 「検索」欄でタイトルの部分一致フィルタ
- 上部「🎲 ランダムで開く」: 表示中のアイテムから1件をランダムでカード詳細表示し、その位置までスクロール
- フィルタ・ソート状態はリロード後も維持（タブごとに独立）

### ウィンドウ・グループ・アイテムの編集・削除

- ナビ右上の「✏ 編集」ボタンで編集モードをトグル
- 上部のウィンドウ・グループのラベルをドラッグして並べ替え
- 左ペインに選択中のウィンドウ・グループ名を表示し、編集モードON時に名前変更・削除が可能
- カード右下の ✎ で編集モードに入り、そのカードの ✎ をもう一度押すと編集モードを終了
- カード右上の × でゴミ箱に移動
- 編集モードON時: カードをクリックすると左ペインに既存アイテムの内容をロードして編集
- 削除はアイテムが0件の場合のみ可能（ウィンドウ・グループ削除はconfirm付き）

### あらすじ取得（漫画）

- **Kindleドメイン（`read.amazon.co.jp`）の漫画アイテム**を保存すると、自動で楽天ブックスAPIからあらすじを取得
- 保存する巻を起点に**前後を含む3巻分**のあらすじを取得（例: 5巻を保存 → 3,4,5巻 / 1巻を保存 → 1,2,3巻）
- カードを**右クリック**すると右ペインにあらすじを表示
    - 未取得/取得済みに関わらず、右ペイン内でタイトル・巻数を編集して再取得可能
    - Kindle以外のカードは赤いトーストで「あらすじ非対応」を表示
- 上部「📖 あらすじ全取得」: 表示中の未取得Kindleアイテムを一括取得（確認ダイアログ付き）
- 上部「📖 あらすじ全取得(上書き)」: 取得済みも含めて全件再取得（確認ダイアログ付き）
- あらすじ未取得のKindleカードは赤い点線枠＋`!?`マークで常時表示
- あらすじ取得済みのカードは左上に 📖 マーク表示
- **注意**: あらすじはデータ容量肥大化を避けるため**エクスポート対象外**。インポート後は再取得が必要

### ASIN一括出力

- 上部「📋 ASIN出力」で右ペインをカード詳細とASIN出力で切り替え（カードをクリックするとカード詳細に戻る）
- 対象ウィンドウは現在選択中のウィンドウ（「すべて」・ゴミ箱選択中は実行不可）
- グループはチェックボックスで複数選択（初期状態は全チェック）
- 「ASIN抽出してコピー」でASINのJSON配列をテキストエリアに出力し、クリップボードにコピー

### 設定（認証情報）

あらすじ取得機能は楽天APIの認証情報が必要です。

1. `config.sample.js` を `config.js` としてコピー
2. `config.js` に楽天APIの `applicationId` と `accessKey` を設定
3. `config.js` は `.gitignore` でgit管理外

## ストレージ構成

| 保存先         | 用途                                                         |
| -------------- | ------------------------------------------------------------ |
| IndexedDB      | 永続データ（アイテム・ウィンドウ・グループ、あらすじ）       |
| sessionStorage | UI状態（トグル・フィルタ・ソート・追加位置、タブごとに独立） |

## ファイル構成

```
url-vault/
├── index.html              — HTML構造
├── css/style.css           — スタイル
├── js/app.js               — ロジック
├── js/title-parser.js      — タイトル解析（巻数・作品名抽出）
├── js/item-logic.js        — アイテム操作（sortOrder計算・並び替え・入力検証）
├── js/filter-logic.js      — フィルタ・重複チェック・ゴミ箱判定
├── js/asin-logic.js        — ASIN一括出力（ASIN抽出・絞り込み）
├── js/synopsis-logic.js    — あらすじ取得（クエリ構築・レスポンス整形）
├── js/ui-logic.js          — UI状態のシリアライズ
├── js/lib/sortable.min.js  — SortableJS（ドラッグ＆ドロップ）
├── config.js               — 認証情報（git管理外・要作成）
├── config.sample.js        — 認証情報テンプレート
└── test/                   — Node組み込みテスト（依存追加なし）
    ├── title-parser.test.js
    ├── item-logic.test.js
    ├── filter-logic.test.js
    ├── asin-logic.test.js
    ├── synopsis-logic.test.js
    ├── ui-logic.test.js
    └── real-titles.test.js (+ real-titles.json)
```

### テスト実行

純粋関数モジュール（title-parser / item-logic / filter-logic / asin-logic / synopsis-logic / ui-logic）と、タイトル解析の実データスナップショット（real-titles）のテストを保持しています。

```bash
cd url-vault
node --test "test/*.test.js"
```

## ライセンス（サードパーティ）

本アプリのドラッグ＆ドロップ機能には [SortableJS](https://github.com/SortableJS/Sortable)（`js/lib/sortable.min.js`）を使用しています。

```
SortableJS 1.15.7
Copyright (c) 2017-2019 RubaXa <trash@rubaxa.org>
Copyright (c) 2019-present All contributors to SortableJS

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```
