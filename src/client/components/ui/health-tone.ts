import type { HealthTone } from '../../lib/service-health';

/** Text color of a health tone (error rate, status), from the theme tokens. */
export const HEALTH_TONE_TEXT: Record<HealthTone, string> = {
  success: 'text-success',
  warning: 'text-warning',
  destructive: 'text-destructive',
};

/** Fill of a health tone: status dots and bars. */
export const HEALTH_TONE_FILL: Record<HealthTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
};
