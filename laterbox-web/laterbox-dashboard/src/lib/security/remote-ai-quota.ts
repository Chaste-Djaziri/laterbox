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
    const { data, error } = await getBillingAdminClient().rpc('consume_remote_ai_quota', { target_user_id: userId });
    if (error || typeof data !== 'number' || !Number.isSafeInteger(data) || data < 0) throw new Error('Quota unavailable');
    if (data > 0) return Response.json({ success: false, error: 'Remote AI usage limit reached.' }, { status: 429, headers: { 'Retry-After': String(data), 'Cache-Control': 'no-store' } });
    return null;
  } catch {
    return Response.json({ success: false, error: 'Remote AI temporarily unavailable.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
