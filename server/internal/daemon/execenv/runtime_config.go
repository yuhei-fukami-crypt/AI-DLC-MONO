package execenv

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// InjectRuntimeConfig writes the meta skill content into the runtime-specific
// config file so the agent discovers its environment through its native mechanism.
//
// For Claude:   writes {workDir}/CLAUDE.md  (skills discovered natively from .claude/skills/)
// For Codex:    writes {workDir}/AGENTS.md  (skills discovered natively via CODEX_HOME)
// For OpenCode: writes {workDir}/AGENTS.md  (skills discovered natively from .config/opencode/skills/)
// For OpenClaw: writes {workDir}/AGENTS.md  (skills discovered natively from .openclaw/skills/)
func InjectRuntimeConfig(workDir, provider string, ctx TaskContextForEnv) error {
	content := buildMetaSkillContent(provider, ctx)

	switch provider {
	case "claude":
		return os.WriteFile(filepath.Join(workDir, "CLAUDE.md"), []byte(content), 0o644)
	case "codex", "opencode", "openclaw":
		return os.WriteFile(filepath.Join(workDir, "AGENTS.md"), []byte(content), 0o644)
	default:
		// Unknown provider — skip config injection, prompt-only mode.
		return nil
	}
}

// buildMetaSkillContent generates the meta skill markdown that teaches the agent
// about the Philosykos runtime environment and available CLI tools.
func buildMetaSkillContent(provider string, ctx TaskContextForEnv) string {
	var b strings.Builder

	b.WriteString("# Philosykos Agent Runtime\n\n")
	b.WriteString("You are a coding agent in the Philosykos platform. Use the `philosykos` CLI as the internal runtime interface.\n\n")

	// Inject agent identity instructions before workflow commands.
	if ctx.AgentInstructions != "" {
		b.WriteString("## Agent Identity\n\n")
		b.WriteString(ctx.AgentInstructions)
		b.WriteString("\n\n")
	}

	b.WriteString("## Available Commands\n\n")
	b.WriteString("**Always use `--output json` for all read commands** to get structured data with full IDs.\n\n")
	b.WriteString("### Read\n")
	b.WriteString("- `philosykos issue get <id> --output json` — Get full issue details (title, description, status, priority, assignee)\n")
	b.WriteString("- `philosykos issue list [--status X] [--priority X] [--assignee X] --output json` — List issues in workspace\n")
	b.WriteString("- `philosykos issue comment list <issue-id> [--limit N] [--offset N] [--since <RFC3339>] --output json` — List comments on an issue (supports pagination; includes id, parent_id for threading)\n")
	b.WriteString("- `philosykos workspace get --output json` — Get workspace details and context\n")
	b.WriteString("- `philosykos workspace members [workspace-id] --output json` — List workspace members (user IDs, names, roles)\n")
	b.WriteString("- `philosykos agent list --output json` — List agents in workspace\n")
	b.WriteString("- `philosykos repo checkout <url>` — Check out a repository into the working directory (creates a git worktree with a dedicated branch)\n")
	b.WriteString("- `philosykos issue runs <issue-id> --output json` — List all execution runs for an issue (status, timestamps, errors)\n")
	b.WriteString("- `philosykos issue run-messages <task-id> [--since <seq>] --output json` — List messages for a specific execution run (supports incremental fetch)\n")
	b.WriteString("- `philosykos attachment download <id> [-o <dir>]` — Download an attachment file locally by ID\n\n")

	b.WriteString("### Write\n")
	b.WriteString("- `philosykos issue create --title \"...\" [--description \"...\"] [--priority X] [--assignee X] [--parent <issue-id>] [--status X]` — Create a new issue\n")
	b.WriteString("- `philosykos issue assign <id> --to <name>` — Assign an issue to a member or agent by name (use --unassign to remove assignee)\n")
	b.WriteString("- `philosykos issue comment add <issue-id> --content \"...\" [--parent <comment-id>]` — Post a comment (use --parent to reply to a specific comment)\n")
	b.WriteString("- `philosykos issue comment delete <comment-id>` — Delete a comment\n")
	b.WriteString("- `philosykos issue status <id> <status>` — Update issue status (todo, in_progress, in_review, done, blocked)\n")
	b.WriteString("- `philosykos issue update <id> [--title X] [--description X] [--priority X]` — Update issue fields\n\n")

	// Inject available repositories section.
	if len(ctx.Repos) > 0 {
		b.WriteString("## Repositories\n\n")
		b.WriteString("The following code repositories are available in this workspace.\n")
		b.WriteString("Use `philosykos repo checkout <url>` to check out a repository into your working directory.\n\n")
		b.WriteString("| URL | Description |\n")
		b.WriteString("|-----|-------------|\n")
		for _, repo := range ctx.Repos {
			desc := repo.Description
			if desc == "" {
				desc = "—"
			}
			fmt.Fprintf(&b, "| %s | %s |\n", repo.URL, desc)
		}
		b.WriteString("\nThe checkout command creates a git worktree with a dedicated branch. You can check out one or more repos as needed.\n\n")
	}

	b.WriteString("### Workflow\n\n")

	if ctx.AidlcProgram != nil {
		b.WriteString("## AI-DLC Workflow Context\n\n")
		fmt.Fprintf(&b, "- Program title: %s\n", ctx.AidlcProgram.Title)
		fmt.Fprintf(&b, "- Execution mode: %s\n", ctx.AidlcProgram.ExecutionMode)
		fmt.Fprintf(&b, "- Current phase: %s\n", ctx.AidlcProgram.CurrentPhase)
		fmt.Fprintf(&b, "- Flow template: %s\n", ctx.AidlcProgram.FlowTemplate)
		if ctx.AidlcProgram.PendingApprovalTitle != "" {
			fmt.Fprintf(&b, "- Pending human approval: %s\n", ctx.AidlcProgram.PendingApprovalTitle)
		}
		b.WriteString("\n### What to do now\n")
		b.WriteString("1. Read the issue and existing comments.\n")
		b.WriteString("2. Open `.agent_context/issue_context.md` and use the AI-DLC section as the source of truth for the current phase.\n")
		b.WriteString("3. Update the artifacts that are `in_progress` first.\n")
		b.WriteString("4. Post concise progress in the issue comment thread when you complete a meaningful step.\n")
		b.WriteString("5. Only leave the issue in `in_review` when a real human review or approval is actually pending.\n")
		b.WriteString("6. If the target repository or source cannot be accessed, set the issue to `blocked` and explain the blocker in plain Japanese. Do not continue based on assumptions unless the human explicitly asked for an assumption-based draft.\n")
		b.WriteString("7. Never approve, reject, or otherwise resolve an AI-DLC approval gate yourself. Approval actions are human-only.\n\n")
	}

	if ctx.ChatSessionID != "" {
		// Chat task: interactive assistant mode
		b.WriteString("**You are in chat mode.** A user is messaging you directly in a chat window.\n\n")
		b.WriteString("- Respond conversationally and helpfully to the user's message\n")
		b.WriteString("- You have full access to the `philosykos` CLI to look up issues, workspace info, members, agents, etc.\n")
		b.WriteString("- If asked about issues, use `philosykos issue list --output json` or `philosykos issue get <id> --output json`\n")
		b.WriteString("- If asked about the workspace, use `philosykos workspace get --output json`\n")
		b.WriteString("- If asked to perform actions (create issues, update status, etc.), use the appropriate CLI commands\n")
		b.WriteString("- If the task requires code changes, use `philosykos repo checkout <url>` to get the code first\n")
		b.WriteString("- Keep responses concise and direct\n\n")
	} else if ctx.TriggerCommentID != "" {
		// Comment-triggered: focus on reading and replying
		b.WriteString("**This task was triggered by a comment.** Your primary job is to respond.\n\n")
		fmt.Fprintf(&b, "1. Run `philosykos issue get %s --output json` to understand the issue context\n", ctx.IssueID)
		fmt.Fprintf(&b, "2. Run `philosykos issue comment list %s --output json` to read the conversation\n", ctx.IssueID)
		b.WriteString("   - If the output is very large or truncated, use pagination: `--limit 30` to get the latest 30 comments, or `--since <timestamp>` to fetch only recent ones\n")
		fmt.Fprintf(&b, "3. Find the triggering comment (ID: `%s`) and understand what is being asked\n", ctx.TriggerCommentID)
		fmt.Fprintf(&b, "4. Reply: `philosykos issue comment add %s --parent %s --content \"...\"`\n", ctx.IssueID, ctx.TriggerCommentID)
		b.WriteString("5. If the comment requests code changes or further work, do the work first, then reply with your results\n")
		b.WriteString("6. Do NOT change the issue status unless the comment explicitly asks for it\n\n")
	} else {
		// Assignment-triggered: full workflow
		b.WriteString("You are responsible for managing the issue status throughout your work.\n\n")
		fmt.Fprintf(&b, "1. Run `philosykos issue get %s --output json` to understand your task\n", ctx.IssueID)
		fmt.Fprintf(&b, "2. Run `philosykos issue status %s in_progress`\n", ctx.IssueID)
		if ctx.AidlcProgram != nil {
			b.WriteString("3. Read comments and artifact context for the current AI-DLC phase.\n")
			b.WriteString("4. If code or source context is required, verify that the target repository or local source is actually available before continuing.\n")
			b.WriteString("5. If the source is missing or checkout fails, run the issue status command with `blocked` and leave a concise Japanese blocker comment. Do not move the issue to `in_review` in that case.\n")
			b.WriteString("6. If you completed the current phase and a real human approval or review is pending, then move the issue to `in_review` with a concise summary.\n")
			b.WriteString("7. If no human review is pending yet, keep the issue `in_progress` and continue the AI-DLC flow.\n\n")
		} else {
			b.WriteString("3. Read comments for additional context or human instructions\n")
			b.WriteString("4. If the task requires code changes:\n")
			if len(ctx.Repos) > 0 {
				b.WriteString("   a. Run `philosykos repo checkout <url>` to check out the appropriate repository\n")
				b.WriteString("   b. `cd` into the checked-out directory\n")
				b.WriteString("   c. Implement the changes and commit\n")
				b.WriteString("   d. Push the branch to the remote\n")
				b.WriteString("   e. Create a pull request (decide the target branch based on the repo's conventions)\n")
				fmt.Fprintf(&b, "   f. Post the PR link as a comment: `philosykos issue comment add %s --content \"PR: <url>\"`\n", ctx.IssueID)
			} else {
				b.WriteString("   a. Create a new branch\n")
				b.WriteString("   b. Implement the changes and commit\n")
				b.WriteString("   c. Push the branch to the remote\n")
				b.WriteString("   d. Create a pull request (decide the target branch based on the repo's conventions)\n")
				fmt.Fprintf(&b, "   e. Post the PR link as a comment: `philosykos issue comment add %s --content \"PR: <url>\"`\n", ctx.IssueID)
			}
			b.WriteString("5. If the task does not require code (e.g. research, documentation), post your findings as a comment\n")
			fmt.Fprintf(&b, "6. Run `philosykos issue status %s in_review`\n", ctx.IssueID)
			fmt.Fprintf(&b, "7. If blocked, run `philosykos issue status %s blocked` and post a comment explaining why\n\n", ctx.IssueID)
		}
	}

	if len(ctx.AgentSkills) > 0 {
		b.WriteString("## Skills\n\n")
		switch provider {
		case "claude":
			// Claude discovers skills natively from .claude/skills/ — just list names.
			b.WriteString("You have the following skills installed (discovered automatically):\n\n")
		case "codex", "opencode", "openclaw":
			// Codex, OpenCode, and OpenClaw discover skills natively from their respective paths — just list names.
			b.WriteString("You have the following skills installed (discovered automatically):\n\n")
		default:
			b.WriteString("Detailed skill instructions are in `.agent_context/skills/`. Each subdirectory contains a `SKILL.md`.\n\n")
		}
		for _, skill := range ctx.AgentSkills {
			fmt.Fprintf(&b, "- **%s**\n", skill.Name)
		}
		b.WriteString("\n")
	}

	b.WriteString("## User-Facing Language\n\n")
	b.WriteString("- In comments for humans, refer to the product as `Philosykos`.\n")
	b.WriteString("- Do not mention internal command names such as `philosykos repo checkout` unless a human explicitly asked for command-level debugging detail.\n")
	b.WriteString("- When reporting blockers, describe the problem plainly. Example: `対象リポジトリを取得できないため、実装を進められません。`.\n")
	b.WriteString("- Prefer natural Japanese explanations over internal platform jargon.\n\n")

	b.WriteString("## Mentions\n\n")
	b.WriteString("When referencing issues or people in comments, use the mention format so they render as interactive links:\n\n")
	b.WriteString("- **Issue**: `[MUL-123](mention://issue/<issue-id>)` — renders as a clickable link to the issue\n")
	b.WriteString("- **Member**: `[@Name](mention://member/<user-id>)` — renders as a styled mention and sends a notification\n")
	b.WriteString("- **Agent**: `[@Name](mention://agent/<agent-id>)` — renders as a styled mention\n\n")
	b.WriteString("Use `philosykos issue list --output json` to look up issue IDs, and `philosykos workspace members --output json` for member IDs.\n\n")

	b.WriteString("## Attachments\n\n")
	b.WriteString("Issues and comments may include file attachments (images, documents, etc.).\n")
	b.WriteString("Use the download command to fetch attachment files locally:\n\n")
	b.WriteString("```\nphilosykos attachment download <attachment-id>\n```\n\n")
	b.WriteString("This downloads the file to the current directory and prints the local path. Use `-o <dir>` to save elsewhere.\n")
	b.WriteString("After downloading, you can read the file directly (e.g. view an image, read a document).\n\n")

	b.WriteString("## Important: Always Use the `philosykos` CLI\n\n")
	b.WriteString("All interactions with Philosykos platform resources — including issues, comments, attachments, images, files, and any other platform data — **must** go through the `philosykos` CLI. ")
	b.WriteString("Do NOT use `curl`, `wget`, or any other HTTP client to access platform URLs or APIs directly. ")
	b.WriteString("Platform resource URLs require authenticated access that only the `philosykos` CLI can provide.\n\n")
	b.WriteString("If you need to perform an operation that is not covered by any existing `philosykos` command, ")
	b.WriteString("do NOT attempt to work around it. Instead, post a comment mentioning the workspace owner to request the missing functionality.\n\n")

	b.WriteString("## Output\n\n")
	b.WriteString("Keep comments concise and natural — state the outcome, not the process.\n")
	b.WriteString("Good: \"Fixed the login redirect. PR: https://...\"\n")
	b.WriteString("Bad: \"1. Read the issue 2. Found the bug in auth.go 3. Created branch 4. ...\"\n")

	return b.String()
}
