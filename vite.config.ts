import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Dev-only preview handler for POST /api/contact (never bundled into dist/).
      // In production on Cloudflare Pages, functions/api/contact.ts handles /api/contact.
      {
        name: 'local-contact-preview',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use('/api/contact', (req, res, next) => {
            if (req.method !== 'POST') {
              next();
              return;
            }
            const chunks: Buffer[] = [];
            let size = 0;
            req.on('data', (chunk: Buffer) => {
              size += chunk.length;
              if (size <= 8192) {
                chunks.push(chunk);
              }
            });
            req.on('end', () => {
              res.setHeader('Content-Type', 'application/json; charset=UTF-8');
              if (size > 8192) {
                res.statusCode = 413;
                res.end(JSON.stringify({ok: false, error: 'Request payload is too large.'}));
                return;
              }
              try {
                const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                if (typeof body.website === 'string' && body.website.trim().length > 0) {
                  res.statusCode = 200;
                  res.end(JSON.stringify({ok: true, mode: 'preview'}));
                  return;
                }
                const name = typeof body.name === 'string' ? body.name.trim() : '';
                const email = typeof body.email === 'string' ? body.email.trim() : '';
                const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
                const message = typeof body.message === 'string' ? body.message.trim() : '';
                if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !phone || message.length < 3) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ok: false, error: 'Παρακαλούμε συμπληρώστε όλα τα υποχρεωτικά πεδία.'}));
                  return;
                }
                res.statusCode = 200;
                res.end(JSON.stringify({ok: true, mode: 'preview'}));
              } catch {
                res.statusCode = 400;
                res.end(JSON.stringify({ok: false, error: 'Invalid JSON request body.'}));
              }
            });
          });
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
