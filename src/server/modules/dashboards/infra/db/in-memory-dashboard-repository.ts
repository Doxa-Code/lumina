import type { DashboardRepository } from '../../application/usecases/dashboard-repository.js';
import { Dashboard, type DashboardSnapshot } from '../../domain/dashboard.js';

export class InMemoryDashboardRepository implements DashboardRepository {
  private readonly snapshots = new Map<string, DashboardSnapshot>();

  async allOf(projectId: string): Promise<Dashboard[]> {
    return [...this.snapshots.values()]
      .filter((snapshot) => snapshot.projectId === projectId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((snapshot) => Dashboard.restore(snapshot));
  }

  async findById(projectId: string, id: string): Promise<Dashboard | null> {
    const snapshot = this.snapshots.get(id);
    return snapshot && snapshot.projectId === projectId ? Dashboard.restore(snapshot) : null;
  }

  async save(dashboard: Dashboard): Promise<void> {
    this.snapshots.set(dashboard.id, dashboard.toSnapshot());
  }

  async remove(projectId: string, id: string): Promise<void> {
    if (this.snapshots.get(id)?.projectId === projectId) this.snapshots.delete(id);
  }
}
