import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './': the app works from any address, a repo path on GitHub Pages included. Hash routes: no server rewrite needed.
export default defineConfig({
    base: './',
    plugins: [react()],
    server: { port: 5201, strictPort: true, host: '127.0.0.1' },
    preview: { port: 5201, strictPort: true, host: '127.0.0.1' },
});
