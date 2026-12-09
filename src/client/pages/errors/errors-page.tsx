import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, BellPlus, BellRing, Search, Server } from 'lucide-react';
import { ERRORS_ALERT_DRAFT, draftUrlOf } from '../../components/alerts/alert-draft';
import { ERROR_GROUP_SORTS, ERROR_GROUP_STATUSES, type ErrorGroupSort, type ErrorGroupStatus } from '../../../shared/error-groups';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Checkbox } from '../../components/ui/checkbox';
import { Input } from '../../components/ui/input';
import { Pagination } from '../../components/ui/pagination';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { Tabs } from '../../components/ui/tabs';
import { ToastContainer } from '../../components/ui/toast';
import { useDebouncedValue } from '../../hooks/use-debounced-value';
import { useToast } from '../../hooks/useToast';
import { errorMessageOf } from '../../lib/error-messages';
import { trpc } from '../../lib/trpc';
import { useProjectStore } from '../../stores/projectStore';
import { ERROR_GROUP_COLUMNS, ErrorGroupRow } from './error-group-row';
import { mergeTargetOf } from './error-groups-text';
import { useErrorListSearchParams } from './error-list-search-params';
import { selectionStateOf, toggleAll, toggleOne } from './error-selection';
import { ErrorsSummaryCard } from './errors-summary-card';
import { useErrorGroupActions } from './use-error-group-actions';
import { PageHeader } from '../../components/ui/page-header';

const STATUS_LABELS: Record<ErrorGroupStatus, string> = { active: 'Active', ignored: 'Ignored', resolved: 'Resolved' };
const SORT_LABELS: Record<ErrorGroupSort, string> = { 'last-seen': 'Last seen', 'first-seen': 'First seen', events: 'Events' };
/** What the bulk actions of each tab move the selected groups to. */
const ACTIONS_OF: Record<ErrorGroupStatus, ReadonlyArray<{ label: string; status: ErrorGroupStatus }>> = {
  active: [
    { label: 'Resolve', status: 'resolved' },
    { label: 'Ignore', status: 'ignored' },
  ],
  ignored: [
    { label: 'Reopen', status: 'active' },
    { label: 'Resolve', status: 'resolved' },
  ],
  resolved: [
    { label: 'Reopen', status: 'active' },
    { label: 'Ignore', status: 'ignored' },
  ],
};
const ALL_SERVICES = '__all__';
const SEARCH_DELAY_MS = 300;

export function ErrorsPage() {
  const { currentProject } = useProjectStore();
  const [params, setParams] = useErrorListSearchParams();
  const search = useDebouncedValue(params.search, SEARCH_DELAY_MS);
  const [selection, setSelection] = useState<{ listKey: string; ids: Set<string> }>({ listKey: '', ids: new Set() });
  const { toasts, showToast, dismissToast } = useToast();
  const utils = trpc.useUtils();

  const listInput = { status: params.status, service: params.service, search, sort: params.sort, page: params.page };
  const enabled = Boolean(currentProject);
  const overview = trpc.errors.overview.useQuery(undefined, { enabled });
  const list = trpc.errors.list.useQuery(listInput, { enabled, placeholderData: (previous) => previous });
  const sync = trpc.errors.sync.useMutation({
    onSuccess: ({ synced }) => (synced > 0 ? Promise.all([utils.errors.list.invalidate(), utils.errors.overview.invalidate()]) : undefined),
  });
  const actions = useErrorGroupActions(listInput, params.status, (message) => showToast(message, 'error'));

  // New error occurrences become groups when the screen opens for a project, once per project.
  const projectId = currentProject?.id;
  const syncedProject = useRef<string | null>(null);
  const syncGroups = sync.mutate;
  useEffect(() => {
    if (!projectId || syncedProject.current === projectId) return;
    syncedProject.current = projectId;
    syncGroups();
  }, [projectId, syncGroups]);

  // A selection belongs to the page it was made on: another tab, filter, order or page starts with none.
  const listKey = JSON.stringify(listInput);
  const selected = selection.listKey === listKey ? selection.ids : new Set<string>();
  const setSelected = (ids: Set<string>) => setSelection({ listKey, ids });

  const items = useMemo(() => list.data?.items ?? [], [list.data]);
  const pageIds = items.map((item) => item.id);
  const selectionState = selectionStateOf(selected, pageIds);
  const selectedIds = pageIds.filter((id) => selected.has(id));
  const assignees = overview.data?.assignees ?? [];

  if (!currentProject) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Select a project to view errors</p>
      </div>
    );
  }

  const changeStatus = (status: ErrorGroupStatus) => {
    actions.changeStatus.mutate({ groupIds: selectedIds, status });
    setSelected(new Set());
  };
  const merge = () => {
    const targetId = mergeTargetOf(items, selected);
    if (!targetId) return;
    actions.merge.mutate({ targetId, groupIds: selectedIds });
    setSelected(new Set());
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Errors"
        description="Errors grouped by cause, with who they reached and how they moved"
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/alerts/channels">
                <BellRing className="mr-2 h-4 w-4" aria-hidden />
                Notification settings
              </Link>
            </Button>
            <Button asChild>
              <Link to={draftUrlOf(ERRORS_ALERT_DRAFT)}>
                <BellPlus className="mr-2 h-4 w-4" aria-hidden />
                Notify me
              </Link>
            </Button>
          </>
        }
      />

      <ErrorsSummaryCard overview={overview.data} />

      <Tabs
        aria-label="Error status"
        items={ERROR_GROUP_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status], count: overview.data?.countByStatus[status] }))}
        value={params.status}
        onValueChange={(status) => setParams({ status, page: 1 })}
      />

      <div className="flex flex-col gap-3 sm:flex-row">
        <Select value={params.service ?? ALL_SERVICES} onValueChange={(service) => setParams({ service: service === ALL_SERVICES ? null : service, page: 1 })}>
          <SelectTrigger className="justify-start gap-2 sm:w-56 [&>svg:last-child]:ml-auto" aria-label="Service">
            <Server className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_SERVICES}>All services</SelectItem>
            {(overview.data?.services ?? []).map((service) => (
              <SelectItem key={service} value={service}>
                {service}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={params.search}
            onChange={(event) => setParams({ search: event.target.value, page: 1 })}
            placeholder="Search for an error"
            aria-label="Search for an error"
            className="pl-9"
          />
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className={`${ERROR_GROUP_COLUMNS} border-b-2 border-border bg-muted/30 px-5 py-3`}>
          <Checkbox
            checked={selectionState === 'all'}
            indeterminate={selectionState === 'some'}
            disabled={items.length === 0}
            onChange={() => setSelected(toggleAll(selected, pageIds))}
            aria-label="Select all errors on this page"
          />
          <div className="flex flex-wrap items-center gap-2">
            {ACTIONS_OF[params.status].map((action) => (
              <Button key={action.label} variant="secondary" disabled={selectedIds.length === 0} onClick={() => changeStatus(action.status)}>
                {action.label}
              </Button>
            ))}
            <Button variant="secondary" disabled={selectedIds.length < 2} onClick={merge} title="Merge the selected errors into the one with the most events">
              Merge
            </Button>
            <Select value={params.sort} onValueChange={(sort) => setParams({ sort: sort as ErrorGroupSort, page: 1 })}>
              <SelectTrigger className="w-40" aria-label="Sort by">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ERROR_GROUP_SORTS.map((sort) => (
                  <SelectItem key={sort} value={sort}>
                    {SORT_LABELS[sort]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <span className="hidden text-sm font-bold md:block">Histogram (24h)</span>
          <span className="hidden text-sm font-bold md:block">Events</span>
          <span className="hidden text-sm font-bold md:block">Assigned to</span>
        </div>

        {list.isError ? (
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <AlertCircle className="h-10 w-10 text-destructive" aria-hidden />
            <p>{errorMessageOf(list.error)}</p>
            <Button variant="outline" onClick={() => list.refetch()}>
              Try again
            </Button>
          </div>
        ) : list.isPending ? (
          <ul aria-busy="true" aria-label="Loading errors" className="divide-y-2 divide-border">
            {[1, 2, 3, 4].map((row) => (
              <li key={row} className={`${ERROR_GROUP_COLUMNS} animate-pulse px-5 py-5`}>
                <span className="h-4 w-4 bg-muted" />
                <span className="space-y-2">
                  <span className="block h-5 w-2/3 bg-muted" />
                  <span className="block h-4 w-1/3 bg-muted" />
                </span>
                <span className="hidden h-9 bg-muted md:block" />
                <span className="hidden h-5 w-10 bg-muted md:block" />
                <span className="h-8 w-14 bg-muted" />
              </li>
            ))}
          </ul>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <AlertCircle className="h-10 w-10 text-muted-foreground/50" aria-hidden />
            <h3 className="font-bold">No errors found</h3>
            <p className="text-sm text-muted-foreground">
              {params.search || params.service ? 'No error matches these filters.' : `There are no ${STATUS_LABELS[params.status].toLowerCase()} errors.`}
            </p>
          </div>
        ) : (
          <ul className="divide-y-2 divide-border" aria-label="Errors">
            {items.map((group) => (
              <ErrorGroupRow
                key={group.id}
                group={group}
                selected={selected.has(group.id)}
                onToggle={() => setSelected(toggleOne(selected, group.id))}
                assignees={assignees}
                onAssign={(assigneeId) => actions.assign.mutate({ groupIds: [group.id], assigneeId })}
              />
            ))}
          </ul>
        )}

        {list.data && list.data.total > 0 && (
          <div className="flex items-center justify-between border-t-2 border-border px-5 py-3">
            <span className="text-sm text-muted-foreground">
              {list.data.total.toLocaleString()} {list.data.total === 1 ? 'error' : 'errors'}
            </span>
            <Pagination page={list.data.page} pageCount={list.data.pageCount} onPageChange={(page) => setParams({ page })} />
          </div>
        )}
      </Card>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
