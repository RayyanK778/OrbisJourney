// Builds the website from app/ into dist/. The site data in data/build/ is served at data/
// during development and copied into dist/data/ by a production build.
import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const APP = import.meta.dirname;
const ROOT = path.resolve(APP, '..');
const DATA = path.join(ROOT, 'data', 'build');
/** What the site loads. validation.json stays behind: only the report reads it. */
const SITE_FILES = ['index.json', 'entities.json', 'corrections.json', 'land.json', 'sea.json', 'chunks'];

function siteData(): Plugin {
  return {
    name: 'orbis-site-data',
    configureServer(server) {
      server.middlewares.use('/data', (req, res, next) => {
        const rel = decodeURIComponent((req.url ?? '').split('?')[0]!).replace(/^\/+/, '');
        const file = path.resolve(DATA, rel);
        const allowed = file.startsWith(DATA + path.sep) && SITE_FILES.includes(rel.split('/')[0]!);
        if (!allowed || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
        res.setHeader('Content-Type', 'application/json');
        fs.createReadStream(file).pipe(res);
      });
    },
    writeBundle(options) {
      if (!fs.existsSync(path.join(DATA, 'index.json'))) this.error('data/build/ is missing. Run `npm run data:build` first.');
      const out = path.join(options.dir!, 'data');
      for (const f of SITE_FILES) fs.cpSync(path.join(DATA, f), path.join(out, f), { recursive: true });
    },
  };
}

export default defineConfig({
  root: APP,
  // Relative URLs, so the site works from any folder on any static host
  base: './',
  plugins: [react(), siteData()],
  build: {
    outDir: path.join(ROOT, 'dist'),
    emptyOutDir: true,
    target: 'es2022',
    // MapLibre alone is about 800 kB minified (about 230 kB gzipped), and it's needed before anything shows
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      input: { main: path.join(APP, 'index.html'), about: path.join(APP, 'about.html') },
    },
  },
});
