import { expect, it } from 'vitest';
import { findNotes, noteTitle } from './notes';
import { start } from './testing';

const note = (id: string, title: string, text: string, editedAt: number, pinned = false) => ({ id, title, text, editedAt, pinned });
const data = start({ notes: [
  note('a', 'Books to read', 'Piranesi\nThe Overstory', 1),
  note('b', 'Packing', 'Chargers, passport', 3),
  note('c', '', 'Gift ideas\nA good pen for Dad', 2),
  note('d', 'Wi-Fi', 'In the blue folder', 0, true),
] });
const found = (search?: string) => findNotes(data, search).map((n) => n.id).join('');

it('puts pinned notes first, then the latest', () => expect(found()).toBe('dbca'));

it.each([['', 'dbca'], ['  ', 'dbca'], ['pass', 'b'], ['OVERSTORY', 'a'], ['dad gift', 'c'], ['dad piranesi', ''], ['in', 'db']])('searches "%s"', (search, ids) =>
  expect([...found(search)].sort().join('')).toBe([...ids].sort().join('')));

it('names a note with no title by its first line', () => {
  expect([noteTitle({ title: ' ', text: '\nGift ideas\nPen' }), noteTitle({ title: 'A', text: 'B' }), noteTitle({ title: '', text: '' })]).toEqual(['Gift ideas', 'A', 'Untitled']);
});
