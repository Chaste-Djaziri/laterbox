// LaterBox server-only OTP delivery. Supabase generates/verifies codes; Resend sends them.
import { createClient } from '@supabase/supabase-js';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { isIP } from 'node:net';
import { readBoundedJson, RequestBodyError } from '@/lib/security/bounded-json';
import { sendAuthOtpEmail } from '@/lib/email/auth-otp-template';

export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'private, no-store' };
type Mode = 'login' | 'signup' | 'resend_signup';
type RateLimiter = { limit(input: { key: string }): Promise<{ success: boolean }> };
type Bindings = { AUTH_OTP_IP_LIMIT?: RateLimiter; AUTH_OTP_EMAIL_LIMIT?: RateLimiter };
type Account = { id: string; email?: string | null; email_confirmed_at?: string | null };
const fail = (status: number, error: string, code?: string) =>
  Response.json({ error, ...(code ? { code } : {}) }, { status, headers: NO_STORE });

async function rateLimit(request: Request, email: string): Promise<Response | null> {
  try {
    const { env } = getCloudflareContext();
    const bindings = env as unknown as Bindings;
    if (!bindings.AUTH_OTP_IP_LIMIT || !bindings.AUTH_OTP_EMAIL_LIMIT) return fail(503, 'Email delivery is temporarily unavailable.');
    const raw = request.headers.get('cf-connecting-ip') || '';
    const ip = isIP(raw) ? raw.toLowerCase() : 'unknown';
    // Hash addresses before passing them to the shared rate limit service.
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email));
    const key = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    if (!(await bindings.AUTH_OTP_IP_LIMIT.limit({ key: ip })).success ||
        !(await bindings.AUTH_OTP_EMAIL_LIMIT.limit({ key })).success) {
      return fail(429, 'Too many code requests. Please wait a minute and try again.');
    }
    return null;
  } catch { return fail(503, 'Email delivery is temporarily unavailable.'); }
}

async function findAccount(base: string, key: string, email: string): Promise<Account | null> {
  for (let page = 1; page <= 20; page++) {
    const response = await fetch(`${base.replace(/\/$/, '')}/auth/v1/admin/users?filter=${encodeURIComponent(email)}&page=${page}&per_page=50`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: 'no-store',
    });
    if (!response.ok) throw new Error('Account lookup unavailable');
    const payload = await response.json() as { users?: Account[] };
    if (!Array.isArray(payload.users)) throw new Error('Invalid account lookup response');
    const found = payload.users.find(user => user.email?.trim().toLowerCase() === email);
    if (found) return found;
    if (payload.users.length < 50) return null;
  }
  throw new Error('Account lookup incomplete');
}

export async function POST(request: Request) {
  try {
    const body = await readBoundedJson(request, 8192) as Record<string, unknown> | null;
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!email || email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, 'Enter a valid email address.');
    const mode = (body?.mode ?? 'login') as Mode;
    if (!['login', 'signup', 'resend_signup'].includes(mode)) return fail(400, 'Invalid email action.');
    const password = typeof body?.password === 'string' ? body.password : '';
    if (mode === 'signup' && (password.length < 6 || new TextEncoder().encode(password).length > 72)) return fail(400, 'Enter a password between 6 and 72 bytes.');
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || 'https://ltjisrgldssqskcylcbj.supabase.co';
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (!serviceKey || !resendKey) return fail(503, 'Email delivery is temporarily unavailable.');
    const denied = await rateLimit(request, email);
    if (denied) return denied;

    const account = await findAccount(url, serviceKey, email);
    if (mode !== 'signup' && !account) return fail(404, 'No LaterBox account found for this email. Create an account first.', 'user_not_found');
    if (mode !== 'login' && account?.email_confirmed_at) return fail(409, 'Account already exists. Sign in with your password or a code.', 'email_exists');
    // Keep redirect domains fixed; the OTP is typed into the originating client.
    const domain = new URL(request.url).hostname === 'admin.laterbox.dev' ? 'admin.laterbox.dev' : 'app.laterbox.dev';
    const redirectTo = `https://${domain}/${domain.startsWith('admin.') ? 'admin' : 'inbox'}`;
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    // Signup generateLink resends the confirmation token for an existing unconfirmed
    // account without changing its password. A resend cannot intentionally create a new account.
    const result = mode === 'login'
      ? await admin.auth.admin.generateLink({ type: 'magiclink', email, options: { redirectTo } })
      : await admin.auth.admin.generateLink({ type: 'signup', email, password: password || crypto.randomUUID() + 'Aa1!', options: { redirectTo } });
    const otp = result.data?.properties?.email_otp?.trim();
    if (result.error || !otp || !/^\d{6,8}$/.test(otp)) {
      if (result.error?.code === 'email_exists' || result.error?.code === 'user_already_exists') return fail(409, 'Account already exists. Sign in with your password or a code.', 'email_exists');
      return fail(502, 'Could not generate a verification code. Please try again.');
    }
    const sent = await sendAuthOtpEmail({ to: email, code: otp, mode: mode === 'login' ? 'login' : 'signup', recipientEmail: email, expiresInMinutes: 60, domain, apiKey: resendKey });
    if (!sent.success) return fail(502, 'Could not send your verification email. Please try again.');
    return Response.json({ success: true, ...(mode === 'signup' ? { requiresConfirmation: true, userId: result.data.user?.id } : {}) }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof RequestBodyError) return fail(error.status, error.message);
    return fail(500, 'Could not send your verification code. Please try again.');
  }
}
