import { useEffect, useState } from 'react';
import type { OnlineClient, Person } from '../client/client.ts';
import { ERRORS } from '../text.ts';
import { useBack } from '../ui/back.ts';

/** The owner's list of who may play. Friends get on it by joining a match with its code. */
export function People({ client, onBack }: { client: OnlineClient; onBack: () => void }) {
  useBack(onBack);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState<string | null>(null);
  /** People whose change is still on its way to the server. */
  const [saving, setSaving] = useState<string[]>([]);
  useEffect(() => {
    let gone = false;
    void client.people().then((reply) => {
      if (gone) return;
      if (reply.ok) setPeople(reply.people);
      else setError(ERRORS[reply.error]);
    });
    return () => {
      gone = true;
    };
  }, [client]);
  // Answers can arrive late and out of order, so each one only touches the person it is about.
  const change = async ({ id }: Person, removed: boolean) => {
    setSaving((ids) => [...ids, id]);
    setError('');
    const reply = await client.setRemoved(id, removed);
    if (reply.ok) {
      const now = reply.people.find((p) => p.id === id);
      setPeople((old) => old?.map((p) => (p.id === id && now ? now : p)) ?? null);
    } else setError(ERRORS[reply.error]);
    setSaving((ids) => ids.filter((other) => other !== id));
    setAsking((asked) => (asked === id ? null : asked));
  };

  return (
    <main className="home">
      <header className="bar">
        <button type="button" className="icon" aria-label="Back" onClick={onBack}>
          ‹
        </button>
        <h2>Friends list</h2>
      </header>
      <p className="note">
        Anyone who joins a match with its code is added here. A person you remove cannot play online, and a
        bot plays for them in their matches.
      </p>
      {people?.map((p) => (
        <div key={p.id}>
          <div className="row">
            <strong>{p.name}</strong>
            <span>
              {p.you ? 'You' : p.removed ? 'Removed' : `Joined ${new Date(p.joined).toLocaleDateString()}`}
            </span>
          </div>
          {!p.you && (
            <div className="actions">
              {saving.includes(p.id) ? (
                <button type="button" disabled>
                  Saving…
                </button>
              ) : p.removed ? (
                <button type="button" onClick={() => void change(p, false)}>
                  Let back in
                </button>
              ) : asking === p.id ? (
                <>
                  <button type="button" className="danger" onClick={() => void change(p, true)}>
                    Remove {p.name}
                  </button>
                  <button type="button" onClick={() => setAsking(null)}>
                    Keep
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setAsking(p.id)}>
                  Remove
                </button>
              )}
            </div>
          )}
        </div>
      ))}
      {people?.length === 0 && <p>Nobody has joined yet.</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
