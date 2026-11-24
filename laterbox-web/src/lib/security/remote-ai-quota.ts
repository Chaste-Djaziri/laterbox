import { getBillingAdminClient } from '@/lib/billing/server';

// Charge each upstream attempt before invoking any external AI provider.
export async function enforceRemoteAiQuota(userId: string): Promise<Response | null> {
  if (process.env.REMOTE_AI_GLOBAL_DISABLED === 'true') {
    return Response.json(
      { success: false, error: 'Remote AI is temporarily paused.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const env = getCloudflareContext().env as {
      AI_GLOBAL_LIMIT?: { limit(input: { key: string }): Promise<{ success: boolean }> };
    };
    if (env.AI_GLOBAL_LIMIT && !(await env.AI_GLOBAL_LIMIT.limit({ key: 'global' })).success) {
      return Response.json(
        { success: false, error: 'Remote AI is temporarily busy.' },
        { status: 503, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } }
      );
    }
  } catch {
    // Non-Cloudflare runtime or optional binding absent.
  }
  try {
    const { data, error } = await getBillingAdminClient().rpc('consume_remote_ai_quota', { target_user_id: userId });
    if (error || typeof data !== 'number' || !Number.isSafeInteger(data) || data < 0) throw new Error('Quota unavailable');
    if (data > 0) return Response.json({ success: false, error: 'Remote AI usage limit reached.' }, { status: 429, headers: { 'Retry-After': String(data), 'Cache-Control': 'no-store' } });
    return null;
  } catch {
    return Response.json({ success: false, error: 'Remote AI temporarily unavailable.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
