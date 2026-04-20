# Self-Hosting ガイド

このガイドでは、Philosykos をご自身の環境へ配置する方法を説明します。

## 構成概要

Philosykos は主に 3 つの構成要素で動作します。

| コンポーネント | 説明 | 技術 |
|-----------|-------------|------------|
| **Backend** | REST API + WebSocket server | Go (single binary) |
| **Frontend** | Web application | Next.js 16 |
| **Database** | Primary data store | PostgreSQL 17 with pgvector |

加えて、ローカルで AI Agent を動かしたい利用者は、各自のマシンに **`philosykos` CLI** を入れ、**agent daemon** を起動します。

## 前提条件

- Docker and Docker Compose (recommended), or:
  - Go 1.26+ (to build from source)
  - Node.js 20+ and pnpm 10.28+ (to build the frontend)
  - PostgreSQL 17 with the pgvector extension

## クイックスタート（Docker Compose）

```bash
git clone https://github.com/Sankaku-stmn/AI-DLC-stmn.git philosykos
cd philosykos
cp .env.example .env
```

次に、必要に応じて `.env` を調整したうえで、以下を実行してください。

```bash
# PostgreSQL を起動
docker compose up -d

# backend を build
make build

# database migration を実行
DATABASE_URL="your-database-url" ./server/bin/migrate up

# backend server を起動
DATABASE_URL="your-database-url" PORT=8080 ./server/bin/server
```

frontend は次のように起動します。

```bash
pnpm install
pnpm build

# frontend を起動（production mode）
cd apps/web
REMOTE_API_URL=http://localhost:8080 pnpm start
```

## 設定

設定はすべて環境変数で行います。`.env.example` を出発点として利用してください。

### 必須の変数

| 変数 | 説明 | 例 |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL の接続文字列 | `postgres://philosykos:philosykos@localhost:5432/philosykos?sslmode=disable` |
| `JWT_SECRET` | **既定値のまま使わないでください。** JWT 署名用の secret です。十分に長いランダム文字列を指定してください。 | `openssl rand -hex 32` |
| `FRONTEND_ORIGIN` | frontend を配信する URL（CORS に使用） | `https://app.example.com` |

### 認証（共有環境向け）

localhost personal mode では、ブラウザログインは不要です。

共有環境では、必要に応じて [Resend](https://resend.com) を使った email magic link 認証を有効化できます。

| 変数 | 説明 |
|----------|-------------|
| `RESEND_API_KEY` | Your Resend API key |
| `RESEND_FROM_EMAIL` | Sender email address (default: `noreply@example.com`) |

### Google OAuth（任意）

| 変数 | 説明 |
|----------|-------------|
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `GOOGLE_REDIRECT_URI` | OAuth callback URL (e.g. `https://app.example.com/auth/callback`) |

### ファイル保存（任意）

添付ファイルやアップロードを使う場合は、S3 と CloudFront を設定してください。

| 変数 | 説明 |
|----------|-------------|
| `S3_BUCKET` | S3 bucket name |
| `S3_REGION` | AWS region (default: `us-west-2`) |
| `CLOUDFRONT_DOMAIN` | CloudFront distribution domain |
| `CLOUDFRONT_KEY_PAIR_ID` | CloudFront key pair ID for signed URLs |
| `CLOUDFRONT_PRIVATE_KEY` | CloudFront private key (PEM format) |
| `COOKIE_DOMAIN` | Domain for CloudFront auth cookies |

### Server

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `8080` | Backend server port |
| `FRONTEND_PORT` | `3000` | Frontend port |
| `CORS_ALLOWED_ORIGINS` | Value of `FRONTEND_ORIGIN` | Comma-separated list of allowed origins |
| `LOG_LEVEL` | `info` | Log level: `debug`, `info`, `warn`, `error` |

### CLI / Daemon

These are configured on each user's machine, not on the server:

| Variable | Default | Description |
|----------|---------|-------------|
| `PHILOSYKOS_SERVER_URL` | `ws://localhost:8080/ws` | WebSocket URL for daemon → server connection |
| `PHILOSYKOS_APP_URL` | `http://localhost:3000` | Frontend URL for CLI login flow |
| `PHILOSYKOS_DAEMON_POLL_INTERVAL` | `3s` | How often the daemon polls for tasks |
| `PHILOSYKOS_DAEMON_HEARTBEAT_INTERVAL` | `15s` | Heartbeat frequency |

## Database Setup

Philosykos requires PostgreSQL 17 with the pgvector extension.

### Using the Included Docker Compose

```bash
docker compose up -d postgres
```

This starts a `pgvector/pgvector:pg17` container on port 5432 with default credentials (`philosykos`/`philosykos`).

### Using Your Own PostgreSQL

Ensure the pgvector extension is available:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

### Running Migrations

Migrations must be run before starting the server:

```bash
# Using the built binary
./server/bin/migrate up

# Or from source
cd server && go run ./cmd/migrate up
```

## Reverse Proxy

In production, put a reverse proxy in front of both the backend and frontend to handle TLS and routing.

### Caddy (Recommended)

```
app.example.com {
    reverse_proxy localhost:3000
}

api.example.com {
    reverse_proxy localhost:8080
}
```

### Nginx

```nginx
# Frontend
server {
    listen 443 ssl;
    server_name app.example.com;

    ssl_certificate     /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# Backend API
server {
    listen 443 ssl;
    server_name api.example.com;

    ssl_certificate     /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://localhost:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebSocket support
    location /ws {
        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 86400;
    }
}
```

When using separate domains for frontend and backend, set these environment variables accordingly:

```bash
# Backend
FRONTEND_ORIGIN=https://app.example.com
CORS_ALLOWED_ORIGINS=https://app.example.com

# Frontend
REMOTE_API_URL=https://api.example.com
NEXT_PUBLIC_API_URL=https://api.example.com
NEXT_PUBLIC_WS_URL=wss://api.example.com/ws
```

## Health Check

The backend exposes a health check endpoint:

```
GET /health
→ {"status":"ok"}
```

Use this for load balancer health checks or monitoring.

## Setting Up the Agent Daemon

Each team member who wants to run AI agents locally needs to:

1. **Install the CLI**

   ```bash
   brew tap philosykos-ai/tap
   brew install philosykos-cli
   ```

2. **Install an AI agent CLI** — at least one of:
   - [Claude Code](https://docs.anthropic.com/en/docs/claude-code) (`claude` on PATH)
   - [Codex](https://github.com/openai/codex) (`codex` on PATH)

3. **Authenticate and start**

   ```bash
   # Point CLI to your server
   #
   # For production deployments with TLS:
   export PHILOSYKOS_APP_URL=https://app.example.com
   export PHILOSYKOS_SERVER_URL=wss://api.example.com/ws
   #
   # For local deployments without TLS:
   # export PHILOSYKOS_APP_URL=http://localhost:3000
   # export PHILOSYKOS_SERVER_URL=ws://localhost:8080/ws

   # Login (opens browser)
   philosykos login

   # Start the daemon
   philosykos daemon start
   ```

   > **Note:** Use `https://` and `wss://` for production deployments behind a TLS-terminating reverse proxy. For local or development deployments without TLS, use `http://` and `ws://` instead.

The daemon auto-detects installed agent CLIs and registers itself with the server. When an agent is assigned a task in Philosykos, the daemon picks it up, creates an isolated workspace, runs the agent, and reports results back.

## Upgrading

1. Pull the latest code or image
2. Run migrations: `./server/bin/migrate up`
3. Restart the backend and frontend

Migrations are forward-only and safe to run on a live database. They are idempotent — running them multiple times has no effect.
