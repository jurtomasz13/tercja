import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths let the built app run from any folder, for example a GitHub Pages project page.
  base: './',
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Tercja: nauka gry na pianinie',
        short_name: 'Tercja',
        description: 'Nauka gry na pianinie cyfrowym podłączonym kablem USB albo przez Bluetooth.',
        lang: 'pl',
        theme_color: '#ffffff',
        background_color: '#f4f5f7',
        display: 'standalone',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,json,mid,yaml,md,txt}'],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'source-server/**/*.test.ts'],
  },
});
