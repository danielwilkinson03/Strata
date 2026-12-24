/** Sends notifications through Firebase Cloud Messaging, which is free and reaches Android and iPhone. */
import type { Env } from './env.ts';
import { googleToken } from './google.ts';
import type { Note } from './reminders.ts';

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
/** The app creates this kind of notification, so that players can adjust it in their phone's settings. */
const CHANNEL = 'turns';

/** `gone`: this phone no longer has the app, so forget it. `refused`: trying again would not help. */
export type Sent = 'sent' | 'gone' | 'refused';

export const canPush = (env: Env): boolean => !!env.FIREBASE_SERVICE_ACCOUNT && !!env.FIREBASE_PROJECT_ID;

/** Throws if it is worth trying again later. */
export async function push(env: Env, phone: string, note: Note): Promise<Sent> {
  const response = await fetch(
    `https://fcm.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/messages:send`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${await googleToken(env.FIREBASE_SERVICE_ACCOUNT!, SCOPE)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: {
          fid: phone,
          notification: { title: note.title, body: note.body },
          data: { match: note.match },
          android: {
            priority: 'HIGH',
            ttl: `${Math.max(1, Math.floor(note.lasts / 1000))}s`,
            notification: { channel_id: CHANNEL, tag: note.match || 'test' },
          },
        },
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (response.ok) return 'sent';
  const problem = await response.text();
  if (/"(UNREGISTERED|SENDER_ID_MISMATCH)"/.test(problem)) return 'gone';
  if (response.status !== 400) throw new Error(`Google did not send the notification (${response.status})`);
  console.error('Google refused a notification', /"message":\s*"([^"]*)"/.exec(problem)?.[1]);
  return 'refused';
}
