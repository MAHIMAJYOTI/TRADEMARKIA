'use client';

import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface GridCell {
  id: string;
  rowId: string;
  columnIndex: number;
  content: string | null;
  cellType: 'text' | 'status' | 'priority' | 'assignee' | 'date';
}

export interface GridRow {
  id: string;
  cells: GridCell[];
}

interface SpreadsheetGridProps {
  rows: GridRow[];
  columns: string[];
  onCellChange: (cellId: string, rowId: string, columnIndex: number, content: string | null) => void;
  onAddRow: () => void;
  onDeleteRow: (rowId: string) => void;
  onCellActive?: (cellId: string, rowIdx: number, colIdx: number, content: string | null) => void;
  onAddColumn?: () => void;
  presence?: { userId: string; cursorRow: number; cursorCol: number }[];
}

const CELL_WIDTH = 200;
const CELL_HEIGHT = 44;
const COLUMN_HEADER_HEIGHT = 40;
const ROW_HEADER_WIDTH = 40;

export function SpreadsheetGrid({
  rows,
  columns,
  onCellChange,
  onAddRow,
  onDeleteRow,
  onCellActive,
  onAddColumn,
  presence = [],
}: SpreadsheetGridProps) {
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  const handleCellClick = (cell: GridCell, rowIdx: number) => {
    setEditingCell(cell.id);
    setEditValue(cell.content || '');
    if (onCellActive) {
      onCellActive(cell.id, rowIdx, cell.columnIndex, cell.content);
    }
  };

  const handleCellBlur = (cellId: string, rowId: string, columnIndex: number, newHtml?: string) => {
    const finalValue = newHtml !== undefined ? newHtml : editValue;
    if (finalValue !== rows.find(r => r.id === rowId)?.cells.find(c => c.id === cellId)?.content) {
      onCellChange(cellId, rowId, columnIndex, finalValue);
    }
    setEditingCell(null);
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    setScrollTop(target.scrollTop);
    setScrollLeft(target.scrollLeft);
  };

  return (
    <div className="glass-panel overflow-hidden shadow-none rounded-none mt-2 mx-4 mb-4 flex flex-col h-[calc(100%-1rem)] border-white/10">
      {/* Column Headers */}
      <div className="flex border-b border-white/10 bg-white/5 sticky top-0 z-10">
        {/* Corner Cell */}
        <div
          style={{ width: ROW_HEADER_WIDTH, height: COLUMN_HEADER_HEIGHT }}
          className="border-r border-white/10 bg-transparent flex items-center justify-center flex-shrink-0"
        >
        </div>
        <div className="flex flex-1 overflow-x-auto scrollbar-hide">
          {columns.map((column, idx) => (
            <div
              key={idx}
              style={{ width: CELL_WIDTH, height: COLUMN_HEADER_HEIGHT }}
              className="border-r border-white/10 flex items-center px-3 flex-shrink-0 bg-transparent relative group"
            >
              <span className="text-[12px] font-mono text-white/80 truncate">{column}</span>
              {/* Column resize handle */}
              <div className="absolute right-0 top-0 bottom-0 w-[3px] bg-transparent hover:bg-accent cursor-col-resize transition-colors" />
            </div>
          ))}
          {/* Add Column Button */}
          {onAddColumn && (
            <div
              style={{ width: 120, height: COLUMN_HEADER_HEIGHT }}
              className="flex items-center px-2 flex-shrink-0"
            >
              <Button
                variant="ghost"
                size="sm"
                onClick={onAddColumn}
                className="text-accent-secondary hover:text-accent font-mono text-[11px] h-6 px-2 rounded-none hover:bg-transparent"
              >
                <Plus className="w-3 h-3 mr-1" />
                Column
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Data Grid */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="overflow-auto flex-1 font-mono"
      >
        {rows.map((row, rowIdx) => (
          <div key={row.id} className="flex border-b border-white/10">
            {/* Row Header */}
            <div
              style={{ width: ROW_HEADER_WIDTH, height: 28 }}
              className="border-r border-white/10 bg-white/5 flex items-center justify-center flex-shrink-0 group relative text-[12px] text-white/60"
            >
              {rowIdx + 1}
              <button
                onClick={() => onDeleteRow(row.id)}
                className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-destructive text-white transition-opacity"
                title="Delete row"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Cells */}
            <div className="flex">
              {row.cells.map((cell) => {
                const isEditing = editingCell === cell.id;
                // Currently faking different user colors via static logic for design proof
                const cursorUsers = presence.filter(
                  p => p.cursorRow === rowIdx && p.cursorCol === cell.columnIndex
                );

                const hasOtherUser = cursorUsers.length > 0;
                const otherUserColor = hasOtherUser ? '#40C9FF' : 'transparent'; // Cyan for mock other user

                return (
                  <div
                    key={cell.id}
                    style={{
                      width: CELL_WIDTH,
                      height: 28,
                      borderRight: '1px solid rgba(255, 255, 255, 0.1)',
                    }}
                    className={cn(
                      "relative flex items-center flex-shrink-0 bg-transparent transition-colors duration-100 outline-none",
                      isEditing ? "ring-2 ring-accent ring-inset bg-white/10 z-10" : "hover:bg-white/5"
                    )}
                    tabIndex={0}
                    onFocus={() => { if (!isEditing) handleCellClick(cell, rowIdx); }}
                  >
                    {isEditing ? (
                      <div
                        contentEditable
                        suppressContentEditableWarning
                        autoFocus
                        ref={(el) => {
                          if (el && !el.dataset.focused) {
                            el.focus();
                            // Move cursor to end
                            if (typeof window.getSelection !== 'undefined' && typeof document.createRange !== 'undefined') {
                              const range = document.createRange();
                              range.selectNodeContents(el);
                              range.collapse(false);
                              const sel = window.getSelection();
                              sel?.removeAllRanges();
                              sel?.addRange(range);
                            }
                            el.dataset.focused = 'true';
                          }
                        }}
                        onBlur={(e) => {
                          setEditValue(e.currentTarget.innerHTML);
                          handleCellBlur(cell.id, row.id, cell.columnIndex, e.currentTarget.innerHTML);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleCellBlur(cell.id, row.id, cell.columnIndex, e.currentTarget.innerHTML);
                          } else if (e.key === 'Escape') {
                            setEditingCell(null);
                          }
                        }}
                        dangerouslySetInnerHTML={{ __html: editValue }}
                        className="w-full h-full border-0 rounded-none px-2 py-1 flex items-center text-[13px] font-sans shadow-none focus-visible:ring-0 bg-transparent text-white outline-none overflow-y-auto whitespace-nowrap"
                      />
                    ) : (
                      <div
                        onClick={() => handleCellClick(cell, rowIdx)}
                        className="w-full h-full px-2 flex items-center text-[13px] font-sans cursor-cell overflow-hidden"
                      >
                        {cell.content && (
                          <span
                            className="bg-transparent truncate w-full text-white/90"
                            dangerouslySetInnerHTML={{ __html: cell.content }}
                          />
                        )}
                      </div>
                    )}

                    {/* Other user's Cursor indicator */}
                    {hasOtherUser && !isEditing && (
                      <div
                        className="absolute inset-0 border-2 pointer-events-none z-10"
                        style={{ borderColor: otherUserColor }}
                      >
                        {/* Floating name tag */}
                        <div
                          className="absolute -top-[22px] right-[-2px] px-1.5 py-0.5 text-[10px] font-mono text-white rounded-none leading-none shadow-sm flex items-center"
                          style={{ backgroundColor: otherUserColor }}
                        >
                          {cursorUsers[0].userId.slice(0, 2).toUpperCase() || 'USR'}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* Add Row Button */}
        <div className="flex border-t border-white/10 bg-transparent">
          <div style={{ width: ROW_HEADER_WIDTH, height: 28 }} className="border-r border-white/10 flex items-center justify-center flex-shrink-0 bg-transparent">
          </div>
          <div className="flex-1 flex items-center px-1">
            <Button
              onClick={onAddRow}
              variant="ghost"
              size="sm"
              className="text-accent-secondary hover:text-accent font-mono text-[12px] h-6 px-2 rounded-none hover:bg-transparent"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Add Row
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
