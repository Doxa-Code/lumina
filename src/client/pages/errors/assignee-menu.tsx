import { Check, ChevronDown, User } from 'lucide-react';
import { Button } from '../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import type { RouterOutputs } from '../../lib/trpc';

type Assignee = RouterOutputs['errors']['overview']['assignees'][number];

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

interface AssigneeMenuProps {
  assignees: readonly Assignee[];
  assigneeId: string | null;
  onAssign: (assigneeId: string | null) => void;
  /** Names what is being assigned, for screen readers. */
  subject: string;
}

/** Who takes care of an error group: one of the members of the organization, or nobody. */
export function AssigneeMenu({ assignees, assigneeId, onAssign, subject }: AssigneeMenuProps) {
  const assignee = assignees.find((member) => member.id === assigneeId) ?? null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="gap-2 px-2 normal-case" aria-label={`Assignee of ${subject}: ${assignee?.name ?? 'unassigned'}`}>
          {assignee ? (
            <span className="flex h-6 w-6 items-center justify-center bg-primary font-mono text-[10px] text-primary-foreground" title={assignee.name}>
              {initialsOf(assignee.name)}
            </span>
          ) : (
            <User className="h-5 w-5" aria-hidden />
          )}
          <ChevronDown className="h-4 w-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem onSelect={() => onAssign(null)} className="gap-2">
          <Check className={assigneeId === null ? 'h-4 w-4' : 'h-4 w-4 opacity-0'} aria-hidden />
          Unassigned
        </DropdownMenuItem>
        {assignees.length > 0 && <DropdownMenuSeparator />}
        {assignees.map((member) => (
          <DropdownMenuItem key={member.id} onSelect={() => onAssign(member.id)} className="gap-2">
            <Check className={member.id === assigneeId ? 'h-4 w-4 shrink-0' : 'h-4 w-4 shrink-0 opacity-0'} aria-hidden />
            <span className="min-w-0">
              <span className="block truncate">{member.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{member.email}</span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
