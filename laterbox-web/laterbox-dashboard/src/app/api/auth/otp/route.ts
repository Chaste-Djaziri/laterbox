import { createClient } from '@supabase/supabase-js';
import { sendAuthOtpEmail } from '@/lib/email/auth-otp-template';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store' };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMAIL_COOLDOWN_MS = 20_000;
const IP_WINDOW_MS = 10 * 60_000;
const IP_MAX_REQUESTS = 10;

const lastSentByEmail = new Map<string, number>();
const requestsByIp = new Map<string, number[]>();

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

function checkRateLimit(email: string, ip: string, now: number): string | null {
  const lastSent = lastSentByEmail.get(email);
  if (lastSent && now - lastSent < EMAIL_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((EMAIL_COOLDOWN_MS - (now - lastSent)) / 1000);
    return `Please wait ${waitSeconds}s before requesting another code.`;
  }

  const recentIpHits = (requestsByIp.get(ip) ?? []).filter((ts) => now - ts < IP_WINDOW_MS);
  if (recentIpHits.length >= IP_MAX_REQUESTS) {
    return 'Too many code requests. Please try again in a few minutes.';
  }

  recentIpHits.push(now);
  requestsByIp.set(ip, recentIpHits);

  // Prevent unbounded memory growth in long-lived instances.
  if (lastSentByEmail.size > 2000) {
    for (const [key, ts] of lastSentByEmail) {
      if (now - ts > IP_WINDOW_MS) lastSentByEmail.delete(key);
    }
  }
  if (requestsByIp.size > 2000) {
    for (const [key, list] of requestsByIp) {
      if (list.every((ts) => now - ts > IP_WINDOW_MS)) requestsByIp.delete(key);
    }
  }

  return null;
}

function sanitizeRedirectUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    const host = parsed.hostname.toLowerCase();
    const allowed =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === 'laterbox.dev' ||
      host.endsWith('.laterbox.dev');
    return allowed ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

async function existingAuthUserByEmail(
  supabaseUrl: string,
  serviceKey: string,
  normalizedEmail: string,
): Promise<boolean> {
  const baseUrl = supabaseUrl.replace(/\/$/, '');
  const perPage = 50;

  for (let page = 1; page <= 20; page += 1) {
    const url = `${baseUrl}/auth/v1/admin/users?filter=${encodeURIComponent(normalizedEmail)}&page=${page}&per_page=${perPage}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`Unable to look up account (${response.status}).`);
    }

    const payload = (await response.json()) as { users?: Array<{ email?: string | null }> };
    const users = Array.isArray(payload.users) ? payload.users : [];
    if (users.some((u) => (u.email || '').trim().toLowerCase() === normalizedEmail)) {
      return true;
    }
    if (users.length < perPage) {
      return false;
    }
  }

  return false;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const rawEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!rawEmail || !EMAIL_PATTERN.test(rawEmail) || rawEmail.length > 320) {
      return Response.json(
        { error: 'Enter a valid email address.' },
        { status: 400, headers: NO_STORE },
      );
    }

    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || 'https://ltjisrgldssqskcylcbj.supabase.co';
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const resendKey = process.env.RESEND_API_KEY?.trim();

    if (!serviceKey || !resendKey) {
      return Response.json(
        { error: 'Custom OTP email delivery is not configured.', fallbackAllowed: true },
        { status: 503, headers: NO_STORE },
      );
    }

    const now = Date.now();
    const rateError = checkRateLimit(rawEmail, getClientIp(request), now);
    if (rateError) {
      return Response.json({ error: rateError }, { status: 429, headers: NO_STORE });
    }

    const exists = await existingAuthUserByEmail(supabaseUrl, serviceKey, rawEmail);
    if (!exists) {
      return Response.json(
        { error: 'No LaterBox account found for this email. Create an account first.' },
        { status: 404, headers: NO_STORE },
      );
    }

    const redirectTo = sanitizeRedirectUrl(body?.redirectTo);
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error: linkError } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email: rawEmail,
      options: redirectTo ? { redirectTo } : undefined,
    });

    const otpCode = data?.properties?.email_otp?.trim();
    if (linkError || !otpCode) {
      return Response.json(
        { error: linkError?.message || 'Could not generate a sign-in code. Please try again.' },
        { status: 502, headers: NO_STORE },
      );
    }

    let domain = 'app.laterbox.dev';
    if (redirectTo) {
      try {
        domain = new URL(redirectTo).host;
      } catch {
        domain = 'app.laterbox.dev';
      }
    }

    const sendResult = await sendAuthOtpEmail({
      to: rawEmail,
      code: otpCode,
      mode: 'login',
      recipientEmail: rawEmail,
      expiresInMinutes: 60,
      domain,
      apiKey: resendKey,
    });

    if (!sendResult.success) {
      return Response.json(
        { error: sendResult.error || 'Could not send your sign-in code email.' },
        { status: 502, headers: NO_STORE },
      );
    }

    lastSentByEmail.set(rawEmail, now);

    return Response.json({ success: true }, { status: 200, headers: NO_STORE });
  } catch (cause) {
    return Response.json(
      { error: cause instanceof Error ? cause.message : 'Could not send sign-in code.' },
      { status: 500, headers: NO_STORE },
    );
  }
}
