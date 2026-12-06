import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAuthOtpSubject,
  renderAuthOtpHtml,
  renderAuthOtpText,
  sendAuthOtpEmail,
} from './auth-otp-template';

test('getAuthOtpSubject places the contiguous code first for Gmail and mobile previews', () => {
  assert.equal(getAuthOtpSubject('48291037', 'login'), '48291037 is your LaterBox sign-in code');
  assert.equal(getAuthOtpSubject('48291037', 'signup'), '48291037 is your LaterBox verification code');
});

test('renderAuthOtpHtml renders a contiguous, unbroken numeric token with light and dark styling', () => {
  const html = renderAuthOtpHtml({
    code: '48291037',
    mode: 'login',
    recipientEmail: 'alex@laterbox.dev',
  });

  // Contiguous numeric code appears cleanly in preheader and body without split tags
  assert.ok(html.includes('Your LaterBox sign-in code is 48291037.'));
  assert.ok(html.includes('>48291037<') || /\s48291037\s/.test(html));
  assert.ok(!html.includes('word-break:break-all'));
  assert.ok(html.includes('white-space:nowrap'));
  assert.ok(html.includes('user-select:all'));
  assert.ok(html.includes('prefers-color-scheme: dark'));
  assert.ok(html.includes('[data-ogsc] .logo-dark'));
  assert.ok(html.includes('laterbox-logo.png'));
  assert.ok(html.includes('laterbox-logo-white.png'));
  assert.ok(html.includes('alex@laterbox.dev'));
});

test('renderAuthOtpHtml escapes recipient email to prevent HTML injection', () => {
  const html = renderAuthOtpHtml({
    code: '12345678',
    mode: 'signup',
    recipientEmail: '<script>alert(1)</script>@example.com',
  });

  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;@example.com'));
});

test('renderAuthOtpText includes clear OTP line and WebOTP/AutoFill domain tag', () => {
  const text = renderAuthOtpText({
    code: '48291037',
    mode: 'login',
    recipientEmail: 'alex@laterbox.dev',
    domain: 'app.laterbox.dev',
  });

  assert.ok(text.includes('Your LaterBox sign-in code is: 48291037'));
  assert.ok(text.includes('@app.laterbox.dev #48291037'));
});

test('sendAuthOtpEmail sends multipart HTML + plain text with unique X-Entity-Ref-ID via Resend', async () => {
  const captured: { url: string; body: Record<string, unknown> | null } = {
    url: '',
    body: null,
  };

  const result = await sendAuthOtpEmail({
    to: 'alex@laterbox.dev',
    code: '48291037',
    mode: 'login',
    apiKey: 're_test_key',
    fetchFn: (async (url: string | URL | Request, init?: RequestInit) => {
      captured.url = String(url);
      captured.body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(JSON.stringify({ id: 'email_123' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch,
  });

  assert.equal(result.success, true);
  assert.equal(result.id, 'email_123');
  assert.equal(captured.url, 'https://api.resend.com/emails');
  assert.ok(captured.body);
  assert.equal(captured.body.from, 'LaterBox <notifications@laterbox.dev>');
  assert.equal(captured.body.subject, '48291037 is your LaterBox sign-in code');
  assert.ok(typeof captured.body.html === 'string' && captured.body.html.includes('48291037'));
  assert.ok(typeof captured.body.text === 'string' && captured.body.text.includes('@app.laterbox.dev #48291037'));
  const headers = captured.body.headers as Record<string, string> | undefined;
  assert.ok(headers?.['X-Entity-Ref-ID']?.startsWith('auth-otp-login-'));
});
