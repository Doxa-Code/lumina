import type { AlertQueryDefinition } from '../../../../shared/alert-definition.js';
import type { WidgetConfig, WidgetPosition, WidgetType } from '../../../../shared/dashboard-definition.js';
import { type Either, left, right } from '../../../../shared/either.js';
import { WidgetQueryRequiredError } from './dashboard-errors.js';

export interface WidgetSnapshot {
  id: string;
  type: WidgetType;
  title: string;
  description: string;
  config: WidgetConfig;
  position: WidgetPosition;
}

/** What may change in a widget after it is added: everything but its type and its place on the grid. */
export interface WidgetChanges {
  title?: string;
  description?: string;
  config?: WidgetConfig;
}

/** A query widget charts its query: it never goes without one. */
function checkQuery(type: WidgetType, config: WidgetConfig): Either<WidgetQueryRequiredError, void> {
  return type === 'query' && !config.query ? left(new WidgetQueryRequiredError()) : right();
}

/** One panel of a dashboard. It lives only inside its dashboard, which is the one that changes it. */
export class Widget {
  private constructor(private state: WidgetSnapshot) {}

  static create(snapshot: WidgetSnapshot): Either<WidgetQueryRequiredError, Widget> {
    const checked = checkQuery(snapshot.type, snapshot.config);
    return checked.ok ? right(new Widget({ ...snapshot })) : checked;
  }

  static restore(snapshot: WidgetSnapshot): Widget {
    return new Widget({ ...snapshot });
  }

  get id(): string {
    return this.state.id;
  }

  /** The query the widget charts; only a query widget has one. */
  query(): AlertQueryDefinition | null {
    return this.state.type === 'query' ? (this.state.config.query ?? null) : null;
  }

  change(changes: WidgetChanges): Either<WidgetQueryRequiredError, void> {
    const next = { ...this.state, ...changes };
    const checked = checkQuery(next.type, next.config);
    if (!checked.ok) return checked;
    this.state = next;
    return right();
  }

  moveTo(position: WidgetPosition): void {
    this.state = { ...this.state, position };
  }

  copyAs(id: string): Widget {
    return new Widget({ ...this.state, id });
  }

  toSnapshot(): WidgetSnapshot {
    return { ...this.state };
  }
}
