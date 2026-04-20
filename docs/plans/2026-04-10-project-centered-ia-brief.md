# Project-Centered IA Brief

## 目的
既存の `Inbox / My Issues / Issues / Projects` は残したまま、AI-DLC 関連の見せ方だけを整理する。

今回の主眼は新機能追加ではない。
`Programs / Artifacts / Approvals` の機能を壊さず、主導線と表示責務を整理して、画面の意味をわかりやすくすること。

## Hard Rules
- 既存の `Issues` と `My Issues` は残すこと。
- 既存の API / route / backend ロジックは極力変えないこと。
- `Programs / Artifacts / Approvals` の機能自体は削除しないこと。
- 変更対象は、まず `sidebar` と `Projects` / `Inbox` の見せ方に限定すること。
- additive change を徹底し、既存利用者の導線を壊さないこと。

## 役割の固定

### Inbox
役割:
- 変化を見る入口
- 承認待ち
- 重要な進捗
- 差し戻し
- 完了通知

ここでは「何が起きたか」「いま自分が見るべきもの」をまとめて見せる。

### My Issues
役割:
- 自分が関係する作業の確認

### Issues
役割:
- 全体の作業管理
- 通常イシューと AI-DLC 起票の入口

### Projects
役割:
- AI-DLC 案件全体の管理画面
- Program / Artifact / Approval をひとまとめに確認する場所

## 情報設計の方針
- `Project` を人間が見る主単位にする
- `Program` はシステムの実行単位として残す
- `Artifact` は成果物として残す
- `Approval` は判断点として残す
- ただし、これら 3 つは **Project の内側で見るもの** として扱う

つまり:
- `Inbox = 何が起きたか`
- `Issues = 何をやっているか`
- `Projects = 案件全体がどう進んでいるか`

## 実装方針

### Step 1: Sidebar 再編
- `Inbox / My Issues / Issues / Projects` はそのまま残す
- `Programs / Artifacts / Approvals` は sidebar の主導線から外すか、二次導線に下げる
- 既存 route は消さない

### Step 2: Projects を AI-DLC の主画面にする
`Project 詳細` に以下を集約する。
- phase progress
- current program summary
- pending approvals
- artifacts list
- recent activity

### Step 3: Inbox を承認だけでなく進捗窓口にする
- pending approvals を最上段表示
- その下に重要進捗
- `Project 詳細へ移動` を分かりやすく置く

### Step 4: Programs / Artifacts / Approvals は補助画面化
- route は残す
- 役割は「横断確認」「補助ビュー」にする
- 主導線は `Inbox -> Project` と `Issues -> Project` に寄せる

## 画面別の期待状態

### Inbox
- 承認待ちが最上段
- 重要進捗が続く
- 各 item から Project 詳細へ行ける

### Projects 一覧
- 案件名
- 現在フェーズ
- 承認待ち件数
- 成果物件数
- 最終更新

### Project 詳細
- 上部: 案件概要
- 左: 縦ステッパー
- 中央: 現在フェーズの説明 / 次アクション
- 下: 成果物一覧
- 右 or 下: 承認待ち / recent activity

### Programs
- 独立の主画面ではなく、横断で program を見る補助画面

### Artifacts
- 独立の主画面ではなく、横断で成果物を探す補助画面

### Approvals
- 主導線から下げる
- Inbox の補助画面として残す

## 変更対象
- `apps/web/app/(dashboard)/_components/app-sidebar.tsx`
- `apps/web/app/(dashboard)/inbox/page.tsx`
- `apps/web/app/(dashboard)/projects/page.tsx`
- `apps/web/app/(dashboard)/projects/[id]/page.tsx` があれば優先
- `apps/web/app/(dashboard)/programs/page.tsx`
- `apps/web/app/(dashboard)/artifacts/page.tsx`
- `apps/web/app/(dashboard)/approvals/page.tsx`

## 変更しない対象
- issue lifecycle
- daemon / runtime
- AI-DLC backend logic
- existing routes / API contracts

## 受け入れ条件
- `Issues` と `My Issues` がそのまま使える
- `Inbox` が承認 + 進捗の入口として分かりやすい
- `Projects` で案件単位の確認が完結する
- `Programs / Artifacts / Approvals` は壊れずに残る
- sidebar の情報量が減って、主導線が理解しやすい

## 完了報告フォーマット
- 実装範囲
- changed files
- sidebar の変更
- Inbox の変更
- Projects の変更
- 補助画面化したもの
- 型チェック結果
- 実ブラウザ確認結果
- 未完了
- リスク
