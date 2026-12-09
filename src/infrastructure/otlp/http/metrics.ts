import type { Request, Response, Router } from 'express';
import { Router as createRouter } from 'express';
import { db } from '../../database/connection.js';
import { telemetry } from '../../database/telemetry-connection.js';
import { apiKeys, projects } from '../../database/schema/index.js';
import { attributeValuesOf } from '../../../server/kernel/infra/db/attribute-values.js';
import { utcMilliseconds } from '../../../server/kernel/infra/db/clickhouse-sql.js';
import { verifyApiKey, extractApiKeyFromHeader } from '../../../server/modules/identity/infra/drivers/auth/index.js';
import { eq } from 'drizzle-orm';

interface OTLPAttribute {
  key: string;
  value: {
    stringValue?: string;
    intValue?: string | number;
    doubleValue?: number;
    boolValue?: boolean;
  };
}

interface OTLPNumberDataPoint {
  attributes?: OTLPAttribute[];
  timeUnixNano: string;
  asInt?: string | number;
  asDouble?: number;
}

interface OTLPHistogramDataPoint {
  attributes?: OTLPAttribute[];
  timeUnixNano: string;
  count: string | number;
  sum?: number;
  explicitBounds?: number[];
  bucketCounts?: (string | number)[];
}

interface OTLPMetric {
  name: string;
  description?: string;
  unit?: string;
  gauge?: {
    dataPoints: OTLPNumberDataPoint[];
  };
  sum?: {
    dataPoints: OTLPNumberDataPoint[];
    isMonotonic?: boolean;
  };
  histogram?: {
    dataPoints: OTLPHistogramDataPoint[];
  };
}

interface OTLPScopeMetric {
  scope?: {
    name?: string;
    version?: string;
  };
  metrics: OTLPMetric[];
}

interface OTLPResourceMetric {
  resource?: {
    attributes?: OTLPAttribute[];
  };
  scopeMetrics: OTLPScopeMetric[];
}

interface OTLPMetricsRequest {
  resourceMetrics: OTLPResourceMetric[];
}

function extractAttributes(attrs?: OTLPAttribute[]): Record<string, unknown> {
  if (!attrs) return {};

  const result: Record<string, unknown> = {};
  for (const attr of attrs) {
    const val = attr.value;
    if (val.stringValue !== undefined) {
      result[attr.key] = val.stringValue;
    } else if (val.intValue !== undefined) {
      result[attr.key] = Number(val.intValue);
    } else if (val.doubleValue !== undefined) {
      result[attr.key] = val.doubleValue;
    } else if (val.boolValue !== undefined) {
      result[attr.key] = val.boolValue;
    }
  }
  return result;
}

function nanoToDate(nanoStr: string): Date {
  const nano = BigInt(nanoStr);
  const ms = Number(nano / BigInt(1_000_000));
  return new Date(ms);
}

function getServiceName(resourceAttrs: Record<string, unknown>): string {
  return (resourceAttrs['service.name'] as string) || 'unknown';
}

/** A data point as the `metrics` table of the telemetry database stores it. */
interface MetricRow {
  project_id: string;
  service_name: string;
  metric_name: string;
  metric_type: string;
  unit: string;
  description: string;
  timestamp: string;
  value: number | null;
  histogram_count: number | null;
  histogram_sum: number | null;
  histogram_buckets: string;
  attributes: string;
  resource_attributes: string;
  attribute_values: Record<string, string>;
}

interface PointValues {
  value?: number | null;
  histogramCount?: number | null;
  histogramSum?: number | null;
  histogramBuckets?: unknown;
}

/** The row of one data point; integers and doubles are both kept as the point's value. */
function metricRowOf(
  projectId: string,
  serviceName: string,
  metric: OTLPMetric,
  metricType: string,
  point: { timeUnixNano: string; attributes?: OTLPAttribute[] },
  resourceAttrs: Record<string, unknown>,
  values: PointValues,
): MetricRow {
  const attributes = extractAttributes(point.attributes);
  return {
    project_id: projectId,
    service_name: serviceName,
    metric_name: metric.name,
    metric_type: metricType,
    unit: metric.unit ?? '',
    description: metric.description ?? '',
    timestamp: utcMilliseconds(nanoToDate(point.timeUnixNano)),
    value: values.value ?? null,
    histogram_count: values.histogramCount ?? null,
    histogram_sum: values.histogramSum ?? null,
    histogram_buckets: values.histogramBuckets ? JSON.stringify(values.histogramBuckets) : '',
    attributes: JSON.stringify(attributes),
    resource_attributes: JSON.stringify(resourceAttrs),
    attribute_values: attributeValuesOf(attributes, resourceAttrs),
  };
}

const numberOf = (point: { asInt?: string | number; asDouble?: number }): number | null =>
  point.asDouble !== undefined ? point.asDouble : point.asInt !== undefined ? Number(point.asInt) : null;

export function createMetricsRouter(): Router {
  const router = createRouter();

  router.post('/v1/metrics', async (req: Request, res: Response) => {
    const apiKeyStr = extractApiKeyFromHeader(
      req.headers.authorization,
      req.headers['x-api-key'] as string | undefined
    );

    if (!apiKeyStr) {
      res.status(401).json({ error: 'API key required' });
      return;
    }

    const allApiKeys = await db.query.apiKeys.findMany();
    let validApiKey = null;

    for (const key of allApiKeys) {
      if (await verifyApiKey(apiKeyStr, key.keyHash)) {
        validApiKey = key;
        break;
      }
    }

    if (!validApiKey) {
      res.status(401).json({ error: 'Invalid API key' });
      return;
    }

    if (validApiKey.expiresAt && new Date() > validApiKey.expiresAt) {
      res.status(401).json({ error: 'API key expired' });
      return;
    }

    const permissions = validApiKey.permissions as string[];
    if (!permissions.includes('ingest') && !permissions.includes('admin')) {
      res.status(403).json({ error: 'API key does not have ingest permission' });
      return;
    }

    const project = await db.query.projects.findFirst({
      where: eq(projects.id, validApiKey.projectId),
    });

    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    try {
      const body = req.body as OTLPMetricsRequest;
      const metricsToInsert: MetricRow[] = [];

      for (const resourceMetric of body.resourceMetrics || []) {
        const resourceAttrs = extractAttributes(resourceMetric.resource?.attributes);
        const serviceName = getServiceName(resourceAttrs);

        for (const scopeMetric of resourceMetric.scopeMetrics || []) {
          for (const metric of scopeMetric.metrics || []) {
            if (metric.gauge) {
              for (const dp of metric.gauge.dataPoints) {
                metricsToInsert.push(metricRowOf(project.id, serviceName, metric, 'GAUGE', dp, resourceAttrs, { value: numberOf(dp) }));
              }
            }

            if (metric.sum) {
              for (const dp of metric.sum.dataPoints) {
                metricsToInsert.push(metricRowOf(project.id, serviceName, metric, 'COUNTER', dp, resourceAttrs, { value: numberOf(dp) }));
              }
            }

            if (metric.histogram) {
              for (const dp of metric.histogram.dataPoints) {
                const buckets =
                  dp.explicitBounds && dp.bucketCounts
                    ? dp.explicitBounds.map((bound, i) => ({
                        bound,
                        count: Number(dp.bucketCounts![i]),
                      }))
                    : null;

                metricsToInsert.push(
                  metricRowOf(project.id, serviceName, metric, 'HISTOGRAM', dp, resourceAttrs, {
                    histogramCount: Number(dp.count),
                    histogramSum: dp.sum ?? null,
                    histogramBuckets: buckets,
                  }),
                );
              }
            }
          }
        }
      }

      if (metricsToInsert.length > 0) {
        await telemetry.insert('metrics', metricsToInsert);
      }

      await db
        .update(apiKeys)
        .set({ lastUsedAt: new Date() })
        .where(eq(apiKeys.id, validApiKey.id));

      res.status(200).json({});
    } catch (error) {
      console.error('Error processing metrics:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}
