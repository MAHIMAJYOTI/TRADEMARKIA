'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase-client';
import { Button } from '@/components/ui/button';
import { Clock, ChevronDown } from 'lucide-react';

interface HistoryEntry {
  id: string;
  cell_id: string;
  previous_value: string | null;
  new_value: string | null;
  changed_by: string;
  changed_at: string;
}

interface HistoryPanelProps {
  spreadsheetId: string;
  limit?: number;
}

export function HistoryPanel({ spreadsheetId, limit = 20 }: HistoryPanelProps) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    loadHistory();
  }, [spreadsheetId]);

  const loadHistory = async () => {
    try {
      // Get all cell IDs for this spreadsheet
      const { data: rowsData } = await supabase
        .from('rows')
        .select('id')
        .eq('spreadsheet_id', spreadsheetId);

      if (!rowsData || rowsData.length === 0) {
        setLoading(false);
        return;
      }

      const rowIds = rowsData.map((r) => r.id);

      // Get cells for these rows
      const { data: cellsData } = await supabase
        .from('cells')
        .select('id')
        .in('row_id', rowIds);

      if (!cellsData || cellsData.length === 0) {
        setLoading(false);
        return;
      }

      const cellIds = cellsData.map((c) => c.id);

      // Get history for these cells
      const { data: historyData } = await supabase
        .from('cell_history')
        .select('*')
        .in('cell_id', cellIds)
        .order('changed_at', { ascending: false })
        .limit(limit);

      setHistory(historyData || []);
    } catch (error) {
      console.error('Error loading history:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 text-center text-muted-foreground text-sm">
        Loading history...
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground text-sm">
        No changes yet
      </div>
    );
  }

  return (
    <div className="border border-border rounded-lg bg-card overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-4 hover:bg-muted transition-colors"
      >
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-semibold text-foreground">Recent Changes</h3>
          <span className="text-xs text-muted-foreground ml-2">({history.length})</span>
        </div>
        <ChevronDown
          className="w-4 h-4 text-muted-foreground transition-transform"
          style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
        />
      </button>

      {expanded && (
        <div className="border-t border-border divide-y divide-border max-h-96 overflow-y-auto">
          {history.map((entry) => (
            <div key={entry.id} className="p-4 text-sm">
              <div className="flex items-baseline gap-2 mb-2">
                <span className="font-mono text-xs text-accent">
                  {entry.new_value || '(empty)'}
                </span>
                {entry.previous_value && (
                  <span className="text-xs text-muted-foreground">
                    ← {entry.previous_value}
                  </span>
                )}
              </div>
              <div className="text-xs text-muted-foreground flex items-center justify-between">
                <span>{formatTime(entry.changed_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {history.length >= limit && (
        <div className="border-t border-border p-3 text-center">
          <Button
            onClick={loadHistory}
            variant="ghost"
            size="sm"
            className="text-xs text-accent hover:text-accent-foreground"
          >
            Load More
          </Button>
        </div>
      )}
    </div>
  );
}

function formatTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}
