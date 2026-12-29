import { createSignal, Show } from 'solid-js';
import { useApp } from '../state/app';
import { ShareDialog } from './dialogs/ShareDialog';
import { IconButton } from './primitives/Button';
import { MenuButton } from './primitives/Menu';

export function Toolbar(props: { sidebar: boolean; onSidebar: () => void; onHelp: () => void }) {
  const app = useApp();
  const [share, setShare] = createSignal(false);
  return (
    <header class="toolbar">
      <IconButton
        icon="sidebar"
        label={props.sidebar ? 'Hide the list' : 'Show the list'}
        pressed={props.sidebar}
        tooltip="start"
        onClick={() => props.onSidebar()}
      />
      <div class="toolbar-title">
        <strong>{app.seen().name}</strong>
        <span>{app.seen().text}</span>
      </div>
      <IconButton icon="share" label="Share a link" onClick={() => setShare(true)} />
      <IconButton
        icon="question"
        label={app.panel() ? 'Hide the explanations' : 'Show the explanations'}
        pressed={app.panel()}
        onClick={() => app.setPanel(!app.panel())}
      />
      <MenuButton
        icon="more"
        label="More"
        items={[
          { label: 'Put everything back', onSelect: () => app.reset() },
          ...(app.subject().setting.isStaged
            ? [
                {
                  label: app.hasLens() ? 'Everything sharp' : 'Blur what is out of focus',
                  onSelect: () => app.setLens(!app.hasLens()),
                },
              ]
            : []),
          ...(app.look().hasFibres
            ? [
                {
                  label: app.isRunning() ? 'Stop the running lights' : 'Let the lights run',
                  onSelect: () => app.run(!app.isRunning()),
                },
              ]
            : []),
          { label: 'Words and sources', onSelect: () => app.explain('') },
          { label: 'Mouse, touch and keys', onSelect: () => props.onHelp() },
        ]}
      />
      <Show when={share()}>
        <ShareDialog onClose={() => setShare(false)} />
      </Show>
    </header>
  );
}
