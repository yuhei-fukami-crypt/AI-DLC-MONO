import type { Issue, IssueStatus, IssuePriority, IssueAssigneeType, IssueMode } from "./issue";
import type { MemberRole } from "./workspace";

// Issue API
export interface CreateIssueRequest {
  title: string;
  description?: string;
  status?: IssueStatus;
  priority?: IssuePriority;
  assignee_type?: IssueAssigneeType;
  assignee_id?: string;
  parent_issue_id?: string;
  project_id?: string;
  due_date?: string;
  attachment_ids?: string[];
  issue_mode?: IssueMode;
  aidlc_request?: string;
  aidlc_repository?: string;
  aidlc_approver_id?: string;
  aidlc_flow_template?: string;
}

export interface UpdateIssueRequest {
  title?: string;
  description?: string;
  status?: IssueStatus;
  priority?: IssuePriority;
  assignee_type?: IssueAssigneeType | null;
  assignee_id?: string | null;
  position?: number;
  due_date?: string | null;
  parent_issue_id?: string | null;
  project_id?: string | null;
}

export interface ListIssuesParams {
  limit?: number;
  offset?: number;
  workspace_id?: string;
  status?: IssueStatus;
  priority?: IssuePriority;
  assignee_id?: string;
  open_only?: boolean;
}

export interface ListIssuesResponse {
  issues: Issue[];
  total: number;
  /** True total of done issues in the workspace (for load-more pagination). Not returned by backend API — set by the frontend query function. */
  doneTotal?: number;
}

export interface SearchIssueResult extends Issue {
  match_source: "title" | "description" | "comment";
  matched_snippet?: string;
}

export interface SearchIssuesResponse {
  issues: SearchIssueResult[];
  total: number;
}

export interface UpdateMeRequest {
  name?: string;
  avatar_url?: string;
}

export interface CreateMemberRequest {
  email: string;
  role?: MemberRole;
}

export interface UpdateMemberRequest {
  role: MemberRole;
}

// Personal Access Tokens
export interface PersonalAccessToken {
  id: string;
  name: string;
  token_prefix: string;
  expires_at: string | null;
  last_used_at: string | null;
  created_at: string;
}

export interface CreatePersonalAccessTokenRequest {
  name: string;
  expires_in_days?: number;
}

export interface CreatePersonalAccessTokenResponse extends PersonalAccessToken {
  token: string;
}

// Pagination
export interface PaginationParams {
  limit?: number;
  offset?: number;
}

export interface AidlcProgram {
  id: string;
  workspace_id: string;
  issue_id: string;
  issue_identifier: string;
  title: string;
  request_text: string;
  repository: string;
  execution_mode: IssueMode | string;
  approver_user_id: string | null;
  approver_name: string | null;
  flow_template: string;
  status: string;
  current_phase: string;
  artifact_count: number;
  completed_artifact_count: number;
  created_at: string;
  updated_at: string;
}

export interface AidlcProgramArtifact {
  id: string;
  program_id: string;
  artifact_type: string;
  title: string;
  status: string;
  content_md: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface AidlcWorkspaceArtifact {
  id: string;
  program_id: string;
  issue_id: string;
  issue_identifier: string;
  program_title: string;
  current_phase: string;
  artifact_type: string;
  title: string;
  status: string;
  content_md: string;
  sort_order: number;
  updated_at: string;
}

export interface AidlcProgramApproval {
  id: string;
  program_id: string;
  issue_id: string;
  issue_identifier: string;
  program_title: string;
  approval_type: string;
  title: string;
  status: string;
  gate_order: number;
  current_phase: string;
  approver_user_id: string | null;
  approver_name: string | null;
  requested_at: string | null;
  responded_at: string | null;
}

export interface AidlcFlowTemplate {
  id: string;
  template_key: string;
  name: string;
  description: string;
  version: number;
  status: string;
  is_default: boolean;
  stages: string[];
}

export interface CreateAidlcFlowRequest {
  template_key?: string;
  name: string;
  description: string;
  stages: string[];
  is_default?: boolean;
}

export interface UpdateAidlcFlowRequest {
  name: string;
  description: string;
  stages: string[];
}

export interface PublishAidlcFlowRequest {
  make_default?: boolean;
}

export interface MemberActivityEntry {
  id: string;
  type: string;
  issue_id: string;
  issue_identifier: string;
  issue_title: string;
  action?: string | null;
  content?: string | null;
  created_at: string;
}
