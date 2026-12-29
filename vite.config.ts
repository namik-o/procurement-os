import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The sign-in link in the email points to this exact address (see supabase/config.jsonc).
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
});
