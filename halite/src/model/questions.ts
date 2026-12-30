import type { Crystal } from '../crystal';
import { neighbourhoodOf } from './atoms';
import { countCell } from './count';
import { describeFormula, elementName, shapeAround, SYSTEMS } from './describe';
import type { CrystalObject } from './types';

export interface Quiz {
  readonly id: string;
  readonly text: string;
  readonly choices: readonly string[];
  readonly right: string;
  /** Why, for afterwards. */
  readonly because: string;
  /** Commands that show it. */
  readonly show: string;
}

/** Mixed the same way each time, so that the answer doesn't jump about. */
function mixed(right: string, wrong: readonly string[], seed: number): string[] {
  const all = [...new Set([right, ...wrong])].slice(0, 4);
  const turn = seed % all.length;
  return [...all.slice(turn), ...all.slice(0, turn)];
}

const near = (n: number): string[] =>
  [n + 2, Math.max(1, n - 2), n * 2, n + 1].filter((one) => one !== n).map(String);

/** Questions about a structure, with answers that come from the structure itself. */
export function questionsFor(object: CrystalObject): Quiz[] {
  const { crystal, view } = object;
  const hood = neighbourhoodOf(crystal, view.limits);
  const questions: Quiz[] = [];
  const seed = [...crystal.name].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const sites = crystal.sites.filter((site) => hood.ofSite(site).length > 0);
  const [first] = sites;
  if (first) {
    const neighbours = hood.ofSite(first);
    const n = neighbours.length;
    const atom = crystal.atoms.find(({ site }) => site === first)!;
    questions.push({
      id: 'neighbours',
      text: `How many nearest neighbours has each ${elementName(first.element)} atom${sites.some((one) => one !== first && one.element === first.element) ? ` of site ${first.label}` : ''}?`,
      choices: mixed(String(n), near(n), seed),
      right: String(n),
      because: `The nearest ones are ${neighbours[0]!.distance.toFixed(2)} Å away. After these ${n} there is a gap before the next.`,
      show: `isolate ${atom.index}@0:0:0`,
    });
    const shape = shapeAround(crystal, atom.position, neighbours);
    if (shape && n >= 4) {
      questions.push({
        id: 'shape',
        text: `Which shape do the neighbours of ${elementName(first.element)} make?`,
        choices: mixed(
          shape.name,
          ['Tetrahedron', 'Octahedron', 'Cube', 'Cuboctahedron'].filter(
            (one) => one !== shape.name,
          ),
          seed + 1,
        ),
        right: shape.name,
        because: `Joined together, the ${n} neighbours are the corners of ${shape.phrase}.`,
        show: `polyhedra ${first.element}`,
      });
    }
  }
  const formula = describeFormula(crystal);
  if (crystal.formula.length === 2) questions.push(formulaQuestion(crystal, formula, seed));
  const counted = countCell(crystal)[0];
  if (
    counted &&
    crystal.atoms.length < 60 &&
    Number.isInteger(Math.round(counted.total * 1e6) / 1e6)
  ) {
    const n = Math.round(counted.total);
    const all = counted.corner + counted.edge + counted.face + counted.inside;
    questions.push({
      id: 'count',
      text: `The picture shows ${all} ${elementName(counted.element)} atoms in and around one cell. How many belong to it?`,
      choices: mixed(
        String(n),
        [String(all), ...near(n)].filter((one) => one !== String(n)),
        seed + 2,
      ),
      right: String(n),
      because:
        'An atom at a corner is shared by eight cells, one on an edge by four, and one on a face by two.',
      show: 'repeat 1 1 1; label share',
    });
  }
  const system = SYSTEMS[crystal.system].name;
  questions.push({
    id: 'system',
    text: 'What kind of box is the unit cell?',
    choices: mixed(
      system,
      ['Cubic', 'Hexagonal', 'Tetragonal', 'Orthorhombic'].filter((one) => one !== system),
      seed + 3,
    ),
    right: system,
    because: SYSTEMS[crystal.system].text,
    show: 'cell on; fit',
  });
  return questions;
}

function formulaQuestion(crystal: Crystal, formula: string, seed: number): Quiz {
  const [[p, n], [q, m]] = crystal.formula as unknown as [[string, number], [string, number]];
  const write = (i: number, j: number) =>
    describeFormula({
      formula: [
        [p, i],
        [q, j],
      ],
      written: null,
    });
  return {
    id: 'formula',
    text: 'Which formula does this crystal have?',
    choices: mixed(
      formula,
      [write(m, n), write(n, m + 1), write(n + 1, m), write(1, 1)].filter((one) => one !== formula),
      seed + 4,
    ),
    right: formula,
    because: `Count what belongs to one cell: ${n * crystal.z} ${elementName(p)} and ${m * crystal.z} ${elementName(q)}. The formula is that in the smallest whole numbers.`,
    show: 'repeat 1 1 1; label share',
  };
}
