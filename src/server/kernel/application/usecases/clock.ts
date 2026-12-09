/** The current moment, as a port, so rules that depend on time can be tested. */
export interface Clock {
  now(): Date;
}
