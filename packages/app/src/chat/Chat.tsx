import { CIVS, type View } from '@strata/engine';
import { type ChatMessage, conversationOf, EVERYONE, LONGEST_MESSAGE, MARKS, type Mark } from '@strata/match';
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Place } from '../screens/game/shared.ts';
import { plural } from '../text.ts';
import { Icon } from '../ui/Icon.tsx';
import { Sheet, Tabs } from '../ui/Sheet.tsx';
import './chat.css';
import { conversation, marksOf, waitingIn } from './store.ts';
import type { Chat } from './useChat.ts';

/** Real players other than this one. Bots cannot read. */
export const friendsIn = (view: View) =>
  view.players.filter((p) => p.kind === 'human' && p.seat !== view.seat);
const namesOf = (view: View, seats: readonly number[]): string =>
  new Intl.ListFormat('en-GB').format(
    seats.map((s) => (s === view.seat ? 'you' : (view.players[s]?.name ?? 'someone'))),
  );

const MARK_NAMES: Record<Mark, string> = {
  '👍': 'Thumbs up',
  '❤️': 'Heart',
  '😂': 'Laughing',
  '😮': 'Amazed',
  '😢': 'Sad',
  '😡': 'Angry',
};
const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const TIME = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

/** Opens the chat from the map, and shows how many messages wait. */
export function ChatButton({ chat, view, onOpen }: { chat: Chat; view: View; onOpen: () => void }) {
  const waiting = [...waitingIn(chat, view.seat).values()].reduce((a, b) => a + b, 0);
  return (
    <button
      type="button"
      className="talk"
      data-hint="chat"
      aria-label={waiting ? `Messages, ${waiting} new` : 'Messages'}
      onClick={onOpen}
    >
      <Icon name="chat" size={22} />
      {waiting > 0 && <b>{waiting > 99 ? '99+' : waiting}</b>}
    </button>
  );
}

const Marks = ({ now, onPick }: { now: Mark | undefined; onPick: (mark: Mark | null) => void }) => (
  <fieldset className="marks" aria-label="React">
    {MARKS.map((m) => (
      <button
        type="button"
        key={m}
        aria-label={MARK_NAMES[m]}
        aria-pressed={now === m}
        onClick={() => onPick(now === m ? null : m)}
      >
        {m}
      </button>
    ))}
  </fieldset>
);

/** The reactions something got, such as "😂 2". */
function Given({ marks, view }: { marks: [seat: number, mark: Mark][]; view: View }) {
  const by = new Map<Mark, number[]>();
  for (const [seat, mark] of marks) by.set(mark, [...(by.get(mark) ?? []), seat]);
  return (
    <>
      {[...by].map(([mark, seats]) => (
        <span key={mark} role="img" aria-label={`${MARK_NAMES[mark]} from ${namesOf(view, seats)}`}>
          {mark}
          {seats.length > 1 && ` ${seats.length}`}
        </span>
      ))}
    </>
  );
}

/** Reactions to a piece of news, for the players who heard it. */
export function Cheers({ topic, chat, view }: { topic: string; chat: Chat; view: View }) {
  const [open, setOpen] = useState(false);
  const all = chat.cheers[topic];
  const marks = marksOf(all, chat.muted);
  return (
    <div className="cheers">
      <button
        type="button"
        aria-expanded={open}
        aria-label={marks.length ? undefined : 'React to this'}
        onClick={() => setOpen(!open)}
      >
        {marks.length ? <Given marks={marks} view={view} /> : <Icon name="smile" size={18} />}
      </button>
      {marks.length > 0 && (
        <em>
          {namesOf(
            view,
            marks.map(([s]) => s),
          )}
        </em>
      )}
      {open && (
        <Marks
          now={all?.[view.seat]}
          onPick={(mark) => {
            setOpen(false);
            void chat.send({ do: 'cheer', topic, mark });
          }}
        />
      )}
    </div>
  );
}

function useOnScreen(): boolean {
  const [on, setOn] = useState(document.visibilityState === 'visible');
  useEffect(() => {
    const look = () => setOn(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);
  return on;
}

export function ChatSheet({
  view,
  chat,
  first,
  ...place
}: Place & { view: View; chat: Chat; first?: number }) {
  const { seat } = view;
  const friends = friendsIn(view);
  const waiting = waitingIn(chat, seat);
  const [picked, setPicked] = useState<number | null>(first ?? null);
  // Opens on what is new. Decided once, so that a later message does not switch the conversation.
  useEffect(() => {
    if (picked !== null || !chat.rounds) return;
    setPicked([EVERYONE, ...friends.map((f) => f.seat)].find((w) => waiting.has(w)) ?? EVERYONE);
  });
  const which = picked ?? EVERYONE;
  const onShow = useRef(which);
  onShow.current = which;
  const friend = friends.find((f) => f.seat === which);
  const messages = conversation(chat, seat, which);
  /** Also counts what a muted player wrote, or a page of theirs would be the end of the road. */
  const oldest = chat.messages.find((m) => conversationOf(m, seat) === which);
  const muted = !!friend && chat.muted.includes(friend.seat);

  const [chosen, setChosen] = useState<string | null>(null);
  const [erasing, setErasing] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  // Each conversation keeps what was typed in it, also while this panel is closed.
  useEffect(() => {
    setText(chat.drafts.get(which)?.text ?? '');
    setChosen(null);
  }, [which, chat.drafts]);
  const type = (now: string) => {
    setText(now);
    chat.drafts.set(which, { text: now, id: crypto.randomUUID() });
  };
  const say = async () => {
    const draft = chat.drafts.get(which);
    if (!draft?.text.trim() || busy) return;
    setBusy(true);
    const sent = await chat.send({ do: 'say', id: draft.id, to: which, text: draft.text });
    setBusy(false);
    // Kept if it failed, or if the player typed on meanwhile.
    if (!sent || chat.drafts.get(which) !== draft) return;
    chat.drafts.delete(which);
    if (onShow.current === which) setText('');
  };

  // The newest message stays in view, unless the player has scrolled up to read.
  const end = useRef<HTMLDivElement>(null);
  const shown = useRef('');
  const atEnd = useRef(true);
  useEffect(() => {
    const list = end.current!.parentElement!;
    const look = () => {
      atEnd.current = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    };
    // The keyboard and a longer text make the list shorter, which must not hide the newest message.
    const watcher = new ResizeObserver(() => atEnd.current && end.current?.scrollIntoView());
    list.addEventListener('scroll', look);
    watcher.observe(list);
    return () => {
      list.removeEventListener('scroll', look);
      watcher.disconnect();
    };
  }, []);
  const last = messages.at(-1);
  useLayoutEffect(() => {
    const now = `${which} ${last?.id}`;
    if (shown.current === now) return;
    if (!shown.current.startsWith(`${which} `) || atEnd.current || last?.from === seat)
      end.current!.scrollIntoView();
    shown.current = now;
  });
  /** The message that was at the top before older ones were added above it. */
  const top = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!top.current || messages[0]?.id === top.current) return;
    document.getElementById(`message-${top.current}`)?.scrollIntoView();
    top.current = null;
  });

  // Tells the server what was read, which also stops its notification.
  const onScreen = useOnScreen();
  const newest = messages.findLast((m) => m.from !== seat);
  const read = onScreen && !place.covered && picked !== null && waiting.has(which) ? newest?.id : undefined;
  const { send } = chat;
  // biome-ignore lint/correctness/useExhaustiveDependencies: tried again whenever a lost connection returns
  useEffect(() => {
    if (read) void send({ do: 'seen', message: read });
  }, [read, send, chat.rounds]);

  const label = (name: string, where: number) => {
    const n = waiting.get(where);
    return n ? `${name} (${n > 99 ? '99+' : n})` : name;
  };
  const bubble = (m: ChatMessage, before: ChatMessage | undefined) => {
    const mine = m.from === seat;
    const day = DAY.format(m.at);
    const author = view.players[m.from]!;
    const marks = marksOf(m.marks, chat.muted);
    const open = chosen === m.id && m.text !== null;
    return (
      <Fragment key={m.id}>
        {(!before || DAY.format(before.at) !== day) && <h4>{day}</h4>}
        <div className="said" id={`message-${m.id}`} data-mine={mine || undefined}>
          {which === EVERYONE && !mine && before?.from !== m.from && (
            <strong>
              <i style={{ background: CIVS[author.civ].colours[0] }} />
              {author.name}
            </strong>
          )}
          <button
            type="button"
            disabled={m.text === null}
            aria-expanded={open}
            onClick={() => {
              setChosen(open ? null : m.id);
              setErasing(false);
            }}
          >
            <span>{m.text ?? 'Message deleted'}</span>
            <time dateTime={new Date(m.at).toISOString()}>{TIME.format(m.at)}</time>
          </button>
          {marks.length > 0 && (
            <p className="given">
              <Given marks={marks} view={view} />
            </p>
          )}
          {open && (
            <div className="tools">
              <Marks
                now={m.marks[seat]}
                onPick={(mark) => {
                  setChosen(null);
                  void chat.send({ do: 'mark', message: m.id, mark });
                }}
              />
              {mine && (
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    if (!erasing) return setErasing(true);
                    setChosen(null);
                    void chat.send({ do: 'delete', message: m.id });
                  }}
                >
                  {erasing ? 'Delete for everyone' : 'Delete'}
                </button>
              )}
            </div>
          )}
        </div>
      </Fragment>
    );
  };
  const quiet = chat.muted.filter((s) => friends.some((f) => f.seat === s));

  return (
    <Sheet
      {...place}
      title="Messages"
      tall
      top={
        <div className="who">
          <Tabs
            label="Conversations"
            now={String(which)}
            onPick={(w) => setPicked(Number(w))}
            tabs={[
              [String(EVERYONE), label('Everyone', EVERYONE)],
              ...friends.map((f) => [String(f.seat), label(f.name, f.seat)] as const),
            ]}
          />
        </div>
      }
      foot={
        <form
          className="write"
          onSubmit={(e) => {
            e.preventDefault();
            void say();
          }}
        >
          <textarea
            rows={1}
            maxLength={LONGEST_MESSAGE}
            enterKeyHint="send"
            aria-label={friend ? `Message to ${friend.name}` : 'Message to everyone'}
            placeholder={friend ? `Write to ${friend.name}` : 'Write to everyone'}
            value={text}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
              e.preventDefault();
              void say();
            }}
          />
          <button type="submit" className="gold" disabled={busy || !text.trim()}>
            Send
          </button>
        </form>
      }
    >
      {friend && (
        <div className="hush">
          <p className="note">
            {muted
              ? `You muted ${friend.name}, so their messages are hidden. They are not told.`
              : `Only you and ${friend.name} can read this.`}
          </p>
          <button type="button" onClick={() => void chat.send({ do: 'mute', seat: friend.seat, on: !muted })}>
            {muted ? 'Unmute' : 'Mute'}
          </button>
        </div>
      )}
      {!friend && quiet.length > 0 && (
        <p className="note">
          Hiding messages from {namesOf(view, quiet)}. To see them again, open{' '}
          {plural(quiet.length, 'their tab', 'their tabs').replace(/^\d+ /, '')}.
        </p>
      )}
      {chat.more.includes(which) && oldest && (
        <button
          type="button"
          className="big quiet"
          onClick={() => {
            top.current = messages[0]?.id ?? null;
            void chat.earlier(which, oldest.id);
          }}
        >
          Earlier messages
        </button>
      )}
      {!messages.length && !muted && (
        <p className="note empty">
          {friend
            ? 'Nothing here yet. Plan something together, or make a deal in secret.'
            : 'Nothing here yet. Everyone in the match can read what you write here, except the bots.'}
        </p>
      )}
      {messages.map((m, i) => bubble(m, messages[i - 1]))}
      <div ref={end} />
    </Sheet>
  );
}
