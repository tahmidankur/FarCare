import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };
import vercel from './vercel.json' with { type: 'json' };

// `vite preview` sends the same security headers as Vercel, so tests run
// under the real Content-Security-Policy
const securityHeaders = Object.fromEntries(
  vercel.headers.find(h => h.source === '/(.*)')!.headers.map(h => [h.key, h.value]),
);

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { target: 'es2020', sourcemap: true },
  preview: { headers: securityHeaders },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null, // registered from main.ts, so no inline script
      manifest: false, // public/manifest.json is used as it is
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,json}'],
        globIgnores: ['sw-push.js'],
        cleanupOutdatedCaches: true,
        importScripts: ['/sw-push.js'],
        // Pages: try the network, but use the saved copy after 3 seconds
        // so weak Wi-Fi never leaves a blank screen. Offline, any screen
        // falls back to the saved app shell.
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'farcare-pages',
              networkTimeoutSeconds: 3,
              precacheFallback: { fallbackURL: 'index.html' },
            },
          },
        ],
      },
    }),
  ],
});
