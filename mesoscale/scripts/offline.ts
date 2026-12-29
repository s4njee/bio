import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/**
 * Writes `sw.js`, a service worker that keeps the whole app, so that it opens without a network.
 * Files with a hash in their name never change and come from the cache. The page itself comes from
 * the network when there is one, so nobody is stuck with an old version.
 */
export function offline(): Plugin {
  return {
    name: 'mesoscale-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const still = readdirSync('public').map(
        (name) => [name, readFileSync(`public/${name}`)] as const,
      );
      const files = Object.keys(bundle).filter(
        (name) => name !== 'index.html' && !name.endsWith('.map'),
      );
      const hash = createHash('sha256');
      for (const name of files.sort()) hash.update(name);
      for (const [name, content] of still) hash.update(name).update(content);
      const page = bundle['index.html'];
      if (page?.type === 'asset') hash.update(page.source);
      const all = ['./', ...files, ...still.map(([name]) => name)];
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: worker(hash.digest('hex').slice(0, 12), all),
      });
    },
  };
}

const worker = (version: string, files: readonly string[]) => `const CACHE = 'mesoscale-${version}';
const FILES = ${JSON.stringify(files)};

self.addEventListener('install', (event) => {
  // A new version waits until no page uses the old one, whose files may still be needed.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('mesoscale-') && name !== CACHE)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./', { ignoreVary: true })));
    return;
  }
  // Some hosts say that answers vary with the origin, though these files never do.
  event.respondWith(caches.match(request, { ignoreVary: true }).then((kept) => kept ?? fetch(request)));
});
`;
