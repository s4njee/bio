import { For, Match, Switch } from 'solid-js';
import { NOT_A_DIAGNOSIS } from '../../body/airways';
import { SUBJECTS } from '../../body/subjects';
import { useApp } from '../../state/app';
import { Button } from '../primitives/Button';
import { Singles } from './Singles';
import { Text } from './Term';

export function Intro() {
  const app = useApp();
  return (
    <div class="card-stack">
      <section>
        <Switch>
          <Match when={app.look().scan === 'torso'}>
            <TorsoIntro />
          </Match>
          <Match when={app.look().scan === 'brain'}>
            <BrainIntro />
          </Match>
          <Match when={app.look().scan === 'heart'}>
            <HeartIntro />
          </Match>
          <Match when={app.look().scan === 'fibres'}>
            <PersonIntro />
          </Match>
          <Match when={app.look().scan === 'spine'}>
            <SpineIntro />
          </Match>
          <Match when={app.look().scan === 'roots'}>
            <RootIntro />
          </Match>
          <Match when={app.look().scan === 'airways'}>
            <AirwayIntro />
          </Match>
          <Match when={app.look().scan === 'arteries'}>
            <ArteryIntro />
          </Match>
        </Switch>
        <div class="button-row">
          <Button primary onClick={() => app.startTour()}>
            Take the tour. Five minutes
          </Button>
        </div>
      </section>
      <Singles />
      <section>
        <h3>{['Five', 'Six', 'Seven', 'Eight'][SUBJECTS.length - 5]} scans</h3>
        <div class="ideas">
          <For each={SUBJECTS}>
            {(one) => (
              <button
                type="button"
                class="idea"
                aria-pressed={app.look().scan === one.id ? 'true' : 'false'}
                onClick={() => app.open(one.id)}
              >
                <strong>{one.name}</strong>
                <span>{one.line}</span>
              </button>
            )}
          </For>
        </div>
      </section>
      <section>
        <h3>Peel {app.look().scan === 'torso' ? 'her' : app.subject().people ? 'them' : 'it'}</h3>
        <ol class="ideas">
          <For each={app.subject().steps}>
            {(step, i) => (
              <li>
                <button
                  type="button"
                  class="idea"
                  aria-pressed={app.look().step === i() ? 'true' : 'false'}
                  onClick={() => app.peel(i())}
                >
                  <strong>{step.name}</strong>
                  <span>{step.text}</span>
                </button>
              </li>
            )}
          </For>
        </ol>
      </section>
      <section>
        <h3>What isn’t shown</h3>
        <Switch>
          <Match when={app.look().scan === 'torso'}>
            <TorsoMissing />
          </Match>
          <Match when={app.look().scan === 'brain'}>
            <BrainMissing />
          </Match>
          <Match when={app.look().scan === 'heart'}>
            <HeartMissing />
          </Match>
          <Match when={app.look().scan === 'fibres'}>
            <PersonMissing />
          </Match>
          <Match when={app.look().scan === 'spine'}>
            <SpineMissing />
          </Match>
          <Match when={app.look().scan === 'roots'}>
            <RootMissing />
          </Match>
          <Match when={app.look().scan === 'airways'}>
            <AirwayMissing />
          </Match>
          <Match when={app.look().scan === 'arteries'}>
            <ArteryMissing />
          </Match>
        </Switch>
      </section>
    </div>
  );
}

const ArteryIntro = () => (
  <>
    <h2>The arteries of a living brain</h2>
    <p>
      <Text text="A healthy man lay still in one of the strongest [[mri|MRI]] scanners there are. No dye was used. What shines is his own [[time-of-flight|flowing blood]]." />
    </p>
    <p>
      Eight metres of artery could be followed, down to half a millimetre. Peel off the brain, pull
      the pairs apart, or let the blood run.
    </p>
  </>
);

const ArteryMissing = () => (
  <ul class="plain-list">
    <li>
      The top of the brain and the lower part of the cerebellum. The scan is a block 78 mm high.
      That is why many branches stop at the same height.
    </li>
    <li>
      Most arteries. They go on dividing down to a hundredth of a millimetre. The scan shows them
      down to about half a millimetre.
    </li>
    <li>
      All veins. The blood in them has been in the scanner for a while, and no longer shines. A few
      thin veins at the edge may have slipped in.
    </li>
    <li>
      Names from an expert. Where one artery ends and the next begins was picked by hand for this
      page, at the forks that anatomy books show. No doctor has checked it.
    </li>
    <li>
      Every join. About 4 % of the length was filled in where an artery faded and came back, along
      the brightest way between. A few pieces without a trace of a link were left out.
    </li>
    <li>
      Exact thickness. The tubes were drawn as round as the scan allows, and the thinnest look
      thicker than they are.
    </li>
    <li>The man’s face. It is in one of the scans, and was cut away before anything was drawn.</li>
    <li>Real colours. They were chosen to tell the arteries apart.</li>
  </ul>
);

const AirwayIntro = () => (
  <>
    <h2>Two pairs of real lungs</h2>
    <p class="part-note" role="note">
      {NOT_A_DIAGNOSIS}
    </p>
    <p>
      <Text text="At the left are lungs that look clear, at the right lungs that are ill, each from a [[ct|CT]] of another person. They have the same scale and hang from the same height, at the fork of the windpipe. Peel them, pull them apart, or cut both at once and compare." />
    </p>
    <p>
      “Clearer” doesn’t mean healthy. Everyone in this collection was being examined for lung
      cancer. These lungs just show hardly any patches, and no band of liquid.
    </p>
  </>
);

const AirwayMissing = () => (
  <ul class="plain-list">
    <li>
      The illness itself. The files don’t say what either person had, and we don’t guess. A scan is
      one of many things that a doctor looks at.
    </li>
    <li>
      Most of the airways. They go on forking down to a fraction of a millimetre. The scan shows
      tubes down to about 1 to 2 mm.
    </li>
    <li>
      A fair count. More branches at the right doesn’t mean that there are more. More of them could
      be followed there.
    </li>
    <li>
      The liquid behind the ill lungs as a shape. Nobody outlined it. You see it on the slices, best
      with <em>Soft parts</em>.
    </li>
    <li>
      Everything in the lungs that is smaller than about 5 mm and isn’t a tube. The patches show
      only what is large.
    </li>
    <li>
      Equal conditions. The blood in the left scan is much brighter, most likely from a contrast
      dye. The two may also have breathed in more or less deeply.
    </li>
    <li>Real colours. They were chosen to tell the parts apart.</li>
  </ul>
);

const TorsoIntro = () => (
  <>
    <h2>A real body, from a scan</h2>
    <p>
      <Text text="This is one woman of 73, as a [[ct|CT]] scanner saw her. Turn her, peel off layer after layer, pull the parts away from each other, or cut her open and see the scan itself." />
    </p>
    <p>Nothing here was drawn. Every shape is where that part of her was.</p>
  </>
);

const BrainIntro = () => (
  <>
    <h2>A real brain, from a scan</h2>
    <p>
      <Text text="It belonged to a woman of 58, and was given to science when she died. It lay in an [[mri|MRI]] scanner for about a hundred hours, which made one of the finest pictures of a whole human brain. Turn it, peel it, pull it apart, or cut it and see the scan itself." />
    </p>
    <p>
      Every fold is where it was in her. The names come from a map of a standard brain. The nerve
      fibres are an average of 39 other people, fitted to the same shape.
    </p>
  </>
);

const HeartIntro = () => (
  <>
    <h2>A living heart, from a scan</h2>
    <p>
      <Text text="An [[mri|MRI]] scanner filmed it while it beat. Turn it, make the muscle glass, pull it apart, or cut it and see the film itself. You can stop it at any moment, and go through the beat by hand." />
    </p>
    <p>
      <Text text="Every movement was measured. The scanner took 20 moments of the beat, [[cine|put together]] from several heartbeats. The shapes were worked out from slices 10 mm thick, so they are smoother and simpler than the real heart." />
    </p>
  </>
);

const PersonIntro = () => (
  <>
    <h2>One person’s nerve fibres</h2>
    <p>
      <Text text="An [[mri|MRI]] scanner measured how [[diffusion|water moves]] in the brain of a living person. It slips along nerve fibres more easily than across them. From that a computer [[tractography|worked out]] the paths you see here." />
    </p>
    <p>
      The other brain on this page shows an average of 39 people. This one shows a single person,
      with their own folds and their own fibres. The colour tells the direction: red runs left and
      right, green front and back, blue up and down.
    </p>
  </>
);

const SpineIntro = () => (
  <>
    <h2>A lower back, bone by bone</h2>
    <p>
      <Text text="Six [[vertebra|vertebrae]] of a man of 35, from an [[mri|MRI]]. Each has a thick body, an arch, and projections that reach out for muscles and joints. Pick one below and pull it apart, or cut the back and see the scan itself." />
    </p>
    <p>
      <Text text="The [[outline|outlines]] of whole vertebrae came with the scan. Where a body ends and a projection begins was worked out for this page from their shape." />
    </p>
  </>
);

const RootIntro = () => (
  <>
    <h2>Where the cord turns into threads</h2>
    <p>
      <Text text="Here is the end of the spinal cord of a healthy volunteer, in its sac of liquid. Fine [[mri|MRI]] slices show each nerve [[root]] as a dark dot. Joined from slice to slice, the dots become the thin threads around the cord." />
    </p>
    <p>
      The seven coloured pairs were followed by hand and carry names. Pick one to see what it does.
      This is another person than the one whose bones you see under Spine.
    </p>
  </>
);

const TorsoMissing = () => (
  <ul class="plain-list">
    <li>
      Her skin and her face. She is a real person, and nobody should recognise her. On the slices,
      all that lies in front of her skull was blacked out.
    </li>
    <li>Fat, nerves, small vessels and most tendons. Nobody outlined them in this scan.</li>
    <li>
      Her legs below the hips and her arms from the elbows on. The scan ends there. The gallbladder
      is left out, because almost nothing of it could be found.
    </li>
    <li>
      Real colours. A scan knows only shades of grey, so the colours were chosen to tell the parts
      apart.
    </li>
  </ul>
);

const BrainMissing = () => (
  <ul class="plain-list">
    <li>Skull, skin and face. Only the brain was scanned, after it had been taken out.</li>
    <li>
      Exact borders between the folds. The map with the names was made for a standard brain, and no
      two brains are folded alike. The deep parts fit much better.
    </li>
    <li>
      Her own nerve fibres. The bundles you can light up were worked out from 39 living people. The
      sharp turns and the ends in the folds are the least certain. The small lights only show the
      course of a path. Real signals are far faster, and most bundles carry them both ways.
    </li>
    <li>
      All other fibres. Only the best known bundles are drawn, and of these a few in a hundred
      threads. The short fibres between neighbouring folds are missing.
    </li>
    <li>
      Vessels and the thin skins around the brain. They were taken away for the 3D picture. You can
      see some of them on the slices.
    </li>
    <li>
      What it was thinking. The scan shows how a brain is built, not what it does. What is said here
      about each part comes from other studies.
    </li>
    <li>
      A straight stem. It rested on its lower end after it was taken out, and that end is bent
      backwards. In a head it goes straight down.
    </li>
    <li>Real colours. A fresh brain is pinkish grey all over.</li>
  </ul>
);

const HeartMissing = () => (
  <ul class="plain-list">
    <li>
      Small things. The slices are fine in themselves but 10 mm thick. Slices from three directions
      were put together by a computer to fill the gaps, and moved by a few millimetres, because the
      person didn’t always breathe in equally far.
    </li>
    <li>
      The valves, the thin walls of three of the four rooms, and the arteries that feed the heart
      itself. Look at the slices to see traces of them.
    </li>
    <li>
      A doctor’s outlines. The borders of the rooms were set for this page, by eye and by
      brightness. Where one room ends and the next begins is a guess of a few millimetres.
    </li>
    <li>
      The turning of the muscle. A real heart also wrings itself a little, like a wet cloth. In
      these pictures muscle looks the same all over, so that can’t be followed.
    </li>
    <li>
      Who it is. The pictures say neither age nor sex, nor whether the heart is healthy. The
      collection holds healthy people and people with heart disease, and keeps a separate table of
      them, which wasn’t used here.
    </li>
    <li>
      Real colours and a real surface. The colours were chosen, and the fine texture was made up,
      because the scan is far too coarse to show one. Only the strands on the muscle follow nature:
      they wind around the heart, as real ones do.
    </li>
    <li>The lungs and ribs around it. You find those on the slices.</li>
  </ul>
);

const PersonMissing = () => (
  <ul class="plain-list">
    <li>
      Real fibres. They are about a thousandth of a millimetre thick, and a spot of this scan is 1.5
      mm wide. What you see are paths that fit the measurement. Some of them don’t exist, and some
      that do exist are missing.
    </li>
    <li>
      How strong a connection is. Many threads in one place only mean that the computer found it
      easy to get through there.
    </li>
    <li>
      Which way the signals run. The scan can’t tell. The small lights only show the course of a
      path, half of them each way.
    </li>
    <li>
      Exact borders between the bundles. They were sorted by simple rules, such as “joins the stem
      with the top of the brain”, and not by an expert.
    </li>
    <li>
      The names of the folds. Nobody marked them in this brain. The white matter here also holds the
      deep grey parts.
    </li>
    <li>
      Who it is. The files used here say neither age nor sex. The face and the skull had been taken
      away before the scan was made public.
    </li>
    <li>
      What is usual. This is one person. What looks special here may be so in many people, or only
      an error of the measurement.
    </li>
  </ul>
);

const SpineMissing = () => (
  <ul class="plain-list">
    <li>
      The other vertebrae. T11 is cut off by the edge of the scan, and nobody outlined the sacrum
      below L5. You can see both on the slices.
    </li>
    <li>
      Exact borders between the pieces of a vertebra. A simple rule split them: where the arch gets
      thin all at once, a side projection begins. An anatomist would draw some of them a few
      millimetres off.
    </li>
    <li>
      Fine edges. The slices of this scan are 0.9 mm apart, and thin bone is dark in an MRI, like
      the ligaments on it. So thin tips look shorter and blunter than they are. That is why the left
      and right side differ more than they would in the bone itself.
    </li>
    <li>
      Muscles and ligaments. They are what holds the spine up. On the slices they are nearly black.
    </li>
    <li>
      Single nerve roots. They lie too close together here. The gaps through which they leave are
      real.
    </li>
    <li>
      A perfectly healthy back. All people in this collection had pain in the lower back. In this
      man the collection notes little wear: a slight bulge of the three lowest discs. That is common
      in people without pain, too.
    </li>
    <li>Real colours. They were chosen to tell the pieces apart.</li>
  </ul>
);

const RootMissing = () => (
  <ul class="plain-list">
    <li>
      The way of the roots further down. The fine slices cover 13 cm around the end of the cord.
      Below them only the knot was marked at which each root ends. The stretch between was filled in
      for this page: it keeps to the sac and leaves it shortly before the knot. For S2 that is about
      20 cm.
    </li>
    <li>
      Most of the threads in the lower half. They are there, but the slices of that part are too
      coarse to tell them apart.
    </li>
    <li>
      The other names. Each side has a front and a back root at every level, and each begins as
      several finer threads. Only one of them was followed for each level and side. All others are
      in one colour.
    </li>
    <li>
      True thickness. The seven coloured pairs are tubes of 1.2 mm. The knobs only mark a place, not
      a size.
    </li>
    <li>
      The bones. Nobody outlined them in this person. You see them on the slices, and as shapes in
      another person under Spine.
    </li>
    <li>
      One single scan. The upper part of the slices comes from one, the rest from a coarser one of
      the same person. That is why there is a step between them.
    </li>
    <li>
      Who it is. The volunteers were students in Shanghai, twelve men and two women. The files used
      here don’t say which of them this is.
    </li>
    <li>Real colours. They were chosen to tell the roots apart.</li>
  </ul>
);
