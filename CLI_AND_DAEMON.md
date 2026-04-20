# CLI と Agent Daemon ガイド

`philosykos` CLI は、手元のマシンを Philosykos に接続し、認証、ワークスペース管理、タスク操作、ローカル daemon の実行を行うためのコマンドです。

## インストール

### Homebrew (macOS/Linux)

```bash
brew tap philosykos-ai/tap
brew install philosykos
```

### ソースからビルド

```bash
git clone https://github.com/Sankaku-stmn/AI-DLC-stmn.git philosykos
cd philosykos
make build
cp server/bin/philosykos /usr/local/bin/philosykos
```

### 更新

```bash
philosykos update
```

インストール方法（Homebrew / 手動）を判定し、それに合わせて更新します。

## クイックスタート

```bash
# 1. daemon を起動
philosykos daemon start

# 2. 以上で、監視対象ワークスペースの Agent がこのマシンでタスクを実行できるようになります
```

localhost personal mode では、`philosykos daemon start` が local auth の初期化まで自動で進めます。共有環境では `philosykos login` や `philosykos login --token` を併用してください。

## 認証

### ブラウザログイン

```bash
philosykos login
```

ブラウザを開いて認証を行い、90 日の personal access token を作成し、ワークスペース設定を自動で反映します。

### トークンログイン

```bash
philosykos login --token
```

personal access token を直接貼り付けて認証します。headless 環境で便利です。

### 状態確認

```bash
philosykos auth status
```

現在の接続先、ユーザー、token の有効性を表示します。

### ログアウト

```bash
philosykos auth logout
```

保存されている認証 token を削除します。

## Agent Daemon

daemon は local agent runtime です。手元のマシンにある AI CLI を検出し、Philosykos に runtime として登録し、タスクの割り当て時に実行を担当します。

### 起動

```bash
philosykos daemon start
```

既定ではバックグラウンドで起動し、ログは `~/.philosykos/daemon.log` に出力されます。

foreground で実行したい場合は、次を使ってください。

```bash
philosykos daemon start --foreground
```

### 停止

```bash
philosykos daemon stop
```

### 状態確認

```bash
philosykos daemon status
philosykos daemon status --output json
```

PID、稼働時間、検出済み Agent、監視対象ワークスペースを表示します。

### ログ

```bash
philosykos daemon logs              # Last 50 lines
philosykos daemon logs -f           # Follow (tail -f)
philosykos daemon logs -n 100       # Last 100 lines
```

### 対応 Agent

daemon は PATH 上の次の AI CLI を自動検出します。

| CLI | Command | Description |
|-----|---------|-------------|
| [Claude Code](https://docs.anthropic.com/en/docs/claude-code) | `claude` | Anthropic の coding agent |
| [Codex](https://github.com/openai/codex) | `codex` | OpenAI の coding agent |

少なくとも 1 つはインストールが必要です。検出された CLI は available runtime として登録されます。

### 動作の流れ

1. 起動時に、インストール済み agent CLI を検出し、監視対象ワークスペースごとに runtime を登録します
2. 設定された間隔（既定 3 秒）で、割り当て済みタスクを取得します
3. タスクを受け取ると、隔離された workspace を作成し、agent CLI を起動して結果を返します
4. 定期的に heartbeat を送り、daemon が生きていることを通知します
5. 停止時には、登録済み runtime を解除します

### 設定

daemon の挙動は、flag または環境変数で設定できます。

| Setting | Flag | Env Variable | Default |
|---------|------|--------------|---------|
| Poll interval | `--poll-interval` | `PHILOSYKOS_DAEMON_POLL_INTERVAL` | `3s` |
| Heartbeat interval | `--heartbeat-interval` | `PHILOSYKOS_DAEMON_HEARTBEAT_INTERVAL` | `15s` |
| Agent timeout | `--agent-timeout` | `PHILOSYKOS_AGENT_TIMEOUT` | `2h` |
| Max concurrent tasks | `--max-concurrent-tasks` | `PHILOSYKOS_DAEMON_MAX_CONCURRENT_TASKS` | `20` |
| Daemon ID | `--daemon-id` | `PHILOSYKOS_DAEMON_ID` | hostname |
| Device name | `--device-name` | `PHILOSYKOS_DAEMON_DEVICE_NAME` | hostname |
| Runtime name | `--runtime-name` | `PHILOSYKOS_AGENT_RUNTIME_NAME` | `Local Agent` |
| Workspaces root | — | `PHILOSYKOS_WORKSPACES_ROOT` | `~/philosykos_workspaces` |

Agent ごとの上書き設定:

| Variable | Description |
|----------|-------------|
| `PHILOSYKOS_CLAUDE_PATH` | Custom path to the `claude` binary |
| `PHILOSYKOS_CLAUDE_MODEL` | Override the Claude model used |
| `PHILOSYKOS_CODEX_PATH` | Custom path to the `codex` binary |
| `PHILOSYKOS_CODEX_MODEL` | Override the Codex model used |

### Self-Hosted Server

self-host した Philosykos に接続する場合は、先に CLI の接続先を設定してください。

```bash
export PHILOSYKOS_APP_URL=https://app.example.com
export PHILOSYKOS_SERVER_URL=wss://api.example.com/ws

philosykos login
philosykos daemon start
```

恒久的に設定する場合は次を利用してください。

```bash
philosykos config set app_url https://app.example.com
philosykos config set server_url wss://api.example.com/ws
```

### Profiles

Profiles を使うと、同じマシン上で複数の daemon を分けて運用できます。たとえば、本番用と staging 用を分ける形です。

```bash
# Start a daemon for the staging server
philosykos --profile staging login
philosykos --profile staging daemon start

# Default profile runs separately
philosykos daemon start
```

各 profile は、それぞれ独立した config directory（`~/.philosykos/profiles/<name>/`）、daemon state、health port、workspace root を持ちます。

## Workspaces

### 一覧表示

```bash
philosykos workspace list
```

監視対象の workspace には `*` が付きます。daemon は監視対象の workspace だけを処理します。

### 監視対象の追加 / 解除

```bash
philosykos workspace watch <workspace-id>
philosykos workspace unwatch <workspace-id>
```

### 詳細表示

```bash
philosykos workspace get <workspace-id>
philosykos workspace get <workspace-id> --output json
```

### List Members

```bash
philosykos workspace members <workspace-id>
```

## Issues

### List Issues

```bash
philosykos issue list
philosykos issue list --status in_progress
philosykos issue list --priority urgent --assignee "Agent Name"
philosykos issue list --limit 20 --output json
```

Available filters: `--status`, `--priority`, `--assignee`, `--limit`.

### Get Issue

```bash
philosykos issue get <id>
philosykos issue get <id> --output json
```

### Create Issue

```bash
philosykos issue create --title "Fix login bug" --description "..." --priority high --assignee "Lambda"
```

Flags: `--title` (required), `--description`, `--status`, `--priority`, `--assignee`, `--parent`, `--due-date`.

### Update Issue

```bash
philosykos issue update <id> --title "New title" --priority urgent
```

### Assign Issue

```bash
philosykos issue assign <id> --to "Lambda"
philosykos issue assign <id> --unassign
```

### Change Status

```bash
philosykos issue status <id> in_progress
```

Valid statuses: `backlog`, `todo`, `in_progress`, `in_review`, `done`, `blocked`, `cancelled`.

### Comments

```bash
# List comments
philosykos issue comment list <issue-id>

# Add a comment
philosykos issue comment add <issue-id> --content "Looks good, merging now"

# Reply to a specific comment
philosykos issue comment add <issue-id> --parent <comment-id> --content "Thanks!"

# Delete a comment
philosykos issue comment delete <comment-id>
```

### Execution History

```bash
# List all execution runs for an issue
philosykos issue runs <issue-id>
philosykos issue runs <issue-id> --output json

# View messages for a specific execution run
philosykos issue run-messages <task-id>
philosykos issue run-messages <task-id> --output json

# Incremental fetch (only messages after a given sequence number)
philosykos issue run-messages <task-id> --since 42 --output json
```

The `runs` command shows all past and current executions for an issue, including running tasks. The `run-messages` command shows the detailed message log (tool calls, thinking, text, errors) for a single run. Use `--since` for efficient polling of in-progress runs.

## Configuration

### View Config

```bash
philosykos config show
```

Shows config file path, server URL, app URL, and default workspace.

### Set Values

```bash
philosykos config set server_url wss://api.example.com/ws
philosykos config set app_url https://app.example.com
philosykos config set workspace_id <workspace-id>
```

## Other Commands

```bash
philosykos version              # Show CLI version and commit hash
philosykos update               # Update to latest version
philosykos agent list           # List agents in the current workspace
```

## Output Formats

Most commands support `--output` with two formats:

- `table` — human-readable table (default for list commands)
- `json` — structured JSON (useful for scripting and automation)

```bash
philosykos issue list --output json
philosykos daemon status --output json
```
