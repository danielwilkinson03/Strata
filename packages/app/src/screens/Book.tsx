import { type CivId, RULERS, type RulerId } from '@strata/engine';
import { type ReactNode, useState } from 'react';
import { Themes } from '../audio/Themes.tsx';
import { type Entry, type EntryId, SECTIONS, search, sectionOf } from '../guide/book.ts';
import { Portrait } from '../portraits/Portrait.tsx';
import { Icon } from '../ui/Icon.tsx';
import { MapSign } from '../ui/MapSign.tsx';
import { Sheet } from '../ui/Sheet.tsx';

export type Book = Map<EntryId, Entry>;
const iconOf = (id: EntryId) => SECTIONS.find(([s]) => s === sectionOf(id))![2];

const isSign = (id: EntryId) => id.startsWith('unit:') || id.startsWith('resource:');
/** Units and resources show their sign on the map. */
const Mark = ({ id, size }: { id: EntryId; size?: number }) =>
  isSign(id) ? (
    <MapSign of={id as `unit:${string}`} size={(size ?? 20) * 1.5} />
  ) : (
    <Icon name={iconOf(id)} {...(size ? { size } : {})} />
  );

/** The front page: search, then every section. */
export function BookIndex(props: {
  book: Book;
  open: (id: EntryId) => void;
  onClose: () => void;
  onBack?: (() => void) | undefined;
  covered?: boolean;
}) {
  const [words, setWords] = useState('');
  const [section, setSection] = useState<string>('guide');
  const found = search(props.book, words);
  const rowFor = (e: Entry) => (
    <button type="button" key={e.id} className="row withicon" onClick={() => props.open(e.id)}>
      <Mark id={e.id} />
      <span>
        <strong>{e.name}</strong>
        <em className="oneline">{e.brief}</em>
      </span>
    </button>
  );
  return (
    <Sheet
      title="Encyclopedia"
      tall
      onClose={props.onClose}
      onBack={props.onBack}
      covered={props.covered ?? false}
      top={
        <input
          type="search"
          aria-label="Search the encyclopedia"
          placeholder="Search"
          value={words}
          onChange={(e) => setWords(e.target.value)}
        />
      }
    >
      {words.trim() ? (
        found.length ? (
          found.slice(0, 40).map(rowFor)
        ) : (
          <p className="note empty">Nothing matches “{words.trim()}”. Try a shorter word.</p>
        )
      ) : (
        SECTIONS.map(([id, name, icon]) => (
          <section key={id} className="fold">
            <button
              type="button"
              aria-expanded={section === id}
              onClick={() => setSection(section === id ? '' : id)}
            >
              <Icon name={icon} />
              {name}
            </button>
            {section === id && [...props.book.values()].filter((e) => sectionOf(e.id) === id).map(rowFor)}
          </section>
        ))
      )}
    </Sheet>
  );
}

export function BookPage(props: {
  book: Book;
  id: EntryId;
  open: (id: EntryId) => void;
  onClose: () => void;
  onBack?: (() => void) | undefined;
  covered?: boolean;
  /** Extra lines and buttons for the match being played. */
  extra?: ReactNode;
  foot?: ReactNode;
}) {
  const e = props.book.get(props.id);
  if (!e) return null;
  const ruler = props.id.startsWith('ruler:') && props.id.slice('ruler:'.length);
  return (
    <Sheet
      title={e.name}
      tall
      onClose={props.onClose}
      onBack={props.onBack}
      covered={props.covered ?? false}
      foot={props.foot}
    >
      <article className="page">
        {ruler && Object.hasOwn(RULERS, ruler) && <Portrait ruler={ruler as RulerId} live />}
        {isSign(e.id) && (
          <p className="signed">
            <MapSign of={e.id as `unit:${string}`} size={52} />
            <span>Its sign on the map</span>
          </p>
        )}
        {props.extra}
        {e.body?.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {e.facts.length > 0 && (
          <dl>
            {e.facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {sectionOf(e.id) === 'civ' && <Themes civ={e.id.slice('civ:'.length) as CivId} />}
        {e.links.map(([label, to]) => (
          <section key={label}>
            <h4>{label}</h4>
            <div className="links">
              {to.map((id) => (
                <button type="button" key={id} onClick={() => props.open(id)}>
                  <Mark id={id} size={16} />
                  {props.book.get(id)?.name}
                </button>
              ))}
            </div>
          </section>
        ))}
        {e.sources.length > 0 && (
          <section>
            <h4>Sources</h4>
            {e.sources.map((s) => (
              <a key={s} href={s} target="_blank" rel="noreferrer">
                {decodeURIComponent(s.replace(/^https?:\/\/(www\.|en\.)?/, '')).replace(/_/g, ' ')}
              </a>
            ))}
          </section>
        )}
      </article>
    </Sheet>
  );
}
