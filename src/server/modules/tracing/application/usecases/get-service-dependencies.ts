import { type Either, isLeft, right } from '../../../../../shared/either.js';
import { type ServiceDependency, serviceDependencies } from '../../domain/service-dependency.js';
import { type InvalidServiceMapPeriodError, serviceMapPeriod } from '../../domain/service-map-period.js';
import type { GetServiceDependenciesInput } from '../dto/tracing-dto.js';
import type { ServiceCalls } from './service-calls.js';

/** The edges of the service map: which service calls which, how often, how slow and how often failing. */
export class GetServiceDependencies {
  constructor(private readonly calls: ServiceCalls) {}

  async execute(input: GetServiceDependenciesInput): Promise<Either<InvalidServiceMapPeriodError, ServiceDependency[]>> {
    const period = serviceMapPeriod(input.from, input.to);
    if (isLeft(period)) return period;
    return right(serviceDependencies(await this.calls.tallies(input.projectId, period.value)));
  }
}
