// laterbox-web/laterbox-dashboard/scripts/cloudflare-production.mjs
// Local production helper. CI should supply build-time and Worker runtime variables separately.
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const mode = process.argv[2];
if (!['validate', 'build', 'sync-secrets', 'deploy'].includes(mode)) throw new Error('Expected validate, build, sync-secrets or deploy');
const env = parseEnv(await readFile(new URL('../.env', import.meta.url), 'utf8'));
const local = parseEnv(await readFile(new URL('../.env.local', import.meta.url), 'utf8').catch(() => ''));
const planNames = ['PLUS','PLUS50','VAULT','VAULT250','VAULT500','VAULT1TB','VAULT2TB'].flatMap(tier => ['MONTHLY','YEARLY'].map(period => `WHOP_${tier}_${period}_REFERRAL_TRIAL_PLAN_ID`));
const required = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'WHOP_COMPANY_API_KEY', 'WHOP_SANDBOX', 'RESEND_API_KEY', ...planNames];
const missing = required.filter(key => !env[key]);
if (missing.length) throw new Error('Missing production variables: ' + missing.join(', '));
if (!/^https:\/\/[\w.-]+\.supabase\.co\/?$/.test(env.NEXT_PUBLIC_SUPABASE_URL) || env.WHOP_SANDBOX !== 'false') throw new Error('Production Supabase and live Whop configuration required');
const localOnly = Object.keys(local).filter(key => !(key in env));
if (localOnly.length) throw new Error('Missing production overrides: ' + localOnly.join(', '));
const origins = { NEXT_PUBLIC_APP_ORIGIN: 'https://app.laterbox.dev', NEXT_PUBLIC_MARKETING_ORIGIN: 'https://laterbox.dev', NEXT_PUBLIC_DOCS_ORIGIN: 'https://docs.laterbox.dev' };
const prodEnv = { ...process.env, ...env, ...origins, NODE_ENV: 'production', NEXTJS_ENV: 'production' };
// Public plan IDs and origins remain in Wrangler vars. Upload only independently supplied bindings.
const secretNames = [
  'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY',
  'WHOP_COMPANY_API_KEY', 'WHOP_CLIENT_ID', 'WHOP_CLIENT_SECRET', 'WHOP_OAUTH_REDIRECT_URI', 'WHOP_BUSINESS_ID',
  'EARN_OAUTH_COOKIE_SECRET', 'EARN_CRON_SECRET', 'GEMINI_API_KEY', 'RESEND_API_KEY', 'RESEND_AUTH_FROM_EMAIL',
  'AUTHORIZED_PARTIES', 'NEXT_PUBLIC_WHOP_APP_ID', 'NEXT_PUBLIC_PADDLE_ENV', 'NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY', 'BETTERSTACK_UPTIME_TOKEN', 'BETTER_STACK_API_TOKEN',
  'BETTERSTACK_API_TOKEN', 'REMOTE_AI_GLOBAL_DISABLED', 'PADDLE_API_KEY', 'PADDLE_SANDBOX_API_KEY',
  ...planNames,
];
const payload = Object.fromEntries(secretNames.filter(key => env[key]).map(key => [key, env[key]]));
function run(args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn('npx', ['--no-install', ...args], { cwd: root, env: prodEnv, stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve() : reject(new Error('Cloudflare command failed: ' + code)));
    if (input) child.stdin.end(input);
  });
}
if (mode === 'validate') console.log('Dashboard production configuration validated.');
if (mode === 'build' || mode === 'deploy') await run(['opennextjs-cloudflare', 'build']);
if (mode === 'deploy') await run(['opennextjs-cloudflare', 'deploy']);
if (mode === 'sync-secrets') await run(['wrangler', 'secret', 'bulk', '--name', 'laterbox-dashboard'], JSON.stringify(payload));
