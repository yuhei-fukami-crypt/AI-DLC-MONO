CREATE TABLE aidlc_program (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
    issue_id UUID NOT NULL UNIQUE REFERENCES issue(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    request_text TEXT NOT NULL,
    repository TEXT NOT NULL DEFAULT '',
    execution_mode TEXT NOT NULL DEFAULT 'aidlc_approval',
    approver_user_id UUID REFERENCES "user"(id) ON DELETE SET NULL,
    flow_template TEXT NOT NULL DEFAULT 'standard-aidlc',
    status TEXT NOT NULL DEFAULT 'research',
    current_phase TEXT NOT NULL DEFAULT 'research',
    created_by_user_id UUID NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_aidlc_program_workspace_created_at ON aidlc_program(workspace_id, created_at DESC);
CREATE INDEX idx_aidlc_program_workspace_status ON aidlc_program(workspace_id, status);

CREATE TABLE aidlc_program_artifact (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    program_id UUID NOT NULL REFERENCES aidlc_program(id) ON DELETE CASCADE,
    artifact_type TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued',
    content_md TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(program_id, artifact_type)
);

CREATE INDEX idx_aidlc_program_artifact_program_sort ON aidlc_program_artifact(program_id, sort_order, created_at);
