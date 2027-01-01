/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };
import { APP_DESCRIPTION, APP_NAME } from './src/config.ts';

// The GitHub Pages workflow sets BASE to "/<repo>/". Locally it is "/".
const base = process.env.BASE ?? '/';
const GROUND = '#1b1024';

/** Puts the name from src/config.ts into index.html. */
function appName(): Plugin {
  return {
    name: 'app-name',
    transformIndexHtml: (html) =>
      html.replaceAll('%APP_NAME%', APP_NAME).replaceAll('%APP_DESCRIPTION%', APP_DESCRIPTION),
  };
}

/**
 * The address and key for sync end up in the published page, where anyone can read them. That is what
 * the publishable key is for: on its own it opens nothing. A secret key would open everything.
 */
function noSecretKey(): Plugin {
  return {
    name: 'no-secret-key',
    configResolved({ env }) {
      const key = String(env.VITE_SUPABASE_KEY ?? '');
      const claims = Buffer.from(key.split('.')[1] ?? '', 'base64url').toString();
      if (key.startsWith('sb_secret_') || claims.includes('service_role')) {
        throw new Error('VITE_SUPABASE_KEY is a secret key. Use the publishable key instead, and replace the secret one in Supabase.');
      }
    },
  };
}

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    appName(),
    noSecretKey(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in src/lib/offline.ts
      manifest: {
        id: base,
        name: APP_NAME,
        short_name: APP_NAME,
        description: APP_DESCRIPTION,
        lang: 'en',
        display: 'standalone',
        start_url: base,
        scope: base,
        background_color: GROUND,
        theme_color: GROUND,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
