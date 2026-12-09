import { describe, expect, it } from 'vitest';
import { FEATURE_DOCS } from './feature-docs';
import { featureScreenOf, screensBySlug } from './docs-screens';

describe('screensBySlug', () => {
  it('names each screenshot by the feature its file is named after', () => {
    expect(
      screensBySlug({
        '../../assets/docs-screens/logs.webp': '/assets/logs-a1b2.webp',
        '../../assets/docs-screens/service-map.webp': '/assets/service-map-c3d4.webp',
      }),
    ).toEqual({ logs: '/assets/logs-a1b2.webp', 'service-map': '/assets/service-map-c3d4.webp' });
  });
});

describe('featureScreenOf', () => {
  it('has a screenshot for every feature of the docs', () => {
    for (const feature of FEATURE_DOCS) expect(featureScreenOf(feature.slug), feature.slug).not.toBeNull();
  });

  it('has none for a feature that does not exist', () => {
    expect(featureScreenOf('nope')).toBeNull();
  });
});
