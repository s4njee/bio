import { describe, expect, it } from 'vitest';
import { LIBRARY, loadEntry } from '../../src/data/library';
import { neighbourhoodOf } from '../../src/model/atoms';

/** Reads formulas such as Ca5(PO4)3OH. */
function countAtoms(formula: string): Record<string, number> {
  const flat = formula.replace(/\(([^)]*)\)(\d*)/g, (_, group: string, times: string) =>
    group.repeat(Number(times || 1)),
  );
  const counts: Record<string, number> = {};
  for (const [, element, n] of flat.matchAll(/([A-Z][a-z]?)(\d*)/g))
    counts[element!] = (counts[element!] ?? 0) + Number(n || 1);
  return counts;
}

// The numbers that books give, against what Halite works out from the file.
describe.each(LIBRARY.map((entry) => [entry.id, entry] as const))('%s', (_, entry) => {
  const { formula, known, limits = {} } = entry;

  it('has the formula, the content and the density that books give', async () => {
    const crystal = await loadEntry(entry);
    expect(Object.fromEntries(crystal.formula)).toEqual(countAtoms(formula));
    expect(crystal.z).toBe(known.z);
    expect(Math.abs(crystal.density / known.density - 1)).toBeLessThan(0.03);
    expect(crystal.citation).toBeTruthy();
  });

  it('has the neighbours that books give', async () => {
    const crystal = await loadEntry(entry);
    const hood = neighbourhoodOf(crystal, limits);
    const found = Object.fromEntries(
      Object.keys(known.neighbours).map((label) => {
        const site = crystal.sites.find((one) => one.label === label);
        return [label, site && hood.ofSite(site).length];
      }),
    );
    expect(found).toEqual(known.neighbours);
  });
});
