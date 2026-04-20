CREATE TABLE IF NOT EXISTS aidlc_program_approval (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    program_id UUID NOT NULL REFERENCES aidlc_program(id) ON DELETE CASCADE,
    approval_type TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued',
    gate_order INTEGER NOT NULL,
    assigned_user_id UUID REFERENCES "user"(id) ON DELETE SET NULL,
    requested_at TIMESTAMPTZ,
    responded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_aidlc_program_approval_program_id ON aidlc_program_approval(program_id);
CREATE INDEX IF NOT EXISTS idx_aidlc_program_approval_status ON aidlc_program_approval(status);
CREATE INDEX IF NOT EXISTS idx_aidlc_program_approval_assigned_user_id ON aidlc_program_approval(assigned_user_id);
