import { createMemo, createSignal, Loading, Show } from 'solid-js';
import { writeCif, writePoscar, writeXyz } from '../../crystal';
import { placesOf } from '../../model/atoms';
import { printModel } from '../../model/print';
import { buildScene } from '../../model/scene';
import type { CrystalObject } from '../../model/types';
import { useApp } from '../../state/app';
import { count, list } from '../../util/text';
import { downloadFile } from '../download';
import { Button } from '../primitives/Button';
import { Dialog } from '../primitives/Dialog';
import { Slider } from '../DrawingOptions';

/** Longer addresses are cut off by some mail programs. */
const LONG = 8000;

const save = (name: string, text: string) =>
  downloadFile(name, new Blob([text], { type: 'text/plain' }));

/** A link, a file with everything in it, or the atoms alone for another program. */
export function ShareDialog(props: { onClose: () => void }) {
  const app = useApp();
  const link = createMemo(() => app.link());
  const embed = () =>
    `<iframe src="${link().address.replace('#', '?embed#')}" title="${(app.active()?.crystal.name ?? 'Crystal').replace(/[<>&"]/g, '')} in Halite" width="640" height="480" style="border:0" loading="lazy"></iframe>`;
  const [copied, setCopied] = createSignal(false);
  const name = () => app.active()?.name ?? 'halite';
  const copy = async (address: string, field: HTMLInputElement | undefined) => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
    } catch {
      // Without leave to write to the clipboard, the text is at least selected.
      field?.select();
    }
  };
  let field: HTMLInputElement | undefined;
  return (
    <Dialog title="Share and save" open wide onClose={() => props.onClose()}>
      <Loading fallback={<p>Making the link…</p>}>
        <section>
          <h3>A link</h3>
          <p>
            It opens just what you see, with your scenes and questions. Everything is in the
            address; nothing is uploaded.
          </p>
          <div class="link-row">
            <input
              ref={(element) => (field = element)}
              class="link-field"
              type="text"
              readonly
              aria-label="Link"
              value={link().address}
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button primary onClick={() => void copy(link().address, field)}>
              {copied() ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <Show when={link().leavesOut.length > 0}>
            <p class="warning">
              {list(link().leavesOut)} came from your computer, and is not in the link. Save a file
              instead, and send that.
            </p>
          </Show>
          <Show when={link().address.length > LONG}>
            <p class="warning">
              This link is very long, and some programs may cut it off. A file is safer.
            </p>
          </Show>
        </section>
      </Loading>
      <section>
        <h3>A file</h3>
        <p>Holds everything, also structures from your computer. Drop it on Halite to go on.</p>
        <div class="button-row">
          <Button onClick={() => save(`${name()}.halite`, app.sessionText())}>
            Save the session
          </Button>
          <Button onClick={() => save(`${name()}-commands.txt`, app.script())}>
            Only the commands
          </Button>
        </div>
      </section>
      <Show when={app.active()}>
        {(object) => (
          <section>
            <h3>The atoms, for another program</h3>
            <div class="button-row">
              <Button onClick={() => save(`${name()}.cif`, writeCif(object().crystal))}>
                One cell as CIF
              </Button>
              <Button
                onClick={() =>
                  save(
                    `${name()}.xyz`,
                    writeXyz(
                      object().crystal.name,
                      placesOf(object()).map(({ atom, position }) => ({
                        element: atom.site.element,
                        position,
                      })),
                    ),
                  )
                }
              >
                What is shown as XYZ
              </Button>
              {/* The format has no place for sites that are shared or partly empty. */}
              <Show
                when={object().crystal.sites.every(
                  ({ occupancy, occupants }) => occupancy > 0.999 && occupants.length === 1,
                )}
              >
                <Button onClick={() => save(`${name()}.vasp`, writePoscar(object().crystal))}>
                  One cell as POSCAR
                </Button>
              </Show>
            </div>
          </section>
        )}
      </Show>
      <Show when={app.active()}>{(object) => <Print object={object()} />}</Show>
      <Loading>
        <section>
          <h3>In a course page</h3>
          <p>
            Paste this into the HTML of a page, and the crystal turns there, without the panels
            around it.
          </p>
          <div class="link-row">
            <input
              class="link-field"
              type="text"
              readonly
              aria-label="HTML for a course page"
              value={embed()}
              onFocus={(event) => event.currentTarget.select()}
            />
          </div>
        </section>
      </Loading>
    </Dialog>
  );
}

/** What is on the screen, to hold in a hand. */
function Print(props: { object: CrystalObject }) {
  const [size, setSize] = createSignal(80);
  const [said, setSaid] = createSignal('');
  const make = () => {
    const model = printModel(buildScene(props.object), { size: size() });
    if (!model) {
      setSaid('Nothing here holds together. Turn bonds on, or show atoms at their full size.');
      return;
    }
    downloadFile(`${props.object.name}.stl`, new Blob([model.bytes], { type: 'model/stl' }));
    setSaid(
      `Saved: ${count(model.balls, 'atom')}, ${model.sides.map((side) => Math.round(side)).join(' × ')} mm.${model.loose > 0 ? ` Left out, because no bond holds them: ${model.loose}.` : ''}`,
    );
  };
  return (
    <section>
      <h3>A model for a 3D printer</h3>
      <p>
        The atoms and bonds as they are shown, with bonds at least 3 mm thick. It has one colour.
      </p>
      <Slider
        label="Longest side"
        min={40}
        max={200}
        step={5}
        value={size()}
        text={`${size()} mm`}
        onInput={setSize}
      />
      <Button onClick={make}>Save as STL</Button>
      <p role="status">{said()}</p>
    </section>
  );
}
