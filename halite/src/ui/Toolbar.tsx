import { createSignal, lazy, Loading, Show } from 'solid-js';
import { describeFormula } from '../model/describe';
import { STYLE_NAMES, stylesOf } from '../model/atoms';
import { useApp } from '../state/app';
import { DrawingOptions } from './DrawingOptions';
import { IconButton } from './primitives/Button';
import { MenuButton, PopoverButton } from './primitives/Menu';
import { SegmentedControl } from './primitives/SegmentedControl';

const ShareDialog = lazy(() => import('./dialogs/ShareDialog'), { export: 'ShareDialog' });
const PictureDialog = lazy(() => import('./dialogs/PictureDialog'), { export: 'PictureDialog' });

export function Toolbar(props: {
  sidebar: boolean;
  onSidebar: () => void;
  onOpen: () => void;
  onHelp: () => void;
  log: boolean;
  onLog: () => void;
}) {
  const app = useApp();
  const [dialog, setDialog] = createSignal<'share' | 'picture' | null>(null);
  const style = () => app.active()?.view.style ?? null;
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
        <Show when={app.active()} fallback={<strong>Halite</strong>}>
          {(object) => (
            <>
              <strong>{object().crystal.name}</strong>
              <span>{describeFormula(object().crystal)}</span>
            </>
          )}
        </Show>
      </div>
      <Show when={app.active()}>
        <div class="wide-only">
          <SegmentedControl
            label="How atoms are drawn"
            options={(app.active() ? stylesOf(app.active()!) : []).map((value) => ({
              value,
              label: STYLE_NAMES[value],
            }))}
            value={style()}
            onChange={(value) => void app.run(`style ${value}`)}
          />
        </div>
        <PopoverButton icon="sliders" label="Drawing options" tooltip class="drawing-menu">
          {() => <DrawingOptions />}
        </PopoverButton>
        <IconButton
          icon="ruler"
          label="Measure by clicking atoms"
          pressed={app.mode() === 'measure'}
          onClick={() => app.setMode(app.mode() === 'measure' ? 'select' : 'measure')}
        />
        <IconButton
          icon="undo"
          label={app.history().undo ? `Undo: ${app.history().undo}` : 'Nothing to undo'}
          disabled={!app.history().undo}
          onClick={() => void app.run('undo')}
        />
        <span class="wide-only">
          <IconButton
            icon="redo"
            label={app.history().redo ? `Redo: ${app.history().redo}` : 'Nothing to redo'}
            disabled={!app.history().redo}
            onClick={() => void app.run('redo')}
          />
        </span>
        <MenuButton
          icon="share"
          label="Share and save"
          tooltip
          items={[
            {
              label: 'Share a link…',
              detail: 'Opens this same view for someone else',
              onSelect: () => setDialog('share'),
            },
            {
              label: 'Picture or movie…',
              detail: 'For a report, a poster or a slide',
              onSelect: () => setDialog('picture'),
            },
            {
              label: 'Save for later…',
              detail: 'A file that holds everything',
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
          { label: 'Open another crystal…', onSelect: () => props.onOpen() },
          ...(app.active()
            ? [{ label: 'Back to the start', onSelect: () => void app.run('close all') }]
            : []),
          {
            label: props.log ? 'Hide what I did' : 'Show what I did',
            onSelect: () => props.onLog(),
          },
          { label: 'Mouse, touch and keys', onSelect: () => props.onHelp() },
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
