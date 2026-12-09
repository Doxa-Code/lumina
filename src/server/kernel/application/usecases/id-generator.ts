/** New ids for entities, as a port so tests can name them. */
export interface IdGenerator {
  next(): string;
}
