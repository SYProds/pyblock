import { expect, test } from 'bun:test';
import { BLOCKS, PLACEABLE } from '../src/shared/blocks';

test('every block a kid can place has a ghost colour', () => {
  for (const name of PLACEABLE) {
    const b = BLOCKS.find((x) => x.name === name);
    expect(b?.color, name).toMatch(/^#[0-9a-f]{6}$/i);
  }
});
