import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import cardImageHandler from './api/card-image';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), {
    name: 'card-image-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/api/card-image') return next();
        void cardImageHandler(req, res).catch(next);
      });
    },
  }],
  build: { assetsInlineLimit: (filename) => filename.endsWith('.json') ? false : undefined },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/api/ua-proxy': {
        target: 'https://www.unionarena-tcg.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/ua-proxy/, ''),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.unionarena-tcg.com/jp/cardlist/',
        },
      },
      '/api/tcg-plus': {
        target: 'https://api.bandai-tcg-plus.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/tcg-plus/, ''),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.bandai-tcg-plus.com/',
          'Origin': 'https://www.bandai-tcg-plus.com',
        },
      },
    },
  },
});
