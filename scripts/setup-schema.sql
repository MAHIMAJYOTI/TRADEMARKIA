-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Workspaces table
CREATE TABLE IF NOT EXISTS workspaces (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Workspace members with roles
CREATE TABLE IF NOT EXISTS workspace_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'editor', 'viewer')),
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(workspace_id, user_id)
);

-- Spreadsheets
CREATE TABLE IF NOT EXISTS spreadsheets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Rows in spreadsheets
CREATE TABLE IF NOT EXISTS rows (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  spreadsheet_id UUID NOT NULL REFERENCES spreadsheets(id) ON DELETE CASCADE,
  row_index INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(spreadsheet_id, row_index)
);

-- Cell data with column definitions
CREATE TABLE IF NOT EXISTS cells (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  row_id UUID NOT NULL REFERENCES rows(id) ON DELETE CASCADE,
  spreadsheet_id UUID NOT NULL REFERENCES spreadsheets(id) ON DELETE CASCADE,
  column_key TEXT NOT NULL,
  column_name TEXT,
  column_type TEXT DEFAULT 'text' CHECK (column_type IN ('text', 'status', 'priority', 'assignee', 'date')),
  value TEXT,
  last_modified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  last_modified_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(row_id, column_key)
);

-- Cell history for undo/redo and audit trail
CREATE TABLE IF NOT EXISTS cell_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cell_id UUID NOT NULL REFERENCES cells(id) ON DELETE CASCADE,
  spreadsheet_id UUID NOT NULL REFERENCES spreadsheets(id) ON DELETE CASCADE,
  old_value TEXT,
  new_value TEXT,
  changed_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- User presence for real-time collaboration
CREATE TABLE IF NOT EXISTS user_presence (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  spreadsheet_id UUID NOT NULL REFERENCES spreadsheets(id) ON DELETE CASCADE,
  cursor_row INTEGER,
  cursor_column TEXT,
  last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_workspace_members_user_id ON workspace_members(user_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_workspace_id ON workspace_members(workspace_id);
CREATE INDEX IF NOT EXISTS idx_spreadsheets_workspace_id ON spreadsheets(workspace_id);
CREATE INDEX IF NOT EXISTS idx_rows_spreadsheet_id ON rows(spreadsheet_id);
CREATE INDEX IF NOT EXISTS idx_cells_row_id ON cells(row_id);
CREATE INDEX IF NOT EXISTS idx_cells_spreadsheet_id ON cells(spreadsheet_id);
CREATE INDEX IF NOT EXISTS idx_cell_history_cell_id ON cell_history(cell_id);
CREATE INDEX IF NOT EXISTS idx_cell_history_spreadsheet_id ON cell_history(spreadsheet_id);
CREATE INDEX IF NOT EXISTS idx_user_presence_spreadsheet_id ON user_presence(spreadsheet_id);

-- Enable RLS
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE spreadsheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE cells ENABLE ROW LEVEL SECURITY;
ALTER TABLE cell_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_presence ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- WORKSPACES policies
-- ============================================================
DROP POLICY IF EXISTS "Users can view workspaces they belong to" ON workspaces;
CREATE POLICY "Users can view workspaces they belong to" ON workspaces
  FOR SELECT USING (
    created_by = auth.uid() OR
    id IN (SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Users can create workspaces" ON workspaces;
CREATE POLICY "Users can create workspaces" ON workspaces
  FOR INSERT WITH CHECK (created_by = auth.uid());

DROP POLICY IF EXISTS "Workspace owners can update" ON workspaces;
CREATE POLICY "Workspace owners can update" ON workspaces
  FOR UPDATE USING (created_by = auth.uid());

-- ============================================================
-- WORKSPACE_MEMBERS policies (NO self-referencing queries)
-- ============================================================
DO $$
DECLARE pol RECORD;
BEGIN
  FOR pol IN SELECT policyname FROM pg_policies WHERE tablename = 'workspace_members'
  LOOP
    EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(pol.policyname) || ' ON workspace_members';
  END LOOP;
END $$;

-- SELECT: each user sees only their own rows — no subquery into workspace_members
CREATE POLICY "select_own_membership" ON workspace_members
  FOR SELECT USING (user_id = auth.uid());

-- INSERT: can only add yourself, and only to workspaces you created
CREATE POLICY "insert_own_membership" ON workspace_members
  FOR INSERT WITH CHECK (
    user_id = auth.uid() AND
    workspace_id IN (SELECT id FROM workspaces WHERE created_by = auth.uid())
  );

-- UPDATE: only workspace creator can update members
CREATE POLICY "update_as_owner" ON workspace_members
  FOR UPDATE USING (
    workspace_id IN (SELECT id FROM workspaces WHERE created_by = auth.uid())
  );

-- DELETE: only workspace creator can delete members
CREATE POLICY "delete_as_owner" ON workspace_members
  FOR DELETE USING (
    workspace_id IN (SELECT id FROM workspaces WHERE created_by = auth.uid())
  );

-- ============================================================
-- SPREADSHEETS policies
-- ============================================================
DROP POLICY IF EXISTS "Users can view spreadsheets in their workspaces" ON spreadsheets;
CREATE POLICY "Users can view spreadsheets in their workspaces" ON spreadsheets
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM workspace_members
      WHERE workspace_members.workspace_id = spreadsheets.workspace_id
      AND workspace_members.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Editors and owners can create spreadsheets" ON spreadsheets;
CREATE POLICY "Editors and owners can create spreadsheets" ON spreadsheets
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM workspace_members
      WHERE workspace_members.workspace_id = spreadsheets.workspace_id
      AND workspace_members.user_id = auth.uid()
      AND workspace_members.role IN ('owner', 'editor')
    )
  );

DROP POLICY IF EXISTS "Editors and owners can update spreadsheets" ON spreadsheets;
CREATE POLICY "Editors and owners can update spreadsheets" ON spreadsheets
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM workspace_members
      WHERE workspace_members.workspace_id = spreadsheets.workspace_id
      AND workspace_members.user_id = auth.uid()
      AND workspace_members.role IN ('owner', 'editor')
    )
  );

-- ============================================================
-- ROWS policies
-- ============================================================
DROP POLICY IF EXISTS "Users can view rows in accessible spreadsheets" ON rows;
CREATE POLICY "Users can view rows in accessible spreadsheets" ON rows
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM spreadsheets
      WHERE spreadsheets.id = rows.spreadsheet_id
      AND EXISTS (
        SELECT 1 FROM workspace_members
        WHERE workspace_members.workspace_id = spreadsheets.workspace_id
        AND workspace_members.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Editors and owners can create rows" ON rows;
CREATE POLICY "Editors and owners can create rows" ON rows
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM spreadsheets
      WHERE spreadsheets.id = rows.spreadsheet_id
      AND EXISTS (
        SELECT 1 FROM workspace_members
        WHERE workspace_members.workspace_id = spreadsheets.workspace_id
        AND workspace_members.user_id = auth.uid()
        AND workspace_members.role IN ('owner', 'editor')
      )
    )
  );

DROP POLICY IF EXISTS "Editors and owners can update rows" ON rows;
CREATE POLICY "Editors and owners can update rows" ON rows
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM spreadsheets
      WHERE spreadsheets.id = rows.spreadsheet_id
      AND EXISTS (
        SELECT 1 FROM workspace_members
        WHERE workspace_members.workspace_id = spreadsheets.workspace_id
        AND workspace_members.user_id = auth.uid()
        AND workspace_members.role IN ('owner', 'editor')
      )
    )
  );

-- ============================================================
-- CELLS policies
-- ============================================================
DROP POLICY IF EXISTS "Users can view cells in accessible spreadsheets" ON cells;
CREATE POLICY "Users can view cells in accessible spreadsheets" ON cells
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM spreadsheets
      WHERE spreadsheets.id = cells.spreadsheet_id
      AND EXISTS (
        SELECT 1 FROM workspace_members
        WHERE workspace_members.workspace_id = spreadsheets.workspace_id
        AND workspace_members.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Editors and owners can create cells" ON cells;
CREATE POLICY "Editors and owners can create cells" ON cells
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM spreadsheets
      WHERE spreadsheets.id = cells.spreadsheet_id
      AND EXISTS (
        SELECT 1 FROM workspace_members
        WHERE workspace_members.workspace_id = spreadsheets.workspace_id
        AND workspace_members.user_id = auth.uid()
        AND workspace_members.role IN ('owner', 'editor')
      )
    )
  );

DROP POLICY IF EXISTS "Editors and owners can update cells" ON cells;
CREATE POLICY "Editors and owners can update cells" ON cells
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM spreadsheets
      WHERE spreadsheets.id = cells.spreadsheet_id
      AND EXISTS (
        SELECT 1 FROM workspace_members
        WHERE workspace_members.workspace_id = spreadsheets.workspace_id
        AND workspace_members.user_id = auth.uid()
        AND workspace_members.role IN ('owner', 'editor')
      )
    )
  );

-- ============================================================
-- CELL_HISTORY policies
-- ============================================================
DROP POLICY IF EXISTS "Users can view cell history in accessible spreadsheets" ON cell_history;
CREATE POLICY "Users can view cell history in accessible spreadsheets" ON cell_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM spreadsheets
      WHERE spreadsheets.id = cell_history.spreadsheet_id
      AND EXISTS (
        SELECT 1 FROM workspace_members
        WHERE workspace_members.workspace_id = spreadsheets.workspace_id
        AND workspace_members.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Editors and owners can insert cell history" ON cell_history;
CREATE POLICY "Editors and owners can insert cell history" ON cell_history
  FOR INSERT WITH CHECK (
    changed_by = auth.uid() AND
    EXISTS (
      SELECT 1 FROM spreadsheets
      WHERE spreadsheets.id = cell_history.spreadsheet_id
      AND EXISTS (
        SELECT 1 FROM workspace_members
        WHERE workspace_members.workspace_id = spreadsheets.workspace_id
        AND workspace_members.user_id = auth.uid()
        AND workspace_members.role IN ('owner', 'editor')
      )
    )
  );

-- ============================================================
-- USER_PRESENCE policies
-- ============================================================
DROP POLICY IF EXISTS "Users can view presence in accessible spreadsheets" ON user_presence;
CREATE POLICY "Users can view presence in accessible spreadsheets" ON user_presence
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM spreadsheets
      WHERE spreadsheets.id = user_presence.spreadsheet_id
      AND EXISTS (
        SELECT 1 FROM workspace_members
        WHERE workspace_members.workspace_id = spreadsheets.workspace_id
        AND workspace_members.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Users can manage their own presence" ON user_presence;
CREATE POLICY "Users can manage their own presence" ON user_presence
  FOR ALL USING (user_id = auth.uid());