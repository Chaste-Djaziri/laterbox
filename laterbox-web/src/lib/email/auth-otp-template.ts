export type AuthOtpMode = 'login' | 'signup';

export interface AuthOtpTemplateOptions {
  code: string;
  mode?: AuthOtpMode;
  recipientEmail?: string;
  expiresInMinutes?: number;
  domain?: string;
  /** Optional preview override; omit for real sent emails so email clients pick automatically. */
  forceTheme?: 'light' | 'dark';
}

export interface SendAuthOtpEmailOptions extends AuthOtpTemplateOptions {
  to: string;
  from?: string;
  apiKey?: string;
  fetchFn?: typeof fetch;
}

export interface SendAuthOtpEmailResult {
  success: boolean;
  id?: string;
  error?: string;
}

export function escapeHtml(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function normalizeCode(rawCode: string): string {
  // Keep Supabase template placeholder intact when rendering static template files.
  const trimmed = rawCode.trim();
  if (trimmed === '{{ .Token }}') return trimmed;
  return trimmed.replace(/\s+/g, '');
}

function expiryPhrase(minutes: number): string {
  if (minutes === 60) return '1 hour';
  if (minutes % 60 === 0 && minutes > 60) return `${minutes / 60} hours`;
  return `${minutes} minutes`;
}

export function getAuthOtpSubject(mode: AuthOtpMode = 'login'): string {
  return mode === 'signup'
    ? 'Your Verification Code - LaterBox'
    : 'Your Sign-In Code - LaterBox';
}

/**
 * Plain-text OTP email formatted for Gmail OTP extraction, Apple Mail,
 * and compatible domain-bound autofill clients.
 */
export function renderAuthOtpText(options: AuthOtpTemplateOptions): string {
  const mode: AuthOtpMode = options.mode ?? 'login';
  const code = normalizeCode(options.code);
  const expires = expiryPhrase(options.expiresInMinutes ?? 60);
  const domain = (options.domain || 'app.laterbox.dev').replace(/^https?:\/\//, '').replace(/\/.*$/, '');

  const heading = mode === 'signup'
    ? 'Your one-time password for verifying your LaterBox email address is:'
    : 'Your one-time password for signing in to LaterBox is:';

  const actionLine = mode === 'signup'
    ? 'Enter this one-time verification code in LaterBox to confirm your email and finish creating your account.'
    : 'Enter this one-time sign-in code in LaterBox to sign in to your account.';

  const lines = [
    heading,
    '',
    code,
    '',
    actionLine,
    `This code expires in ${expires} and can only be used once.`,
  ];

  if (options.recipientEmail) {
    lines.push('', `Requested for: ${options.recipientEmail.trim()}`);
  }

  lines.push(
    '',
    mode === 'signup'
      ? 'If you did not create a LaterBox account, you can safely ignore this email.'
      : 'If you did not request this sign-in code, you can safely ignore this email.',
    '',
    'LaterBox — Put it here. Find it later.',
    'https://laterbox.dev',
    '',
    `@${domain} #${code}`,
  );

  return lines.join('\n');
}

/**
 * Responsive HTML OTP email with a clearly labelled, contiguous code.
 * Gmail and other clients decide whether to offer native code extraction.
 */
export function renderAuthOtpHtml(options: AuthOtpTemplateOptions): string {
  const mode: AuthOtpMode = options.mode ?? 'login';
  const code = normalizeCode(options.code);
  const safeCode = escapeHtml(code);
  const expiresMinutes = options.expiresInMinutes ?? 60;
  const expires = expiryPhrase(expiresMinutes);
  const safeRecipient = options.recipientEmail ? escapeHtml(options.recipientEmail.trim()) : '';

  const isSignup = mode === 'signup';
  const titleText = isSignup ? 'Your LaterBox verification code' : 'Your LaterBox sign-in code';
  const eyebrowText = isSignup ? 'VERIFY YOUR EMAIL' : 'SECURE SIGN IN';
  const headingText = isSignup ? 'Confirm your email' : 'Your sign-in code';
  const leadText = isSignup
    ? 'Your one-time password for verifying your LaterBox email address is:'
    : 'Your one-time password for signing in to LaterBox is:';
  const ignoreText = isSignup
    ? 'If you did not create a LaterBox account, you can safely ignore this email.'
    : 'If you did not request this sign-in code, you can safely ignore this email.';
  const preheaderText = isSignup
    ? 'Use your one-time password to verify your LaterBox email address.'
    : 'Use your one-time password to sign in to LaterBox.';

  const preheaderSpacer = '&nbsp;&zwnj;'.repeat(36);

  const recipientRow = safeRecipient
    ? `<p style="margin:0 0 6px; color:#5a5952; font-size:13px; line-height:19px;" class="muted-text">Requested for <strong style="color:#171711; font-weight:700;" class="primary-text">${safeRecipient}</strong></p>`
    : '';

  const forceDark = options.forceTheme === 'dark';
  const forceLight = options.forceTheme === 'light';

  const darkRules = `
        body, .email-bg { background-color: #181a1c !important; color: #f6f6f2 !important; }
        .hairline { border-bottom-color: #2e3236 !important; border-top-color: #2e3236 !important; }
        .badge-pill { background-color: #26292d !important; border-color: #363a40 !important; color: #c7cac6 !important; }
        .primary-text { color: #f6f6f2 !important; }
        .muted-text { color: #a8aba7 !important; }
        .otp-vault { background-color: #222528 !important; border-color: #34383d !important; }
        .footer-link { color: #c7cac6 !important; }
        .logo-light { display: none !important; max-height: 0 !important; overflow: hidden !important; mso-hide: all !important; }
        .logo-dark { display: block !important; max-height: none !important; overflow: visible !important; }`;

  const ogscRules = `
      [data-ogsc] .email-bg, [data-ogsb] .email-bg { background-color: #181a1c !important; color: #f6f6f2 !important; }
      [data-ogsc] .hairline, [data-ogsb] .hairline { border-bottom-color: #2e3236 !important; border-top-color: #2e3236 !important; }
      [data-ogsc] .badge-pill, [data-ogsb] .badge-pill { background-color: #26292d !important; border-color: #363a40 !important; color: #c7cac6 !important; }
      [data-ogsc] .primary-text, [data-ogsb] .primary-text { color: #f6f6f2 !important; }
      [data-ogsc] .muted-text, [data-ogsb] .muted-text { color: #a8aba7 !important; }
      [data-ogsc] .otp-vault, [data-ogsb] .otp-vault { background-color: #222528 !important; border-color: #34383d !important; }
      [data-ogsc] .footer-link, [data-ogsb] .footer-link { color: #c7cac6 !important; }
      [data-ogsc] .logo-light, [data-ogsb] .logo-light { display: none !important; max-height: 0 !important; overflow: hidden !important; }
      [data-ogsc] .logo-dark, [data-ogsb] .logo-dark { display: block !important; max-height: none !important; overflow: visible !important; }`;

  const themeCss = forceDark
    ? darkRules
    : forceLight
      ? ''
      : `@media (prefers-color-scheme: dark) {${darkRules}
      }${ogscRules}`;

  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="x-apple-disable-message-reformatting" />
    <meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no" />
    <meta name="color-scheme" content="light dark" />
    <meta name="supported-color-schemes" content="light dark" />
    <title>${escapeHtml(titleText)}</title>
    <style>
      :root {
        color-scheme: light dark;
        supported-color-schemes: light dark;
      }
      @media only screen and (max-width: 480px) {
        .outer-pad { padding: 28px 20px !important; }
        .heading-h1 { font-size: 26px !important; line-height: 32px !important; }
        .otp-code { font-size: 26px !important; letter-spacing: 5px !important; padding-left: 5px !important; line-height: 34px !important; }
      }
      ${themeCss}
    </style>
  </head>
  <body class="email-bg" style="margin:0; padding:0; background-color:#f4f2ea; color:#171711; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing:antialiased;">
    <div style="display:none; max-height:0; overflow:hidden; mso-hide:all; opacity:0; font-size:1px; line-height:1px; color:transparent;">
      ${preheaderText}
    </div>
    <div style="display:none; max-height:0; overflow:hidden; mso-hide:all; font-size:1px; line-height:1px;">
      ${preheaderSpacer}
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="email-bg" style="width:100%; border-collapse:collapse; background-color:#f4f2ea;">
      <tr>
        <td align="center" class="outer-pad" style="padding:48px 24px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%; max-width:520px; border-collapse:collapse; background-color:transparent;">
            <tr>
              <td class="hairline" style="padding:0 0 24px; border-bottom:1px solid #e2dfd4;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%; border-collapse:collapse;">
                  <tr>
                    <td align="left" valign="middle">
                      <a href="https://laterbox.dev" target="_blank" rel="noopener noreferrer" style="display:inline-block; text-decoration:none;">
                        <img src="https://laterbox.dev/branding/laterbox-logo.png" width="148" alt="LaterBox" border="0" class="logo-light" style="display:block; width:148px; max-width:100%; height:auto; border:0; outline:none; text-decoration:none;" />
                        <!--[if !mso]><!-->
                        <img src="https://laterbox.dev/branding/laterbox-logo-white.png" width="148" alt="LaterBox" border="0" class="logo-dark" style="display:none; max-height:0; overflow:hidden; width:148px; max-width:100%; height:auto; border:0; outline:none; text-decoration:none;" />
                        <!--<![endif]-->
                      </a>
                    </td>
                    <td align="right" valign="middle">
                      <span class="badge-pill" style="display:inline-block; padding:5px 11px; border-radius:999px; background-color:#ebe8de; border:1px solid #ddd9cc; color:#6b6a62; font-size:10px; font-weight:800; letter-spacing:0.9px; line-height:14px; text-transform:uppercase; white-space:nowrap;">
                        One-time code
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 0 0;">
                <p class="muted-text" style="margin:0 0 10px; color:#6b6a62; font-size:11px; font-weight:800; letter-spacing:1.2px; line-height:16px; text-transform:uppercase;">
                  ${eyebrowText}
                </p>
                <h1 class="heading-h1 primary-text" style="margin:0 0 12px; color:#171711; font-size:32px; font-weight:800; letter-spacing:-0.8px; line-height:38px;">
                  ${headingText}
                </h1>
                <p class="muted-text" style="margin:0 0 28px; color:#5a5952; font-size:15px; line-height:24px;">
                  ${leadText}
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="otp-vault" style="width:100%; border-collapse:separate; background-color:#171711; border:1px solid #2b2d2f; border-radius:18px;">
                  <tr>
                    <td align="center" style="padding:24px 18px 26px;">
                      <p style="margin:0 0 10px; color:#a3a6a3; font-size:11px; font-weight:700; letter-spacing:1.3px; line-height:14px; text-transform:uppercase;">
                        Verification code
                      </p>
                      <p class="otp-code" style="margin:0; padding-left:8px; color:#ffffff; font-family:ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace; font-size:34px; font-weight:800; letter-spacing:8px; line-height:42px; text-align:center; white-space:nowrap; font-variant-numeric:tabular-nums; user-select:all; -webkit-user-select:all;">${safeCode}</p>
                      <p style="margin:12px 0 0; color:#a3a6a3; font-size:12px; font-weight:500; line-height:18px;">
                        Expires in ${escapeHtml(expires)} &middot; Single use only
                      </p>
                      <p style="margin:8px 0 0; color:#d5d6d2; font-size:12px; line-height:18px;">Select the code above to copy it.</p>
                    </td>
                  </tr>
                </table>

                <div style="margin-top:26px;">
                  ${recipientRow}
                  <p class="muted-text" style="margin:0; color:#6b6a62; font-size:13px; line-height:20px;">
                    Never share this verification code with anyone. LaterBox support will never ask for it.
                  </p>
                  <p class="muted-text" style="margin:12px 0 0; color:#77766f; font-size:13px; line-height:20px;">
                    ${ignoreText}
                  </p>
                </div>
              </td>
            </tr>
            <tr>
              <td class="hairline" style="padding:28px 0 0;">
                <p class="muted-text hairline" style="margin:0; padding-top:20px; border-top:1px solid #e2dfd4; color:#85837b; font-size:12px; line-height:18px;">
                  LaterBox &middot; Put it here. Find it later. &middot;
                  <a href="https://laterbox.dev" target="_blank" rel="noopener noreferrer" class="footer-link" style="color:#5a5952; text-decoration:underline;">laterbox.dev</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendAuthOtpEmail(
  options: SendAuthOtpEmailOptions,
): Promise<SendAuthOtpEmailResult> {
  const apiKey = options.apiKey || process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      success: false,
      error: 'RESEND_API_KEY is not configured.',
    };
  }

  const recipient = options.to.trim();
  if (!recipient || !recipient.includes('@')) {
    return {
      success: false,
      error: 'Invalid recipient email address.',
    };
  }

  const code = normalizeCode(options.code);
  if (!/^\d{6,8}$/.test(code)) {
    return {
      success: false,
      error: 'Invalid verification code.',
    };
  }

  const mode: AuthOtpMode = options.mode ?? 'login';
  const from =
    options.from ||
    process.env.RESEND_AUTH_FROM_EMAIL?.trim() ||
    'LaterBox <noreply@auth.laterbox.dev>';
  const subject = getAuthOtpSubject(mode);
  const html = renderAuthOtpHtml({
    ...options,
    code,
    mode,
    recipientEmail: options.recipientEmail ?? recipient,
  });
  const text = renderAuthOtpText({
    ...options,
    code,
    mode,
    recipientEmail: options.recipientEmail ?? recipient,
  });

  // Bind the experimental OTP-Token header to a trusted HTTPS app origin.
  const otpOrigin = options.domain === 'admin.laterbox.dev'
    ? 'https://admin.laterbox.dev'
    : 'https://app.laterbox.dev';
  const uniqueRef = `auth-otp-${mode}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const customFetch = options.fetchFn || fetch;

  try {
    const response = await customFetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject,
        html,
        text,
        headers: {
          'X-Entity-Ref-ID': uniqueRef,
          'OTP-Token': `"${code}"; origin="${otpOrigin}"`,
        },
        tags: [
          { name: 'category', value: 'auth_otp' },
          { name: 'mode', value: mode },
        ],
      }),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const errMsg = data?.message || data?.error || `Resend API returned status ${response.status}`;
      return {
        success: false,
        error: typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg),
      };
    }

    return {
      success: true,
      id: typeof data?.id === 'string' ? data.id : undefined,
    };
  } catch (cause) {
    return {
      success: false,
      error: cause instanceof Error ? cause.message : 'Network error sending OTP email via Resend.',
    };
  }
}
