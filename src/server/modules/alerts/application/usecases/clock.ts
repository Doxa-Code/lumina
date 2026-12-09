/** The current moment, as a port, so the checks can be tested at any time. */
export interface Clock {
  now(): Date;
}
