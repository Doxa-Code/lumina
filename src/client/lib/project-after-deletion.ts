/**
 * The project to select once a project is deleted: the next one in the list, or the one before when the
 * deleted project was the last. Null when no other project is left.
 */
export function projectAfterDeletion<T extends { id: string }>(projects: T[], deletedId: string): T | null {
  const index = projects.findIndex((p) => p.id === deletedId);
  const remaining = projects.filter((p) => p.id !== deletedId);
  if (remaining.length === 0) return null;
  if (index < 0) return remaining[0];
  return remaining[Math.min(index, remaining.length - 1)];
}
