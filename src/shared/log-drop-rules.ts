/**
 * What a log drop rule targets before a log is stored: every log of a `service`, every log of a `node`
 * (the resource attribute `host.name` or `k8s.node.name`), or one `field` removed from every log.
 */
export const LOG_DROP_RULE_KINDS = ['service', 'node', 'field'] as const;
export type LogDropRuleKind = (typeof LOG_DROP_RULE_KINDS)[number];

/** Resource attributes that name the node a log came from. */
export const NODE_ATTRIBUTE_KEYS = ['host.name', 'k8s.node.name'] as const;
