import type { Clock } from '../../../application/usecases/clock.js';

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}
