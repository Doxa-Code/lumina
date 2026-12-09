import type { Request, Response, Router } from 'express';
import { Router as createRouter } from 'express';
import { db } from '../../database/connection.js';
import { apiKeys, projects } from '../../database/schema/index.js';
import type { IngestLogs } from '../../../server/modules/logs/application/usecases/ingest-logs.js';
import type { LogRecord } from '../../../server/modules/logs/domain/log-record.js';
import { verifyApiKey, extractApiKeyFromHeader } from '../../../server/modules/identity/infra/drivers/auth/index.js';
import { eq } from 'drizzle-orm';

interface OTLPAttribute {
  key: string;
  value: {
    stringValue?: string;
    intValue?: string | number;
    doubleValue?: number;
    boolValue?: boolean;
    arrayValue?: { values: OTLPAttribute['value'][] };
    kvlistValue?: { values: OTLPAttribute[] };
  };
}

interface OTLPLogRecord {
  timeUnixNano: string;
  observedTimeUnixNano?: string;
  severityNumber?: number;
  severityText?: string;
  body?: {
    stringValue?: string;
    kvlistValue?: { values: OTLPAttribute[] };
  };
  attributes?: OTLPAttribute[];
  traceId?: string;
  spanId?: string;
}

interface OTLPScopeLog {
  scope?: {
    name?: string;
    version?: string;
  };
  logRecords: OTLPLogRecord[];
}

interface OTLPResourceLog {
  resource?: {
    attributes?: OTLPAttribute[];
  };
  scopeLogs: OTLPScopeLog[];
}

interface OTLPLogsRequest {
  resourceLogs: OTLPResourceLog[];
}

/** An OTLP value as JSON: maps (kvlist) become nested objects, so their fields are searchable by path. */
function valueOf(value: OTLPAttribute['value']): unknown {
  if (value.stringValue !== undefined) return value.stringValue;
  if (value.intValue !== undefined) return Number(value.intValue);
  if (value.doubleValue !== undefined) return value.doubleValue;
  if (value.boolValue !== undefined) return value.boolValue;
  if (value.arrayValue) return value.arrayValue.values.map(valueOf);
  if (value.kvlistValue) return extractAttributes(value.kvlistValue.values);
  return null;
}

function extractAttributes(attrs?: OTLPAttribute[]): Record<string, unknown> {
  if (!attrs) return {};
  return Object.fromEntries(attrs.map((attr) => [attr.key, valueOf(attr.value)]));
}

function nanoToDate(nanoStr: string): Date {
  const nano = BigInt(nanoStr);
  const ms = Number(nano / BigInt(1_000_000));
  return new Date(ms);
}

function getServiceName(resourceAttrs: Record<string, unknown>): string {
  return (resourceAttrs['service.name'] as string) || 'unknown';
}

function getServiceNamespace(resourceAttrs: Record<string, unknown>): string | undefined {
  return resourceAttrs['service.namespace'] as string | undefined;
}

function extractBody(body?: OTLPLogRecord['body']): string {
  if (!body) return '';
  if (body.stringValue) return body.stringValue;
  if (body.kvlistValue) {
    return JSON.stringify(extractAttributes(body.kvlistValue.values));
  }
  return '';
}

function getSeverityText(number?: number): string {
  if (!number) return 'INFO';
  if (number <= 4) return 'TRACE';
  if (number <= 8) return 'DEBUG';
  if (number <= 12) return 'INFO';
  if (number <= 16) return 'WARN';
  if (number <= 20) return 'ERROR';
  return 'FATAL';
}

export function createLogsRouter(ingestLogs: IngestLogs): Router {
  const router = createRouter();

  router.post('/v1/logs', async (req: Request, res: Response) => {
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
      const body = req.body as OTLPLogsRequest;
      const records: LogRecord[] = [];

      for (const resourceLog of body.resourceLogs || []) {
        const resourceAttrs = extractAttributes(resourceLog.resource?.attributes);
        const serviceName = getServiceName(resourceAttrs);
        const serviceNamespace = getServiceNamespace(resourceAttrs) ?? null;

        for (const scopeLog of resourceLog.scopeLogs || []) {
          for (const logRecord of scopeLog.logRecords || []) {
            const timestamp = nanoToDate(logRecord.timeUnixNano);
            const observedTimestamp = logRecord.observedTimeUnixNano
              ? nanoToDate(logRecord.observedTimeUnixNano)
              : new Date();

            records.push({
              traceId: logRecord.traceId || null,
              spanId: logRecord.spanId || null,
              serviceName,
              serviceNamespace,
              timestamp,
              observedTimestamp,
              severityNumber: logRecord.severityNumber || 9,
              severityText: logRecord.severityText || getSeverityText(logRecord.severityNumber),
              body: extractBody(logRecord.body),
              attributes: extractAttributes(logRecord.attributes),
              resourceAttributes: resourceAttrs,
            });
          }
        }
      }

      await ingestLogs.execute({ projectId: project.id, records });

      await db
        .update(apiKeys)
        .set({ lastUsedAt: new Date() })
        .where(eq(apiKeys.id, validApiKey.id));

      res.status(200).json({});
    } catch (error) {
      console.error('Error processing logs:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}
