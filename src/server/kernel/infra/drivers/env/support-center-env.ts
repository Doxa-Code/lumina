import { z } from 'zod';
import { type Either, left, right } from '../../../../../shared/either.js';
import { InvalidEnvironmentError } from './env.js';

/** The object storage (S3 API: MinIO, AWS S3, R2...) where source maps and session recordings are kept. */
export interface StorageSettings {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** MinIO answers buckets in the path, not in the host name. */
  forcePathStyle: boolean;
}

/** The language model of the support assistant (Azure AI, OpenAI chat completions API). */
export interface LanguageModelSettings {
  endpoint: string;
  apiKey: string;
  model: string;
}

/** The integrations of the support center. Each one is off (null) until all of its variables are set. */
export interface SupportCenterEnv {
  storage: StorageSettings | null;
  languageModel: LanguageModelSettings | null;
}

const optional = <Schema extends z.ZodTypeAny>(schema: Schema) =>
  z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? undefined : value), schema.optional());
const address = optional(z.string().url().regex(/^https?:\/\//));

const variables = z.object({
  S3_ENDPOINT: address,
  S3_REGION: optional(z.string()),
  S3_BUCKET: optional(z.string()),
  S3_ACCESS_KEY_ID: optional(z.string()),
  S3_SECRET_ACCESS_KEY: optional(z.string()),
  S3_FORCE_PATH_STYLE: optional(z.enum(['true', 'false'])),
  AZURE_OPENAI_ENDPOINT: address,
  AZURE_OPENAI_API_KEY: optional(z.string()),
  AZURE_OPENAI_MODEL: optional(z.string()),
});

export function loadSupportCenterEnv(source: Record<string, string | undefined>): Either<InvalidEnvironmentError, SupportCenterEnv> {
  const parsed = variables.safeParse(source);
  if (!parsed.success) {
    return left(new InvalidEnvironmentError([...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))]));
  }
  const vars = parsed.data;
  const storage =
    vars.S3_ENDPOINT && vars.S3_BUCKET && vars.S3_ACCESS_KEY_ID && vars.S3_SECRET_ACCESS_KEY
      ? {
          endpoint: vars.S3_ENDPOINT,
          region: vars.S3_REGION ?? 'us-east-1',
          bucket: vars.S3_BUCKET,
          accessKeyId: vars.S3_ACCESS_KEY_ID,
          secretAccessKey: vars.S3_SECRET_ACCESS_KEY,
          forcePathStyle: vars.S3_FORCE_PATH_STYLE === 'true',
        }
      : null;
  const languageModel =
    vars.AZURE_OPENAI_ENDPOINT && vars.AZURE_OPENAI_API_KEY && vars.AZURE_OPENAI_MODEL
      ? { endpoint: vars.AZURE_OPENAI_ENDPOINT.replace(/\/+$/, ''), apiKey: vars.AZURE_OPENAI_API_KEY, model: vars.AZURE_OPENAI_MODEL }
      : null;
  return right({ storage, languageModel });
}
