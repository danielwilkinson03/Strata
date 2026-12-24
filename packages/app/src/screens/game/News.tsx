import { ERAS, type View } from '@strata/engine';
import { Fragment } from 'react';
import { Cheers } from '../../chat/Chat.tsx';
import type { Chat } from '../../chat/useChat.ts';
import { newsSince } from '../../guide/recap.ts';
import { plural } from '../../text.ts';
import { useBack } from '../../ui/back.ts';
import { Sheet } from '../../ui/Sheet.tsx';
import type { Book } from '../Book.tsx';
import type { Place } from './shared.ts';

/** Everything that happened since a turn. Also the welcome back for a player who missed some. */
export function NewsSheet({
  view,
  since,
  away,
  go,
  chat,
  ...place
}: Place & {
  view: View;
  since: number;
  away: boolean;
  go: (at: number) => void;
  chat: Chat | null;
}) {
  const turns = newsSince(view, since);
  const missed = view.turn - since;
  const older = away && turns.length > 0 && view.you.events[0]!.turn > since;
  return (
    <Sheet {...place} title={away ? 'While you were away' : 'What happened'} tall>
      {away && (
        <p className="lead">
          {plural(missed, 'turn')} passed. It is now turn {view.turn}
          {older ? '. Here is the most recent news.' : '.'}
        </p>
      )}
      {!turns.length && <p className="note empty">Nothing to report. All is quiet.</p>}
      {turns.map((t) => (
        <section key={t.turn}>
          <h4>Turn {t.turn}</h4>
          {t.items.map((n, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: news never reorders within a turn
            <Fragment key={i}>
              <button
                type="button"
                className="line"
                data-tone={n.tone}
                disabled={n.at === undefined}
                onClick={() => (n.place ? place.open({ at: 'place', id: n.place }) : go(n.at!))}
              >
                {n.text}
              </button>
              {chat && n.topic && <Cheers topic={n.topic} chat={chat} view={view} />}
            </Fragment>
          ))}
        </section>
      ))}
    </Sheet>
  );
}

/** A pause to mark reaching a new era. */
export function EraMoment({ era, book, onClose }: { era: number; book: Book; onClose: () => void }) {
  useBack(onClose);
  const def = ERAS[era]!;
  const entry = book.get(`era:${def.id}`);
  return (
    <div className="moment" role="dialog" aria-modal="true" aria-label={def.name}>
      <p>Your country has entered the</p>
      <h2>{def.name}</h2>
      {entry?.body?.map((p) => (
        <p key={p} className="story">
          {p}
        </p>
      ))}
      <button type="button" className="big" onClick={onClose}>
        Continue
      </button>
    </div>
  );
}
