import { createMemo, createSignal, lazy, Loading, Show } from 'solid-js';
import { sceneOf } from '../scenes';
import { useApp } from '../state/app';
import { STYLES } from '../state/record';
import { DrawingOptions } from './DrawingOptions';
import { IconButton } from './primitives/Button';
import { MenuButton, PopoverButton } from './primitives/Menu';
import { SegmentedControl } from './primitives/SegmentedControl';

const ShareDialog = lazy(() => import('./dialogs/ShareDialog'), { export: 'ShareDialog' });
const PictureDialog = lazy(() => import('./dialogs/PictureDialog'), { export: 'PictureDialog' });

export function Toolbar(props: { sidebar: boolean; onSidebar: () => void; onHelp: () => void }) {
  const app = useApp();
  const [dialog, setDialog] = createSignal<'share' | 'picture' | null>(null);
  const scene = createMemo(() => {
    const id = app.settings().scene;
    return id ? sceneOf(id) : undefined;
  });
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
        <Show when={scene()} fallback={<strong>Mesoscale</strong>}>
          {(one) => (
            <>
              <strong>{one().name}</strong>
              <span>{one().line}</span>
            </>
          )}
        </Show>
      </div>
      <Show when={scene()}>
        <div class="toolbar-styles">
          <SegmentedControl
            label="Style"
            options={STYLES}
            value={app.settings().style}
            onChange={(style) => app.change({ style }, 'style')}
          />
        </div>
        <PopoverButton icon="sliders" label="Drawing options" tooltip class="drawing-menu">
          {() => <DrawingOptions />}
        </PopoverButton>
        <IconButton
          icon="undo"
          label={app.history().undo ? `Undo: ${app.history().undo}` : 'Nothing to undo'}
          disabled={!app.history().undo}
          onClick={() => app.undo()}
        />
        <span class="wide-only">
          <IconButton
            icon="redo"
            label={app.history().redo ? `Redo: ${app.history().redo}` : 'Nothing to redo'}
            disabled={!app.history().redo}
            onClick={() => app.redo()}
          />
        </span>
        <MenuButton
          icon="share"
          label="Share and save"
          tooltip
          items={[
            {
              label: 'Save a picture…',
              detail: 'For a report, a slide or a poster',
              onSelect: () => setDialog('picture'),
            },
            {
              label: 'Share a link…',
              detail: 'Opens this same view for someone else',
              onSelect: () => setDialog('share'),
            },
          ]}
        />
        <IconButton
          icon="question"
          label={app.panel() ? 'Hide the explanations' : 'Show the explanations'}
          pressed={app.panel()}
          onClick={() => app.setPanel(!app.panel())}
        />
      </Show>
      <MenuButton
        icon="more"
        label="More"
        items={[
          ...(scene() ? [{ label: 'All places', onSelect: () => app.close() }] : []),
          { label: 'Mouse, touch and keys', onSelect: () => props.onHelp() },
          ...(scene() ? [{ label: 'Words and sources', onSelect: () => app.explain('') }] : []),
        ]}
      />
      <Loading>
        <Show when={dialog() === 'share'}>
          <ShareDialog onClose={() => setDialog(null)} />
        </Show>
        <Show when={dialog() === 'picture'}>
          <PictureDialog onClose={() => setDialog(null)} />
        </Show>
      </Loading>
    </header>
  );
}
