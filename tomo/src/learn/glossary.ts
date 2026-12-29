export interface Entry {
  readonly id: string;
  readonly word: string;
  /** One line, for anyone. */
  readonly short: string;
  readonly more: string;
}

export const GLOSSARY: readonly Entry[] = [
  {
    id: 'ct',
    word: 'CT',
    short: 'Pictures of slices through the body, worked out from many X-ray pictures.',
    more: 'The letters stand for computed tomography. *Tomos* is Greek for a slice, and gave this page its name. A tube that makes [[x-ray|X-rays]] circles around the body while the table moves through the ring. A computer then works out how much each spot stops the rays.',
  },
  {
    id: 'x-ray',
    word: 'X-ray',
    short: 'Light with so much energy that it passes through the body.',
    more: 'Some of it is stopped on the way, more by bone than by soft parts, and that makes the picture. X-rays can harm cells, so a CT is only made when it is likely to help. The scan on this page was made for a medical reason, and used for research afterwards.',
  },
  {
    id: 'slice',
    word: 'Slice',
    short: 'A picture of the body as if it had been cut there.',
    more: 'This scan was made even in all directions, so it can be cut from above, from the front and from the side alike.',
  },
  {
    id: 'voxel',
    word: 'Voxel',
    short: 'One point of a scan, a tiny box with one shade of grey.',
    more: 'As a picture on a screen is made of pixels, a scan is made of voxels. In the torso each is 1.5 mm wide on all sides, and in the brain half a millimetre. Anything thinner than that can’t be seen.',
  },
  {
    id: 'hounsfield',
    word: 'Hounsfield unit',
    short: 'The number for how much a spot stops X-rays. Water is 0 and air is −1000.',
    more: 'It is named after Godfrey Hounsfield, who built the first CT scanner. Fat is at about −100, muscles and most organs lie between 20 and 70, and hard bone goes above 1000.',
  },
  {
    id: 'window',
    word: 'Window',
    short: 'Which of the many shades are shown from black to white.',
    more: 'A scan holds a few thousand shades, and a screen shows 256. So one picks a range: narrow and around zero for organs, wide and high for bones, low for the lungs. Everything below it is black, and everything above it is white.',
  },
  {
    id: 'outline',
    word: 'Outline',
    short: 'Marks which points of a scan belong to one part.',
    more: 'Also called segmentation. By hand it takes many hours for one scan. The outlines used here come from a collection that was made to teach a program to do it alone. They are good, but not perfect. The bowel is the hardest, because its loops touch each other.',
  },
  {
    id: 'bronchus',
    word: 'Bronchus',
    short: 'One of the branches of the windpipe.',
    more: 'More than one are bronchi. They fork again and again, about 23 times from the windpipe to the last bubbles, and get thinner each time. A CT shows only the first of these forks. The rest is thinner than a [[voxel]].',
  },
  {
    id: 'alveolus',
    word: 'Air sac',
    short: 'A tiny bubble at the end of the airways, where air and blood meet.',
    more: 'Doctors say alveolus. Each is about 0.2 mm wide, and two lungs hold several hundred million of them. Their walls are so thin that oxygen passes through into the blood. No CT of a whole chest can show a single one.',
  },
  {
    id: 'dye',
    word: 'Contrast dye',
    short: 'A liquid with iodine that makes blood bright on a CT.',
    more: 'It is put into a vein just before the scan. Without it, blood and muscle are almost equally bright. Nothing in this scan speaks for a dye: her main artery is no brighter than her other soft parts.',
  },
  {
    id: 'mri',
    word: 'MRI',
    short: 'Pictures of the body made with a strong magnet and radio waves.',
    more: 'The magnet lines up the cores of hydrogen atoms, of which water and fat are full. Radio waves tip them over, and as they swing back they send out waves of their own. How fast that goes differs from tissue to tissue. So an MRI tells soft parts apart much better than a CT, and does without X-rays. Most hospitals use a magnet of 1.5 or 3 tesla. The brain here was scanned at 7.',
  },
  {
    id: 'artery',
    word: 'Artery',
    short: 'A vessel that carries blood away from the heart.',
    more: 'The heart presses the blood into it, so its wall is thick and springy. The pulse at the wrist is an artery widening with each beat.',
  },
  {
    id: 'vein',
    word: 'Vein',
    short: 'A vessel that carries blood back to the heart.',
    more: 'The pressure in it is low, and its wall is thin.',
  },
  {
    id: 'cartilage',
    word: 'Cartilage',
    short: 'Firm, smooth tissue that bends. The tip of the nose is made of it.',
    more: 'It covers the ends of bones in joints, and joins the ribs to the breastbone.',
  },
  {
    id: 'cortex',
    word: 'Cortex',
    short: 'The folded outer layer of the brain, two to four millimetres thick.',
    more: 'It is made of [[grey-matter]]. Its folds differ from person to person, almost like fingerprints. Only the largest grooves are alike in all of us.',
  },
  {
    id: 'grey-matter',
    word: 'Grey matter',
    short: 'Tissue with many nerve cells, where signals are worked on.',
    more: 'It forms the [[cortex]] and the parts deep inside the brain.',
  },
  {
    id: 'white-matter',
    word: 'White matter',
    short: 'Bundles of nerve fibres that carry signals from one part to another.',
    more: 'A fatty coat around the fibres makes it look white. In the MRI on this page it is darker than [[grey-matter|grey matter]]. In many other MRIs it is the other way round, because one can choose what shines.',
  },
  {
    id: 'diffusion',
    word: 'Diffusion',
    short: 'The restless wandering of tiny particles, such as water.',
    more: 'Water in the body is never still. In a nerve fibre it gets on along the fibre more easily than out through its fatty coat. An [[mri]] can be set so that a spot gets darker the further its water moves in one chosen direction. After many directions one knows how the fibres there lie.',
  },
  {
    id: 'tractography',
    word: 'Tractography',
    short: 'Working out the paths of nerve fibres from how water moves in the brain.',
    more: 'Water moves more easily along a fibre than across it, and an [[mri]] can measure that. A computer then follows the easiest way from spot to spot. It can’t tell which way signals run, and some paths it finds aren’t real. So the great bundles are certain, but a single thread isn’t.',
  },
  {
    id: 'ventricle',
    word: 'Ventricle',
    short: 'A pumping room of the heart. There are two.',
    more: 'The word means little belly. The rooms filled with liquid in the brain are called ventricles too, but have nothing to do with these. The left one pumps through the body, the right one through the lungs.',
  },
  {
    id: 'atrium',
    word: 'Atrium',
    short: 'A collecting room of the heart. There are two.',
    more: 'In a Roman house the atrium was the hall behind the front door. In the heart, blood waits there while the pump below is squeezing. Then a [[valve]] opens and it flows down.',
  },
  {
    id: 'valve',
    word: 'Valve',
    short: 'A door that lets blood through in one direction only.',
    more: 'The heart has four, one behind each room. Pressure alone opens and shuts them. The sounds of a heart are valves closing: first the two between the rooms, then the two at the arteries. They are thinner than a millimetre and move fast, so this scan doesn’t show them well.',
  },
  {
    id: 'aorta',
    word: 'Aorta',
    short: 'The largest artery. All blood for the body leaves the heart through it.',
    more: 'It rises from the left pump, bends back over the heart and runs down in front of the spine.',
  },
  {
    id: 'cine',
    word: 'Film of a heartbeat',
    short: 'Pictures of many heartbeats, put together to show a single one.',
    more: 'An [[mri|MRI]] is too slow to catch a whole beat at once. So the scanner measures a little in each beat, always knowing from the pulse how far the beat is, and sorts it by that. The result looks like one beat, but is gathered from several. It works as long as the heart beats evenly.',
  },
  {
    id: 'vertebra',
    word: 'Vertebra',
    short: 'One bone of the spine.',
    more: 'They are counted from the top: C1 to C7 in the neck, T1 to T12 in the chest, and L1 to L5 in the lower back. The letters stand for cervical, thoracic and lumbar. Most have a thick body in front, an arch behind it, and seven projections: one to the back, two to the sides and four that form [[facet-joint|joints]].',
  },
  {
    id: 'root',
    word: 'Nerve root',
    short: 'The first stretch of a nerve, where it leaves the spinal cord.',
    more: 'At each level there are two on each side. The one at the back brings in what the body feels. The one at the front sends out commands to the muscles. They join shortly after they have left the canal.',
  },
  {
    id: 'ganglion',
    word: 'Ganglion',
    short: 'A knot of nerve cells outside the brain and the cord.',
    more: 'Each back [[root]] has one, close to where it leaves the spine. In it lie the cells whose fibres reach the skin on one end and the cord on the other. The longest go from the lower back to the big toe.',
  },
  {
    id: 'time-of-flight',
    word: 'Time of flight',
    short: 'A way to scan so that flowing blood shines by itself.',
    more: 'The scanner sends so many pulses into one block of the head that all that lies still there gets tired and turns dark. Blood that has just come in from the neck has not been hit yet, so it is bright. Nothing has to be injected.',
  },
  {
    id: 'circle-of-willis',
    word: 'Circle of Willis',
    short: 'The ring of arteries at the base of the brain.',
    more: 'It joins the two carotids at the front with the basilar artery at the back. If one of them gets narrow, blood from the others can step in. In fewer than half of all people the ring is complete. In many a link is very thin or missing, and most never notice.',
  },
  {
    id: 'facet-joint',
    word: 'Facet joint',
    short: 'One of the small joints between the arches of two vertebrae.',
    more: 'There is one on each side. They guide how the spine can bend and twist. Their gliding surfaces are covered with [[cartilage]], and are only one or two centimetres wide.',
  },
];

const BY_ID = new Map(GLOSSARY.map((entry) => [entry.id, entry]));

export const lookUp = (id: string): Entry | null => BY_ID.get(id) ?? null;

export type Piece =
  | { readonly kind: 'text' | 'stress'; readonly text: string }
  | { readonly kind: 'word'; readonly id: string; readonly text: string };

/** Text with [[id]] or [[id|words]] and *stress*. */
export function readText(text: string): Piece[] {
  return text
    .split(/(\[\[[^\]]+\]\]|\*[^*]+\*)/)
    .filter(Boolean)
    .map((part): Piece => {
      const found = /^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/.exec(part);
      if (found)
        return { kind: 'word', id: found[1]!, text: found[2] ?? found[1]!.replaceAll('-', ' ') };
      if (/^\*[^*]+\*$/.test(part)) return { kind: 'stress', text: part.slice(1, -1) };
      return { kind: 'text', text: part };
    });
}
