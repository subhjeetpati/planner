import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { dayKey, formatDay, relativeDay, yearOf, type DayKey } from '../lib/dates';
import { newId } from '../lib/data';
import { findNotes, isBlank, newNote, noteTitle } from '../lib/notes';
import { commit, commitWithUndo, currentData, useData } from '../lib/store';
import type { Note } from '../lib/types';
import { useNow } from '../lib/useNow';
import { useWide } from '../lib/useWide';
import { GrowingText } from '../ui/GrowingText';

function editedOn(note: Note, today: DayKey): string {
  const day = dayKey(new Date(note.editedAt));
  const near = relativeDay(day, today);
  if (near === 'Today' || near === 'Yesterday') return near;
  return `${formatDay(day)}${yearOf(day) === yearOf(today) ? '' : ` ${yearOf(day)}`}`;
}

/** A list, and the note that is open: one after the other on a phone, side by side on a laptop. */
export function Notes() {
  const { id } = useParams();
  const data = useData();
  const today = dayKey(useNow());
  const wide = useWide();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const notes = findNotes(data, search);
  const any = search || notes.length > 0;
  if (id && data.notes.get(id)?.deleted) return <Navigate to="/notes" replace />;

  const list = (
    <div className="note-list">
      {any && <input type="search" aria-label="Search notes" placeholder="Search notes" value={search} autoComplete="off" onChange={(event) => setSearch(event.target.value)} />}
      <ul>
        {notes.map((note) => {
          const title = noteTitle(note);
          const text = note.title.trim() ? note.text.trim() : note.text.trim().slice(title.length).trim();
          return (
            <li key={note.id}>
              <Link className={note.pinned ? 'note pinned' : 'note'} to={`/notes/${note.id}`} aria-current={note.id === id || undefined}>
                <strong>{title}</strong>
                {text && <span className="note-text">{text}</span>}
                <span className="note-date">{editedOn(note, today)}{note.pinned && ', pinned'}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="muted" role="status">{notes.length ? '' : search ? `No notes with “${search.trim()}”.` : 'No notes yet. Anything worth keeping goes here.'}</p>
    </div>
  );
  // Nothing is saved until something is written, so a new note is only an address.
  const open = id && <Editor key={id} id={id} note={data.notes.get(id)} today={today} />;

  if (open && !wide) {
    return (
      <div className="page notes">
        <Link className="back" to="/notes">All notes</Link>
        {open}
      </div>
    );
  }
  return (
    <div className="page notes">
      <header className="page-head">
        <h1>Notes</h1>
        <button type="button" className="main" onClick={() => navigate(`/notes/${newId()}`)}>New note</button>
      </header>
      {wide ? <div className="note-panes">{list}{open || <p className="muted note-none">{notes.length ? 'Pick a note to read or change it.' : ''}</p>}</div> : list}
    </div>
  );
}

/** Saves with every key pressed. */
function Editor({ id, note, today }: { id: string; note: Note | undefined; today: DayKey }) {
  const title = useRef<HTMLInputElement>(null);
  const shown = note ?? { ...newNote(0), id };
  const write = (fields: Partial<Note>) => commit({ notes: [{ ...shown, ...fields, editedAt: Date.now() }] });

  useEffect(() => {
    if (!currentData().notes.has(id)) title.current?.focus();
    return () => {
      // A note that was emptied goes, rather than staying as a blank card.
      const left = currentData().notes.get(id);
      if (left && !left.deleted && isBlank(left)) commit({ notes: [{ ...left, deleted: true }] });
    };
  }, [id]);

  return (
    <article className="note-open">
      <div className="note-tools">
        <p className="muted small" role="status">{note ? `Saved ${editedOn(note, today).replace(/^[TY]/, (letter) => letter.toLowerCase())}` : 'Saves as you type'}</p>
        <button type="button" className="text-button" disabled={!note} onClick={() => commit({ notes: [{ ...shown, pinned: !shown.pinned }] })}>{shown.pinned ? 'Unpin' : 'Pin'}</button>
        <button type="button" className="text-button" disabled={!note} onClick={() => commitWithUndo({ notes: [{ ...shown, deleted: true }] }, `${noteTitle(shown)} deleted`)}>Delete</button>
      </div>
      <input ref={title} className="note-title" aria-label="Title" placeholder="Title" value={shown.title} maxLength={200} autoComplete="off" enterKeyHint="next" onChange={(event) => write({ title: event.target.value })} />
      <GrowingText aria-label="Note" placeholder="Write anything" value={shown.text} maxLength={50_000} onChange={(event) => write({ text: event.target.value })} />
    </article>
  );
}
