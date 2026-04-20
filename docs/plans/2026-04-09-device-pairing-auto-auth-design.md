# Seamless Onboarding / Auto Auth Design

## 目的

`philosykos` の認証方式は維持しつつ、利用開始の体験を次の形へ変える。

1. 初回以外は、**可能な限りログイン画面を見せずに** 管理画面へ入れる
2. daemon は、初回セットアップ後は **起動時に自動認証される**
3. terminal 側で `philosykos login` を別途強く意識しなくても、**使い始められる**
4. 認証方式は引き続き **メール認証コード / Google ログインのみ**
5. dev 専用の bypass login は作らない

---

## いまのコンテキスト

### 実行前提

- frontend: `http://localhost:13854`
- backend: `http://localhost:18934`
- daemon 起動:

```bash
cd server
go run ./cmd/philosykos --profile upstream daemon start --foreground
```

### 現在の認証方式

- メール認証コード
- Google OAuth
- CLI browser login
- token login

### 現在の課題

1. browser と daemon が別々に認証されるように見える
2. daemon 利用前に `philosykos login` を明示的に意識しないと使い始めにくい
3. 既存 session があっても `/login` に来ると「また認証が必要そう」に見える
4. ユーザー視点では
   - まず browser でログインして
   - terminal でも login して
   - さらに daemon を起動する
   という3段階に見えて重い

---

## 現在の関連ディレクトリ / ファイル

## Web

- `apps/web/app/(auth)/login/page.tsx`
  - メールコード入力
  - `cli_callback` 付きブラウザ認証
- `apps/web/app/auth/callback/page.tsx`
  - Google OAuth callback
- `apps/web/features/auth/initializer.tsx`
  - `localStorage.philosykos_token` があれば自動 hydrate
- `apps/web/platform/auth.ts`
  - web auth store

## Backend

- `server/internal/handler/auth.go`
  - `/auth/send-code`
  - `/auth/verify-code`
  - Google login
  - JWT 発行
- `server/internal/middleware/auth.go`
  - Bearer token / PAT 検証
- `server/internal/auth/jwt.go`
  - PAT helper

## CLI / Daemon

- `server/cmd/philosykos/cmd_auth.go`
  - `philosykos auth login`
  - browser callback server
  - PAT 作成
- `server/cmd/philosykos/cmd_login.go`
  - `philosykos login`
  - workspace auto watch
- `server/internal/cli/config.go`
  - profile config / token / watched workspaces
- `server/internal/daemon/daemon.go`
  - daemon boot / workspace watch / runtime registration

---

## 目指す体験

## 1. Browser

### 初回
- `/login` でメール認証コード or Google ログイン
- ログイン直後に dashboard へ進む
- 必要なら続けて `CLI / daemon を接続する` 導線が見える

### 2回目以降
- 既存 session があれば login 画面を見せずに dashboard へ直行
- root も `/login` も session があれば main app に redirect

## 2. Daemon

### 初回
- ユーザーは原則 `philosykos daemon start` を打てばよい
- 保存済み認証が無ければ、CLI が browser を開いて通常 login を使う
- browser 認証が成功したら、CLI profile に利用用 token を保存する
- そのまま daemon 起動まで進む

### 2回目以降
- `philosykos daemon start`
- 保存済み token を使用
- 認証画面なしで workspace に接続

---

## 設計原則

### Rule 1
認証方式は増やさない。

- メール認証コード
- Google ログイン

のみを使う。

### Rule 2
「シームレス」は、**初回認証を消すこと** ではない。

意味は、
- 既存 session があれば再ログインを要求しない
- daemon 起動前の追加手順をなるべく意識させない
こととする。

### Rule 3
daemon 用の利用情報は、**browser 認証の延長で取得** する。

- daemon が直接 Google やメール認証と話さない
- browser 側の正規ログイン結果を使う

### Rule 4
端末の厳密なペアリング概念は最初の必須要件にしない。

- まずは `profile ごとの保存済み利用情報` で十分
- 明示的な device registry は後から足せるようにする

---

## 概念モデル

### Browser Session
- web の user session
- 既存の JWT / localStorage token を継続利用

### CLI Profile Credential
- `~/.philosykos/profiles/<name>/config.json` に保存される利用情報
- daemon が使う
- 実体は現在の PAT を拡張して使う

### Seamless Bootstrap
- daemon 起動時に credential が無い場合
- CLI が browser login flow を開始し
- 成功後にその credential を保存して起動継続する

---

## 提案するフロー

## A. Browser login flow

### 初回
1. ユーザーが `/login` に来る
2. メール認証コード or Google ログイン
3. JWT 発行
4. browser session 保存
5. workspace hydrate
6. dashboard へ redirect

### 2回目以降
1. `AuthInitializer` が local token を検出
2. `/login` へ来ても dashboard へ redirect
3. root も dashboard へ redirect

---

## B. Daemon seamless bootstrap flow

### 初回 daemon start
1. ユーザーが `philosykos daemon start` を打つ
2. CLI profile config に token が無い
3. CLI は local callback server を起動
4. browser を `/login?cli_callback=...&auto_daemon=1` に飛ばす
5. browser が未ログインなら通常 login
6. browser がログイン済みなら login をスキップし、すぐ authorize 画面へ進む
7. browser が CLI 用 token を返す
8. CLI が token を profile config に保存
9. 必要な watched workspace を初期化
10. daemon 起動を続行

### 2回目以降
1. `philosykos daemon start`
2. profile config の token を読む
3. `/api/daemon/register` に接続
4. 認証済みならそのまま runtime 登録

---

## UI 設計

## 1. `/login`

### いまの役割
- 人間の login 画面
- CLI callback 対応

### 追加する分岐
- `auto_daemon=1` が付いている場合は
  - 既存 session があれば即 authorize card を表示
  - session が無ければ通常 login の後に authorize card を表示

### card 内容
- `この端末から daemon を起動します`
- 接続先 server
- 利用中 profile
- 接続後にできること
- `続ける`
- `キャンセル`

ここで新しい認証方式は増やさず、既存 browser login の延長として処理する。

---

## 2. Root redirect

### 期待動作
- logged in: `/issues` または最後に見ていた dashboard route
- not logged in: `/login`

LP は出さない。

---

## 3. 初回セットアップ導線

### 目標
ユーザーの最短手順をこれにする。

1. browser で 1 回ログイン
2. terminal で `philosykos daemon start`
3. 必要なら browser が自動で開き、認証完了
4. 以後は `philosykos daemon start` だけ

### 補足
`philosykos login` は残してよいが、必須の主導線にはしない。

---

## CLI / Daemon の変更方針

## 1. `philosykos daemon start`

### 新しい挙動
- token がある: そのまま起動
- token が無い: browser login bootstrap を自動開始

### 期待する UX
ユーザーは `login` と `daemon start` を別コマンドとして理解しなくてよい。

---

## 2. `philosykos login`

### 位置づけ変更
- power user 向けの明示コマンドとして残す
- 初回セットアップの主導線からは外す

---

## 3. config

対象:
- `server/internal/cli/config.go`

追加候補:
- `LastLoginAt`
- `LastAuthMethod`
- `AutoStartDaemon`

ただし最小実装では token 既存項目の活用を優先し、設定追加は最小限に留める。

---

## Backend の変更方針

## 1. token 発行

現状:
- browser login 後に CLI callback で PAT を返せる

方針:
- まずはこの既存 PAT 発行をそのまま使う
- 新しい daemon 専用 token 型は必須にしない

理由:
- いまの目的は `シームレスに使い始めること`
- device registry や daemon 専用 token を先に入れると複雑化する

---

## 2. revoke / security

最低限必要:
- PAT revoke は既存機能を使う
- profile token を削除すれば daemon は再認証になる

将来拡張:
- daemon scope を分けた token
- trusted device 管理
- workspace 単位 revoke

---

## 実装フェーズ

## Phase 1
- `/login` の session redirect を徹底
- root を dashboard/login へ直送
- `cli_callback + auto_daemon=1` の authorize UX を追加

## Phase 2
- `philosykos daemon start` から browser bootstrap を自動開始
- token 保存後に daemon 起動継続

## Phase 3
- onboarding copy / setup docs 更新
- `philosykos login` を補助導線へ降格

## Phase 4
- 必要なら daemon 専用 token / trusted device へ拡張

---

## 完了条件

1. 未ログイン時だけ `/login` が出る
2. 既存 session があると `/login` から dashboard に直行する
3. token 未保存の profile で `philosykos daemon start` を打つと browser login が自動で始まる
4. 認証成功後、そのまま daemon が起動する
5. 2回目以降は `philosykos daemon start` だけで runtime 登録まで進む
6. 認証方式はメール認証コード / Google ログイン以外増えていない

---

## この設計で明示的にやらないこと

- device registry を最初から mandatory にする
- 独自の daemon 専用 login UI を増やす
- dev 専用 bypass login を足す
- terminal だけで Google / メール認証を完結させる

まずは `自然に使い始められる最短体験` を優先する。
