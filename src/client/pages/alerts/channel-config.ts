import type { RouterOutputs } from '../../lib/trpc';

/** A notification channel as the list shows it. */
export type Channel = RouterOutputs['alerts']['listChannels'][number];
export type ChannelType = Channel['type'];
/** A channel's settings: each channel type reads its own keys. */
export type ChannelConfig = Channel['config'];

/** What the channel form holds and hands over when it is submitted. */
export interface ChannelFormData {
  name: string;
  type: ChannelType;
  config: ChannelConfig;
  enabled: boolean;
}

function headersOf(json: string): unknown {
  if (!json) return undefined;
  try {
    return JSON.parse(json);
  } catch {
    // Headers that are not valid JSON are not sent.
    return undefined;
  }
}

/** The config as the form edits it: an email's recipients and a webhook's custom headers become text. */
export function editableConfigOf(type: ChannelType, config: ChannelConfig): ChannelConfig {
  const editable = { ...config };

  if (type === 'email' && Array.isArray(editable.recipients)) {
    editable.recipients = editable.recipients.join(', ');
  }
  if (type === 'webhook' && typeof editable.headers === 'object' && editable.headers !== null) {
    editable.headers = JSON.stringify(editable.headers, null, 2);
  }

  return editable;
}

/** The config the API stores: recipients typed as text become a list, headers typed as JSON become an object. */
export function storedConfigOf(type: ChannelType, config: ChannelConfig): ChannelConfig {
  const stored = { ...config };

  if (type === 'email' && typeof stored.recipients === 'string') {
    stored.recipients = stored.recipients
      .split(',')
      .map((email) => email.trim())
      .filter((email) => email.length > 0);
  }
  if (type === 'webhook' && typeof stored.headers === 'string') {
    stored.headers = headersOf(stored.headers);
  }

  return stored;
}
