import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// base: la app vive en https://<usuario>.github.io/desliz/ (no en la raíz del dominio)
export default defineConfig({
  base: '/desliz/',
  plugins: [
    react(),
    // PWA: genera el manifest (lo que hace "instalable" la app) y un service worker
    // que guarda todos los archivos en el iPhone para que funcione sin conexión.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Desliz',
        short_name: 'Desliz',
        description: 'Tu feed personal: eje profundo + carriles de salida.',
        lang: 'es-MX',
        start_url: '/desliz/',
        scope: '/desliz/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0b0b0f',
        theme_color: '#0b0b0f',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,json}'],
        globIgnores: ['lotes/**'], // los lotes se piden en vivo (Buscar lotes nuevos), no se guardan en el precache
        navigateFallback: '/desliz/index.html',
      },
    }),
  ],
})
