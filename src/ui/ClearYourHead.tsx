import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { setThoughts, useThoughts } from '../lib/thoughts';
import { GrowingText } from './GrowingText';

export function ClearYourHead() {
  const text = useThoughts();
  const box = useRef<HTMLTextAreaElement>(null);
  const navigate = useNavigate();
  const { state } = useLocation();

  // Back from sorting without saving: carry on typing where it was left.
  const returning = state?.to === 'thoughts';
  useEffect(() => {
    if (!returning || !box.current) return;
    box.current.focus();
    box.current.setSelectionRange(box.current.value.length, box.current.value.length);
  }, [returning]);

  return (
    <section className="clear">
      <h2>Clear your head</h2>
      <p>One thought per line. Dates go in your week, the rest on your list.</p>
      <GrowingText ref={box} rows={3} aria-label="Thoughts, one per line" placeholder="call plumber friday 11am" value={text} maxLength={5000} onChange={(event) => setThoughts(event.target.value)} />
      <button type="button" onClick={() => (text.trim() ? navigate('/clear') : box.current?.focus())}>Sort it</button>
    </section>
  );
}
