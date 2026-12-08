import { PASSWORD_RESET_VALIDITY_MINUTES } from '../../../domain/password-reset.js';

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const HTML_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => HTML_ENTITIES[character] ?? character);

const SUBJECT = 'Reset your Tracklime password';
const INTRODUCTION = 'We received a request to reset the password of your Tracklime account.';
const INSTRUCTIONS = `Use the link below to choose a new password. It expires in ${PASSWORD_RESET_VALIDITY_MINUTES} minutes and can be used only once.`;
const NOT_REQUESTED = 'If you did not ask for this, ignore this email: your password stays the same.';

export function renderPasswordResetEmail(recipientName: string, link: string): RenderedEmail {
  const greeting = `Hi ${recipientName},`;
  const text = [greeting, '', INTRODUCTION, INSTRUCTIONS, '', link, '', NOT_REQUESTED, '', 'Sent by Tracklime'].join('\n');
  const safeLink = escapeHtml(link);
  const html = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
  </head>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background-color: #f4f4f5;">
    <div style="max-width: 600px; margin: 0 auto; background: #18181b; border-radius: 8px; overflow: hidden;">
      <div style="padding: 20px 24px; border-bottom: 1px solid #27272a;">
        <h1 style="margin: 0; color: #ffffff; font-size: 20px;">Reset your password</h1>
      </div>
      <div style="padding: 24px; color: #e4e4e7; font-size: 15px; line-height: 1.5;">
        <p style="margin: 0 0 16px 0;">${escapeHtml(greeting)}</p>
        <p style="margin: 0 0 16px 0;">${INTRODUCTION}</p>
        <p style="margin: 0 0 24px 0;">${INSTRUCTIONS}</p>
        <p style="margin: 0 0 24px 0;">
          <a href="${safeLink}" style="display: inline-block; padding: 12px 24px; background: #00ff80; color: #000000; font-weight: 700; text-decoration: none; border-radius: 4px;">Choose a new password</a>
        </p>
        <p style="margin: 0 0 8px 0; color: #a1a1aa; font-size: 13px;">If the button does not work, copy this address into your browser:</p>
        <p style="margin: 0 0 24px 0; font-size: 13px; word-break: break-all;"><a href="${safeLink}" style="color: #00ff80;">${safeLink}</a></p>
        <p style="margin: 0; color: #a1a1aa; font-size: 13px;">${NOT_REQUESTED}</p>
      </div>
      <div style="padding: 16px 24px; background: #0f0f10; text-align: center; color: #71717a; font-size: 12px;">
        Sent by Tracklime
      </div>
    </div>
  </body>
</html>
`;

  return { subject: SUBJECT, html, text };
}
