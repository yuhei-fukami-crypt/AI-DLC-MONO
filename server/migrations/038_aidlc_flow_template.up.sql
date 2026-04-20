CREATE TABLE aidlc_flow_template (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
    template_key TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    version INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'draft',
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    stages JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_by_user_id UUID REFERENCES "user"(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(workspace_id, template_key, version)
);

CREATE INDEX idx_aidlc_flow_template_workspace ON aidlc_flow_template(workspace_id, template_key);
CREATE INDEX idx_aidlc_flow_template_default ON aidlc_flow_template(workspace_id, is_default);
