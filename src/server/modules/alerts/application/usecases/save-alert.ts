import { type Either, left, right } from '../../../../../shared/either.js';
import { Alert } from '../../domain/alert.js';
import { AlertNotFoundError, NotificationChannelNotFoundError, type AlertDefinitionError } from '../../domain/alert-errors.js';
import type { SaveAlertInput } from '../dto/alert-dto.js';
import type { AlertRepository } from './alert-repository.js';
import type { Clock } from './clock.js';
import type { IdGenerator } from './id-generator.js';
import type { NotificationChannels } from './notification-channels.js';

export type SaveAlertError = AlertDefinitionError | AlertNotFoundError | NotificationChannelNotFoundError;

/** Creates an alert of the project, or changes the definition of one. */
export class SaveAlert {
  constructor(
    private readonly alerts: AlertRepository,
    private readonly channels: NotificationChannels,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: SaveAlertInput): Promise<Either<SaveAlertError, { id: string }>> {
    const { channelIds } = input.definition;
    const existing = await this.channels.existingIds(input.projectId, channelIds);
    const missing = channelIds.filter((id) => !existing.includes(id)).length;
    if (missing > 0) return left(new NotificationChannelNotFoundError(missing));

    const now = this.clock.now();
    if (input.id === null) {
      const created = Alert.create({ id: this.ids.next(), projectId: input.projectId, createdBy: input.userId, definition: input.definition, now });
      if (!created.ok) return created;
      await this.alerts.save(created.value);
      return right({ id: created.value.id });
    }

    const alert = await this.alerts.findById(input.projectId, input.id);
    if (!alert) return left(new AlertNotFoundError());
    const defined = alert.define(input.definition, now);
    if (!defined.ok) return defined;
    await this.alerts.save(alert);
    return right({ id: alert.id });
  }
}
