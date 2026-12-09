import type { ErrorGroupStatus } from '../../../shared/error-groups';
import { errorMessageOf } from '../../lib/error-messages';
import { type RouterInputs, trpc } from '../../lib/trpc';
import { withAssignee, withCountsMoved, withMerged, withoutGroups } from './optimistic-error-groups';

type ListInput = RouterInputs['errors']['list'];

/**
 * Resolve, ignore, reopen, assign and merge: each one shows at once in the list and the tab counts, goes to the
 * server in the background, and comes back as it was, with the error, when the server refuses it.
 */
export function useErrorGroupActions(listInput: ListInput, currentStatus: ErrorGroupStatus, onError: (message: string) => void) {
  const utils = trpc.useUtils();

  async function snapshot() {
    await Promise.all([utils.errors.list.cancel(), utils.errors.overview.cancel()]);
    return { list: utils.errors.list.getData(listInput), overview: utils.errors.overview.getData() };
  }
  type Snapshot = Awaited<ReturnType<typeof snapshot>>;
  const callbacks = {
    onError: (error: Parameters<typeof errorMessageOf>[0], _input: unknown, previous: Snapshot | undefined) => {
      if (previous) {
        utils.errors.list.setData(listInput, previous.list);
        utils.errors.overview.setData(undefined, previous.overview);
      }
      onError(errorMessageOf(error));
    },
    onSettled: () => Promise.all([utils.errors.list.invalidate(), utils.errors.overview.invalidate()]),
  };

  const changeStatus = trpc.errors.changeStatus.useMutation({
    onMutate: async ({ groupIds, status }) => {
      const previous = await snapshot();
      utils.errors.list.setData(listInput, (page) => page && withoutGroups(page, groupIds));
      utils.errors.overview.setData(undefined, (overview) =>
        overview && { ...overview, countByStatus: withCountsMoved(overview.countByStatus, currentStatus, status, groupIds.length) },
      );
      return previous;
    },
    ...callbacks,
  });

  const assign = trpc.errors.assign.useMutation({
    onMutate: async ({ groupIds, assigneeId }) => {
      const previous = await snapshot();
      utils.errors.list.setData(listInput, (page) => page && withAssignee(page, groupIds, assigneeId));
      return previous;
    },
    ...callbacks,
  });

  const merge = trpc.errors.merge.useMutation({
    onMutate: async ({ targetId, groupIds }) => {
      const previous = await snapshot();
      const absorbed = groupIds.filter((id) => id !== targetId).length;
      utils.errors.list.setData(listInput, (page) => page && withMerged(page, targetId, groupIds));
      utils.errors.overview.setData(undefined, (overview) =>
        overview && { ...overview, countByStatus: withCountsMoved(overview.countByStatus, currentStatus, null, absorbed) },
      );
      return previous;
    },
    ...callbacks,
  });

  return { changeStatus, assign, merge };
}
