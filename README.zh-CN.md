<div align="center">

# Philosykos

**本地优先的 Managed Agents 与 AI-DLC 工作台。**

Philosykos 用来统一管理任务、项目、AI Agent 与 AI-DLC 执行流程。<br/>
既可以作为个人本地控制台，也可以用于团队自部署。

[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)

[代码仓库](https://github.com/Sankaku-stmn/AI-DLC-stmn) · [自部署指南](SELF_HOSTING.md) · [CLI 与 Daemon](CLI_AND_DAEMON.md) · [参与贡献](CONTRIBUTING.md)

**[English](README.md) | 简体中文**

</div>

## Philosykos 是什么？

Philosykos 将编码 Agent 组织成真正可协作的队友。像交给同事一样把任务交给 Agent，它们会自主接手工作、报告阻塞、同步状态，并把输出回写到工作区。

这个分支更偏向本地优先的实际工作流：

- **localhost 直接进入**，个人本地使用时不要求登录
- **AI-DLC 任务模式**，支持标准任务、审批式 AI-DLC 和全自动 AI-DLC
- **以项目为中心查看进度**，审批、产物、状态集中可见
- **本地 daemon 执行**，支持 **Claude Code**、**Codex**、**OpenClaw** 与 **OpenCode**

## 功能特性

Philosykos 管理完整的 Agent 生命周期：从任务分配到执行监控再到技能复用。

- **Tasks / My Tasks** — 保留熟悉的日常任务管理入口
- **Inbox 作为变化窗口** — 审批、关键进展、阻塞、完成通知集中展示
- **Projects 作为 AI-DLC 总览** — 在项目维度查看进度、产物与决策点
- **AI-DLC 模式** — 支持普通任务、审批式 AI-DLC、全自动 AI-DLC
- **本地运行时** — 通过本地 daemon 执行任务
- **技能复用** — 将重复方法沉淀为可复用技能

## 快速开始

### 本地开发 / Docker 自部署

```bash
git clone https://github.com/Sankaku-stmn/AI-DLC-stmn.git philosykos
cd philosykos
cp .env.example .env
# 按需调整 .env

docker compose up -d                              # 启动 PostgreSQL
cd server && go run ./cmd/migrate up && cd ..     # 运行数据库迁移
make start                                         # 启动应用
```

然后打开 `http://localhost:3000`。

在 localhost 下，Philosykos 会自动进入 **local personal mode**，不要求浏览器登录。

完整部署文档请参阅 [自部署指南](SELF_HOSTING.md)。

## CLI

`philosykos` CLI 用来把本地机器接入 Philosykos，并运行本地 agent daemon。

**方式 A — 将以下指令粘贴给你的 coding agent（Claude Code、Codex、OpenClaw、OpenCode 等）：**

```
Fetch https://github.com/Sankaku-stmn/AI-DLC-stmn/blob/main/CLI_INSTALL.md and follow the instructions to install the Philosykos CLI and start the daemon on this machine.
```

**方式 B — 手动安装：**

```bash
# 安装
brew tap philosykos-ai/tap
brew install philosykos

# 启动本地 daemon
philosykos daemon start
```

对于 localhost personal mode，`philosykos daemon start` 可以自动引导本地认证。对于共享部署或远程环境，仍可使用浏览器登录或 token 登录。

daemon 会自动检测 PATH 中可用的 Agent CLI（`claude`、`codex`、`openclaw`、`opencode`）。当 Agent 被分配任务时，daemon 会创建隔离环境、运行 Agent、并将结果回传。

完整命令参考请参阅 [CLI 与 Daemon 指南](CLI_AND_DAEMON.md)。

## 快速上手

应用本地启动后，可以按下面的顺序运行第一个 Agent 任务：

### 1. 打开应用

```bash
open http://localhost:3000
```

在本地个人模式下，你可以直接进入应用。

### 2. 启动 daemon

```bash
cd server
go run ./cmd/philosykos daemon start
```

daemon 会持续连接本机，并自动检测 PATH 中的可用 Agent CLI（`claude`、`codex`、`openclaw`、`opencode`）。

### 3. 确认运行时已连接

打开 **Runtimes** 页面，确认你的机器已显示为活跃运行时。

> **什么是 Runtime（运行时）？** Runtime 是可以执行 Agent 任务的计算环境。它可以是你的本地机器（通过 daemon 连接），也可以是云端实例。每个 Runtime 会上报可用的 Agent CLI，Philosykos 据此决定将任务路由到哪里执行。

### 4. 创建 Agent

打开 **Agents** 页面，创建一个挂在刚刚连接 runtime 上的新 Agent。选择 Claude Code、Codex、OpenClaw 或 OpenCode，并给它一个清晰的显示名称。

### 5. 创建你的第一个任务

在 **Tasks** 中新建任务。

- 日常工作请使用标准任务模式
- 需要有人审批时请选择 **AI-DLC Approval**
- 需要不停顿执行时请选择 **AI-DLC Full Auto**

然后把任务分配给 Agent，它会在你的 runtime 上自动接手并回写进展。

### 6. 查看进展

- 用 **Inbox** 看审批与关键更新
- 用 **Tasks / My Tasks** 跟踪执行中的工作
- 用 **Projects** 查看 AI-DLC 项目的整体状态、产物与决策点

## 架构

```
┌──────────────┐     ┌──────────────┐     ┌──────────────────┐
│   Next.js    │────>│  Go 后端     │────>│   PostgreSQL     │
│   前端       │<────│  (Chi + WS)  │<────│   (pgvector)     │
└──────────────┘     └──────┬───────┘     └──────────────────┘
                            │
                     ┌──────┴───────┐
                     │ Agent Daemon │  （运行在你的机器上）
                     │Claude/Codex/ │
                     │OpenClaw/Code │
                     └──────────────┘
```

| 层级 | 技术栈 |
|------|--------|
| 前端 | Next.js 16 (App Router) |
| 后端 | Go (Chi router, sqlc, gorilla/websocket) |
| 数据库 | PostgreSQL 17 with pgvector |
| Agent 运行时 | 本地 daemon 执行 Claude Code、Codex、OpenClaw 或 OpenCode |

## 开发

参与 Philosykos 代码贡献，请参阅 [贡献指南](CONTRIBUTING.md)。

**环境要求：** [Node.js](https://nodejs.org/) v20+, [pnpm](https://pnpm.io/) v10.28+, [Go](https://go.dev/) v1.26+, [Docker](https://www.docker.com/)

```bash
pnpm install
cp .env.example .env
make setup
make start
```

完整的开发流程、worktree 支持、测试和问题排查请参阅 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 开源协议

[Apache 2.0](LICENSE)
