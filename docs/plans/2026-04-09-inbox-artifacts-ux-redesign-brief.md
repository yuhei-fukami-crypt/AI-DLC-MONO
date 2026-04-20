# Inbox / Artifacts UX Redesign Brief

## 目的

`philosykos` の既存 UX を壊さずに、AI-DLC の体験を次の形へ整理する。

1. 承認は `Approvals` ではなく `Inbox` で判断する
2. 成果物は種類別ではなく、`プロジェクト単位` で読む
3. プロジェクトの進行は、縦ステップのプロセス表示で直感的に把握できるようにする

この変更は見た目の調整ではなく、`情報設計の再整理` が主目的。

---

## 背景

現在の AI-DLC 拡張では、以下の問題がある。

- `Approvals` が独立ページになっていて、人間がどこで判断すればいいか散る
- `Artifacts` が成果物タイプごとの一覧で、プロジェクト全体の流れが読みにくい
- `Programs` と `Artifacts` と `Approvals` の責務が部分的に重複している
- ユーザーは「いまどの段階か」「次に何を判断するか」「この案件で何が出揃っているか」を、1画面で掴みにくい

目指す体験はこう。

- `Inbox`: 人間が判断する場所
- `Programs`: プロジェクト進行を見る場所
- `Artifacts`: プロジェクトごとの成果物を読む場所

---

## Hard Rules

### Rule 1
既存の標準 `philosykos` フローを壊さないこと。

- `standard` issue mode の見え方や task lifecycle を壊さない
- AI-DLC 専用 UX は additive change として載せる

### Rule 2
承認導線は `Inbox` を主導線にすること。

- 人間が押すべき `承認 / 差し戻し` は Inbox 上部に集約
- `Approvals` は補助ページか redirect 的な位置づけでよい
- ユーザーに「承認は Inbox で見る」と明確に分かること

### Rule 3
`Artifacts` はタイプ別一覧ではなく、`Program ごと` に表示すること。

- 1つの Program の中で
  - 進行プロセス
  - 成果物一覧
  - 現在フェーズ
  がセットで見えること

### Rule 4
プロセス表示は画像のイメージに近い `縦のステップ表示` を採用すること。

- 左に縦のステッパー
- 右に今読める内容
- 完了 / 進行中 / 待機中 がすぐ分かること

### Rule 5
突貫で見た目だけ寄せないこと。

- 先に画面責務と遷移を整理
- その後に component を調整
- typecheck と実操作確認までやる

---

## 画面責務

## 1. Inbox

### 役割
人間が判断する場所。

### ここでやること
- AI-DLC の承認待ちを最上段で確認
- `承認`
- `差し戻し`
- 通常通知の確認

### 情報の優先順位
1. 承認待ち
2. 通常通知

### UX 要件
- Inbox の上部に `承認待ちセクション` を固定表示
- pending approval が 0 件ならセクションは目立たせすぎない
- 承認カードには最低限これを出す
  - Issue 番号
  - Program 名
  - 現在フェーズ
  - 承認タイトル
  - 依頼時刻
  - `承認` / `差し戻し`

### Sidebar
- `Inbox` の badge は
  - 通常 unread
  - pending approval
  の合算で良い

---

## 2. Approvals

### 役割
Inbox に統合した後は主導線ではない。

### 扱い
以下のどちらかにすること。

1. `Inbox で承認してください` を示す補助ページ
2. 将来の admin/audit 用の補助画面

今回は 1 でよい。

---

## 3. Programs

### 役割
プロジェクト全体の進行を見る場所。

### ここで分かるべきこと
- いま何の案件か
- 現在フェーズ
- 次に必要な判断
- 成果物の進み具合
- 選択 flow

### UX 要件
- 既存 `Programs/[id]` は引き続き詳細の正本
- `フェーズ進行` は横カードの羅列より、縦ステッパー中心に寄せる
- 右側に summary card を置くのはよい

---

## 4. Artifacts

### 役割
成果物を `Program 単位` で読む場所。

### 現在の問題
- いまは `artifact_type` ごとに grouping している
- これだと `この案件に何が揃っているか` が読みにくい

### 新しい表示
1 Program = 1 card

各 card に出すもの:
- issue 番号
- Program 名
- 現在フェーズ
- repository 情報
- `進行ステッパー`
- その Program に紐づく成果物一覧

### レイアウト
- 左: 縦ステッパー
- 右: 成果物一覧

### 成果物一覧に出すもの
- 成果物タイプ名
- 成果物タイトル
- status
- preview 1〜2 行
- 詳細ページへのリンク

---

## プロセス表示仕様

## コンポーネント名
`ProgramPhaseStepper`

## 表示要件
- 縦方向
- 丸いノード + 線
- state:
  - 完了
  - 進行中
  - 待機中
  - 必要なら差し戻し中

## ステップラベル
flow template に応じて変える。

例:
- `standard-aidlc`
  - 調査と整理
  - 要件
  - 設計
  - 実装
  - 品質確認
  - 納品

## 見た目
- 完了: 塗りつぶし + check
- 進行中: 輪郭強調
- 待機中: muted

---

## 実装対象

### 新規
- `apps/web/features/aidlc/components/program-phase-stepper.tsx`

### 主に変更するファイル
- `apps/web/app/(dashboard)/inbox/page.tsx`
- `apps/web/app/(dashboard)/approvals/page.tsx`
- `apps/web/app/(dashboard)/artifacts/page.tsx`
- `apps/web/app/(dashboard)/programs/[id]/page.tsx`
- `apps/web/app/(dashboard)/_components/app-sidebar.tsx`

---

## 実装方針

### Step 1
`ProgramPhaseStepper` を reusable component として作る

### Step 2
`Programs/[id]` にステッパーを適用する

### Step 3
`Artifacts` を Program grouping に変更する

### Step 4
`Inbox` 上部に承認待ちセクションを追加する

### Step 5
`Approvals` を補助ページに落とす

### Step 6
Sidebar badge を `unread + pending approvals` にする

---

## 実装時の注意

- `program` が無い場合でも落ちないように null-safe にする
- `items[0]` 前提の参照は fallback を入れる
- TS error を残さない
- `Approvals` の機能は消さず、`Inbox` からも同じ mutation を叩く
- 標準 issue の Inbox は壊さない

---

## 受け入れ条件

### Inbox
- pending approvals があると最上段に表示される
- `承認` と `差し戻し` が Inbox から押せる
- 通常通知一覧もそのまま見える

### Artifacts
- 成果物が Program 単位で表示される
- 各 Program に縦ステッパーがある
- その Program の成果物一覧が同じカード内で読める

### Programs
- 詳細ページで縦ステッパーが表示される
- 進行中/完了/待機中が読みやすい

### Approvals
- Inbox に集約したことが分かる補助ページになっている

### Sidebar
- Inbox badge が approval pending を含む

### 品質
- `pnpm --dir apps/web exec tsc --noEmit --incremental false` green
- ローカル画面で
  - `/inbox`
  - `/artifacts`
  - `/programs/:id`
  を確認して導線崩れがない

---

## 完了報告フォーマット

## 実装範囲
## 画面責務の変更
## changed files
## 型チェック結果
## ローカル確認結果
## 未完了
## リスク
