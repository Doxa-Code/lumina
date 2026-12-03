import { InMemoryUserRepository } from './in-memory-user-repository.js';
import { describeUserRepositoryContract } from './user-repository.contract.js';

describeUserRepositoryContract('InMemoryUserRepository', async () => new InMemoryUserRepository());
