import { live, newId } from './data';
import type { Data, Draft, Note } from './types';

/** Every word typed has to be somewhere in the title or the text, in any order. */
function matches(note: Note, search: string): boolean {
  const text = `${note.title}\n${note.text}`.toLowerCase();
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

/** Pinned first, then the one written in last. */
export const findNotes = (data: Data, search = '') =>
  live(data.notes)
    .filter((note) => matches(note, search.trim()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.editedAt - a.editedAt || a.id.localeCompare(b.id));

export const newNote = (now: number): Draft<Note> => ({ id: newId(), title: '', text: '', pinned: false, editedAt: now });

export const isBlank = (note: Pick<Note, 'title' | 'text'>) => !note.title.trim() && !note.text.trim();

/** A note with no title goes by its first line. */
export const noteTitle = (note: Pick<Note, 'title' | 'text'>) => note.title.trim() || note.text.trim().split('\n')[0]! || 'Untitled';
