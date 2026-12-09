import { describeDashboardRepositoryContract } from './dashboard-repository.contract.js';
import { InMemoryDashboardRepository } from './in-memory-dashboard-repository.js';

describeDashboardRepositoryContract('InMemoryDashboardRepository', async () => new InMemoryDashboardRepository());
