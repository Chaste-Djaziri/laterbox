# One-hour unread Inbox email reminders

## Behavior

The production `notifications` Supabase Edge Function runs from the existing
`laterbox-inbox-notifications` pg_cron job once per minute.

- An Inbox arrival becomes eligible when it has remained unseen for **one hour**.
  Deferred returns whose scheduled return time has passed also qualify.
- The unread flag is `item_metadata.structured_data.seen`; deleted, archived, kept,
  rescheduled and already-seen items are omitted.
- At most **40 eligible items per user** are grouped in one Resend email.
  If only one qualifies, the email contains that one item.
- New arrivals after a batch has been sent wait for their own one-hour clock,
  then enter the next batch. At most one open batch exists per user.
- Provider requests use a stable `Idempotency-Key` keyed to the database batch ID.
  Failed batches retry with exponential backoff and do not consume newer arrivals.
- The system does not depend on the iPhone being online or Laterbox being open.
- The rollout cutoff in `inbox_email_digest_config.enabled_since` prevents
  the deployment from emailing years of old unread items.
- Recipients come from the confirmed email address in `auth.users`.
- Users can opt out through `inbox_email_digest_preferences.enabled=false`.
  This is server-enforced and defaults to true if no preference row exists.

## Sensitive credentials

The existing Resend key is held in encrypted Supabase Vault under
`laterbox_unseen_email_resend_key`. The server-only RPC
`get_unseen_email_resend_key` is granted only to `service_role`.
No private key is stored in source control or sent to mobile clients.

For operations, the dispatcher will prefer a `RESEND_API_KEY` Edge Function
secret if set, otherwise it securely fetches the Vault entry.

## Verification

Check live delivery status without exposing recipients or content:

```sql
select status_code,
       content::jsonb->'email'->>'status' as email_status,
       content::jsonb->'email'->>'sent' as email_sent,
       content::jsonb->'email'->>'failed' as email_failed
from net._http_response
where content like '%"email"%'
order by created desc limit 5;
```

Inspect only counts:

```sql
select state, count(*) from public.inbox_email_digest_batches group by state;
```

No actual customer email is sent by the database validation tests. Production
delivery can be proven after a newly arriving item has stayed unread for an hour,
subject to Resend sender-domain verification and provider acceptance.

## Platform consistency

The email queue relies on the cloud unread state. A device that opens an item
while offline cannot immediately inform the server. Local changes must sync
before the queue's claim time to suppress a cloud reminder.
