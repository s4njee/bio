import { MOST } from '../scenes/build';
import type { CardSetup } from '../sim/card-sim';
import { driftIn, turnIn } from '../sim/water';
import { PLACE } from '../sim/world';
import type { Stage, StageCard, StageGroup } from '../worker/messages';

/** The groups that swim, in the order the swarms come, which is the order the molecules come in. */
const swimmers = (stage: Stage): StageGroup[] => stage.groups.filter((one) => one.usual !== null);

const manyIn = (group: StageGroup): number => group.places.length / PLACE;

/** How many of each kind take part at a crowding. The same share of each, as on the processor. */
export function activeOf(stage: Stage, crowding: number): Uint8Array {
  const kinds = swimmers(stage);
  const out = new Uint8Array(kinds.reduce((sum, one) => sum + manyIn(one), 0));
  let i = 0;
  for (const group of kinds) {
    const many = manyIn(group);
    const wanted = Math.min(many, Math.round(group.usual! * Math.min(MOST, crowding)));
    for (let k = 0; k < many; k++, i++) out[i] = k < wanted ? 1 : 0;
  }
  return out;
}

/**
 * How many of one kind are measured at most. More would be read back from the card every step for
 * little in return: the error of the measurement falls with the number of moves either way.
 */
const MEASURED_MOST = 3000;

/** Which molecules are of one kind and take part, by their number among those that swim. */
export function membersOf(stage: Stage, molecule: string, active: Uint8Array): Int32Array {
  const members: number[] = [];
  let i = 0;
  for (const group of swimmers(stage)) {
    const many = manyIn(group);
    for (let k = 0; k < many; k++, i++) {
      if (group.molecule === molecule && active[i]) members.push(i);
    }
  }
  if (members.length <= MEASURED_MOST) return Int32Array.from(members);
  // An even share of them, so that the sample is of the whole place and not of one corner.
  const every = members.length / MEASURED_MOST;
  return Int32Array.from({ length: MEASURED_MOST }, (_, k) => members[Math.floor(k * every)]!);
}

/**
 * Everything the card needs about the molecules that swim, from the scene the worker built and the
 * places it scattered them to. Null if a group is missing what it takes, and the processor keeps it.
 */
export function cardSetupOf(
  stage: Stage,
  card: StageCard,
  slotOf: (group: string) => number | null,
  places: Float32Array,
  crowding: number,
): CardSetup | null {
  const kinds = swimmers(stage);
  const count = kinds.reduce((sum, one) => sum + manyIn(one), 0);
  if (places.length !== PLACE * count) return null;
  const radius = new Float32Array(count);
  const mobility = new Float32Array(count);
  const speed = new Float32Array(count);
  const spin = new Float32Array(count);
  const field = new Uint32Array(count);
  const slot = new Uint32Array(count);
  let i = 0;
  for (const [k, group] of kinds.entries()) {
    const facts = stage.facts[group.shape];
    const first = slotOf(group.key);
    if (!facts || first === null) return null;
    const drift = driftIn(facts.drift);
    const many = manyIn(group);
    for (let n = 0; n < many; n++, i++) {
      radius[i] = facts.bump;
      mobility[i] = drift;
      speed[i] = Math.sqrt(2 * drift);
      spin[i] = Math.sqrt(2 * turnIn(facts.drift));
      field[i] = card.rooms[k] ?? 0;
      slot[i] = first + n;
    }
  }
  return {
    size: stage.size,
    wraps: card.wraps,
    radius,
    mobility,
    speed,
    spin,
    field,
    slot,
    active: activeOf(stage, crowding),
    places,
    solids: card.solids,
    fields: card.fields,
  };
}
