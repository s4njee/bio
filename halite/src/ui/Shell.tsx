import { createEffect, createMemo, createSignal, lazy, Loading, onSettled, Show } from 'solid-js';
import { AppContext, createApp } from '../state/app';
import { read, remember } from '../state/preferences';
import { DropZone } from './DropZone';
import { OpenDialog } from './dialogs/OpenDialog';
import { ShortcutsDialog } from './dialogs/ShortcutsDialog';
import { Sidebar } from './sidebar/Sidebar';
import { handleShortcut } from './shortcuts';
import { Start } from './start/Start';
import { StatusBar } from './StatusBar';
import { Toolbar } from './Toolbar';

const Viewport = lazy(() => import('./viewport/Viewport'), { export: 'Viewport' });
const Panel = lazy(() => import('./panel/Panel'), { export: 'Panel' });
const Console = lazy(() => import('./console/Console'), { export: 'Console' });

const isNarrow = () => window.matchMedia('(max-width: 767px)').matches;

/** In the page of a course there is only the crystal. */
const isEmbedded = () => new URLSearchParams(window.location.search).has('embed');

/** The whole window. */
export function Shell() {
  const app = createApp();
  const embedded = isEmbedded();
  const [sidebar, setSidebar] = createSignal(!embedded && !isNarrow() && read('sidebar') !== 'off');
  const [log, setLog] = createSignal(false);
  const [opening, setOpening] = createSignal(false);
  const [help, setHelp] = createSignal(false);
  const [focusPrompt, setFocusPrompt] = createSignal(0);
  // A tour opens its own crystals.
  const isOpen = createMemo(() => app.active() !== null || app.tour() !== null);
  // Once the 3D view runs it stays, so that the next structure is there at once.
  const wasOpen = createMemo<boolean>((before) => (before ?? false) || isOpen());

  const showLog = (on: boolean) => {
    setLog(on);
    if (on) setFocusPrompt((n) => n + 1);
  };

  createEffect(
    () => app.active()?.crystal.name,
    (name) => {
      document.title = name ? `${name} – Halite` : 'Halite';
    },
  );

  onSettled(() => {
    void app.followAddress();
    const listening = new AbortController();
    const { signal } = listening;
    window.addEventListener('hashchange', () => void app.followAddress(), { signal });
    window.addEventListener(
      'keydown',
      (event) =>
        handleShortcut(event, app, {
          showHelp: () => setHelp(true),
          focusPrompt: () => showLog(true),
        }),
      { signal },
    );
    return () => listening.abort();
  });

  const toggleSidebar = () => {
    const on = !sidebar();
    setSidebar(on);
    if (!isNarrow()) remember('sidebar', on ? 'on' : 'off');
  };

  return (
    <AppContext value={app}>
      <div class={['shell', { 'shell-wide': !sidebar(), 'shell-embedded': embedded }]}>
        <Show when={sidebar()}>
          <Sidebar
            onClose={() => isNarrow() && setSidebar(false)}
            onOpen={() => setOpening(true)}
          />
          <div class="scrim phone-only" onClick={() => setSidebar(false)} />
        </Show>
        <main class="panel">
          <Show when={!embedded} fallback={<Outward />}>
            <Toolbar
              sidebar={sidebar()}
              onSidebar={toggleSidebar}
              onOpen={() => setOpening(true)}
              onHelp={() => setHelp(true)}
              log={log()}
              onLog={() => showLog(!log())}
            />
          </Show>
          <div class="stage">
            <Show when={wasOpen()}>
              <Loading>
                <Viewport />
              </Loading>
            </Show>
            <Show when={isOpen() && app.panel() && !embedded}>
              <Loading>
                <Panel />
              </Loading>
            </Show>
            <Show when={!isOpen()}>
              <Start />
            </Show>
          </div>
          <Show when={log()}>
            <Loading>
              <Console focus={focusPrompt()} onClose={() => setLog(false)} />
            </Loading>
          </Show>
          <Show when={isOpen() && !embedded}>
            <StatusBar log={log()} onLog={() => showLog(!log())} />
          </Show>
        </main>
      </div>
      <OpenDialog open={opening()} onClose={() => setOpening(false)} />
      <ShortcutsDialog open={help()} onClose={() => setHelp(false)} />
      <DropZone />
    </AppContext>
  );
}

/** From a course page to the whole app, with the same crystal. */
function Outward() {
  const address = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('embed');
    return url.href;
  };
  return (
    <a class="outward" href={address()} target="_blank" rel="noopener">
      Open in Halite
    </a>
  );
}
