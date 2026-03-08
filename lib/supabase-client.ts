import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseKey);

export type Database = {
  public: {
    Tables: {
      workspaces: {
        Row: {
          id: string;
          name: string;
          slug: string;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
      };
      workspace_members: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          role: 'owner' | 'editor' | 'viewer';
          created_at: string;
        };
      };
      spreadsheets: {
        Row: {
          id: string;
          workspace_id: string;
          name: string;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
      };
      rows: {
        Row: {
          id: string;
          spreadsheet_id: string;
          row_index: number;
          created_at: string;
        };
      };
      cells: {
        Row: {
          id: string;
          row_id: string;
          spreadsheet_id: string;
          column_key: string;
          column_name: string | null;
          column_type: string;
          value: string | null;
          last_modified_by: string | null;
          last_modified_at: string;
        };
      };
      cell_history: {
        Row: {
          id: string;
          cell_id: string;
          previous_value: string | null;
          new_value: string | null;
          changed_by: string;
          changed_at: string;
        };
      };
      user_presence: {
        Row: {
          id: string;
          spreadsheet_id: string;
          user_id: string;
          cursor_row: number;
          cursor_col: number;
          last_seen: string;
        };
      };
    };
  };
};
