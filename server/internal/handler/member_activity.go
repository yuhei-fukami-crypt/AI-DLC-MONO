package handler

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgtype"
)

type ArtifactDetailResponse struct {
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

type MemberActivityEntryResponse struct {
	ID              string  `json:"id"`
	Type            string  `json:"type"`
	IssueID         string  `json:"issue_id"`
	IssueIdentifier string  `json:"issue_identifier"`
	IssueTitle      string  `json:"issue_title"`
	Action          *string `json:"action,omitempty"`
	Content         *string `json:"content,omitempty"`
	CreatedAt       string  `json:"created_at"`
}

func (h *Handler) GetArtifact(w http.ResponseWriter, r *http.Request) {
	artifactID := chi.URLParam(r, "id")
	workspaceID := resolveWorkspaceID(r)
	wsUUID := parseUUID(workspaceID)
	prefix := h.getIssuePrefix(r.Context(), wsUUID)

	var id, programID, issueID pgtype.UUID
	var issueNumber int32
	var programTitle, currentPhase, artifactType, title, status, contentMD string
	var sortOrder int32
	var updatedAt pgtype.Timestamptz

	err := h.DB.QueryRow(r.Context(), `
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
        WHERE a.id = $1 AND p.workspace_id = $2
    `, parseUUID(artifactID), wsUUID).Scan(&id, &programID, &issueID, &issueNumber, &programTitle, &currentPhase, &artifactType, &title, &status, &contentMD, &sortOrder, &updatedAt)
	if err != nil {
		writeError(w, http.StatusNotFound, "artifact not found")
		return
	}

	writeJSON(w, http.StatusOK, ArtifactDetailResponse{
		ID:              uuidToString(id),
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

func (h *Handler) ListMemberActivity(w http.ResponseWriter, r *http.Request) {
	memberID := chi.URLParam(r, "id")
	workspaceID := resolveWorkspaceID(r)
	wsUUID := parseUUID(workspaceID)
	prefix := h.getIssuePrefix(r.Context(), wsUUID)

	rows, err := h.DB.Query(r.Context(), `
        SELECT
            x.entry_id,
            x.entry_type,
            x.issue_id,
            x.issue_number,
            x.issue_title,
            x.action,
            x.content,
            x.created_at
        FROM (
            SELECT
                a.id AS entry_id,
                'activity' AS entry_type,
                i.id AS issue_id,
                i.number AS issue_number,
                i.title AS issue_title,
                a.action AS action,
                NULL::text AS content,
                a.created_at AS created_at
            FROM activity_log a
            JOIN issue i ON i.id = a.issue_id
            WHERE a.workspace_id = $1 AND a.actor_type = 'member' AND a.actor_id = $2

            UNION ALL

            SELECT
                c.id AS entry_id,
                'comment' AS entry_type,
                i.id AS issue_id,
                i.number AS issue_number,
                i.title AS issue_title,
                NULL::text AS action,
                c.content AS content,
                c.created_at AS created_at
            FROM comment c
            JOIN issue i ON i.id = c.issue_id
            WHERE i.workspace_id = $1 AND c.author_type = 'member' AND c.author_id = $2
        ) x
        ORDER BY x.created_at DESC
        LIMIT 50
    `, wsUUID, parseUUID(memberID))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list member activity")
		return
	}
	defer rows.Close()

	resp := make([]MemberActivityEntryResponse, 0)
	for rows.Next() {
		var entryID, issueID pgtype.UUID
		var entryType, issueTitle string
		var issueNumber int32
		var action, content pgtype.Text
		var createdAt pgtype.Timestamptz
		if err := rows.Scan(&entryID, &entryType, &issueID, &issueNumber, &issueTitle, &action, &content, &createdAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to decode member activity")
			return
		}
		resp = append(resp, MemberActivityEntryResponse{
			ID:              uuidToString(entryID),
			Type:            entryType,
			IssueID:         uuidToString(issueID),
			IssueIdentifier: prefix + "-" + itoa32(issueNumber),
			IssueTitle:      issueTitle,
			Action:          textToPtr(action),
			Content:         textToPtr(content),
			CreatedAt:       timestampToString(createdAt),
		})
	}

	writeJSON(w, http.StatusOK, resp)
}
