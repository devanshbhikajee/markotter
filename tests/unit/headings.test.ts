import { expect, it } from 'vitest';
import { headingOutline } from '../../src/lib/seo';
it('nests under preceding lower levels, preserves skipped levels, and starts new roots', () => {
  const tree = headingOutline(
    [1, 2, 3, 2, 5, 1, 3].map((level, index) => ({ level, index, text: `Heading ${index}` })),
  );
  expect(tree.map((node) => node.index)).toEqual([0, 5]);
  expect(tree[0]!.children.map((node) => node.index)).toEqual([1, 3]);
  expect(tree[0]!.children[0]!.children[0]!.index).toBe(2);
  expect(tree[0]!.children[1]!.children[0]!.skipped).toEqual([3, 4]);
  expect(tree[1]!.children[0]!.skipped).toEqual([2]);
});
it('keeps leading non-H1 headings honest', () => {
  const tree = headingOutline([
    { level: 3, index: 0, text: 'First heading' },
    { level: 2, index: 1, text: 'Second heading' },
  ]);
  expect(tree.map((node) => node.level)).toEqual([3, 2]);
  expect(tree[0]!.skipped).toEqual([1, 2]);
});
