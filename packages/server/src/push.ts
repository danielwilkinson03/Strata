/** Sends notifications through Firebase Cloud Messaging, which is free and reaches Android, iPhone and the web version. */
import type { Env } from './env.ts';
import { googleToken, type ServiceAccount } from './google.ts';
import type { Note } from './reminders.ts';

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
/** The app creates this kind of notification, so that players can adjust it in their phone's settings. */
const CHANNEL = 'turns';
const CHAT_CHANNEL = 'messages';

/** `gone`: this phone no longer has the app, so forget it. `refused`: trying again would not help. */
export type Sent = 'sent' | 'gone' | 'refused';

export const canPush = (env: Env): boolean => !!env.FIREBASE_SERVICE_ACCOUNT;

/** Throws if it is worth trying again later. */
export async function push(env: Env, phone: string, note: Note): Promise<Sent> {
  const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT!) as ServiceAccount;
  /** A newer notification takes the place of an older one with the same name. */
  const tag = note.chat ? `chat-${note.match}` : note.match || 'test';
  const seconds = Math.max(1, Math.floor(note.lasts / 1000));
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await googleToken(account, SCOPE)}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: {
        fid: phone,
        notification: { title: note.title, body: note.body },
        data: { match: note.match, ...(note.chat ? { about: 'chat' } : {}) },
        android: {
          priority: 'HIGH',
          ttl: `${seconds}s`,
          notification: { channel_id: note.chat ? CHAT_CHANNEL : CHANNEL, tag },
        },
        // The same for the iPhone app and for browsers: arrive at once, not after it stops being true, and
        // replace the reminder before it. For browsers, public/sw.js in the app does the replacing.
        apns: {
          headers: {
            'apns-priority': '10',
            'apns-expiration': String(Math.floor(Date.now() / 1000) + seconds),
            'apns-collapse-id': tag,
          },
          payload: { aps: { sound: 'default' } },
        },
        webpush: { headers: { TTL: String(seconds), Urgency: 'high' } },
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.ok) return 'sent';
  const problem = await response.text();
  if (/"(UNREGISTERED|SENDER_ID_MISMATCH)"/.test(problem)) return 'gone';
  if (response.status !== 400) throw new Error(`Google did not send the notification (${response.status})`);
  console.error('Google refused a notification', /"message":\s*"([^"]*)"/.exec(problem)?.[1]);
  return 'refused';
}
