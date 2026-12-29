import type { Look } from '../state/look.ts';

export interface TourStep {
  readonly title: string;
  readonly text: readonly string[];
  readonly look: Partial<Look>;
  /** Goes close to the part that the step is about. */
  readonly near?: boolean;
  readonly question?: { readonly ask: string; readonly answer: string };
}

export const TOUR: readonly TourStep[] = [
  {
    title: 'One real person',
    text: [
      'This isn’t a drawing. It is one woman of 73, who lay in a [[ct|CT]] scanner in Basel, Switzerland. Each shape is where that part of her really was.',
      'She holds her arms up beside her head. People do that so that the bones of the arms don’t get in the way of the X-rays.',
    ],
    look: {},
  },
  {
    title: 'What a scanner sees',
    text: [
      'A scanner sends [[x-ray|X-rays]] through the body from all sides and works out how much each spot stops them. That gives grey pictures like this one, a [[slice]] through her.',
      'Bone stops the most and is white. Air stops nearly nothing and is black. Move the slider under the picture to go up and down.',
    ],
    look: { cut: 'top' },
    question: {
      ask: 'You see her from the feet. On which side of the picture is her heart?',
      answer:
        'On the right of the picture, which is *her* left. It is as if you stood at the foot of her bed. All doctors look at CT pictures this way.',
    },
  },
  {
    title: 'The same numbers, another light',
    text: [
      'Now the lungs show their vessels, and everything else is white. Nothing was scanned again. The scan holds far more shades than an eye can tell apart, so one shows only some of them at a time. That is called a [[window]].',
    ],
    look: { cut: 'front', window: 'lung' },
  },
  {
    title: 'From slices to shapes',
    text: [
      'To make a shape, someone has to say for each point of each slice what it belongs to. That is called [[outline|outlining]]. Here every colour is one part.',
      'It was done for more than a thousand scans, to teach a program to do it alone.',
    ],
    look: { cut: 'top', isTinted: true },
  },
  {
    title: 'Under the muscles',
    text: [
      'Without the muscles you see the rib cage. It protects the heart and lungs, and it moves with each breath. The blue ends of the ribs are [[cartilage]], which bends.',
    ],
    look: { step: 1 },
  },
  {
    title: 'Room for the heart',
    text: [
      'Without the ribs, the lungs fill nearly all of the chest. Her right lung has three parts, called lobes, and her left one has two.',
    ],
    look: { step: 2, family: 'lungs' },
    question: {
      ask: 'Why is the left lung the smaller one?',
      answer: 'The heart leans to that side and takes some of the room.',
    },
  },
  {
    title: 'The heart and its pipes',
    text: [
      'The [[artery|arteries]] are red here and the [[vein|veins]] blue, as in all books. In the body, blood is never blue. It is bright red with oxygen, and dark red without.',
    ],
    look: { step: 5, family: 'heart' },
    near: true,
  },
  {
    title: 'What holds it all up',
    text: [
      'Skull, spine and hips. The spine is a stack of bones with a channel through it, and the cord that joins brain and body runs in there.',
    ],
    look: { step: 7 },
  },
  {
    title: 'All at once',
    text: [
      'Pulled apart, you can count what there is. Click any part to see what it is and what it does, or take the slider to put her back together.',
    ],
    look: { step: 1, apart: 1 },
  },
];

export const BRAIN_TOUR: readonly TourStep[] = [
  {
    title: 'One real brain',
    text: [
      'It belonged to a woman of 58 without any illness of the brain, and was given to science when she died. Then it lay in a strong magnet for about a hundred hours, far longer than anyone could keep still. So this [[mri|MRI]] shows much more than one made in a hospital.',
      'Each shape you see comes from her scan.',
    ],
    look: {},
  },
  {
    title: 'Why it is folded',
    text: [
      'The outer layer, the [[cortex]], does most of the thinking. It is only two to four millimetres thick, and about as large as a sofa cushion when flat. Folded, it fits into a head.',
      'About two thirds of it lies hidden in the grooves. Move the slider to look into them.',
    ],
    look: { cut: 'front', window: 'matter' },
    question: {
      ask: 'The bright rim is the cortex. What is the darker part inside?',
      answer:
        'The [[white-matter|white matter]], the wiring between all parts. In this kind of MRI it is the darker of the two, though it looks white to the eye.',
    },
  },
  {
    title: 'A strip that moves you',
    text: [
      'From this fold, commands go to the muscles. Your feet are at the top, your hands further down, and your face lies near the bottom.',
    ],
    look: { family: 'motor' },
    question: {
      ask: 'Someone can’t move their right hand after a stroke. Which half of the brain was probably hit?',
      answer:
        'The left one. The fibres cross on their way down, so each half moves the other side.',
    },
  },
  {
    title: 'A hidden lobe',
    text: [
      'With the outer lobes gone, you find one that can’t be seen from outside: the insula. It feels what goes on inside your body.',
    ],
    look: { step: 1, family: 'insula' },
  },
  {
    title: 'The wiring',
    text: [
      'Without the cortex, the [[white-matter|white matter]] is left. It shows the same folds, like a hand after the glove came off. The two halves are joined by a bridge deep in the middle.',
    ],
    look: { step: 2 },
  },
  {
    title: 'The wiring lights up',
    text: [
      'Now the brain is made of glass, and you see the main bundles of nerve fibres. Each colour is one path. Small lights run along them to show their course, much slower than real signals.',
      'These paths were [[tractography|worked out]] from 39 other people and fitted to the same standard shape. Click one to see what it joins.',
    ],
    look: { hasFibres: true },
    question: {
      ask: 'The blue ones cross from side to side. Where do they pass?',
      answer: 'Through the bridge between the halves, all of them in one place.',
    },
  },
  {
    title: 'From thought to hand',
    text: [
      'This path starts in and around the movement strip and runs down into the spinal cord. When you decide to lift a finger, the command goes this way.',
    ],
    look: { hasFibres: true, family: 'path-motor' },
  },
  {
    title: 'What lies deep inside',
    text: [
      'Here are the parts that help to start movements, make memories and pass on what the senses report. Between them lie the ventricles, shown in blue. They are rooms filled with liquid.',
    ],
    look: { step: 4 },
  },
  {
    title: 'The memory maker',
    text: [
      'The hippocampus curls around the middle on both sides. Without it you would still know who you are, but tomorrow you couldn’t remember today.',
    ],
    look: { step: 4, family: 'hippocampus', isAlone: true },
  },
  {
    title: 'The tree of life',
    text: [
      'Cut from the side, the cerebellum shows a tree. Its folds are so fine that about four in five of all nerve cells of the brain fit in there, in a tenth of the room.',
    ],
    look: { cut: 'side', window: 'all' },
  },
  {
    title: 'All at once',
    text: [
      'Pulled apart, you see how much is packed into one head. Click any part to see what it is known for. Few parts do only one thing, and nothing works alone.',
    ],
    look: { apart: 1 },
  },
];

export const PERSON_TOUR: readonly TourStep[] = [
  {
    title: 'One living person',
    text: [
      'This person lay in an [[mri|MRI]] scanner and held still. Nobody opened anything. What you see are paths that a computer worked out from how [[diffusion|water moves]] in their brain.',
      'It is their own wiring, not an average of many people.',
    ],
    look: {},
  },
  {
    title: 'The colour is the direction',
    text: [
      'Red threads run left and right, green ones front and back, blue ones up and down. A thread that bends changes its colour on the way.',
      'Turn the brain. The colours stay with it.',
    ],
    look: {},
    question: {
      ask: 'A thick red band lies in the middle. What is it?',
      answer:
        'The bridge between the two halves. Its fibres go from one side to the other, so there they are red.',
    },
  },
  {
    title: 'What was really measured',
    text: [
      'Water never stands still. In the liquid it moves all ways alike, but along a nerve fibre it gets on faster than across. This [[slice]] shows for each spot which way was the easiest. Where it is dark, no way was.',
    ],
    look: { hasFibres: false, cut: 'front', window: 'ways' },
  },
  {
    title: 'One spot, one answer',
    text: [
      'Here is a piece of that slice, close up. Each shape stands for one spot of 1.5 mm and points where water moves most easily. In the red band they are all slim and agree with each other.',
    ],
    look: { hasFibres: false, spots: 'one' },
    question: {
      ask: 'Further out many shapes are fat and nearly round. Are there no fibres in them?',
      answer:
        'There are. But they run in several directions through the same spot, and a method that gives only one answer mixes them all up.',
    },
  },
  {
    title: 'The same spots, asked better',
    text: [
      'A finer method allows more than one direction. Many of the fat shapes turn into crosses: red fibres from the bridge, blue ones on their way down, green ones from back to front.',
      'So the fibres of a brain aren’t like cables in a tidy box. Many spots of white matter hold more than one direction. How many depends on how strictly you count: from 41 to 85 in a hundred.',
    ],
    look: { hasFibres: false, spots: 'all' },
  },
  {
    title: 'From spots to a path',
    text: [
      'To draw a thread, the computer starts in one spot and takes small steps along the direction it finds there, again and again. This is the way from the top of the brain down into the stem.',
      'Where fibres cross it can take a wrong turn. So a whole bundle can be trusted more than any single thread.',
    ],
    look: { family: 'own-motor', isAlone: true },
  },
  {
    title: 'What gets lost',
    text: [
      'This thin arch comes from the hippocampus, which makes memories. It lies in liquid, so the scan hardly catches it. Of about 800,000 computed paths, 1,365 follow it, and most of them stray before they reach both ends. Only the part along the liquid is drawn.',
      'At first a simple rule had picked the wrong threads for it. That only came out when somebody looked at them from all sides.',
    ],
    look: { family: 'own-fornix', isAlone: true },
    near: true,
  },
  {
    title: 'Bundles with a name',
    text: [
      'Now each bundle has a colour of its own, and all threads without a name are gone. Compare them with the donated brain, where 39 people were averaged. The great bundles are the same in everyone. Their exact shape isn’t.',
    ],
    look: { isByBundle: true, flips: new Set(['own-rest']) },
  },
];

export const HEART_TOUR: readonly TourStep[] = [
  {
    title: 'A real heart, beating',
    text: [
      'It belongs to a living person, who lay in an [[mri|MRI]] scanner in Toronto. Nobody animated it. Every movement was measured in 20 moments of the beat, and the page glides from one to the next.',
      'You look from the front, so the left half of the heart is at your right. It beats at half speed. The button beside the slider shows how fast it really was.',
    ],
    look: {},
  },
  {
    title: 'Two pumps in one',
    text: [
      'Without the muscle you see the blood itself, in the shape of the rooms it fills. Red blood comes from the lungs and is full of oxygen. Blue blood is on its way there.',
      'The colours only tell the sides apart. Real blood is bright red or dark red, never blue.',
    ],
    look: { step: 2 },
    question: {
      ask: 'Both pumps squeeze at the same time. Why must they pump equally much?',
      answer:
        'Because they are in one loop. All that the right one sends to the lungs arrives at the left one. If one pumped more for long, blood would pile up behind the other.',
    },
  },
  {
    title: 'Squeezing',
    text: [
      'The muscle is made of glass now. Watch the red room inside get narrow and short. It loses about half of its blood with each beat, and never empties fully.',
    ],
    look: { step: 1, family: 'heart-left-pump' },
  },
  {
    title: 'Stopped at the smallest moment',
    text: [
      'Here the beat stands still at its tightest moment, a third of a second after it began. The wall is at its thickest. Move the slider at the top to go through the beat by hand.',
    ],
    look: { still: 10, cut: 'top', at: { top: 4, front: 2, side: 7 } },
    question: {
      ask: 'The dark ring is muscle. What is the bright spot in it?',
      answer:
        'The blood that is left in the pumping room. In this kind of picture blood is bright.',
    },
  },
  {
    title: 'All four rooms',
    text: [
      'This slice goes lengthwise through the heart. The two pumps are at the top, the two collecting rooms below them. Between them you can guess the [[valve|valves]], as thin dark lines that open and shut.',
      'Each picture here was [[cine|put together]] from several heartbeats.',
    ],
    look: { cut: 'front', at: { top: 4, front: 2, side: 7 } },
  },
  {
    title: 'They take turns',
    text: [
      'The left collecting room swells while the pump below it squeezes. Then it lets its blood down, and at the end gives a last push. The curve in *Part* shows it.',
      'So the heart rests between two beats, and fills while it rests.',
    ],
    look: { step: 3, family: 'heart-left-entry', isAlone: true },
  },
  {
    title: 'How it fits together',
    text: [
      'Pulled apart, each piece still moves as it did in the chest. Look how the blue artery to the lungs passes in front of the red one to the body.',
      'Your own heart does this about 100,000 times a day.',
    ],
    look: { apart: 1 },
  },
];
