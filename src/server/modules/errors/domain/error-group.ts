import type { ErrorGroupStatus } from '../../../../shared/error-groups.js';
import type { ErrorTally } from './error-tally.js';

export interface ErrorGroupProps {
  id: string;
  projectId: string;
  /** The fingerprint the group was opened with. */
  fingerprint: string;
  /** Fingerprints of the groups merged into this one: their occurrences count here from then on. */
  mergedFingerprints: string[];
  title: string;
  type: string | null;
  firstSeenAt: Date;
  lastSeenAt: Date;
  eventCount: number;
  status: ErrorGroupStatus;
  assigneeId: string | null;
  services: string[];
}

const union = (...lists: ReadonlyArray<readonly string[]>) => [...new Set(lists.flat())].sort();

/** The occurrences of one error, told apart from the others by their fingerprint, worked on as one issue. */
export class ErrorGroup {
  private constructor(private readonly props: ErrorGroupProps) {}

  static open(id: string, projectId: string, fingerprint: string, tally: ErrorTally): ErrorGroup {
    return new ErrorGroup({
      id,
      projectId,
      fingerprint,
      mergedFingerprints: [],
      title: tally.firstMessage,
      type: tally.firstType,
      firstSeenAt: tally.firstSeenAt,
      lastSeenAt: tally.lastSeenAt,
      eventCount: tally.count,
      status: 'active',
      assigneeId: null,
      services: [...tally.services],
    });
  }

  static reconstitute(props: ErrorGroupProps): ErrorGroup {
    return new ErrorGroup({ ...props, mergedFingerprints: [...props.mergedFingerprints], services: [...props.services] });
  }

  get id() { return this.props.id; }
  get projectId() { return this.props.projectId; }
  get fingerprint() { return this.props.fingerprint; }
  get mergedFingerprints(): readonly string[] { return this.props.mergedFingerprints; }
  get title() { return this.props.title; }
  get type() { return this.props.type; }
  get firstSeenAt() { return this.props.firstSeenAt; }
  get lastSeenAt() { return this.props.lastSeenAt; }
  get eventCount() { return this.props.eventCount; }
  get status() { return this.props.status; }
  get assigneeId() { return this.props.assigneeId; }
  get services(): readonly string[] { return this.props.services; }

  /** Every fingerprint whose occurrences belong to this group. */
  get fingerprints(): readonly string[] {
    return [this.props.fingerprint, ...this.props.mergedFingerprints];
  }

  /** Takes the tally of all the occurrences of its fingerprints as what the group is now. */
  record(tally: ErrorTally): void {
    this.props.eventCount = tally.count;
    this.props.firstSeenAt = tally.firstSeenAt;
    this.props.lastSeenAt = tally.lastSeenAt;
    this.props.services = union(this.props.services, tally.services);
  }

  changeStatus(status: ErrorGroupStatus): void {
    this.props.status = status;
  }

  assignTo(assigneeId: string | null): void {
    this.props.assigneeId = assigneeId;
  }

  /** Merges other groups into this one: from now on their occurrences are this group's. They should then go away. */
  absorb(others: readonly ErrorGroup[]): void {
    for (const other of others) {
      if (other.id === this.id) continue;
      this.props.mergedFingerprints = [...new Set([...this.props.mergedFingerprints, ...other.fingerprints])];
      this.props.eventCount += other.eventCount;
      if (other.firstSeenAt < this.props.firstSeenAt) this.props.firstSeenAt = other.firstSeenAt;
      if (other.lastSeenAt > this.props.lastSeenAt) this.props.lastSeenAt = other.lastSeenAt;
      this.props.services = union(this.props.services, other.services);
    }
  }
}
