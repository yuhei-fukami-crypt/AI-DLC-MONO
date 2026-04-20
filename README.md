<div align="center">

# Philosykos

**ローカル優先の Managed Agents / AI-DLC ワークスペース。**

Philosykos は、タスク、プロジェクト、AI エージェント、AI-DLC の進行をひとつのワークスペースで管理するための開発運用基盤です。<br/>
個人のローカル環境でも、self-host のチーム環境でもご利用いただけます。

[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)

[リポジトリ](https://github.com/Sankaku-stmn/AI-DLC-stmn) · [Self-Hosting](SELF_HOSTING.md) · [CLI と Daemon](CLI_AND_DAEMON.md) · [Contributing](CONTRIBUTING.md)

</div>

## Philosykos とは

Philosykos は、コーディングエージェントを実務のチームメンバーとして扱うためのワークスペースです。  
タスクを作成して Agent を割り当てると、進行、承認、成果物、実行環境をひとつの画面系で追跡できます。

このブランチでは、特にローカル優先の使い方に合わせて調整しています。

- **localhost ではログイン不要**
  個人利用時は local personal mode でそのまま利用できます。
- **AI-DLC タスクモード**
  通常タスク、承認付き AI-DLC、全自動 AI-DLC を切り替えられます。
- **プロジェクト中心の見せ方**
  承認、進捗、成果物が分散しにくいように整理しています。
- **ローカル daemon 実行**
  **Claude Code**、**Codex**、**OpenClaw**、**OpenCode** をローカルで実行できます。

## 主な機能

- **Tasks / My Tasks**
  日々の作業を、実務に近い粒度で管理できます。
- **Inbox**
  承認待ち、重要な更新、停止中の確認事項、完了通知をまとめて確認できます。
- **Projects**
  AI-DLC の進行、成果物、意思決定ポイントをプロジェクト単位で確認できます。
- **AI-DLC モード**
  標準タスク、承認付き AI-DLC、全自動 AI-DLC を使い分けられます。
- **ローカル runtime**
  手元の CLI を使って Agent を実行できます。
- **スキルの再利用**
  繰り返す作業をスキルとして蓄積できます。

## はじめ方

### ローカル起動 / Docker 利用

```bash
git clone https://github.com/Sankaku-stmn/AI-DLC-stmn.git philosykos
cd philosykos
cp .env.example .env
# 必要なら .env を調整

docker compose up -d                              # PostgreSQL を起動
cd server && go run ./cmd/migrate up && cd ..     # migration を実行
make start                                         # アプリを起動
```

その後 `http://localhost:3000` を開いてください。

localhost では **local personal mode** に自動で入るため、ブラウザログインなしで使い始められます。

本番寄りの構成や self-host の設定は [Self-Hosting](SELF_HOSTING.md) をご確認ください。

## CLI

`philosykos` CLI は、手元のマシンを Philosykos に接続して local daemon を動かすためのコマンドです。

**方法 A: コーディングエージェントにそのまま渡す**

```
Fetch https://github.com/Sankaku-stmn/AI-DLC-stmn/blob/main/CLI_INSTALL.md and follow the instructions to install the Philosykos CLI and start the daemon on this machine.
```

**方法 B: 手動でインストールする**

```bash
# install
brew tap philosykos-ai/tap
brew install philosykos

# local daemon を起動
philosykos daemon start
```

localhost personal mode では、`philosykos daemon start` だけで local auth を自動で通せるようにしています。  
共有環境や remote 環境では、browser login や token login も引き続き利用できます。

daemon は PATH 上の agent CLI（`claude`、`codex`、`openclaw`、`opencode`）を自動検出します。  
タスクが割り当てられると、隔離された作業環境で Agent を実行し、結果をワークスペースへ返します。

[CLI と Daemon の詳しい説明](CLI_AND_DAEMON.md) もご確認ください。

## クイックスタート

ローカルで起動したら、次の順番で最初の Agent タスクを動かせます。

### 1. アプリを開く

```bash
open http://localhost:3000
```

ローカル個人利用であれば、そのまま利用できます。

### 2. daemon を起動する

```bash
cd server
go run ./cmd/philosykos daemon start
```

daemon は手元のマシンを接続したままにして、利用可能な agent CLI を自動検出します。

### 3. runtime を確認する

アプリの **Runtimes** を開いて、手元のマシンが active runtime として表示されていることをご確認ください。

> **Runtime とは？**  
> Agent タスクを実行できる計算環境です。local daemon で接続した手元のマシンでも、将来的な別環境でも扱えます。

### 4. Agent を作る

**Agents** で、新しく接続した runtime 上に Agent を作成してください。  
Claude Code や Codex を選び、わかりやすい表示名を設定してください。

### 5. 最初のタスクを作る

**Tasks** から新規タスクを作成してください。

- 普通の作業なら標準タスク
- 人の判断を挟みたいなら **AI-DLC Approval**
- 止めずに進めたいなら **AI-DLC Full Auto**

Agent を割り当てると、その runtime 上で作業を引き取り、進捗をワークスペースへ返します。

### 6. 進捗を追う

- **Inbox** で承認と重要更新を確認
- **Tasks / My Tasks** で実務の進行を追跡
- **Projects** で AI-DLC の進捗、成果物、全体状態を確認

## 構成

```
┌──────────────┐     ┌──────────────┐     ┌──────────────────┐
│   Next.js    │────>│  Go Backend  │────>│   PostgreSQL     │
│   Frontend   │<────│  (Chi + WS)  │<────│   (pgvector)     │
└──────────────┘     └──────┬───────┘     └──────────────────┘
                            │
                     ┌──────┴───────┐
                     │ Agent Daemon │  (runs on your machine)
                     │Claude/Codex/ │
                     │OpenClaw/Code │
                     └──────────────┘
```

| レイヤー | 技術 |
|-------|-------|
| Frontend | Next.js 16 (App Router) |
| Backend | Go (Chi router, sqlc, gorilla/websocket) |
| Database | PostgreSQL 17 with pgvector |
| Agent Runtime | Claude Code / Codex / OpenClaw / OpenCode を動かす local daemon |

## 開発

開発ルールや contribution の詳細は [Contributing Guide](CONTRIBUTING.md) をご確認ください。

**前提環境:** [Node.js](https://nodejs.org/) v20+, [pnpm](https://pnpm.io/) v10.28+, [Go](https://go.dev/) v1.26+, [Docker](https://www.docker.com/)

```bash
pnpm install
cp .env.example .env
make setup
make start
```

[CONTRIBUTING.md](CONTRIBUTING.md) に、開発フロー、worktree 運用、テスト、トラブルシュートをまとめています。
