import { AlertTriangle } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { groupNameOf } from './alert-draft';
import { seriesColorOf } from './alert-chart';

export interface CheckedGroupRow {
  group: string;
  value: number;
  breached: boolean;
}

interface AlertGroupsTableProps {
  title: string;
  groups: readonly CheckedGroupRow[];
  /** The groups the chart draws, in its order, so a row shows the color of its line. */
  drawn: readonly string[];
}

const formatValue = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(2));

/** The calculation of each group over the whole window, marking the groups past the threshold. */
export function AlertGroupsTable({ title, groups, drawn }: AlertGroupsTableProps) {
  if (groups.length === 0) return null;
  return (
    <div className="border-2 border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Group</TableHead>
            <TableHead>{title}</TableHead>
            <TableHead className="w-32">Threshold</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.map((row) => {
            const name = groupNameOf(row.group);
            const drawnAt = drawn.indexOf(name);
            return (
              <TableRow key={row.group}>
                <TableCell>
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0"
                      style={{ background: drawnAt >= 0 ? seriesColorOf(drawnAt) : 'hsl(var(--muted-foreground))' }}
                      aria-hidden
                    />
                    {name}
                  </span>
                </TableCell>
                <TableCell>{formatValue(row.value)}</TableCell>
                <TableCell>
                  {row.breached ? (
                    <span className="flex items-center gap-1 text-destructive">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> breached
                    </span>
                  ) : (
                    <span className="text-muted-foreground">within</span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
