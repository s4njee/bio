import check from '../../../design-system/app/icons/check.svg?raw';
import chevronLeft from '../../../design-system/app/icons/chevron-left.svg?raw';
import chevron from '../../../design-system/app/icons/chevron-right.svg?raw';
import close from '../../../design-system/app/icons/close.svg?raw';
import copy from '../../../design-system/app/icons/copy.svg?raw';
import image from '../../../design-system/app/icons/image.svg?raw';
import more from '../../../design-system/app/icons/more.svg?raw';
import pause from '../../../design-system/app/icons/pause.svg?raw';
import play from '../../../design-system/app/icons/play.svg?raw';
import plus from '../../../design-system/app/icons/plus.svg?raw';
import question from '../../../design-system/app/icons/question.svg?raw';
import share from '../../../design-system/app/icons/share.svg?raw';
import sidebar from '../../../design-system/app/icons/sidebar.svg?raw';
import sliders from '../../../design-system/app/icons/sliders.svg?raw';
import chart from '../icons/chart.svg?raw';
import fit from '../icons/fit.svg?raw';

const ICONS = {
  chart,
  check,
  chevron,
  chevronLeft,
  close,
  copy,
  fit,
  image,
  more,
  pause,
  play,
  plus,
  question,
  share,
  sidebar,
  sliders,
};
export type IconName = keyof typeof ICONS;

/** A 16 px line icon in the text colour. Decorative: whatever holds it needs its own label. */
export function Icon(props: { name: IconName }) {
  return (
    <span
      class="icon"
      aria-hidden="true"
      // eslint-disable-next-line solid/no-innerhtml -- our own SVG files, bundled at build time
      innerHTML={ICONS[props.name].replaceAll('"#000"', '"currentColor"')}
    />
  );
}
