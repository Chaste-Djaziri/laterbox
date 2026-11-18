// supabase/functions/notifications/unseen-email.ts
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.112.0';

type DigestItem = {
  id: string;
  title: string;
  url?: string | null;
  type?: string | null;
  description?: string | null;
  arrival_at: string;
};
type Digest = { id: string; user_id: string; to: string; items: DigestItem[] };

const escape = (text: string): string => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

function render(digest: Digest) {
  const count = digest.items.length;
  const subject = count === 1
    ? '1 unread item is waiting in your Laterbox inbox'
    : `${count} unread items are waiting in your Laterbox inbox`;
  const lines = digest.items.map((item) => {
    const title = escape(String(item.title || 'Saved item').slice(0, 200));
    const summary = escape(String(item.description || '').slice(0, 220));
    const link = `https://app.laterbox.dev/item/${encodeURIComponent(item.id)}`;
    return `<tr><td style="padding:14px 18px;border-bottom:1px solid #e9e9e3">
      <a href="${link}" style="font-size:15px;font-weight:700;color:#171711;text-decoration:none">${title}</a>
      ${summary ? `<p style="margin:7px 0 0;font-size:13px;color:#62655c;line-height:1.5">${summary}</p>` : ''}
      <p style="margin:7px 0 0"><a href="${link}" style="font-size:12px;color:#3d4940">Review item →</a></p>
    </td></tr>`;
  }).join('');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"></head>
    <body style="margin:0;background:#f4f4ef;color:#171711;font-family:Arial,Helvetica,sans-serif">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:20px;overflow:hidden">
        <tr><td style="padding:24px 24px 18px;background:#e6edb0">
          <strong style="font-size:23px">Laterbox</strong><p style="margin:8px 0 0;font-size:14px">Saved for later. Ready when you are.</p>
        </td></tr>
        <tr><td style="padding:24px 24px 10px"><h1 style="font-size:21px;line-height:1.35;margin:0">
          ${count === 1 ? 'You have an unread item' : `You have ${count} unread items`}
        </h1><p style="color:#5b5c54;line-height:1.6;font-size:14px">
          ${count === 1 ? 'This item has been waiting' : 'These items have been waiting'} for at least one hour.
          Here’s your reminder to revisit ${count === 1 ? 'it' : 'them'}.</p></td></tr>
        <tr><td><table role="presentation" cellpadding="0" cellspacing="0" width="100%">${lines}</table></td></tr>
        <tr><td style="padding:24px"><a href="https://app.laterbox.dev/inbox"
          style="display:inline-block;padding:13px 20px;border-radius:10px;background:#171711;color:#fff;text-decoration:none;font-weight:700;font-size:14px">
          Open my Inbox</a></td></tr>
        <tr><td style="padding:0 24px 24px;color:#777;font-size:12px;line-height:1.5">
          You receive these reminders for items you haven't opened. 
          <a href="https://app.laterbox.dev/settings/notifications" style="color:#3e4835">Notification settings</a>
        </td></tr></table></td></tr></table></body></html>`;
  const text = [subject, '', ...digest.items.map(item =>
    `${item.title || 'Saved item'}\nhttps://app.laterbox.dev/item/${encodeURIComponent(item.id)}`
  ), '', 'Open Inbox: https://app.laterbox.dev/inbox'].join('\n');
  return { subject, html, text };
}

/**
 * Runs inside the existing minute-based notification dispatcher.
 * Missing Resend configuration is fail-closed: do not claim batches or lose reminders.
 */
export async function sendUnseenEmailDigests(db: SupabaseClient) {
  // Prefer a directly configured function secret. Supabase Vault is the
  // encrypted fallback when the management API cannot set Edge secrets.
  let apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) {
    const vault = await db.rpc('get_unseen_email_resend_key');
    apiKey = typeof vault.data === 'string' ? vault.data : undefined;
    if (vault.error) return { status: 'resend_vault_error', code: vault.error.code || 'unknown', sent: 0, failed: 0 };
  }
  if (!apiKey) return { status: 'resend_vault_empty', sent: 0, failed: 0 };
  const { data, error } = await db.rpc('claim_unseen_email_digests');
  if (error) {
    // No recipient details, item titles, or credentials in logs.
    return { status: 'claim_failed', sent: 0, failed: 0 };
  }
  const batches = (data || []) as Digest[];
  let sent = 0;
  let failed = 0;
  // Cap parallel connections to keep the dispatcher within edge limits.
  for (let i = 0; i < batches.length; i += 5) {
    await Promise.all(batches.slice(i, i + 5).map(async batch => {
      try {
        const email = render(batch);
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': `laterbox-unseen-${batch.id}`
          },
          body: JSON.stringify({
            from: Deno.env.get('RESEND_FROM_EMAIL') || 'Laterbox <notifications@laterbox.dev>',
            to: [batch.to],
            subject: email.subject,
            html: email.html,
            text: email.text,
            tags: [{ name: 'category', value: 'unseen_inbox_reminder' }]
          }),
          signal: AbortSignal.timeout(15000)
        });
        if (!response.ok) throw new Error('Resend returned non-success');
        const result = await response.json() as { id?: string };
        const completion = await db.rpc('complete_unseen_email_digest', {
          p_batch_id: batch.id, p_success: true, p_provider_id: result.id || null
        });
        if (completion.error) throw new Error('Unable to mark digest sent');
        sent++;
      } catch {
        failed++;
        // Retain the same batch and provider idempotency key on retry.
        await db.rpc('complete_unseen_email_digest', {
          p_batch_id: batch.id, p_success: false, p_provider_id: null
        });
      }
    }));
  }
  return { status: 'processed', sent, failed };
}
