import { supabase } from './supabase-client';

export interface CellUpdate {
  cellId: string;
  rowId: string;
  columnKey: string;
  value: string | null;
  columnType: string;
  lastModifiedBy: string;
  lastModifiedAt: string;
}

export interface PresenceUpdate {
  userId: string;
  spreadsheetId: string;
  cursorRow: number;
  cursorCol: number;
  lastSeen: string;
}

export class RealtimeService {
  private spreadsheetId: string;
  private userId: string;

  constructor(spreadsheetId: string, userId: string) {
    this.spreadsheetId = spreadsheetId;
    this.userId = userId;
  }

  // Subscribe to cell changes
  subscribeToCellChanges(
    callback: (update: CellUpdate) => void,
    errorCallback?: (error: any) => void
  ) {
    const channel = supabase
      .channel(`spreadsheet:${this.spreadsheetId}:cells`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'cells',
          filter: `row_id=in.(select id from rows where spreadsheet_id='${this.spreadsheetId}')`,
        },
        (payload) => {
          if (payload.new) {
            const newRecord = payload.new as any;
            callback({
              cellId: newRecord.id,
              rowId: newRecord.row_id,
              columnKey: newRecord.column_key,
              value: newRecord.value,
              columnType: newRecord.column_type,
              lastModifiedBy: newRecord.last_modified_by,
              lastModifiedAt: newRecord.last_modified_at,
            });
          }
        }
      )
      .subscribe();

    return () => {
      setTimeout(() => supabase.removeChannel(channel), 100);
    };
  }

  // Subscribe to user presence
  subscribeToPresence(
    callback: (updates: PresenceUpdate[]) => void
  ) {
    const channel = supabase.channel(`presence:${this.spreadsheetId}`);

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const updates: PresenceUpdate[] = [];

        Object.values(state).forEach((userPresence: any) => {
          if (Array.isArray(userPresence)) {
            userPresence.forEach((presence: any) => {
              updates.push({
                userId: presence.user_id,
                spreadsheetId: this.spreadsheetId,
                cursorRow: presence.cursor_row,
                cursorCol: presence.cursor_col,
                lastSeen: presence.last_seen,
              });
            });
          }
        });

        callback(updates);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: this.userId,
            cursor_row: 0,
            cursor_col: 0,
            last_seen: new Date().toISOString(),
          });
        }
      });

    return () => {
      setTimeout(() => supabase.removeChannel(channel), 100);
    };
  }

  // Update cell and broadcast change
  async updateCell(
    cellId: string,
    value: string | null
  ) {
    const { error } = await supabase
      .from('cells')
      .update({
        value,
        last_modified_by: this.userId,
        last_modified_at: new Date().toISOString(),
      })
      .eq('id', cellId);

    if (error) throw error;

    // Record history
    await supabase.from('cell_history').insert({
      cell_id: cellId,
      spreadsheet_id: this.spreadsheetId,
      old_value: null, // In real app, fetch previous value
      new_value: value,
      changed_by: this.userId,
      changed_at: new Date().toISOString(),
    });
  }

  // Upsert cell and broadcast change
  async upsertCell(
    rowId: string,
    spreadsheetId: string,
    columnKey: string,
    columnName: string,
    columnType: string,
    value: string | null = null
  ): Promise<string> {
    const { data: cellData, error } = await supabase
      .from('cells')
      .upsert({
        row_id: rowId,
        spreadsheet_id: spreadsheetId,
        column_key: columnKey,
        column_name: columnName,
        column_type: columnType,
        value: value,
        last_modified_by: this.userId,
        last_modified_at: new Date().toISOString(),
      }, { onConflict: 'row_id,column_key' })
      .select('id')
      .single();

    if (error) throw error;

    // Record history
    await supabase.from('cell_history').insert({
      cell_id: cellData.id,
      spreadsheet_id: spreadsheetId,
      old_value: null,
      new_value: value,
      changed_by: this.userId,
      changed_at: new Date().toISOString(),
    });

    return cellData.id;
  }

  // Update cursor position
  async updateCursorPosition(row: number, col: number) {
    const channel = supabase.channel(`presence:${this.spreadsheetId}`);
    await channel.track({
      user_id: this.userId,
      cursor_row: row,
      cursor_col: col,
      last_seen: new Date().toISOString(),
    });
  }

  // Create new row
  async createRow(spreadsheetId: string): Promise<string> {
    const { data, error } = await supabase
      .from('rows')
      .insert({
        spreadsheet_id: spreadsheetId,
        row_index: 0, // Will be ordered by creation
        created_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (error) throw error;
    return data.id;
  }

  // Create cell for row
  async createCell(
    rowId: string,
    spreadsheetId: string,
    columnKey: string,
    columnName: string,
    columnType: string,
    value: string | null = null
  ): Promise<string> {
    const { data, error } = await supabase
      .from('cells')
      .insert({
        row_id: rowId,
        spreadsheet_id: spreadsheetId,
        column_key: columnKey,
        column_name: columnName,
        column_type: columnType,
        value: value,
        last_modified_by: this.userId,
        last_modified_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (error) throw error;
    return data.id;
  }
}
