import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'backoffice-dev-root-rewrite',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use((req, _res, next) => {
            if (req.url === '/' || req.url?.startsWith('/?')) {
              req.url = req.url.replace(/^\/(\?.*)?$/, '/backoffice.html$1');
            }
            next();
          });
        },
      },
      {
        name: 'standalone-backoffice-dist',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist-backoffice');
          const htmlSrc = path.join(distDir, 'backoffice.html');
          const htmlDest = path.join(distDir, 'index.html');
          if (fs.existsSync(htmlSrc)) {
            fs.renameSync(htmlSrc, htmlDest);
          }
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.join(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      outDir: 'dist-backoffice',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'backoffice.html'),
        },
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
