package handler

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgtype"
	db "github.com/philosykos-ai/philosykos/server/pkg/db/generated"
)

type ProgramResponse struct {
	ID                     string  `json:"id"`
	WorkspaceID            string  `json:"workspace_id"`
	IssueID                string  `json:"issue_id"`
	IssueIdentifier        string  `json:"issue_identifier"`
	Title                  string  `json:"title"`
	RequestText            string  `json:"request_text"`
	Repository             string  `json:"repository"`
	ExecutionMode          string  `json:"execution_mode"`
	ApproverUserID         *string `json:"approver_user_id"`
	ApproverName           *string `json:"approver_name"`
	FlowTemplate           string  `json:"flow_template"`
	Status                 string  `json:"status"`
	CurrentPhase           string  `json:"current_phase"`
	ArtifactCount          int32   `json:"artifact_count"`
	CompletedArtifactCount int32   `json:"completed_artifact_count"`
	CreatedAt              string  `json:"created_at"`
	UpdatedAt              string  `json:"updated_at"`
}

type ProgramArtifactResponse struct {
	ID           string `json:"id"`
	ProgramID    string `json:"program_id"`
	ArtifactType string `json:"artifact_type"`
	Title        string `json:"title"`
	Status       string `json:"status"`
	ContentMD    string `json:"content_md"`
	SortOrder    int32  `json:"sort_order"`
	CreatedAt    string `json:"created_at"`
	UpdatedAt    string `json:"updated_at"`
}

type WorkspaceArtifactResponse struct {
	ID              string `json:"id"`
	ProgramID       string `json:"program_id"`
	IssueID         string `json:"issue_id"`
	IssueIdentifier string `json:"issue_identifier"`
	ProgramTitle    string `json:"program_title"`
	CurrentPhase    string `json:"current_phase"`
	ArtifactType    string `json:"artifact_type"`
	Title           string `json:"title"`
	Status          string `json:"status"`
	ContentMD       string `json:"content_md"`
	SortOrder       int32  `json:"sort_order"`
	UpdatedAt       string `json:"updated_at"`
}

type ProgramApprovalResponse struct {
	ID              string  `json:"id"`
	ProgramID       string  `json:"program_id"`
	IssueID         string  `json:"issue_id"`
	IssueIdentifier string  `json:"issue_identifier"`
	ProgramTitle    string  `json:"program_title"`
	ApprovalType    string  `json:"approval_type"`
	Title           string  `json:"title"`
	Status          string  `json:"status"`
	GateOrder       int32   `json:"gate_order"`
	CurrentPhase    string  `json:"current_phase"`
	ApproverUserID  *string `json:"approver_user_id"`
	ApproverName    *string `json:"approver_name"`
	RequestedAt     *string `json:"requested_at"`
	RespondedAt     *string `json:"responded_at"`
}

type FlowTemplateResponse struct {
	ID          string   `json:"id"`
	TemplateKey string   `json:"template_key"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Version     int32    `json:"version"`
	Status      string   `json:"status"`
	IsDefault   bool     `json:"is_default"`
	Stages      []string `json:"stages"`
}

type CreateFlowTemplateRequest struct {
	TemplateKey *string  `json:"template_key"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Stages      []string `json:"stages"`
	IsDefault   bool     `json:"is_default"`
}

type UpdateFlowTemplateRequest struct {
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Stages      []string `json:"stages"`
}

type PublishFlowTemplateRequest struct {
	MakeDefault bool `json:"make_default"`
}

type aidlcArtifactSeed struct {
	ArtifactType string
	Title        string
	SortOrder    int32
}

type aidlcApprovalSeed struct {
	ApprovalType string
	Title        string
	GateOrder    int32
	Status       string
}

func buildInitialFlowInstruction(flowTemplate string) string {
	switch flowTemplate {
	case "fast-aidlc":
		return "最初に、必要最小限の調査と設計の要点をまとめ、すぐ実装に着手できる状態まで整理してください。"
	case "research-heavy-aidlc":
		return "最初に、リサーチ・競合分析・市場分析を厚めに整理し、要件と設計の判断材料が揃う状態まで進めてください。"
	default:
		return "最初に、調査・要件・設計の土台を整理し、次の実装フェーズへ進める状態までまとめてください。"
	}
}

func buildKickoffComment(issue db.Issue, req CreateIssueRequest, flowTemplate string) string {
	requestText := strings.TrimSpace(derefString(req.AidlcRequest))
	if requestText == "" {
		requestText = issue.Title
	}
	repository := strings.TrimSpace(derefString(req.AidlcRepository))
	if repository == "" {
		repository = "未指定"
	}
	return fmt.Sprintf(
		"AI-DLC Program を開始します。\n\n- 現在のフェーズ: 調査\n- 依頼内容: %s\n- 対象リポジトリ: %s\n- 使用フロー: %s\n\n%s",
		requestText,
		repository,
		flowTemplate,
		buildInitialFlowInstruction(flowTemplate),
	)
}

func buildApprovalTransitionComment(decision, approvalType, nextPhase string) string {
	if decision == "approved" {
		return fmt.Sprintf("承認が完了しました。\n\n- 承認対象: %s\n- 次のフェーズ: %s\n\nAI は次の成果物の更新を自動で進めてください。", approvalType, nextPhase)
	}
	return fmt.Sprintf("差し戻しが入りました。\n\n- 差し戻し対象: %s\n- 現在状態: 修正待ち\n\nAI は該当成果物を見直し、再提出できる状態に更新してください。", approvalType)
}

func buildFullAutoTransitionComment(nextPhase string) string {
	return fmt.Sprintf("AI-DLC Full Auto により、計画承認を挟まず次のフェーズへ進みます。\n\n- 次のフェーズ: %s\n\nAI は次の成果物の更新をそのまま続けてください。", nextPhase)
}

func createAidlcComment(ctx context.Context, exec dbExecutor, issue db.Issue, authorType string, authorID pgtype.UUID, content string) error {
	if strings.TrimSpace(content) == "" || !authorID.Valid {
		return nil
	}
	_, err := exec.Exec(ctx, `
        INSERT INTO comment (
            issue_id,
            workspace_id,
            author_type,
            author_id,
            content,
            type,
            parent_id
        ) VALUES ($1, $2, $3, $4, $5, 'comment', $6)
    `, issue.ID, issue.WorkspaceID, authorType, authorID, content, pgtype.UUID{})
	return err
}

func createAidlcMemberComment(ctx context.Context, exec dbExecutor, issue db.Issue, authorUserID string, content string) error {
	if strings.TrimSpace(authorUserID) == "" {
		return nil
	}
	return createAidlcComment(ctx, exec, issue, "member", parseUUID(authorUserID), content)
}

var defaultAidlcArtifacts = []aidlcArtifactSeed{
	{ArtifactType: "research", Title: "リサーチ", SortOrder: 10},
	{ArtifactType: "competitor_analysis", Title: "競合分析", SortOrder: 20},
	{ArtifactType: "market_analysis", Title: "市場分析", SortOrder: 30},
	{ArtifactType: "requirements", Title: "要件定義", SortOrder: 40},
	{ArtifactType: "user_stories", Title: "ユーザーストーリー", SortOrder: 50},
	{ArtifactType: "blueprint", Title: "設計", SortOrder: 60},
	{ArtifactType: "qa_report", Title: "品質確認", SortOrder: 70},
	{ArtifactType: "handoff", Title: "納品", SortOrder: 80},
}

var defaultAidlcApprovals = []aidlcApprovalSeed{
	{ApprovalType: "plan_signoff", Title: "計画内容の確認", GateOrder: 10, Status: "pending"},
}

func buildArtifactSeedContent(artifactType string, issue db.Issue, req CreateIssueRequest, flowTemplate string) string {
	requestText := strings.TrimSpace(derefString(req.AidlcRequest))
	if requestText == "" {
		requestText = issue.Title
	}

	repository := strings.TrimSpace(derefString(req.AidlcRepository))
	if repository == "" {
		repository = "未指定"
	}

	switch artifactType {
	case "research":
		return fmt.Sprintf("## 調査\n\n### 依頼\n%s\n\n### 対象リポジトリ\n%s\n\n### このフェーズでまとめること\n- 既存の実装と制約\n- 関連機能や前提条件\n- 実現に必要な技術調査\n", requestText, repository)
	case "competitor_analysis":
		return "## 競合分析\n\n### 調べること\n- 近いプロダクトや既存手段\n- 良い点\n- 足りない点\n- 差別化できる体験\n"
	case "market_analysis":
		return "## 市場分析\n\n### 調べること\n- 誰の課題か\n- いまの代替手段\n- 導入時の障壁\n- 価値が出る利用シーン\n"
	case "requirements":
		return "## 要件定義\n\n### 決めること\n- 何を作るか\n- やらないこと\n- 成功条件\n- 制約\n"
	case "user_stories":
		return "## ユーザーストーリー\n\n### 書くこと\n- 誰が\n- 何をしたいか\n- 何ができるようになるか\n"
	case "blueprint":
		return fmt.Sprintf("## 設計\n\n### 選択中のフロー\n%s\n\n### まとめること\n- 画面\n- API\n- DB\n- 実装順\n- リスク\n", flowTemplate)
	case "qa_report":
		return "## 品質確認\n\n### 確認すること\n- 仕様との一致\n- エラーケース\n- テスト結果\n- 残リスク\n"
	case "handoff":
		return "## 納品\n\n### まとめること\n- 変更内容\n- 動作確認\n- 残課題\n- 次にやること\n"
	default:
		return ""
	}
}

var defaultFlowTemplates = []FlowTemplateResponse{
	{
		ID:          "standard-aidlc",
		TemplateKey: "standard-aidlc",
		Name:        "標準 AI-DLC",
		Description: "調査から納品までを最もバランス良く進める既定フローです。",
		Version:     1,
		Status:      "published",
		IsDefault:   true,
		Stages:      []string{"調査", "定義", "設計", "実装", "品質確認", "納品"},
	},
	{
		ID:          "fast-aidlc",
		TemplateKey: "fast-aidlc",
		Name:        "高速 AI-DLC",
		Description: "小さい変更向けに承認ゲートを絞った短縮フローです。",
		Version:     1,
		Status:      "published",
		IsDefault:   false,
		Stages:      []string{"調査", "設計", "実装", "品質確認", "納品"},
	},
	{
		ID:          "research-heavy-aidlc",
		TemplateKey: "research-heavy-aidlc",
		Name:        "調査重視 AI-DLC",
		Description: "競合・市場の理解を厚く取りたい案件向けの慎重なフローです。",
		Version:     1,
		Status:      "published",
		IsDefault:   false,
		Stages:      []string{"調査", "競合分析", "市場分析", "要件", "設計", "実装", "品質確認", "納品"},
	},
}

func normalizeFlowStages(stages []string) []string {
	out := make([]string, 0, len(stages))
	for _, stage := range stages {
		trimmed := strings.TrimSpace(stage)
		if trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}

func slugifyFlowKey(name string) string {
	lowered := strings.ToLower(strings.TrimSpace(name))
	replacer := strings.NewReplacer(" ", "-", "_", "-", "/", "-", "\\", "-", ".", "-", ",", "-", "・", "-", "　", "-")
	lowered = replacer.Replace(lowered)
	parts := strings.FieldsFunc(lowered, func(r rune) bool {
		return !(r == '-' || (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9'))
	})
	key := strings.Join(parts, "-")
	key = strings.Trim(key, "-")
	if key == "" {
		key = "custom-aidlc"
	}
	return key
}

func (h *Handler) ensureDefaultFlowTemplates(ctx context.Context, workspaceID pgtype.UUID, createdBy pgtype.UUID) error {
	var count int
	if err := h.DB.QueryRow(ctx, `SELECT COUNT(*) FROM aidlc_flow_template WHERE workspace_id = $1`, workspaceID).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}
	for _, tmpl := range defaultFlowTemplates {
		stagesJSON, err := json.Marshal(tmpl.Stages)
		if err != nil {
			return err
		}
		if _, err := h.DB.Exec(ctx, `
            INSERT INTO aidlc_flow_template (
                workspace_id,
                template_key,
                name,
                description,
                version,
                status,
                is_default,
                stages,
                created_by_user_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)
        `, workspaceID, tmpl.TemplateKey, tmpl.Name, tmpl.Description, tmpl.Version, tmpl.Status, tmpl.IsDefault, string(stagesJSON), createdBy); err != nil {
			return err
		}
	}
	return nil
}

func (h *Handler) listFlowTemplates(ctx context.Context, workspaceID pgtype.UUID) ([]FlowTemplateResponse, error) {
	rows, err := h.DB.Query(ctx, `
        SELECT id, template_key, name, description, version, status, is_default, stages
        FROM aidlc_flow_template
        WHERE workspace_id = $1
        ORDER BY is_default DESC, template_key ASC, version DESC
    `, workspaceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	resp := make([]FlowTemplateResponse, 0)
	for rows.Next() {
		var id pgtype.UUID
		var templateKey, name, description, status string
		var version int32
		var isDefault bool
		var stagesRaw []byte
		if err := rows.Scan(&id, &templateKey, &name, &description, &version, &status, &isDefault, &stagesRaw); err != nil {
			return nil, err
		}
		var stages []string
		if len(stagesRaw) > 0 {
			if err := json.Unmarshal(stagesRaw, &stages); err != nil {
				return nil, err
			}
		}
		resp = append(resp, FlowTemplateResponse{
			ID:          uuidToString(id),
			TemplateKey: templateKey,
			Name:        name,
			Description: description,
			Version:     version,
			Status:      status,
			IsDefault:   isDefault,
			Stages:      stages,
		})
	}
	return resp, nil
}

func createAidlcProgramTx(ctx context.Context, exec dbExecutor, workspaceID string, issue db.Issue, creatorUserID string, req CreateIssueRequest) error {
	if exec == nil {
		return nil
	}

	var approverUserID pgtype.UUID
	if req.AidlcApproverID != nil && *req.AidlcApproverID != "" {
		approverUserID = parseUUID(*req.AidlcApproverID)
	}

	repository := ""
	if req.AidlcRepository != nil {
		repository = *req.AidlcRepository
	}

	flowTemplate := "standard-aidlc"
	if req.AidlcFlowTemplate != nil && *req.AidlcFlowTemplate != "" {
		flowTemplate = *req.AidlcFlowTemplate
	}
	executionMode := "aidlc_approval"
	if req.IssueMode == "aidlc_full_auto" {
		executionMode = "aidlc_full_auto"
	}

	var programID pgtype.UUID
	err := exec.QueryRow(ctx, `
        INSERT INTO aidlc_program (
            workspace_id,
            issue_id,
            title,
            request_text,
            repository,
            execution_mode,
            approver_user_id,
            flow_template,
            status,
            current_phase,
            created_by_user_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'planning', 'research', $9)
        RETURNING id
    `,
		parseUUID(workspaceID),
		issue.ID,
		issue.Title,
		derefString(req.AidlcRequest),
		repository,
		executionMode,
		approverUserID,
		flowTemplate,
		parseUUID(creatorUserID),
	).Scan(&programID)
	if err != nil {
		return err
	}

	for _, artifact := range defaultAidlcArtifacts {
		if _, err := exec.Exec(ctx, `
            INSERT INTO aidlc_program_artifact (
                program_id,
                artifact_type,
                title,
                status,
                content_md,
                sort_order
            ) VALUES ($1, $2, $3, 'queued', $4, $5)
        `, programID, artifact.ArtifactType, artifact.Title, buildArtifactSeedContent(artifact.ArtifactType, issue, req, flowTemplate), artifact.SortOrder); err != nil {
			return err
		}
	}

	if executionMode == "aidlc_approval" {
		for _, approval := range defaultAidlcApprovals {
			if _, err := exec.Exec(ctx, `
                INSERT INTO aidlc_program_approval (
                    program_id,
                    approval_type,
                    title,
                    status,
                    gate_order,
                    assigned_user_id,
                    requested_at
                ) VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $4 = 'pending' THEN NOW() ELSE NULL END)
            `, programID, approval.ApprovalType, approval.Title, approval.Status, approval.GateOrder, approverUserID); err != nil {
				return err
			}
		}
	}

	if err := markArtifactsForApproval(ctx, exec, programID, "plan_signoff", "in_progress"); err != nil {
		return err
	}

	if err := createAidlcMemberComment(ctx, exec, issue, creatorUserID, buildKickoffComment(issue, req, flowTemplate)); err != nil {
		return err
	}

	return nil
}

func derefString(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}

func (h *Handler) ListPrograms(w http.ResponseWriter, r *http.Request) {
	workspaceID := resolveWorkspaceID(r)
	wsUUID := parseUUID(workspaceID)
	prefix := h.getIssuePrefix(r.Context(), wsUUID)

	rows, err := h.DB.Query(r.Context(), `
        SELECT
            p.id,
            p.workspace_id,
            p.issue_id,
            i.number,
            p.title,
            p.request_text,
            p.repository,
            p.execution_mode,
            p.approver_user_id,
            u.name,
            p.flow_template,
            p.status,
            p.current_phase,
            COUNT(a.id)::int,
            COUNT(*) FILTER (WHERE a.status = 'done')::int,
            p.created_at,
            p.updated_at
        FROM aidlc_program p
        JOIN issue i ON i.id = p.issue_id
        LEFT JOIN "user" u ON u.id = p.approver_user_id
        LEFT JOIN aidlc_program_artifact a ON a.program_id = p.id
        WHERE p.workspace_id = $1
        GROUP BY p.id, p.workspace_id, p.issue_id, i.number, p.title, p.request_text, p.repository, p.execution_mode, p.approver_user_id, u.name, p.flow_template, p.status, p.current_phase, p.created_at, p.updated_at
        ORDER BY p.created_at DESC
    `, wsUUID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list programs")
		return
	}
	defer rows.Close()

	resp := make([]ProgramResponse, 0)
	for rows.Next() {
		var id, workspaceUUID, issueUUID, approverUUID pgtype.UUID
		var issueNumber int32
		var title, requestText, repository, executionMode, flowTemplate, status, currentPhase string
		var approverName pgtype.Text
		var artifactCount, completedArtifactCount int32
		var createdAt, updatedAt pgtype.Timestamptz

		if err := rows.Scan(&id, &workspaceUUID, &issueUUID, &issueNumber, &title, &requestText, &repository, &executionMode, &approverUUID, &approverName, &flowTemplate, &status, &currentPhase, &artifactCount, &completedArtifactCount, &createdAt, &updatedAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to decode program rows")
			return
		}

		resp = append(resp, ProgramResponse{
			ID:                     uuidToString(id),
			WorkspaceID:            uuidToString(workspaceUUID),
			IssueID:                uuidToString(issueUUID),
			IssueIdentifier:        prefix + "-" + itoa32(issueNumber),
			Title:                  title,
			RequestText:            requestText,
			Repository:             repository,
			ExecutionMode:          executionMode,
			ApproverUserID:         uuidToPtr(approverUUID),
			ApproverName:           textToPtr(approverName),
			FlowTemplate:           flowTemplate,
			Status:                 status,
			CurrentPhase:           currentPhase,
			ArtifactCount:          artifactCount,
			CompletedArtifactCount: completedArtifactCount,
			CreatedAt:              timestampToString(createdAt),
			UpdatedAt:              timestampToString(updatedAt),
		})
	}

	writeJSON(w, http.StatusOK, resp)
}

func (h *Handler) ListProgramArtifacts(w http.ResponseWriter, r *http.Request) {
	programID := chi.URLParam(r, "id")
	workspaceID := resolveWorkspaceID(r)

	rows, err := h.DB.Query(r.Context(), `
        SELECT
            a.id,
            a.program_id,
            a.artifact_type,
            a.title,
            a.status,
            a.content_md,
            a.sort_order,
            a.created_at,
            a.updated_at
        FROM aidlc_program_artifact a
        JOIN aidlc_program p ON p.id = a.program_id
        WHERE a.program_id = $1 AND p.workspace_id = $2
        ORDER BY a.sort_order ASC, a.created_at ASC
    `, parseUUID(programID), parseUUID(workspaceID))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list program artifacts")
		return
	}
	defer rows.Close()

	resp := make([]ProgramArtifactResponse, 0)
	for rows.Next() {
		var id, programUUID pgtype.UUID
		var artifactType, title, status, contentMD string
		var sortOrder int32
		var createdAt, updatedAt pgtype.Timestamptz
		if err := rows.Scan(&id, &programUUID, &artifactType, &title, &status, &contentMD, &sortOrder, &createdAt, &updatedAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to decode program artifacts")
			return
		}
		resp = append(resp, ProgramArtifactResponse{
			ID:           uuidToString(id),
			ProgramID:    uuidToString(programUUID),
			ArtifactType: artifactType,
			Title:        title,
			Status:       status,
			ContentMD:    contentMD,
			SortOrder:    sortOrder,
			CreatedAt:    timestampToString(createdAt),
			UpdatedAt:    timestampToString(updatedAt),
		})
	}

	writeJSON(w, http.StatusOK, resp)
}

func (h *Handler) ListWorkspaceArtifacts(w http.ResponseWriter, r *http.Request) {
	workspaceID := resolveWorkspaceID(r)
	wsUUID := parseUUID(workspaceID)
	prefix := h.getIssuePrefix(r.Context(), wsUUID)

	rows, err := h.DB.Query(r.Context(), `
        SELECT
            a.id,
            p.id,
            p.issue_id,
            i.number,
            p.title,
            p.current_phase,
            a.artifact_type,
            a.title,
            a.status,
            a.content_md,
            a.sort_order,
            a.updated_at
        FROM aidlc_program_artifact a
        JOIN aidlc_program p ON p.id = a.program_id
        JOIN issue i ON i.id = p.issue_id
        WHERE p.workspace_id = $1
        ORDER BY a.sort_order ASC, a.updated_at DESC
    `, wsUUID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list artifacts")
		return
	}
	defer rows.Close()

	resp := make([]WorkspaceArtifactResponse, 0)
	for rows.Next() {
		var artifactID, programID, issueID pgtype.UUID
		var issueNumber int32
		var programTitle, currentPhase, artifactType, title, status, contentMD string
		var sortOrder int32
		var updatedAt pgtype.Timestamptz
		if err := rows.Scan(&artifactID, &programID, &issueID, &issueNumber, &programTitle, &currentPhase, &artifactType, &title, &status, &contentMD, &sortOrder, &updatedAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to decode artifacts")
			return
		}
		resp = append(resp, WorkspaceArtifactResponse{
			ID:              uuidToString(artifactID),
			ProgramID:       uuidToString(programID),
			IssueID:         uuidToString(issueID),
			IssueIdentifier: prefix + "-" + itoa32(issueNumber),
			ProgramTitle:    programTitle,
			CurrentPhase:    currentPhase,
			ArtifactType:    artifactType,
			Title:           title,
			Status:          status,
			ContentMD:       contentMD,
			SortOrder:       sortOrder,
			UpdatedAt:       timestampToString(updatedAt),
		})
	}

	writeJSON(w, http.StatusOK, resp)
}

func (h *Handler) ListApprovals(w http.ResponseWriter, r *http.Request) {
	workspaceID := resolveWorkspaceID(r)
	wsUUID := parseUUID(workspaceID)
	prefix := h.getIssuePrefix(r.Context(), wsUUID)

	rows, err := h.DB.Query(r.Context(), `
        SELECT
            a.id,
            p.id,
            p.issue_id,
            i.number,
            p.title,
            p.current_phase,
            a.approval_type,
            a.title,
            a.status,
            a.gate_order,
            a.assigned_user_id,
            u.name,
            a.requested_at,
            a.responded_at
        FROM aidlc_program_approval a
        JOIN aidlc_program p ON p.id = a.program_id
        JOIN issue i ON i.id = p.issue_id
        LEFT JOIN "user" u ON u.id = a.assigned_user_id
        WHERE p.workspace_id = $1
        ORDER BY CASE a.status WHEN 'pending' THEN 0 WHEN 'rejected' THEN 1 WHEN 'approved' THEN 2 ELSE 3 END, a.gate_order ASC, a.created_at ASC
    `, wsUUID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list approvals")
		return
	}
	defer rows.Close()

	resp := make([]ProgramApprovalResponse, 0)
	for rows.Next() {
		var approvalID, programID, issueID, approverID pgtype.UUID
		var issueNumber int32
		var programTitle, currentPhase, approvalType, title, status string
		var gateOrder int32
		var approverName pgtype.Text
		var requestedAt, respondedAt pgtype.Timestamptz
		if err := rows.Scan(&approvalID, &programID, &issueID, &issueNumber, &programTitle, &currentPhase, &approvalType, &title, &status, &gateOrder, &approverID, &approverName, &requestedAt, &respondedAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to decode approvals")
			return
		}
		resp = append(resp, ProgramApprovalResponse{
			ID:              uuidToString(approvalID),
			ProgramID:       uuidToString(programID),
			IssueID:         uuidToString(issueID),
			IssueIdentifier: prefix + "-" + itoa32(issueNumber),
			ProgramTitle:    programTitle,
			ApprovalType:    approvalType,
			Title:           title,
			Status:          status,
			GateOrder:       gateOrder,
			CurrentPhase:    currentPhase,
			ApproverUserID:  uuidToPtr(approverID),
			ApproverName:    textToPtr(approverName),
			RequestedAt:     timestampPtr(requestedAt),
			RespondedAt:     timestampPtr(respondedAt),
		})
	}

	writeJSON(w, http.StatusOK, resp)
}

func approvalArtifacts(approvalType string) []string {
	switch approvalType {
	case "plan_signoff":
		return []string{"research", "competitor_analysis", "market_analysis", "requirements", "user_stories", "blueprint"}
	case "delivery_signoff":
		return []string{"qa_report", "handoff"}
	default:
		return nil
	}
}

func nextPhaseForApproval(approvalType string) (string, string) {
	switch approvalType {
	case "plan_signoff":
		return "construction", "construction"
	case "delivery_signoff":
		return "completed", "completed"
	default:
		return "construction", "construction"
	}
}

func nextApprovalType(approvalType string) string {
	switch approvalType {
	default:
		return ""
	}
}

func markArtifactsForApproval(ctx context.Context, exec dbExecutor, programID pgtype.UUID, approvalType, status string) error {
	for _, artifactType := range approvalArtifacts(approvalType) {
		if _, err := exec.Exec(ctx, `
            UPDATE aidlc_program_artifact
            SET status = $1, updated_at = NOW()
            WHERE program_id = $2 AND artifact_type = $3
        `, status, programID, artifactType); err != nil {
			return err
		}
	}
	return nil
}

func (h *Handler) resolveApprovalAction(w http.ResponseWriter, r *http.Request, decision string) {
	approvalID := chi.URLParam(r, "id")
	workspaceID := resolveWorkspaceID(r)
	member, ok := h.requireWorkspaceMember(w, r, workspaceID, "workspace not found")
	if !ok {
		return
	}
	actingUserID := uuidToString(member.UserID)
	if actorType, _ := h.resolveActor(r, actingUserID, workspaceID); actorType != "member" {
		writeError(w, http.StatusForbidden, "only human members can resolve AI-DLC approvals")
		return
	}

	tx, err := h.TxStarter.Begin(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to start approval transaction")
		return
	}
	defer tx.Rollback(r.Context())

	var programID, issueID pgtype.UUID
	var currentStatus, approvalType string
	err = tx.QueryRow(r.Context(), `
        SELECT a.program_id, p.issue_id, a.status, a.approval_type
        FROM aidlc_program_approval a
        JOIN aidlc_program p ON p.id = a.program_id
        WHERE a.id = $1 AND p.workspace_id = $2
    `, parseUUID(approvalID), parseUUID(workspaceID)).Scan(&programID, &issueID, &currentStatus, &approvalType)
	if err != nil {
		writeError(w, http.StatusNotFound, "approval not found")
		return
	}

	if currentStatus != "pending" {
		writeError(w, http.StatusConflict, "approval is not pending")
		return
	}

	if _, err := tx.Exec(r.Context(), `
        UPDATE aidlc_program_approval
        SET status = $1, responded_at = NOW(), updated_at = NOW()
        WHERE id = $2
    `, decision, parseUUID(approvalID)); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to update approval")
		return
	}

	if decision == "approved" {
		nextPhase, nextStatus := nextPhaseForApproval(approvalType)
		if _, err := tx.Exec(r.Context(), `
            UPDATE aidlc_program
            SET current_phase = $2, status = $3, updated_at = NOW()
            WHERE id = $1
        `, programID, nextPhase, nextStatus); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to update program state")
			return
		}
		if err := markArtifactsForApproval(r.Context(), tx, programID, approvalType, "done"); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to update artifact status")
			return
		}
		if _, err := tx.Exec(r.Context(), `
            UPDATE aidlc_program_approval
            SET status = 'pending', requested_at = NOW(), updated_at = NOW()
            WHERE id = (
                SELECT id
                FROM aidlc_program_approval
                WHERE program_id = $1 AND status = 'queued'
                ORDER BY gate_order ASC
                LIMIT 1
            )
        `, programID); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to activate next approval")
			return
		}
		if nextApproval := nextApprovalType(approvalType); nextApproval != "" {
			if err := markArtifactsForApproval(r.Context(), tx, programID, nextApproval, "in_progress"); err != nil {
				writeError(w, http.StatusInternalServerError, "failed to activate next artifacts")
				return
			}
		}
		if err := createAidlcMemberComment(r.Context(), tx, db.Issue{ID: issueID, WorkspaceID: parseUUID(workspaceID)}, actingUserID, buildApprovalTransitionComment(decision, approvalType, nextPhase)); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to write approval transition comment")
			return
		}
	} else {
		if _, err := tx.Exec(r.Context(), `
            UPDATE aidlc_program
            SET status = 'needs_revision', updated_at = NOW()
            WHERE id = $1
        `, programID); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to update program state")
			return
		}
		if err := markArtifactsForApproval(r.Context(), tx, programID, approvalType, "needs_revision"); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to update artifact status")
			return
		}
		if err := createAidlcMemberComment(r.Context(), tx, db.Issue{ID: issueID, WorkspaceID: parseUUID(workspaceID)}, actingUserID, buildApprovalTransitionComment(decision, approvalType, "")); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to write approval transition comment")
			return
		}
	}

	if err := tx.Commit(r.Context()); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to commit approval action")
		return
	}

	if issue, err := h.Queries.GetIssue(r.Context(), issueID); err == nil {
		if h.shouldEnqueueAgentTask(r.Context(), issue) {
			h.TaskService.EnqueueTaskForIssue(r.Context(), issue)
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "status": decision})
}

func (h *Handler) ApproveApproval(w http.ResponseWriter, r *http.Request) {
	h.resolveApprovalAction(w, r, "approved")
}

func (h *Handler) RejectApproval(w http.ResponseWriter, r *http.Request) {
	h.resolveApprovalAction(w, r, "rejected")
}

func (h *Handler) ListFlowTemplates(w http.ResponseWriter, r *http.Request) {
	workspaceID := parseUUID(resolveWorkspaceID(r))
	userID, _ := requireUserID(w, r)
	creator := parseUUID(userID)
	if err := h.ensureDefaultFlowTemplates(r.Context(), workspaceID, creator); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to ensure default flows")
		return
	}
	flows, err := h.listFlowTemplates(r.Context(), workspaceID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list flows")
		return
	}
	writeJSON(w, http.StatusOK, flows)
}

func (h *Handler) CreateFlowTemplate(w http.ResponseWriter, r *http.Request) {
	workspaceID := parseUUID(resolveWorkspaceID(r))
	userID, ok := requireUserID(w, r)
	if !ok {
		return
	}
	var req CreateFlowTemplateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	req.Description = strings.TrimSpace(req.Description)
	req.Stages = normalizeFlowStages(req.Stages)
	if req.Name == "" || len(req.Stages) == 0 {
		writeError(w, http.StatusBadRequest, "name and stages are required")
		return
	}
	templateKey := slugifyFlowKey(req.Name)
	if req.TemplateKey != nil && strings.TrimSpace(*req.TemplateKey) != "" {
		templateKey = slugifyFlowKey(*req.TemplateKey)
	}

	var nextVersion int32 = 1
	_ = h.DB.QueryRow(r.Context(), `SELECT COALESCE(MAX(version), 0) + 1 FROM aidlc_flow_template WHERE workspace_id = $1 AND template_key = $2`, workspaceID, templateKey).Scan(&nextVersion)

	stagesJSON, err := json.Marshal(req.Stages)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to encode stages")
		return
	}

	tx, err := h.TxStarter.Begin(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create flow")
		return
	}
	defer tx.Rollback(r.Context())

	if req.IsDefault {
		if _, err := tx.Exec(r.Context(), `UPDATE aidlc_flow_template SET is_default = FALSE, updated_at = NOW() WHERE workspace_id = $1`, workspaceID); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to update default flow")
			return
		}
	}

	var id pgtype.UUID
	if err := tx.QueryRow(r.Context(), `
        INSERT INTO aidlc_flow_template (workspace_id, template_key, name, description, version, status, is_default, stages, created_by_user_id)
        VALUES ($1, $2, $3, $4, $5, 'draft', $6, $7::jsonb, $8)
        RETURNING id
    `, workspaceID, templateKey, req.Name, req.Description, nextVersion, req.IsDefault, string(stagesJSON), parseUUID(userID)).Scan(&id); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create flow")
		return
	}

	if err := tx.Commit(r.Context()); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to commit flow")
		return
	}

	writeJSON(w, http.StatusCreated, FlowTemplateResponse{
		ID:          uuidToString(id),
		TemplateKey: templateKey,
		Name:        req.Name,
		Description: req.Description,
		Version:     nextVersion,
		Status:      "draft",
		IsDefault:   req.IsDefault,
		Stages:      req.Stages,
	})
}

func (h *Handler) UpdateFlowTemplate(w http.ResponseWriter, r *http.Request) {
	flowID := parseUUID(chi.URLParam(r, "id"))
	workspaceID := parseUUID(resolveWorkspaceID(r))
	userID, ok := requireUserID(w, r)
	if !ok {
		return
	}
	var req UpdateFlowTemplateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	req.Description = strings.TrimSpace(req.Description)
	req.Stages = normalizeFlowStages(req.Stages)
	if req.Name == "" || len(req.Stages) == 0 {
		writeError(w, http.StatusBadRequest, "name and stages are required")
		return
	}

	var currentID pgtype.UUID
	var templateKey, status string
	var version int32
	err := h.DB.QueryRow(r.Context(), `
        SELECT id, template_key, status, version
        FROM aidlc_flow_template
        WHERE id = $1 AND workspace_id = $2
    `, flowID, workspaceID).Scan(&currentID, &templateKey, &status, &version)
	if err != nil {
		writeError(w, http.StatusNotFound, "flow not found")
		return
	}

	stagesJSON, err := json.Marshal(req.Stages)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to encode stages")
		return
	}

	if status == "published" {
		var nextVersion int32
		if err := h.DB.QueryRow(r.Context(), `SELECT COALESCE(MAX(version), 0) + 1 FROM aidlc_flow_template WHERE workspace_id = $1 AND template_key = $2`, workspaceID, templateKey).Scan(&nextVersion); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to prepare next version")
			return
		}
		var newID pgtype.UUID
		if err := h.DB.QueryRow(r.Context(), `
            INSERT INTO aidlc_flow_template (workspace_id, template_key, name, description, version, status, is_default, stages, created_by_user_id)
            VALUES ($1, $2, $3, $4, $5, 'draft', FALSE, $6::jsonb, $7)
            RETURNING id
        `, workspaceID, templateKey, req.Name, req.Description, nextVersion, string(stagesJSON), parseUUID(userID)).Scan(&newID); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to create draft version")
			return
		}
		writeJSON(w, http.StatusOK, FlowTemplateResponse{
			ID:          uuidToString(newID),
			TemplateKey: templateKey,
			Name:        req.Name,
			Description: req.Description,
			Version:     nextVersion,
			Status:      "draft",
			IsDefault:   false,
			Stages:      req.Stages,
		})
		return
	}

	if _, err := h.DB.Exec(r.Context(), `
        UPDATE aidlc_flow_template
        SET name = $2, description = $3, stages = $4::jsonb, updated_at = NOW()
        WHERE id = $1
    `, flowID, req.Name, req.Description, string(stagesJSON)); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to update flow")
		return
	}
	writeJSON(w, http.StatusOK, FlowTemplateResponse{
		ID:          uuidToString(currentID),
		TemplateKey: templateKey,
		Name:        req.Name,
		Description: req.Description,
		Version:     version,
		Status:      status,
		IsDefault:   false,
		Stages:      req.Stages,
	})
}

func (h *Handler) PublishFlowTemplate(w http.ResponseWriter, r *http.Request) {
	flowID := parseUUID(chi.URLParam(r, "id"))
	workspaceID := parseUUID(resolveWorkspaceID(r))
	var req PublishFlowTemplateRequest
	_ = json.NewDecoder(r.Body).Decode(&req)

	tx, err := h.TxStarter.Begin(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to publish flow")
		return
	}
	defer tx.Rollback(r.Context())

	var id pgtype.UUID
	var templateKey, name, description string
	var version int32
	var stagesRaw []byte
	err = tx.QueryRow(r.Context(), `
        SELECT id, template_key, name, description, version, stages
        FROM aidlc_flow_template
        WHERE id = $1 AND workspace_id = $2
    `, flowID, workspaceID).Scan(&id, &templateKey, &name, &description, &version, &stagesRaw)
	if err != nil {
		writeError(w, http.StatusNotFound, "flow not found")
		return
	}

	if _, err := tx.Exec(r.Context(), `
        UPDATE aidlc_flow_template
        SET status = CASE WHEN id = $2 THEN 'published' ELSE CASE WHEN status = 'published' AND template_key = $3 THEN 'archived' ELSE status END END,
            updated_at = NOW()
        WHERE workspace_id = $1
    `, workspaceID, flowID, templateKey); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to update flow statuses")
		return
	}

	if req.MakeDefault {
		if _, err := tx.Exec(r.Context(), `UPDATE aidlc_flow_template SET is_default = CASE WHEN id = $2 THEN TRUE ELSE FALSE END, updated_at = NOW() WHERE workspace_id = $1`, workspaceID, flowID); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to update default flow")
			return
		}
	}

	if err := tx.Commit(r.Context()); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to commit flow publish")
		return
	}

	var stages []string
	_ = json.Unmarshal(stagesRaw, &stages)
	writeJSON(w, http.StatusOK, FlowTemplateResponse{
		ID:          uuidToString(id),
		TemplateKey: templateKey,
		Name:        name,
		Description: description,
		Version:     version,
		Status:      "published",
		IsDefault:   req.MakeDefault,
		Stages:      stages,
	})
}

func timestampPtr(t pgtype.Timestamptz) *string {
	if !t.Valid {
		return nil
	}
	value := timestampToString(t)
	return &value
}

func itoa32(v int32) string {
	return fmt.Sprintf("%d", v)
}
