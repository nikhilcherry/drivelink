import type { ReactNode } from 'react';

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  headerClassName?: string;
  cellClassName?: string;
}

export interface DataTableProps<T> {
  caption: string;
  captionClassName?: string;
  className?: string;
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  getRowKey: (row: T, index: number) => string;
}

/**
 * Accessible structured data table primitive (WCAG 2.2 SC 1.3.1, G115, G140).
 * Always renders a <caption> (visually hidden via .dlw-sr-only by default),
 * scope="col" on column headers, and <th scope="row"> on each row's leading cell.
 */
export function DataTable<T>({
  caption,
  captionClassName = 'dlw-sr-only',
  className,
  columns,
  rows,
  getRowKey,
}: DataTableProps<T>) {
  return (
    <table className={className}>
      <caption className={captionClassName}>{caption}</caption>
      <thead>
        <tr>
          {columns.map((col) => (
            <th key={col.key} scope="col" className={col.headerClassName}>
              {col.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={getRowKey(row, rowIndex)}>
            {columns.map((col, colIndex) =>
              colIndex === 0 ? (
                <th key={col.key} scope="row" className={col.cellClassName}>
                  {col.render(row)}
                </th>
              ) : (
                <td key={col.key} className={col.cellClassName}>
                  {col.render(row)}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
