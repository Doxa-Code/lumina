import { Clock, Tag } from 'lucide-react';
import { BarSparkline } from '../../components/ui/bar-sparkline';
import { Checkbox } from '../../components/ui/checkbox';
import type { RouterOutputs } from '../../lib/trpc';
import { Link } from 'react-router-dom';
import { timeAgo } from '../../lib/utils';
import { errorGroupPath } from '../../lib/app-paths';
import { AssigneeMenu } from './assignee-menu';

type ErrorGroup = RouterOutputs['errors']['list']['items'][number];
type Assignee = RouterOutputs['errors']['overview']['assignees'][number];

/** Columns shared by the header and the rows: selection, error, histogram, events, assignee. */
export const ERROR_GROUP_COLUMNS = 'grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-6 md:grid-cols-[auto_minmax(0,1fr)_10rem_5rem_6rem]';

interface ErrorGroupRowProps {
  group: ErrorGroup;
  selected: boolean;
  onToggle: () => void;
  assignees: readonly Assignee[];
  onAssign: (assigneeId: string | null) => void;
}

export function ErrorGroupRow({ group, selected, onToggle, assignees, onAssign }: ErrorGroupRowProps) {
  return (
    <li className={`${ERROR_GROUP_COLUMNS} px-5 py-5 transition-colors hover:bg-muted/40 ${selected ? 'bg-muted/40' : ''}`}>
      <Checkbox checked={selected} onChange={onToggle} aria-label={`Select ${group.title}`} className="self-start mt-1" />

      <div className="min-w-0">
        <p className="truncate font-semibold" title={group.title}>
          <Link to={errorGroupPath(group.id)} className="hover:underline">
            {group.title}
          </Link>
        </p>
        <p className="mt-1 truncate font-mono text-sm text-muted-foreground">{group.services.join(', ')}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
          {group.type && (
            <span className="inline-flex items-center gap-1 bg-secondary px-2 py-0.5">
              <Tag className="h-3 w-3" aria-hidden />
              {group.type}
            </span>
          )}
          <span className="inline-flex items-center gap-1 bg-secondary px-2 py-0.5" title="Last seen | first seen">
            <Clock className="h-3 w-3" aria-hidden />
            {timeAgo(group.lastSeenAt)} | {timeAgo(group.firstSeenAt)}
          </span>
        </div>
      </div>

      <BarSparkline
        values={group.histogram}
        height={36}
        barWidth={4}
        gap={2}
        label={`Errors per hour in the last 24 hours: ${group.histogram.join(', ')}`}
        className="hidden md:flex"
      />

      <span className="hidden font-mono tabular-nums md:block">{group.eventCount.toLocaleString()}</span>

      <div className="flex items-center justify-end gap-3 md:justify-start">
        <span className="font-mono text-sm tabular-nums md:hidden">{group.eventCount.toLocaleString()}</span>
        <AssigneeMenu assignees={assignees} assigneeId={group.assigneeId} onAssign={onAssign} subject={group.title} />
      </div>
    </li>
  );
}
