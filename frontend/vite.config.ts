import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const backendDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../backend');
  const backendPort = loadEnv(mode, backendDirectory, '').PORT || '4000';
  return {
    plugins: [react()],
    server: { host: '0.0.0.0', port: 5173, proxy: { '/api': `http://localhost:${backendPort}` } },
  };
});