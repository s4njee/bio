import { useApp } from '../../state/app';
import { IconButton } from '../primitives/Button';

/** Lets the heart beat, stops it, and goes through one beat by hand. */
export function BeatBar() {
  const app = useApp();
  const last = () => (app.body()?.beat?.moments ?? 20) - 1;
  const isBeating = () => app.look().still === null;
  /** The left pump gets smaller up to its smallest moment, and then fills again. */
  const doing = () => {
    const room = app.body()?.parts.find(({ id }) => id === 'beat_lv')?.beat ?? [];
    return app.moment() < room.indexOf(Math.min(...room)) ? 'Squeezing' : 'Filling';
  };
  return (
    <div class="beat-bar">
      <IconButton
        icon={isBeating() ? 'pause' : 'play'}
        label={isBeating() ? 'Stop the heart' : 'Let it beat'}
        tooltip="start"
        onClick={() => app.beat(!isBeating())}
      />
      <label class="bar-slider">
        <span>{doing()}</span>
        <input
          type="range"
          min="0"
          max={last()}
          step="1"
          value={app.moment()}
          aria-label="Moment of the beat"
          aria-valuetext={`${doing()}, moment ${app.moment() + 1} of ${last() + 1}`}
          onInput={(event) => app.change({ still: Number(event.currentTarget.value) })}
        />
      </label>
      <button type="button" class="button" onClick={() => app.setSlow(!app.isSlow())}>
        {app.isSlow() ? 'Half speed' : 'Real speed'}
      </button>
    </div>
  );
}
