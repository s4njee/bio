import { expect, it } from 'vitest';
import { COMMANDS, usage } from '../../src/commands/registry';

/** The page is written from the commands themselves: `pnpm test -u` brings it up to date. */
it('docs/commands.md describes every command', async () => {
  const groups = new Map<string, string[]>();
  for (const [name, { group, summary, example }] of Object.entries(COMMANDS)) {
    const cell = (text: string) => text.replaceAll('|', '\\|');
    const row = `| \`${cell(usage(name))}\` | ${cell(summary)} | \`${cell(example)}\` |`;
    groups.set(group, [...(groups.get(group) ?? []), row]);
  }
  const page = [
    '# Commands',
    '',
    'Everything that Halite does can be typed. Press `/` for the command line. Write several commands with `;` between them, or one on each line of a `.txt` file and drop that on the window. `<…>` is needed and `[…]` can be left out.',
    ...[...groups].flatMap(([group, rows]) => [
      '',
      `## ${group}`,
      '',
      '| Command | What it does | For example |',
      '| --- | --- | --- |',
      ...rows,
    ]),
    '',
  ].join('\n');
  await expect(page).toMatchFileSnapshot('../../docs/commands.md');
});
