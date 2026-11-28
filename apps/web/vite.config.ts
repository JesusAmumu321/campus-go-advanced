import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const appShell = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];
const buildIdPlaceholder = '__CAMPUSGO_BUILD_ID__';
const buildAssetsPlaceholder = '__CAMPUSGO_BUILD_ASSETS__';

function versionServiceWorker(): Plugin {
  let generatedAssets: string[] = [];

  return {
    name: 'campusgo-versioned-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      generatedAssets = Object.values(bundle)
        .filter((output) =>
          output.type === 'chunk' ||
          (output.type === 'asset' && !output.fileName.endsWith('.html') && !output.fileName.endsWith('.map')),
        )
        .map((output) => `/${output.fileName}`);
    },
    closeBundle() {
      const outputDirectory = resolve('dist');
      const workerPath = resolve(outputDirectory, 'sw.js');
      if (!existsSync(workerPath)) {
        throw new Error(`The built Service Worker was not found at ${workerPath}.`);
      }

      const assets = [...new Set([...appShell, ...generatedAssets])];
      for (const asset of assets) {
        const outputPath = resolve(outputDirectory, asset === '/' ? 'index.html' : asset.slice(1));
        const outputRelativePath = relative(outputDirectory, outputPath);
        if (
          outputRelativePath === '..' ||
          outputRelativePath.startsWith(`..${sep}`) ||
          isAbsolute(outputRelativePath) ||
          !existsSync(outputPath)
        ) {
          throw new Error(`A precached Service Worker asset is missing or outside dist: ${asset}`);
        }
      }

      const source = readFileSync(workerPath, 'utf8');
      if (!source.includes(buildIdPlaceholder) || !source.includes(buildAssetsPlaceholder)) {
        throw new Error('The Service Worker build placeholders were not found.');
      }
      const versionedSource = source
        .replace(buildIdPlaceholder, randomUUID())
        .replace(buildAssetsPlaceholder, JSON.stringify(assets));
      writeFileSync(workerPath, versionedSource);
    },
  };
}

const previewProxy = env.E2E_API_PROXY === 'true'
  ? {
      '/api': {
        target: 'http://127.0.0.1:4100',
        changeOrigin: true,
      },
    }
  : undefined;

export default defineConfig({
  plugins: [react(), versionServiceWorker()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  preview: previewProxy ? { proxy: previewProxy } : {},
});
