import { DASHBOARD_NAME_MAX_LENGTH, type DashboardVisibility, type WidgetPosition } from '../../../../shared/dashboard-definition.js';
import { type Either, left, right } from '../../../../shared/either.js';
import {
  DashboardNameInvalidError,
  DashboardOwnerOnlyError,
  WidgetNotFoundError,
  type WidgetQueryRequiredError,
} from './dashboard-errors.js';
import { Widget, type WidgetChanges, type WidgetSnapshot } from './widget.js';

export interface DashboardSnapshot {
  id: string;
  projectId: string;
  /** The member who created the dashboard; null for dashboards from before owners were kept. */
  ownerId: string | null;
  name: string;
  description: string;
  visibility: DashboardVisibility;
  widgets: WidgetSnapshot[];
  createdAt: Date;
  updatedAt: Date;
}

export interface NewDashboard {
  id: string;
  projectId: string;
  ownerId: string;
  name: string;
  description: string;
  now: Date;
}

function nameOf(text: string): Either<DashboardNameInvalidError, string> {
  const name = text.trim();
  return name.length === 0 || name.length > DASHBOARD_NAME_MAX_LENGTH ? left(new DashboardNameInvalidError()) : right(name);
}

/**
 * A dashboard of a project: its widgets and who sees it. A private dashboard is open only to its owner; a team
 * dashboard is open to every member of the project, who may change it as well.
 */
export class Dashboard {
  private constructor(
    private state: Omit<DashboardSnapshot, 'widgets'>,
    private widgets: Widget[],
  ) {}

  static create(input: NewDashboard): Either<DashboardNameInvalidError, Dashboard> {
    const name = nameOf(input.name);
    if (!name.ok) return name;
    const { id, projectId, ownerId, now } = input;
    return right(
      new Dashboard(
        { id, projectId, ownerId, name: name.value, description: input.description.trim(), visibility: 'private', createdAt: now, updatedAt: now },
        [],
      ),
    );
  }

  static restore(snapshot: DashboardSnapshot): Dashboard {
    const { widgets, ...state } = snapshot;
    return new Dashboard({ ...state }, widgets.map((widget) => Widget.restore(widget)));
  }

  get id(): string {
    return this.state.id;
  }

  /** A dashboard without an owner belongs to the whole team. */
  isOwnedBy(userId: string): boolean {
    return this.state.ownerId === null || this.state.ownerId === userId;
  }

  isOpenTo(userId: string): boolean {
    return this.state.visibility === 'team' || this.isOwnedBy(userId);
  }

  describe(details: { name: string; description: string }, now: Date): Either<DashboardNameInvalidError, void> {
    const name = nameOf(details.name);
    if (!name.ok) return name;
    this.state = { ...this.state, name: name.value, description: details.description.trim(), updatedAt: now };
    return right();
  }

  /** Shares the dashboard with the team or keeps it to its owner. Making an ownerless dashboard private gives it to that member. */
  changeVisibility(visibility: DashboardVisibility, userId: string, now: Date): Either<DashboardOwnerOnlyError, void> {
    if (!this.isOwnedBy(userId)) return left(new DashboardOwnerOnlyError());
    this.state = { ...this.state, visibility, ownerId: this.state.ownerId ?? userId, updatedAt: now };
    return right();
  }

  widget(id: string): Widget | null {
    return this.widgets.find((widget) => widget.id === id) ?? null;
  }

  addWidget(snapshot: WidgetSnapshot, now: Date): Either<WidgetQueryRequiredError, Widget> {
    const created = Widget.create(snapshot);
    if (!created.ok) return created;
    this.widgets = [...this.widgets, created.value];
    this.touch(now);
    return created;
  }

  changeWidget(id: string, changes: WidgetChanges, now: Date): Either<WidgetNotFoundError | WidgetQueryRequiredError, void> {
    const widget = this.widget(id);
    if (!widget) return left(new WidgetNotFoundError());
    const changed = widget.change(changes);
    if (!changed.ok) return changed;
    this.touch(now);
    return right();
  }

  removeWidget(id: string, now: Date): Either<WidgetNotFoundError, void> {
    if (!this.widget(id)) return left(new WidgetNotFoundError());
    this.widgets = this.widgets.filter((widget) => widget.id !== id);
    this.touch(now);
    return right();
  }

  /** Moves the widgets given to their new place on the grid; all of them or none. */
  arrange(moves: ReadonlyArray<{ id: string; position: WidgetPosition }>, now: Date): Either<WidgetNotFoundError, void> {
    if (moves.some((move) => !this.widget(move.id))) return left(new WidgetNotFoundError());
    for (const move of moves) this.widget(move.id)?.moveTo(move.position);
    this.touch(now);
    return right();
  }

  /** A private copy for the member, with copies of every widget. */
  duplicate(input: { id: string; ownerId: string; name: string; nextWidgetId: () => string; now: Date }): Either<DashboardNameInvalidError, Dashboard> {
    const created = Dashboard.create({ ...input, projectId: this.state.projectId, description: this.state.description });
    if (!created.ok) return created;
    created.value.widgets = this.widgets.map((widget) => widget.copyAs(input.nextWidgetId()));
    return created;
  }

  toSnapshot(): DashboardSnapshot {
    return { ...this.state, widgets: this.widgets.map((widget) => widget.toSnapshot()) };
  }

  private touch(now: Date): void {
    this.state = { ...this.state, updatedAt: now };
  }
}
