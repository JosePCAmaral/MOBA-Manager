import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Endereços relativos: o mesmo build serve na raiz ou em uma pasta, como no GitHub Pages.
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        // Único no endereço, que o GitHub Pages divide entre todos os projetos da conta.
        id: '/moba-manager',
        name: 'MOBA Manager',
        short_name: 'MOBA Manager',
        description: 'Monte o draft, tome as decisões e leve o seu time à vitória.',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#060e20',
        theme_color: '#060e20',
        categories: ['games'],
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-recorte-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}', 'icone-*.png', 'assets/*.webp'],
        // As imagens do pack podem ser muitas: ficam guardadas conforme aparecem. Sem elas, vale o desenho do jogo.
        runtimeCaching: [{
          urlPattern: /\/imagens\//,
          handler: 'CacheFirst',
          options: { cacheName: 'imagens', expiration: { maxEntries: 500 } },
        }],
      },
    }),
  ],
  // Com todos os arquivos rodando juntos, um teste de 1,5 s chega a levar 5, que é o limite padrão.
  test: { include: ['testes/**/*.test.{ts,tsx}'], testTimeout: 20_000 },
})
