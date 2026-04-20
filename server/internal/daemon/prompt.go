package daemon

import (
	"fmt"
	"strings"
)

// BuildPrompt constructs the task prompt for an agent CLI.
// Keep this minimal — detailed instructions live in CLAUDE.md / AGENTS.md
// injected by execenv.InjectRuntimeConfig.
func BuildPrompt(task Task) string {
	if task.ChatSessionID != "" {
		return buildChatPrompt(task)
	}
	var b strings.Builder
	b.WriteString("You are running as a local coding agent for a Philosykos workspace.\n\n")
	fmt.Fprintf(&b, "Your assigned issue ID is: %s\n\n", task.IssueID)
	if task.Aidlc != nil {
		fmt.Fprintf(&b, "This issue is part of an AI-DLC program.\nExecution mode: %s\nCurrent phase: %s\nProgram status: %s\n\n", task.Aidlc.ExecutionMode, task.Aidlc.CurrentPhase, task.Aidlc.Status)
		b.WriteString("Never resolve a human approval gate yourself.\n\n")
	}
	fmt.Fprintf(&b, "Start by running `philosykos issue get %s --output json` to understand your task, then complete it.\n", task.IssueID)
	b.WriteString("When posting user-facing comments, refer to the product as Philosykos and never mention internal CLI commands unless the human explicitly asks for command-level detail.\n")
	return b.String()
}

// buildChatPrompt constructs a prompt for interactive chat tasks.
func buildChatPrompt(task Task) string {
	var b strings.Builder
	b.WriteString("You are running as a chat assistant for a Philosykos workspace.\n")
	b.WriteString("A user is chatting with you directly. Respond to their message.\n\n")
	fmt.Fprintf(&b, "User message:\n%s\n", task.ChatMessage)
	return b.String()
}
