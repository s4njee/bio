import type { Stage } from '../worker/messages';
import { clamp, ease, mix, orientation, type SceneMotion, shaped, xyz } from './motion-tools';
import { after, between, minus, plus, STILL, turned, type V3 } from './turns';

/** The wide view of two polymerases and their queues, at different points on the same gene. */
export function geneMotion(stage: Stage): SceneMotion {
  const copying = shaped(stage, 'copying');
  const ribosomes = shaped(stage, 'ribosome70');
  const polymeraseX = [copying.places[0]!, copying.places[8]!];
  const dna = [0, 1, 2].map((i) => {
    const id = `dna${i}`;
    return { key: shaped(stage, id).key, beads: stage.shapes[id]!.beads };
  });
  let next = 0;
  const messages = [0, 1].map((i) => {
    const id = `mrna${i}`;
    const { beads, parts } = stage.shapes[id]!;
    const chains = [];
    for (let at = 34; at < parts.length; at += Math.round(25 / 0.6)) {
      const index = next++;
      const key = `nascent${index}`;
      chains.push({ at, index, protein: stage.shapes[key]!.beads, key: shaped(stage, key).key });
    }
    return { key: shaped(stage, id).key, beads, chains, count: parts.length };
  });

  return (seconds, target) => {
    const t = clamp((seconds % 15) / 13);
    const shift = -7 * (1 - t);
    const machines = copying.places.slice();
    machines[0]! += shift;
    machines[8]! += shift;
    target.setPlaces(copying.key, machines);
    for (const { key, beads } of dna) {
      const line = beads.slice();
      for (let i = 0; i < line.length; i += 4) {
        const nearest = Math.min(...polymeraseX.map((x) => Math.abs(line[i]! - x)));
        line[i]! += shift * (1 - ease((nearest - 5) / 16));
      }
      target.setBeads(key, line);
    }

    const copies = ribosomes.places.slice();
    for (const [i, { key, beads, chains, count }] of messages.entries()) {
      const last = (count - 1) * (1 - (i === 0 ? 0.55 : 0.36) * (1 - t) ** 1.7);
      const displace = (at: number) => shift * (1 - ease(at / 38));
      const point = (at: number): V3 => {
        const pos = Math.max(0, Math.min(count - 1, at));
        const from = xyz(beads, 4 * Math.floor(pos));
        const to = xyz(beads, 4 * Math.ceil(pos));
        const f = pos % 1;
        return [
          mix(from[0], to[0], f) + displace(pos),
          mix(from[1], to[1], f),
          mix(from[2], to[2], f),
        ];
      };
      const strand = beads.slice();
      for (let j = 0; j < count; j++) {
        strand[4 * j]! += displace(j);
        strand[4 * j + 3]! *= clamp(last - j + 1);
      }
      target.setBeads(key, strand);

      for (const chain of chains) {
        const j = chain.index * 8;
        const at = chain.at + 58 * (1 - t);
        const on = ease((last - at - 8) / 10);
        const oldCentre = xyz(ribosomes.places, j);
        const oldPoint = xyz(beads, 4 * chain.at);
        const forward = minus(point(at + 3), point(at - 3));
        const back = minus(
          xyz(beads, 4 * Math.min(count - 1, chain.at + 3)),
          xyz(beads, 4 * (chain.at - 3)),
        );
        const turn = on > 0 && t < 1 ? between(back, forward) : STILL;
        const centre = plus(point(at), turned(turn, minus(oldCentre, oldPoint)));
        copies.set([...centre, on, ...after(turn, orientation(ribosomes.places, j))], j);
        const protein = chain.protein.slice();
        const visible = (protein.length / 4) * on * (0.34 + 0.66 * t);
        for (let n = 0; n < protein.length; n += 4) {
          protein.set(plus(centre, turned(turn, minus(xyz(chain.protein, n), oldCentre))), n);
          protein[n + 3]! *= clamp(visible - n / 4);
        }
        target.setBeads(chain.key, protein);
      }
    }
    target.setPlaces(ribosomes.key, copies);
  };
}
