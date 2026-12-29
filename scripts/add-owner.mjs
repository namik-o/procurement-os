// Creates a login on the LOCAL database and makes it an owner.
// Run: npm run owner -- you@example.com
// No real email is sent locally: open http://127.0.0.1:56324 to see the sign-in link.
import { execFileSync } from 'node:child_process';

const email = process.argv[2]?.trim().toLowerCase();
if (!email?.includes('@')) {
  console.error('Usage: npm run owner -- you@example.com');
  process.exit(1);
}

// The secret key is read from the running local stack and is never saved.
const out = execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const { API_URL, SERVICE_ROLE_KEY } = JSON.parse(out);
const headers = { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' };

async function call(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, { ...options, headers: { ...headers, ...options.headers } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path}: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

const { users } = await call('/auth/v1/admin/users?per_page=1000');
const user = users.find((u) => u.email === email)
  ?? await call('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, email_confirm: true }) });

await call('/rest/v1/app_owners', {
  method: 'POST',
  body: JSON.stringify({ user_id: user.id }),
  headers: { Prefer: 'resolution=ignore-duplicates' },
});
console.log(`${email} is an owner of the local database.`);
