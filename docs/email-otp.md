# Email verification codes

LaterBox supports eight digit email codes on web, macOS, iOS, Android, and Windows. The same authentication screens support account confirmation after password sign up and passwordless sign in for existing accounts.

## Web Resend delivery (replaces Supabase built-in login OTP email)

On web (`laterbox-dashboard` and `laterbox-web`), requesting a passwordless login code calls `POST /api/auth/otp`:

1. Verifies the account already exists in Supabase Auth (preserving `shouldCreateUser: false` so login never creates ghost accounts).
2. Generates a real Supabase OTP via `supabaseAdmin.auth.admin.generateLink({ type: 'magiclink', email })` without firing Supabase's built-in mailer.
3. Sends a multipart HTML + plain-text email via **Resend** (`RESEND_API_KEY`, `RESEND_AUTH_FROM_EMAIL` defaulting to `LaterBox <noreply@auth.laterbox.dev>` so transactional auth reputation is isolated from the root `laterbox.dev` domain) with:
   - The contiguous numeric code first in the subject (`48291037 is your LaterBox sign-in code`), hidden preheader, unbroken HTML monospace block (`white-space: nowrap`, `user-select: all`), and clean `text/plain` body (`@app.laterbox.dev #48291037`) so Gmail automatically recognizes the code and surfaces its native **Copy code** button.
   - A unique `X-Entity-Ref-ID` header per email so Gmail never collapses consecutive OTP emails into a stale thread.
4. Verifies the submitted code client-side with `supabase.auth.verifyOtp`.

You can preview the live rendered HTML template in a browser at `/api/emails/auth-otp` (`?mode=login|signup&code=48291037`). If `RESEND_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` is absent in a local environment, the client gracefully falls back to `supabase.auth.signInWithOtp`.

## Supabase configuration (fallback & native signup emails)

In the Supabase dashboard, open **Authentication > Providers > Email** and enable **Confirm email** when new accounts must verify their address.

Then open **Authentication > Email Templates** and make both templates display the token rather than only a confirmation link:

- **Confirm signup**
  - Subject: `{{ .Token }} is your LaterBox verification code`
  - Body: copy `supabase/templates/confirm-signup.html`.
- **Magic Link**
  - Subject: `{{ .Token }} is your LaterBox sign-in code`
  - Body: copy `supabase/templates/magic-link.html`.

`{{ .Token }}` is the eight-digit code itself, not a URL. Do not place it in an anchor `href`. These templates intentionally omit `{{ .ConfirmationURL }}` because LaterBox verifies the code inside the app.

The templates use the production logo hosted at `https://laterbox.dev/branding/laterbox-logo.png`, a hidden inbox preview containing the code, and email-client-safe metadata. Email clients do not permit JavaScript, so an email cannot safely copy or submit a code on its own. LaterBox instead auto-verifies after a complete eight-digit code is pasted or supplied through operating-system AutoFill.

For example:

```html
<h2>Your LaterBox verification code</h2>
<p>Enter this eight digit code in LaterBox:</p>
<p style="font-size: 32px; font-weight: 800; letter-spacing: 8px;">{{ .Token }}</p>
<p>This code expires soon. If you did not request it, you can ignore this email.</p>
```

Set the email OTP length to `8`. Choose an expiry that balances usability and security. The repository's local Supabase configuration uses eight digits and a one hour expiry.

Passwordless sign in is restricted to existing accounts. LaterBox sends `shouldCreateUser: false`, so requesting a sign in code never creates an account silently.

## Supported flows

- Password sign up with Confirm email enabled opens the verification code screen.
- Password sign up with Confirm email disabled signs in immediately.
- **Email me a sign in code** sends a code to an existing account.
- **Send a new code** resends the correct sign up or sign in email.
- Successful verification returns to the requested destination, including a selected subscription plan or extension connection.
