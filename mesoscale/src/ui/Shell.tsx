import { createEffect, createMemo, createSignal, lazy, Loading, onSettled, Show } from 'solid-js';
import { sceneOf } from '../scenes';
import { AppContext, createApp } from '../state/app';
import { read, remember } from '../state/preferences';
import { ShortcutsDialog } from './dialogs/ShortcutsDialog';
import { handleShortcut } from './shortcuts';
import { Sidebar } from './sidebar/Sidebar';
import { Start } from './start/Start';
import { StatusBar } from './StatusBar';
import { Toolbar } from './Toolbar';

const Viewport = lazy(() => import('./viewport/Viewport'), { export: 'Viewport' });
const Panel = lazy(() => import('./panel/Panel'), { export: 'Panel' });

const isNarrow = () => window.matchMedia('(max-width: 767px)').matches;

/** The whole window. */
export function Shell() {
  const app = createApp();
  // For the script that makes the pictures of the start page.
  if (import.meta.env.DEV) Object.assign(window, { mesoscale: app });
  const [sidebar, setSidebar] = createSignal(!isNarrow() && read('sidebar') !== 'off');
  const [help, setHelp] = createSignal(false);
  const isOpen = createMemo(() => app.settings().scene !== null);
  // Once the picture runs it stays, so that the next place is there at once.
  const wasOpen = createMemo<boolean>((before) => (before ?? false) || isOpen());

  createEffect(
    () => app.settings().scene,
    (scene) => {
      const spec = scene ? sceneOf(scene) : null;
      document.title = spec ? `${spec.name} – Mesoscale` : 'Mesoscale';
    },
  );

  onSettled(() => {
    app.followAddress(true);
    const listening = new AbortController();
    const { signal } = listening;
    window.addEventListener('popstate', () => app.followAddress(), { signal });
    window.addEventListener('keydown', (event) => handleShortcut(event, app, () => setHelp(true)), {
      signal,
    });
    return () => listening.abort();
  });

  const toggleSidebar = () => {
    const on = !sidebar();
    setSidebar(on);
    if (!isNarrow()) remember('sidebar', on ? 'on' : 'off');
  };

  return (
    <AppContext value={app}>
      <div class={['shell', { 'shell-wide': !sidebar() }]}>
        <Show when={sidebar()}>
          <Sidebar onClose={() => isNarrow() && setSidebar(false)} />
          <div class="scrim phone-only" onClick={() => setSidebar(false)} />
        </Show>
        <main class="panel">
          <Toolbar sidebar={sidebar()} onSidebar={toggleSidebar} onHelp={() => setHelp(true)} />
          <div class="stage">
            <Show when={wasOpen()}>
              <Loading>
                <Viewport />
              </Loading>
            </Show>
            <Show when={isOpen() && app.panel()}>
              <Loading>
                <Panel />
              </Loading>
            </Show>
            <Show when={!isOpen()}>
              <Start />
            </Show>
          </div>
          <Show when={isOpen()}>
            <StatusBar />
          </Show>
        </main>
      </div>
      <ShortcutsDialog open={help()} onClose={() => setHelp(false)} />
    </AppContext>
  );
}
