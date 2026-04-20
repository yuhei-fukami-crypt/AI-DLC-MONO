# AI-DLC Integrated UX / Auth Master Spec

## 目的

`philosykos` の元の仕組みを壊さずに、AI-DLC を次の形で追加する。

1. `Backlog` 起票時に `AI-DLC Approval` / `AI-DLC Full Auto` を選べる
2. `AI-DLC Approval` は、AI が設計段階まで進めて `承認待ち` を出し、承認後に最後まで自走する
3. `AI-DLC Full Auto` は、承認ゲート無しで AI が最後まで自走する
4. 人間が判断する場所は `Inbox` に集約する
5. 成果物は `Artifacts` で `Program 単位` に読む
6. プロジェクト進行は `Programs` と `Artifacts` で縦ステップ表示にする
7. 利用開始は、認証方式を増やさずに可能な限りシームレスにする

この文書は、以下 2 本を統合した正本として扱う。

- `2026-04-09-inbox-artifacts-ux-redesign-brief.md`
- `2026-04-09-device-pairing-auto-auth-design.md`

---

## 現在のローカルコンテキスト

### 実行前提

- repo root: `/tmp/philosykos-upstream-raw`
- frontend: `http://localhost:13854`
- backend: `http://localhost:18934`
- daemon:

```bash
cd server
go run ./cmd/philosykos --profile upstream daemon start --foreground
```

### 現在の認証方式

- メール認証コード
- Google ログイン
- CLI browser login
- token login

### 現在の core flow

upstream `philosykos` では、現在これが動いている。

1. issue を起票する
2. agent に assign する
3. daemon が task を claim する
4. runtime が実行する
5. comments / status / review へ進む

AI-DLC は、これを置き換えるのではなく、**issue の実行モードとして追加** する。

---

## 現在の関連ディレクトリ / ファイル

## Web: routing / pages

- `apps/web/app/(auth)/login/page.tsx`
- `apps/web/app/auth/callback/page.tsx`
- `apps/web/app/(dashboard)/inbox/page.tsx`
- `apps/web/app/(dashboard)/approvals/page.tsx`
- `apps/web/app/(dashboard)/artifacts/page.tsx`
- `apps/web/app/(dashboard)/programs/page.tsx`
- `apps/web/app/(dashboard)/programs/[id]/page.tsx`
- `apps/web/app/(dashboard)/_components/app-sidebar.tsx`

## Web: features / components

- `packages/views/modals/create-issue.tsx`
- `apps/web/features/auth/initializer.tsx`
- `apps/web/features/aidlc/components/program-phase-stepper.tsx`
- `apps/web/platform/auth.ts`

## Web: API / types / query

- `apps/web/shared/api/client.ts`
- `apps/web/shared/types/api.ts`
- `apps/web/core/programs/queries.ts`
- `apps/web/core/artifacts/queries.ts`
- `apps/web/core/approvals/queries.ts`
- `apps/web/core/approvals/mutations.ts`
- `apps/web/core/flows/queries.ts`

## Backend: handlers / auth / daemon

- `server/internal/handler/auth.go`
- `server/internal/handler/issue.go`
- `server/internal/handler/program.go`
- `server/internal/handler/inbox.go`
- `server/internal/handler/daemon.go`
- `server/internal/middleware/auth.go`
- `server/internal/auth/jwt.go`
- `server/internal/daemon/daemon.go`
- `server/internal/daemon/prompt.go`
- `server/internal/daemon/execenv/context.go`
- `server/internal/daemon/execenv/runtime_config.go`

## CLI / config

- `server/cmd/philosykos/cmd_auth.go`
- `server/cmd/philosykos/cmd_login.go`
- `server/internal/cli/config.go`

## DB / migrations

- `server/migrations/036_aidlc_program.up.sql`
- `server/migrations/037_aidlc_program_approval.up.sql`
- `server/migrations/038_aidlc_flow_template.up.sql`

---

## Product Principle

### Core statement

- `AI drives, humans steer`
- `AI が実行エンジン、人間は承認ゲート`

### Compatibility rule

既存の `standard` issue mode は壊さない。

- `standard`
  - upstream そのまま
- `aidlc_approval`
  - 設計まで AI
  - 人間承認
  - その後最後まで自走
- `aidlc_full_auto`
  - 承認ゲート無し
  - 最後まで自走

AI-DLC は additive change として入れる。

---

## 画面責務

## 1. Inbox

### 役割
人間が判断する場所。

### ここでやること

- 承認待ちを見る
- `承認`
- `差し戻し`
- 通常通知を読む

### 表示優先順位

1. 承認待ち
2. 通常通知

### 承認カードに必要な情報

- Issue 番号
- Program 名
- execution mode
- 現在フェーズ
- 承認タイトル
- 依頼時刻
- `承認`
- `差し戻し`

### Hard rule

`Approvals` ではなく `Inbox` を主導線にする。

---

## 2. Approvals

### 役割
主導線ではない補助ページ。

### 表示内容

- `承認は Inbox で確認してください`
- `Inbox へ移動`
- 必要なら監査や admin 用補助説明

---

## 3. Programs

### 役割
プロジェクト進行を見る場所。

### ここで分かるべきこと

- この案件が何か
- いまどの段階か
- どの mode で動いているか
- 次に何が起きるか
- 次に人間が何を判断するか
- どの成果物が揃っているか

### 表示ルール

- `Programs/[id]` が詳細の正本
- `フェーズ進行` は縦ステップ表示を中心にする
- summary card で
  - 現在フェーズ
  - 完了済み
  - 次の判断
  - mode
  を読む

---

## 4. Artifacts

### 役割
成果物を `Program 単位` で読む場所。

### 禁止

- `artifact_type` ごとの一覧を main 表示にしない

### 新しい表示

1 Program = 1 card

各 card に出すもの:

- Issue 番号
- Program 名
- mode
- repository 情報
- 現在フェーズ
- 左に `ProgramPhaseStepper`
- 右に成果物一覧

### 成果物一覧

- 成果物タイプ
- タイトル
- status
- preview 1〜2 行
- 詳細リンク

---

## 5. Login / Entry

### 役割
ログインが必要な時だけ見せる。

### 期待 UX

- 既存 session があれば login を見せずに dashboard へ直行
- root も login も main app に寄せる
- login は `メール認証コード / Google ログイン` のみ
- `philosykos login` は補助導線
- 主導線は `browser login 1回 + philosykos daemon start`

---

## AI-DLC Modes

## 1. Standard

### 役割
元の upstream issue flow。

### 挙動

- issue 作成
- assign
- daemon claim
- execute
- comment / review

AI-DLC 専用 UI には依存しない。

---

## 2. AI-DLC Approval

### 役割
安全な標準 AI-DLC。

### フロー

1. backlog 起票
2. AI が
   - 調査
   - 競合分析
   - 市場分析
   - 要件
   - ユーザーストーリー
   - 設計
   を生成
3. `Inbox` に `プラン承認待ち`
4. 人間が `承認` または `差し戻し`
5. 承認後
   - 実装
   - QA
   - 納品
   を AI が自走

### 人間の役割

- 途中の細かい実行ではなく
- `この計画で進める`
- `修正して再提案`
の判断をする

---

## 3. AI-DLC Full Auto

### 役割
止まらず最後まで実行するモード。

### フロー

1. backlog 起票
2. AI が planning を行う
3. 承認待ちを出さずに次へ進む
4. 実装
5. QA
6. 納品

### 制約

最初は additive に入れ、以下の安全装置を前提とする。

- workspace allowlist
- owner/admin のみ作成可
- branch 隔離
- high-risk deploy は別 gate にできる余地を残す

---

## 起票 UX

## 作成 modal

対象:
- `packages/views/modals/create-issue.tsx`

### 最初の選択

- `通常 Issue`
- `AI-DLC Approval`
- `AI-DLC Full Auto`

### AI-DLC モードで必要な入力

- タイトル
- やりたいことを自然言語で
- 対象 repo
- 担当 agent
- 承認者
- flow template

### 期待 UX

- 何を選ぶと何が起きるかが 1 画面で分かる
- `AI-DLC Approval`
  - 設計まで自動
  - 承認後に最後まで実行
- `AI-DLC Full Auto`
  - 承認無しで最後まで実行

---

## フェーズ可視化

## コンポーネント

- `apps/web/features/aidlc/components/program-phase-stepper.tsx`

### 表示状態

- 完了
- 進行中
- 待機中
- 差し戻し中

### 例

- 調査と整理
- 要件
- 設計
- 実装
- 品質確認
- 納品

### 配置

- `Programs/[id]`
- `Artifacts`

で共通利用する。

---

## 認証 / daemon UX

## 基本方針

### 維持するもの

- メール認証コード
- Google ログイン

### やらないもの

- dev login endpoint
- daemon 専用の別認証方式
- terminal 完結の Google / メール認証

### 目指す UX

1. browser で 1 回ログイン
2. 以後 browser は dashboard 直行
3. `philosykos daemon start` を打つ
4. token が無ければ browser login を自動開始
5. 認証後は profile config に保存
6. 次回以降は `philosykos daemon start` だけ

---

## Daemon seamless bootstrap

### 初回

1. `philosykos daemon start`
2. profile token が無ければ browser を開く
3. `/login?cli_callback=...&auto_daemon=1`
4. browser が未ログインなら通常 login
5. browser がログイン済みなら authorize card を表示
6. token を CLI callback に返す
7. config 保存
8. daemon 起動継続

### 2回目以降

1. `philosykos daemon start`
2. 保存済み token で daemon register
3. runtime 登録

---

## Backend / Data モデル方針

## 1. issue execution mode

既存 issue に mode を持たせる。

- `standard`
- `aidlc_approval`
- `aidlc_full_auto`

既存 issue は `standard` として動く。

## 2. Program 系

AI-DLC の時だけ使う。

- `aidlc_program`
- `aidlc_program_artifact`
- `aidlc_program_approval`
- `aidlc_flow_template`

## 3. 認証まわり

最初は既存 PAT を活用する。

- daemon 専用 token は必須化しない
- device registry も必須化しない

理由:
- 今ほしいのは strict pairing ではなく seamless onboarding だから

---

## 実装対象ファイル

## Web

- `apps/web/app/(auth)/login/page.tsx`
- `apps/web/app/auth/callback/page.tsx`
- `apps/web/app/(dashboard)/inbox/page.tsx`
- `apps/web/app/(dashboard)/approvals/page.tsx`
- `apps/web/app/(dashboard)/artifacts/page.tsx`
- `apps/web/app/(dashboard)/programs/[id]/page.tsx`
- `apps/web/app/(dashboard)/_components/app-sidebar.tsx`
- `packages/views/modals/create-issue.tsx`
- `apps/web/features/aidlc/components/program-phase-stepper.tsx`
- `apps/web/features/auth/initializer.tsx`

## Backend

- `server/internal/handler/auth.go`
- `server/internal/handler/issue.go`
- `server/internal/handler/program.go`
- `server/internal/handler/inbox.go`
- `server/internal/handler/daemon.go`
- `server/internal/daemon/daemon.go`
- `server/internal/daemon/prompt.go`
- `server/internal/daemon/execenv/context.go`
- `server/internal/auth/jwt.go`
- `server/cmd/philosykos/cmd_auth.go`
- `server/cmd/philosykos/cmd_login.go`
- `server/internal/cli/config.go`

## Migrations

- `server/migrations/036_aidlc_program.up.sql`
- `server/migrations/037_aidlc_program_approval.up.sql`
- `server/migrations/038_aidlc_flow_template.up.sql`
- 認証系は、必要なら追加 migration

---

## 実装順序

## Phase 1

- issue modal に 3 mode 追加
- AI-DLC Program 作成
- programs / artifacts / approvals / flows の最小 slice

## Phase 2

- `Inbox` に承認待ち集約
- `Artifacts` を Program grouping に変更
- `Programs/[id]` に縦ステッパー
- `Approvals` を補助ページへ降格

## Phase 3

- AI-DLC Approval の planning -> approval -> construction を閉じる
- AI-DLC Full Auto の planning -> construction -> delivery を閉じる

## Phase 4

- `/login` の redirect 最適化
- `philosykos daemon start` の browser bootstrap
- `philosykos login` の補助導線化

## Phase 5

- artifact write-back
- review polish
- setup docs / docker docs / onboarding docs

---

## 完了条件

## Inbox

- 承認待ちが最上段に出る
- `承認 / 差し戻し` を Inbox から押せる
- 通常通知も見える

## Artifacts

- Program 単位で読める
- 縦ステッパーと成果物一覧が一緒に見える

## Programs

- current phase / next action / mode が分かる
- phase progress が縦表示で読める

## Auth / Daemon

- 未ログイン時だけ `/login`
- session がある時は dashboard 直行
- token 未保存でも `philosykos daemon start` から login を自然に開始できる
- 2回目以降は `philosykos daemon start` だけでつながる

## AI-DLC Approval

- planning 完了後に承認待ちが出る
- 人間承認後に construction へ進む

## AI-DLC Full Auto

- planning 完了後に自動で construction へ進む
- approval 無しで delivery まで進める

---

## 明示的にやらないこと

- 既存 `standard` issue flow の破壊
- login 方法の追加
- dev bypass login
- device registry を最初から mandatory にする
- `Approvals` を main 導線のまま維持する

まずは、元の `philosykos` を壊さずに、AI-DLC と seamless onboarding を上乗せする。
