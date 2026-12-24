import { useEffect, useState } from 'react';
import type { Answer, OnlineClient, Person } from '../client/client.ts';
import { ERRORS } from '../text.ts';
import { useBack } from '../ui/back.ts';

/** The owner's list of who may play. Friends get on it by joining a match with its code. */
export function People({ client, onBack }: { client: OnlineClient; onBack: () => void }) {
  useBack(onBack);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const show = (reply: Answer<{ people: Person[] }>) => {
    if (reply.ok) setPeople(reply.people);
    setError(reply.ok ? '' : ERRORS[reply.error]);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: `show` only sets state
  useEffect(() => {
    let gone = false;
    void client.people().then((reply) => gone || show(reply));
    return () => {
      gone = true;
    };
  }, [client]);
  // One change at a time, so that an answer never closes a question about somebody else.
  const change = async (person: Person, removed: boolean) => {
    setBusy(true);
    show(await client.setRemoved(person.id, removed));
    setAsking(null);
    setBusy(false);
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
              {p.removed ? (
                <button type="button" disabled={busy} onClick={() => void change(p, false)}>
                  Let back in
                </button>
              ) : asking === p.id ? (
                <>
                  <button
                    type="button"
                    className="danger"
                    disabled={busy}
                    onClick={() => void change(p, true)}
                  >
                    Remove {p.name}
                  </button>
                  <button type="button" disabled={busy} onClick={() => setAsking(null)}>
                    Keep
                  </button>
                </>
              ) : (
                <button type="button" disabled={busy} onClick={() => setAsking(p.id)}>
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
