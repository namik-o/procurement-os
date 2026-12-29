// Writes .env.local with the address and PUBLIC key of the local database.
// Run: npm run env
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const out = execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const { API_URL, ANON_KEY } = JSON.parse(out);
writeFileSync('.env.local', `VITE_SUPABASE_URL=${API_URL}\nVITE_SUPABASE_ANON_KEY=${ANON_KEY}\n`);
console.log(`Wrote .env.local for ${API_URL}`);
