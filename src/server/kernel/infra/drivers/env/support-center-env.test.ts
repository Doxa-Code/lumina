import { describe, expect, it } from 'vitest';
import { loadSupportCenterEnv } from './support-center-env.js';

const S3 = {
  S3_ENDPOINT: 'https://s3-dev.tracklime.io',
  S3_REGION: 'us-east-1',
  S3_BUCKET: 'tracklime-dev',
  S3_ACCESS_KEY_ID: 'tracklime',
  S3_SECRET_ACCESS_KEY: 'secret',
  S3_FORCE_PATH_STYLE: 'true',
};
const AZURE = {
  AZURE_OPENAI_ENDPOINT: 'https://doxa.services.ai.azure.com/',
  AZURE_OPENAI_API_KEY: 'key',
  AZURE_OPENAI_MODEL: 'gpt-5.4-mini',
};

describe('loadSupportCenterEnv', () => {
  it('reads the object storage and the language model', () => {
    expect(loadSupportCenterEnv({ ...S3, ...AZURE })).toEqual({
      ok: true,
      value: {
        storage: { endpoint: 'https://s3-dev.tracklime.io', region: 'us-east-1', bucket: 'tracklime-dev', accessKeyId: 'tracklime', secretAccessKey: 'secret', forcePathStyle: true },
        languageModel: { endpoint: 'https://doxa.services.ai.azure.com', apiKey: 'key', model: 'gpt-5.4-mini' },
      },
    });
  });

  it('leaves each integration off while any of its variables is missing', () => {
    expect(loadSupportCenterEnv({ ...S3, S3_BUCKET: undefined, ...AZURE, AZURE_OPENAI_API_KEY: '' })).toEqual({ ok: true, value: { storage: null, languageModel: null } });
  });

  it('refuses an endpoint that is not an address, naming the variable', () => {
    const env = loadSupportCenterEnv({ ...S3, S3_ENDPOINT: 'minio' });

    expect(!env.ok && env.error.params).toEqual({ variables: 'S3_ENDPOINT' });
  });
});
