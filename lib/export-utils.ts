import type { GridRow } from '@/components/spreadsheet-grid';

export function exportToCSV(rows: GridRow[], columns: string[], filename: string = 'export.csv') {
  const csv = [
    columns.join(','),
    ...rows.map((row) =>
      row.cells
        .map((cell) => {
          const value = cell.content || '';
          // Escape quotes in values
          return `"${value.replace(/"/g, '""')}"`;
        })
        .join(',')
    ),
  ].join('\n');

  downloadFile(csv, filename, 'text/csv');
}

export function exportToJSON(
  rows: GridRow[],
  columns: string[],
  filename: string = 'export.json'
) {
  const data = rows.map((row) => {
    const obj: Record<string, string | null> = {};
    row.cells.forEach((cell, idx) => {
      obj[columns[idx] || `Column ${idx + 1}`] = cell.content;
    });
    return obj;
  });

  const json = JSON.stringify(data, null, 2);
  downloadFile(json, filename, 'application/json');
}

export function exportToMarkdown(
  rows: GridRow[],
  columns: string[],
  filename: string = 'export.md'
) {
  let markdown = `# Spreadsheet Export\n\n`;
  markdown += `| ${columns.join(' | ')} |\n`;
  markdown += `| ${columns.map(() => '---').join(' | ')} |\n`;

  rows.forEach((row) => {
    markdown += `| ${row.cells.map((cell) => cell.content || '-').join(' | ')} |\n`;
  });

  downloadFile(markdown, filename, 'text/markdown');
}

function downloadFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}

export function getExportFilename(format: 'csv' | 'json' | 'md'): string {
  const timestamp = new Date().toISOString().split('T')[0];
  const extension = format === 'md' ? 'md' : format;
  return `spreadsheet-${timestamp}.${extension}`;
}
