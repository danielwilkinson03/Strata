import { useMemo, useState } from 'react';
import { buildBook, type EntryId } from '../guide/book.ts';
import { Icon } from '../ui/Icon.tsx';
import { BookIndex, BookPage } from './Book.tsx';
import { SettingsSheet } from './Settings.tsx';

/** The encyclopedia and settings, for reading before a match. */
export function HomeHelp() {
  const [open, setOpen] = useState<'book' | 'settings' | null>(null);
  const [pages, setPages] = useState<EntryId[]>([]);
  const book = useMemo(() => buildBook(), []);
  const close = () => {
    setOpen(null);
    setPages([]);
  };
  const show = (id: EntryId) => setPages((p) => [...p, id]);
  return (
    <>
      <nav className="pair">
        <button type="button" className="withicon" onClick={() => setOpen('book')}>
          <Icon name="book" />
          Encyclopedia
        </button>
        <button type="button" className="withicon" onClick={() => setOpen('settings')}>
          <Icon name="settings" />
          Settings
        </button>
      </nav>
      {open === 'settings' && <SettingsSheet onClose={close} />}
      {open === 'book' && (
        <>
          <BookIndex book={book} open={show} onClose={close} covered={pages.length > 0} />
          {pages.map((id, i) => (
            <BookPage
              // biome-ignore lint/suspicious/noArrayIndexKey: pages are a stack, so the position is the identity
              key={i}
              book={book}
              id={id}
              open={show}
              onClose={close}
              onBack={() => setPages((p) => p.slice(0, -1))}
              covered={i < pages.length - 1}
            />
          ))}
        </>
      )}
    </>
  );
}
