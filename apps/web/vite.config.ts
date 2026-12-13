import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';

/** The extension's Chrome zip, made by `pnpm --filter @xglance/extension zip`; the site serves it for download. */
const EXTENSION_OUTPUT = new URL('../extension/.output/', import.meta.url);
const DOWNLOAD_PATH = 'downloads/xglance-chrome.zip';

/** The zip for the extension's current version; older versions' zips can stay in the same folder. */
function extensionZip(version: string): Buffer {
  const name = readdirSync(EXTENSION_OUTPUT).find((file) => file.endsWith(`-${version}-chrome.zip`));
  if (!name) throw new Error(`No zip of extension version ${version} in apps/extension/.output; run pnpm --filter @xglance/extension zip first.`);
  return readFileSync(new URL(name, EXTENSION_OUTPUT));
}

/** Copies the zip into the build, and serves it in development, at DOWNLOAD_PATH. */
function extensionDownload(zip: Buffer): Plugin {
  return {
    name: 'extension-download',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: DOWNLOAD_PATH, source: zip });
    },
    configureServer(server) {
      server.middlewares.use(`/${DOWNLOAD_PATH}`, (_req, res) => {
        res.setHeader('Content-Type', 'application/zip');
        res.end(zip);
      });
    },
  };
}

/** A static site of two pages, the landing page and /proofs/: `vite build` writes it to dist/, which any static host serves as it is. */
export default defineConfig(() => {
  const { version } = JSON.parse(readFileSync(new URL('../extension/package.json', import.meta.url), 'utf8')) as { version: string };
  const zip = extensionZip(version);
  return {
    plugins: [preact({ devToolsEnabled: false, prefreshEnabled: false }), extensionDownload(zip)],
    define: { __EXTENSION_DOWNLOAD__: JSON.stringify({ path: `/${DOWNLOAD_PATH}`, version, kb: Math.round(zip.length / 1024) }) },
    build: {
      sourcemap: false,
      rollupOptions: { input: { home: fileURLToPath(new URL('index.html', import.meta.url)), proofs: fileURLToPath(new URL('proofs/index.html', import.meta.url)) } },
    },
  };
});
