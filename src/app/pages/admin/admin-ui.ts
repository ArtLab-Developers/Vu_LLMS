import { EnrollmentStatus } from '../../core/models';

export const statusBadge = (status: EnrollmentStatus | string): string =>
  status === 'Pending' ? 'badge-amber' : status === 'Completed' ? '' : 'badge-green';

/** Simple client-side paging for admin tables. */
export const pageCount = (total: number, size: number): number => Math.max(1, Math.ceil(total / size));

export function toCsv(rows: (string | number)[][]): string {
  return rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
}
