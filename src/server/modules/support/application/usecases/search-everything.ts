import { type Either, isLeft, right } from '../../../../../shared/either.js';
import { type InvalidSearchTermError, SearchTerm } from '../../domain/search-term.js';
import type { SearchHit, SearchResults } from '../dto/search-dto.js';
import type { SearchIndex } from './search-index.js';

/** How many hits of each type the global search shows. */
const HITS_PER_TYPE = 5;

/**
 * The global search: one box for a trace id, a span id, an end user's email or any text. An id goes straight
 * to what it names; text looks everywhere, the error groups and end users first, which support looks for most.
 */
export class SearchEverything {
  constructor(private readonly index: SearchIndex) {}

  async execute(input: { projectId: string; term: string }): Promise<Either<InvalidSearchTermError, SearchResults>> {
    const term = SearchTerm.create(input.term);
    if (isLeft(term)) return term;
    const { kind, text } = term.value;
    return right({ term: text, kind, hits: await this.hitsFor(input.projectId, term.value) });
  }

  private async hitsFor(projectId: string, { kind, text }: SearchTerm): Promise<SearchHit[]> {
    if (kind === 'trace-id') return present(await this.index.traceById(projectId, text));
    if (kind === 'span-id') return present(await this.index.traceBySpanId(projectId, text));
    if (kind === 'email') {
      const [endUsers, logs] = await Promise.all([this.index.endUsers(projectId, text, HITS_PER_TYPE), this.index.logs(projectId, text, HITS_PER_TYPE)]);
      return [...endUsers, ...logs];
    }
    const found = await Promise.all([
      this.index.errorGroups(projectId, text, HITS_PER_TYPE),
      this.index.endUsers(projectId, text, HITS_PER_TYPE),
      this.index.services(projectId, text, HITS_PER_TYPE),
      this.index.requests(projectId, text, HITS_PER_TYPE),
      this.index.logs(projectId, text, HITS_PER_TYPE),
    ]);
    return found.flat();
  }
}

const present = (hit: SearchHit | null): SearchHit[] => (hit ? [hit] : []);
