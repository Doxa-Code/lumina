import React from 'react';
import { Lock, Users } from 'lucide-react';
import type { DashboardVisibility } from '../../../shared/dashboard-definition';
import { trpc } from '../../lib/trpc';
import { errorMessageOf } from '../../lib/error-messages';
import { CopyLinkButton } from '../support/copy-link-button';
import { ChoiceSelect } from '../ui/choice-select';
import type { DashboardView } from './widget-content';

const VISIBILITY_CHOICES: ReadonlyArray<{ value: DashboardVisibility; label: string }> = [
  { value: 'private', label: 'Private: only you' },
  { value: 'team', label: 'Team: everyone in the project' },
];

/**
 * Who sees the dashboard, and its link. Only the owner changes who sees it; the change shows at once and goes back
 * if the server refuses it.
 */
export function DashboardSharing({ dashboard }: { dashboard: DashboardView }) {
  const utils = trpc.useUtils();
  const changeVisibility = trpc.dashboards.changeVisibility.useMutation({
    onMutate: async ({ id, visibility }) => {
      await utils.dashboards.get.cancel({ id });
      const before = utils.dashboards.get.getData({ id });
      utils.dashboards.get.setData({ id }, (current) => current && { ...current, visibility });
      return { before };
    },
    onError: (_error, { id }, context) => utils.dashboards.get.setData({ id }, context?.before),
    onSettled: (_data, _error, { id }) => {
      void utils.dashboards.get.invalidate({ id });
      void utils.dashboards.list.invalidate();
    },
  });

  return (
    <div className="flex items-center gap-2">
      {dashboard.visibility === 'team' ? (
        <Users className="h-4 w-4 text-muted-foreground" aria-hidden />
      ) : (
        <Lock className="h-4 w-4 text-muted-foreground" aria-hidden />
      )}
      {dashboard.isOwner ? (
        <ChoiceSelect
          aria-label="Who sees this dashboard"
          className="w-60"
          value={dashboard.visibility}
          choices={VISIBILITY_CHOICES}
          onValueChange={(visibility) => changeVisibility.mutate({ id: dashboard.id, visibility })}
        />
      ) : (
        <span className="text-sm text-muted-foreground">Shared with the team</span>
      )}
      {dashboard.visibility === 'team' && <CopyLinkButton />}
      {changeVisibility.error && (
        <span className="text-sm text-destructive" role="alert">
          {errorMessageOf(changeVisibility.error)}
        </span>
      )}
    </div>
  );
}
