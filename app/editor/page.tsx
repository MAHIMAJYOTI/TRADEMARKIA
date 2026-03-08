'use client';

import { useEffect, useState, useRef, Suspense } from 'react';
import { useAuth } from '@/components/auth-provider';
import { supabase } from '@/lib/supabase-client';
import { RealtimeService } from '@/lib/realtime-service';
import { SpreadsheetGrid, type GridRow, type GridCell } from '@/components/spreadsheet-grid';
import { HistoryPanel } from '@/components/history-panel';
import { WorkspaceHeader } from '@/components/workspace-header';
import { Button } from '@/components/ui/button';
import { Download, Share2, Clock, FileJson, FileText, Grid, Bold, Italic, Underline, Strikethrough } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { exportToCSV, exportToJSON, exportToMarkdown, getExportFilename } from '@/lib/export-utils';
import { useRouter, useSearchParams } from 'next/navigation';


function EditorContent() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const spreadsheetId = searchParams.get('id');

  const [rows, setRows] = useState<GridRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [presence, setPresence] = useState<any[]>([]);
  const [realtimeService, setRealtimeService] = useState<RealtimeService | null>(null);
  const [activeCell, setActiveCell] = useState<{ id: string, row: number, col: number, content: string | null } | null>(null);
  const [columns, setColumns] = useState<{ name: string, type: string }[]>([
    { name: 'Task', type: 'text' },
    { name: 'Status', type: 'status' },
    { name: 'Priority', type: 'priority' },
    { name: 'Assignee', type: 'assignee' },
    { name: 'Due Date', type: 'date' }
  ]);
  const pendingSavesRef = useRef<Record<string, { cellId: string, rowId: string, columnIndex: number, content: string | null }>>({});

  // Load spreadsheet data
  useEffect(() => {
    if (!user || !spreadsheetId) {
      if (!user) router.push('/auth/login');
      return;
    }

    loadSpreadsheetData();
  }, [user, spreadsheetId, router]);

  // Setup real-time subscriptions
  useEffect(() => {
    if (!user || !spreadsheetId) return;

    const service = new RealtimeService(spreadsheetId, user.id);
    setRealtimeService(service);

    let unsubscribeCell: (() => void) | null = null;
    let unsubscribePresence: (() => void) | null = null;

    let isMounted = true;

    // Wait a bit for initial data to load
    const setupSubscriptions = setTimeout(() => {
      unsubscribeCell = service.subscribeToCellChanges((update) => {
        // Update local state with new cell content - ignore own updates
        if (isMounted && update.lastModifiedBy !== user.id) {
          setRows((prev) =>
            prev.map((row) =>
              row.id === update.rowId
                ? {
                  ...row,
                  cells: row.cells.map((cell) =>
                    cell.id === update.cellId
                      ? { ...cell, content: update.value, cellType: update.columnType as GridCell['cellType'] }
                      : cell
                  ),
                }
                : row
            )
          );
        }
      });

      unsubscribePresence = service.subscribeToPresence((updates) => {
        if (isMounted) setPresence(updates);
      });
    }, 500);

    return () => {
      isMounted = false;
      clearTimeout(setupSubscriptions);
      setTimeout(() => {
        unsubscribeCell?.();
        unsubscribePresence?.();
      }, 100);
    };
  }, [user, spreadsheetId]);

  const loadSpreadsheetData = async () => {
    try {
      // Fetch rows
      const { data: rowsData, error: rowsError } = await supabase
        .from('rows')
        .select('*')
        .eq('spreadsheet_id', spreadsheetId)
        .order('created_at', { ascending: true });

      if (rowsError) throw rowsError;

      // Fetch all cells
      const { data: cellsData, error: cellsError } = await supabase
        .from('cells')
        .select('*')
        .in(
          'row_id',
          rowsData?.map((r: any) => r.id) || []
        );

      if (cellsError) throw cellsError;

      // Extract unique columns from cells
      const uniqueCols = new Map<string, { name: string, type: string }>();
      cellsData?.forEach((c: any) => {
        if (!uniqueCols.has(c.column_key)) {
          uniqueCols.set(c.column_key, { name: c.column_name || c.column_key, type: c.column_type });
        }
      });

      let fetchedCols = Array.from(uniqueCols.values());
      if (fetchedCols.length > 0) {
        setColumns(fetchedCols);
      } else {
        fetchedCols = columns; // use initial state
      }

      // Organize data into grid
      const gridRows = rowsData?.map((row: any) => ({
        id: row.id,
        cells: fetchedCols.map((col, colIdx) => {
          const colKey = col.name.toLowerCase().replace(/\s+/g, '_');
          const cell = cellsData?.find(
            (c: any) => c.row_id === row.id && c.column_key === colKey
          );
          return (
            {
              id: cell ? cell.id : `${row.id}-${colIdx}-new`,
              rowId: row.id,
              columnIndex: colIdx,
              content: cell ? cell.value : null,
              cellType: cell ? cell.column_type : col.type,
            }
          );
        }),
      })) || [];

      setRows(gridRows);
    } catch (error) {
      console.error('Error loading spreadsheet:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!realtimeService || !spreadsheetId) return;

    // Save pending cell changes every 5 seconds
    const interval = setInterval(() => {
      const saves = Object.values(pendingSavesRef.current);
      if (saves.length === 0) return;

      pendingSavesRef.current = {};

      saves.forEach(async (save) => {
        try {
          const colState = columns[save.columnIndex] || { name: `Column ${save.columnIndex}`, type: 'text' };
          const colName = colState.name;
          const colKey = colName.toLowerCase().replace(/\s+/g, '_');
          await realtimeService.upsertCell(
            save.rowId,
            spreadsheetId,
            colKey,
            colName,
            colState.type,
            save.content
          );
        } catch (error) {
          console.error('Error auto-saving cell batch:', error);
        }
      });
    }, 5000);

    return () => clearInterval(interval);
  }, [realtimeService, spreadsheetId]);

  const handleCellChange = (
    cellId: string,
    rowId: string,
    columnIndex: number,
    content: string | null
  ) => {
    if (!realtimeService) return;

    // 1. Optimistic Update Local State so UI responds instantly
    setRows((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
            ...row,
            cells: row.cells.map((cell) =>
              cell.id === cellId || (cellId.includes('-new') && cell.columnIndex === columnIndex)
                ? { ...cell, content }
                : cell
            ),
          }
          : row
      )
    );

    // 2. Queue for 5-second automatic save (deduplicated by rowId+columnIndex key)
    const saveKey = `${rowId}-${columnIndex}`;
    pendingSavesRef.current[saveKey] = { cellId, rowId, columnIndex, content };

    // Update activeCell if this is the currently focused cell
    setActiveCell((prev) =>
      prev && prev.id === cellId ? { ...prev, content } : prev
    );
  };

  const handleCellActive = (cellId: string, rowIdx: number, colIdx: number, content: string | null) => {
    setActiveCell({ id: cellId, row: rowIdx, col: colIdx, content });
  };

  const handleAddRow = async () => {
    if (!realtimeService || !spreadsheetId) return;

    try {
      // Step 1: get the current max row_index for this spreadsheet
      const { data: existingRows, error: fetchError } = await supabase
        .from('rows')
        .select('row_index')
        .eq('spreadsheet_id', spreadsheetId)
        .order('row_index', { ascending: false })
        .limit(1);

      if (fetchError) {
        console.error('Error fetching rows:', fetchError);
        return;
      }

      const nextIndex = existingRows && existingRows.length > 0
        ? existingRows[0].row_index + 1
        : 0;

      // Step 2: insert with the correct next index, ignoring duplicates as a safety net
      const { data, error } = await supabase
        .from('rows')
        .upsert(
          { spreadsheet_id: spreadsheetId, row_index: nextIndex },
          { onConflict: 'spreadsheet_id,row_index', ignoreDuplicates: true }
        )
        .select('id')
        .single();

      if (error) {
        console.error('Error adding row:', error);
        return;
      }

      const newRowId = data.id;

      // Create cells for new row
      for (let i = 0; i < columns.length; i++) {
        const colState = columns[i];
        const colName = colState.name;
        const colKey = colName.toLowerCase().replace(/\s+/g, '_');
        await realtimeService.createCell(newRowId, spreadsheetId!, colKey, colName, colState.type);
      }

      // Reload data
      loadSpreadsheetData();
    } catch (error) {
      console.error('Error adding row:', error);
    }
  };

  const handleDeleteRow = async (rowId: string) => {
    try {
      await supabase.from('cells').delete().eq('row_id', rowId);
      await supabase.from('rows').delete().eq('id', rowId);
      setRows((prev) => prev.filter((r) => r.id !== rowId));
    } catch (error) {
      console.error('Error deleting row:', error);
    }
  };

  const handleExport = (format: 'csv' | 'json' | 'md') => {
    const filename = getExportFilename(format);
    const colNames = columns.map(c => c.name);
    switch (format) {
      case 'csv':
        exportToCSV(rows, colNames, filename);
        break;
      case 'json':
        exportToJSON(rows, colNames, filename);
        break;
      case 'md':
        exportToMarkdown(rows, colNames, filename);
        break;
    }
  };

  const handleAddColumn = async () => {
    if (!realtimeService || !spreadsheetId) return;

    const newColIndex = columns.length + 1;
    const newColName = `Column ${newColIndex}`;
    const newColType = 'text';

    const newColumns = [...columns, { name: newColName, type: newColType }];
    setColumns(newColumns);

    try {
      const colKey = newColName.toLowerCase().replace(/\s+/g, '_');
      const promises = rows.map((row) =>
        realtimeService.createCell(row.id, spreadsheetId, colKey, newColName, newColType)
      );

      await Promise.all(promises);
      loadSpreadsheetData();
    } catch (error) {
      console.error('Error adding new column cells:', error);
    }
  };

  // Calculate grid stats
  const totalCells = rows.length * columns.length;
  const lastColChar = String.fromCharCode(65 + Math.max(0, columns.length - 1));
  const gridDimension = `A1:${lastColChar}${Math.max(1, rows.length)}`;

  let numericSum = 0;
  let numericCount = 0;

  rows.forEach(row => {
    row.cells.forEach(cell => {
      if (cell.content) {
        // Strip HTML
        const cleanContent = cell.content.replace(/<[^>]*>?/gm, '');
        // Trim and check if it's a valid number
        const val = cleanContent.trim();
        if (val !== '' && !isNaN(Number(val))) {
          numericSum += Number(val);
          numericCount++;
        }
      }
    });
  });

  const numericAvg = numericCount > 0 ? (numericSum / numericCount) : 0;
  const displaySum = numericSum % 1 !== 0 ? numericSum.toFixed(2) : numericSum;
  const displayAvg = numericAvg % 1 !== 0 ? numericAvg.toFixed(2) : numericAvg;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-border border-t-accent animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading spreadsheet...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen aurora-bg flex flex-col h-screen overflow-hidden">
      <div className="glass-panel z-20 m-2 rounded-xl overflow-hidden border">
        <WorkspaceHeader
          title="Project Roadmap"
          actions={
            <div className="flex items-center gap-4">
              {/* Presence avatars stacked matching prompt spec */}
              <div className="flex items-center -space-x-2 mr-2">
                <div className="w-7 h-7 rounded-full border-2 border-surface bg-accent text-white flex items-center justify-center text-[10px] font-mono shadow-sm transform translate-x-0 opacity-100 transition-all duration-300 ease-out z-10">
                  TS
                </div>
                <div className="w-7 h-7 rounded-full border-2 border-surface bg-accent-secondary text-white flex items-center justify-center text-[10px] font-mono shadow-sm transform translate-x-0 opacity-100 transition-all duration-300 ease-out z-0">
                  JD
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="font-mono text-xs rounded-none bg-surface border-border hover:bg-border/50 hover:text-foreground">
                    <Download className="w-3.5 h-3.5 mr-2" />
                    Export
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="rounded-none border-border font-mono text-xs shadow-sharp">
                  <DropdownMenuItem className="focus:bg-border/50 focus:text-foreground rounded-none cursor-pointer" onClick={() => handleExport('csv')}>
                    CSV
                  </DropdownMenuItem>
                  <DropdownMenuItem className="focus:bg-border/50 focus:text-foreground rounded-none cursor-pointer" onClick={() => handleExport('json')}>
                    <FileJson className="w-3.5 h-3.5 mr-2" />
                    JSON
                  </DropdownMenuItem>
                  <DropdownMenuItem className="focus:bg-border/50 focus:text-foreground rounded-none cursor-pointer" onClick={() => handleExport('md')}>
                    <FileText className="w-3.5 h-3.5 mr-2" />
                    Markdown
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                onClick={() => { }}
                variant="outline"
                size="sm"
                className="font-mono text-xs rounded-none bg-[#2D6A4F] text-white border-none hover:bg-[#1f4a37] shadow-sharp transition-all active:scale-95"
              >
                <Share2 className="w-3.5 h-3.5 mr-2" />
                Share
              </Button>
            </div>
          }
        />

      </div>

      {/* Main Content & Formula/Formatting Bar wrapper */}
      <div className="flex-1 flex flex-col min-h-0 w-full p-2 pt-0 gap-2">

        <div className="glass-panel rounded-xl flex flex-col overflow-hidden">
          {/* Formatting Toolbar */}
          <div className="flex items-center border-b border-white/10 bg-white/5 w-full h-[40px] px-2 gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => document.execCommand('bold', false, '')}
            >
              <Bold className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => document.execCommand('italic', false, '')}
            >
              <Italic className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => document.execCommand('underline', false, '')}
            >
              <Underline className="w-4 h-4" />
            </Button>
            <div className="w-px h-5 bg-white/10 mx-1" />
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => document.execCommand('strikeThrough', false, '')}
            >
              <Strikethrough className="w-4 h-4" />
            </Button>
          </div>

          {/* Formula Bar */}
          <div className="flex items-center bg-transparent w-full">
            <div className="w-[60px] h-[32px] flex-shrink-0 bg-white/5 text-white font-mono text-xs flex items-center justify-center border-r border-white/10">
              {activeCell ? `${String.fromCharCode(65 + activeCell.col)}${activeCell.row + 1}` : 'A1'}
            </div>
            <div className="flex-shrink-0 px-3 h-[32px] flex items-center justify-center font-mono text-accent-secondary text-sm border-r border-white/10 bg-white/5">
              fx ›
            </div>
            <div className="flex-1 h-[32px] relative focus-within:ring-1 focus-within:ring-inset focus-within:ring-accent-secondary transition-colors duration-150">
              <input
                type="text"
                className="w-full h-full bg-transparent text-white font-mono text-sm px-3 focus:outline-none"
                value={activeCell?.content?.replace(/<[^>]*>?/gm, '') || ''}
                placeholder="Click a cell to edit..."
                readOnly
              />
            </div>
          </div>
        </div>

        {/* Grid Container */}
        <div className="flex-1 overflow-hidden relative">
          <SpreadsheetGrid
            rows={rows}
            columns={columns.map(c => c.name)}
            onCellChange={handleCellChange}
            onCellActive={handleCellActive}
            onAddRow={handleAddRow}
            onDeleteRow={handleDeleteRow}
            onAddColumn={handleAddColumn}
            presence={presence}
          />
        </div>

        {/* Status Bar */}
        <div className="glass-panel h-[32px] rounded-b-xl flex items-center justify-between px-4 w-full flex-shrink-0 border-t-0 my-1 mb-0 mx-0">
          <div className="flex items-center gap-2">
            <Grid className="w-3.5 h-3.5 text-white/70" />
            <span className="font-mono text-[11px] text-white">Sheet1</span>
          </div>

          <div className="flex items-center font-mono text-[11px] text-white/90">
            <span>{gridDimension} · {totalCells} cells · SUM: {displaySum} AVG: {displayAvg}</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-accent">2 online</span>
            <div className="w-2 h-2 rounded-full bg-accent animate-[pulse_2s_ease-in-out_infinite]"></div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EditorPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-border border-t-accent animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading editor...</p>
        </div>
      </div>
    }>
      <EditorContent />
    </Suspense>
  );
}
