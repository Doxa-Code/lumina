/** The notification channels of a project, as the alerts see them. */
export interface NotificationChannels {
  /** Which of the ids are channels of the project. */
  existingIds(projectId: string, ids: readonly string[]): Promise<string[]>;
}
