import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { APP_NAME } from './src/brand.ts'

const fixedPages = ['privacy.html', 'operator.html', 'contact.html']
const themeColor = '#235743'

function applyBrand(html: string) {
  return html.replaceAll('__APP_NAME__', () => APP_NAME)
}

function publicPages(): Plugin {
  return {
    name: 'recipe-public-pages',
    transformIndexHtml: applyBrand,
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const page = request.url?.split('?')[0].slice(1)
        if (!page || !fixedPages.includes(page)) return next()

        try {
          const html = await readFile(resolve(server.config.publicDir, page), 'utf8')
          response.setHeader('Content-Type', 'text/html; charset=utf-8')
          response.end(request.method === 'HEAD' ? undefined : applyBrand(html))
        } catch (error) {
          next(error)
        }
      })
    },
    // Vite has copied public files by writeBundle. Workbox hashes them in closeBundle.
    async writeBundle({ dir }) {
      if (!dir) throw new Error('The public pages require a build output directory.')
      const apexOut = resolve(dir, '..', 'dist-apex')
      await mkdir(apexOut, { recursive: true })
      await Promise.all([
        ...fixedPages.map(async page => {
          const path = resolve(dir, page)
          await writeFile(path, applyBrand(await readFile(path, 'utf8')))
        }),
        writeFile(resolve(apexOut, 'index.html'), applyBrand(await readFile('apex/index.html', 'utf8'))),
        copyFile('apex/ads.txt', resolve(apexOut, 'ads.txt')),
        copyFile('public/pages.css', resolve(apexOut, 'pages.css')),
      ])
    },
  }
}

export default defineConfig({
  envDir: false,
  plugins: [
    react(),
    publicPages(),
    VitePWA({
      strategies: 'generateSW',
      registerType: 'prompt',
      scope: '/',
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: APP_NAME,
        short_name: APP_NAME,
        lang: 'ja',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: themeColor,
        background_color: '#f8f5ed',
        icons: [192, 512].map(size => ({
          src: `/icons/app-${size}.png`,
          sizes: `${size}x${size}`,
          type: 'image/png',
          purpose: 'any',
        })),
      },
      workbox: {
        globPatterns: ['**/*.{html,js,css,webmanifest,png,svg,ico}'],
        // The PWA plugin already adds this manifest with its own revision.
        globIgnores: ['**/node_modules/**/*', 'manifest.webmanifest'],
        navigateFallback: null,
        skipWaiting: false,
        clientsClaim: true,
      },
    }),
  ],
})
