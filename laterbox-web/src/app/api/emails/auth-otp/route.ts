import { renderAuthOtpHtml, type AuthOtpMode } from '@/lib/email/auth-otp-template';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const modeParam = searchParams.get('mode');
  const mode: AuthOtpMode = modeParam === 'signup' ? 'signup' : 'login';

  const rawCode = (searchParams.get('code') || '48291037').replace(/\D/g, '');
  const code = rawCode.length >= 6 && rawCode.length <= 8 ? rawCode : '48291037';

  const rawEmail = (searchParams.get('email') || 'alex@laterbox.dev').trim();
  const recipientEmail = rawEmail.includes('@') && rawEmail.length <= 120 ? rawEmail : 'alex@laterbox.dev';

  const themeParam = searchParams.get('theme');
  const forceTheme = themeParam === 'dark' ? 'dark' : themeParam === 'light' ? 'light' : undefined;

  const html = renderAuthOtpHtml({
    code,
    mode,
    recipientEmail,
    expiresInMinutes: 60,
    forceTheme,
  });

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'none'; img-src https:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'; sandbox",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
