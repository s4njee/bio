import { createEffect, createSignal, onSettled, Show } from 'solid-js';
import { familyNamed, nameOf } from '../body/families';
import { subjectOf } from '../body/subjects';
import { AppContext, createApp } from '../state/app';
import { read, remember } from '../state/preferences';
import { ShortcutsDialog } from './dialogs/ShortcutsDialog';
import { Panel } from './panel/Panel';
import { handleShortcut } from './shortcuts';
import { Sidebar } from './sidebar/Sidebar';
import { SlicePane } from './stage/SlicePane';
import { Viewport } from './stage/Viewport';
import { Toolbar } from './Toolbar';

const isNarrow = () => window.matchMedia('(max-width: 767px)').matches;

/** The whole window. */
export function Shell() {
  const app = createApp();
  // For looking into it while it is being made.
  if (import.meta.env.DEV) Object.assign(window, { tomo: app });
  const [sidebar, setSidebar] = createSignal(!isNarrow() && read('sidebar') !== 'off');
  const [help, setHelp] = createSignal(false);

  createEffect(app.look, ({ part, family, scan }) => {
    const name = part ? nameOf(part) : familyNamed(family)?.name;
    document.title = name
      ? `${name} – Tomo`
      : scan === 'torso'
        ? 'Tomo'
        : `${subjectOf(scan).name} – Tomo`;
  });

  onSettled(() => {
    app.followAddress();
    app.load();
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
            <div class="pictures">
              <Viewport />
              <Show when={app.look().cut}>
                <SlicePane />
              </Show>
            </div>
            <Show when={app.panel()}>
              <Panel />
            </Show>
          </div>
          <footer class="status-bar">
            <p>Drag to turn, scroll to zoom, click a part to see what it is</p>
            <p>For learning, not for diagnosis</p>
          </footer>
        </main>
      </div>
      <ShortcutsDialog open={help()} onClose={() => setHelp(false)} />
    </AppContext>
  );
}
