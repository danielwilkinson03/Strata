/** Turn notifications on this phone. The server decides when to send one and what it says. */
import { Capacitor } from '@capacitor/core';
import {
  FirebaseMessaging,
  Importance,
  type NotificationActionPerformedEvent,
} from '@capacitor-firebase/messaging';
import type { AlertChange, Alerts, Answer, OnlineClient } from '../client/client.ts';
import { recall, remember } from '../ui/storage.ts';
import type { FromHelper } from '../web/browser.ts';

/**
 * `ask`: the phone has not asked the player yet. `denied`: only the phone's own settings can change it.
 * `install`: this browser cannot, but on an iPhone it can once Strata is on the home screen.
 */
export type Permission = 'granted' | 'denied' | 'ask' | 'install';
export interface Arrived {
  match: string;
  /** It is about messages in that match. */
  chat?: boolean;
  title: string;
}

/** What differs between a real phone and a test in a browser. */
interface Phone {
  permission(): Promise<Permission>;
  request(): Promise<Permission>;
  /** Signs this phone up and returns the address the server should send to. */
  register(): Promise<string>;
  unregister(): Promise<void>;
  /** Takes this match's notification off the phone's list. */
  clear(match: string): Promise<void>;
  clearAll(): Promise<void>;
  /** `onTap`: the player tapped a notification. `onArrive`: one came while the app was open. */
  listen(onTap: (match: string, chat: boolean) => void, onArrive: (note: Arrived) => void): void;
}

/** The server names this kind too, in push.ts. Players can adjust it in their phone's settings. */
const CHANNEL = 'turns';
const CHAT_CHANNEL = 'messages';
const isChat = (data: unknown): boolean => (data as { about?: unknown } | null)?.about === 'chat';
/** The names under which a match's notifications are shown: one for turns and one for messages. */
const tagsOf = (match: string): string[] => [match, `chat-${match}`];
const REGISTER_MS = 20_000;

/** Signing up must end one way or the other, because signing out waits for it. */
async function inTime(address: Promise<string>): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, fail) => {
    timer = setTimeout(() => fail(new Error('Google did not answer')), REGISTER_MS);
  });
  try {
    return await Promise.race([address, late]);
  } finally {
    clearTimeout(timer);
  }
}

const plain = (receive: string): Permission =>
  receive === 'granted' ? 'granted' : receive === 'denied' ? 'denied' : 'ask';
const matchOf = (data: unknown): string => {
  const { match } = (data ?? {}) as { match?: unknown };
  return typeof match === 'string' ? match : '';
};

const real: Phone = {
  permission: async () => plain((await FirebaseMessaging.checkPermissions()).receive),
  request: async () => plain((await FirebaseMessaging.requestPermissions()).receive),
  async register() {
    if (Capacitor.getPlatform() === 'android') {
      await FirebaseMessaging.createChannel({
        id: CHANNEL,
        name: 'Your turn',
        description: 'New turns, and reminders until you have played them',
        importance: Importance.High,
        vibration: true,
      });
      await FirebaseMessaging.createChannel({
        id: CHAT_CHANNEL,
        name: 'Messages',
        description: 'When a friend writes to you in a match',
        importance: Importance.Default,
        vibration: true,
      });
    }
    let done: (address: string) => void = () => {};
    const address = new Promise<string>((resolve) => {
      done = resolve;
    });
    const listener = await FirebaseMessaging.addListener('registered', (e) => done(e.installationId));
    try {
      return await inTime(FirebaseMessaging.register().then(() => address));
    } finally {
      void listener.remove();
    }
  },
  unregister: () => FirebaseMessaging.unregister(),
  async clear(match) {
    const { notifications } = await FirebaseMessaging.getDeliveredNotifications();
    const mine = notifications.filter(
      (n) => tagsOf(match).includes(n.tag ?? '') || matchOf(n.data) === match,
    );
    if (mine.length > 0) await FirebaseMessaging.removeDeliveredNotifications({ notifications: mine });
  },
  clearAll: () => FirebaseMessaging.removeAllDeliveredNotifications(),
  listen(onTap, onArrive) {
    void FirebaseMessaging.addListener('notificationActionPerformed', (e: NotificationActionPerformedEvent) =>
      onTap(matchOf(e.notification.data), isChat(e.notification.data)),
    );
    void FirebaseMessaging.addListener('notificationReceived', ({ notification }) =>
      onArrive({
        match: matchOf(notification.data),
        chat: isChat(notification.data),
        title: notification.title ?? '',
      }),
    );
  },
};

/** The web version. Notifications are shown by public/sw.js, which runs even while the page is closed. */
const browser: Phone = {
  permission: async () =>
    'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator
      ? plain(Notification.permission)
      : 'install',
  // Must come straight after the tap, or an iPhone ignores it.
  request: async () => plain(await Notification.requestPermission()),
  register: () => inTime(import('../web/firebase.ts').then((google) => google.pushAddress())),
  unregister: async () => (await import('../web/firebase.ts')).dropPushAddress(),
  async clear(match) {
    const shown = await (await navigator.serviceWorker?.getRegistration())?.getNotifications();
    for (const note of shown ?? []) if (tagsOf(match).includes(note.tag)) note.close();
  },
  async clearAll() {
    const shown = await (await navigator.serviceWorker?.getRegistration())?.getNotifications();
    for (const note of shown ?? []) note.close();
  },
  listen(onTap, onArrive) {
    navigator.serviceWorker?.addEventListener('message', (e: MessageEvent<FromHelper>) => {
      if (e.data?.strata === 'tapped') onTap(matchOf(e.data), isChat(e.data));
      if (e.data?.strata === 'arrived')
        onArrive({ match: matchOf(e.data), chat: isChat(e.data), title: e.data.title });
    });
    // A tap while the game was closed opens it with the match in its address.
    const query = new URLSearchParams(location.search);
    const match = /^[a-z0-9]{12}$/.exec(query.get('match') ?? '')?.[0];
    if (!match) return;
    history.replaceState(null, '', location.pathname);
    onTap(match, isChat({ about: query.get('about') }));
  },
};

/** For tests in a browser, which send themselves `strata-note` events. Nothing real is ever sent. */
function pretend(name: string): Phone {
  const key = 'strata.pretend-permission';
  const permission = async () => (localStorage.getItem(key) as Permission | null) ?? 'ask';
  return {
    permission,
    async request() {
      localStorage.setItem(key, 'granted');
      return 'granted';
    },
    register: async () => `pretend-phone-${name}`,
    unregister: async () => {},
    clear: async () => {},
    clearAll: async () => {},
    listen(onTap, onArrive) {
      window.addEventListener('strata-note', (e) => {
        const { tapped, ...note } = (e as CustomEvent<Arrived & { tapped: boolean }>).detail;
        if (tapped) onTap(note.match, !!note.chat);
        else onArrive(note);
      });
    },
  };
}

export class PhoneAlerts {
  private readonly phone: Phone;
  /** Whether the server knows this phone. */
  private told = false;
  private syncing: Promise<void> | null = null;
  private leaving = false;
  /** The last change of the player's choices, which the next one waits for. */
  private changing: Promise<unknown> = Promise.resolve();

  constructor(
    testName: string | null,
    private readonly client: OnlineClient,
  ) {
    this.phone = Capacitor.isNativePlatform() ? real : testName ? pretend(testName) : browser;
  }

  permission = (): Promise<Permission> => this.phone.permission();
  listen: Phone['listen'] = (onTap, onArrive) => this.phone.listen(onTap, onArrive);
  clear = (match: string): Promise<void> => this.phone.clear(match);

  /** Asks the player, then signs this phone up if they agree. */
  async turnOn(): Promise<Permission> {
    const answer = await this.phone.request();
    if (answer === 'granted') await this.sync();
    return answer;
  }

  /**
   * Makes sure the server can reach this phone. Does nothing without permission or once it has worked. Call
   * it often: a failed try is repeated by the next call.
   */
  sync(): Promise<void> {
    if (this.leaving) return Promise.resolve();
    this.syncing ??= this.signUp().finally(() => {
      this.syncing = null;
    });
    return this.syncing;
  }
  private async signUp(): Promise<void> {
    if (this.told || (await this.phone.permission()) !== 'granted') return;
    const phone = await this.phone.register();
    remember('phone', phone);
    const reply = await this.client.alerts({ phone });
    if (!reply.ok) throw new Error(reply.error);
    this.told = true;
  }

  /** Someone else may be using this phone now. Call it whenever a player signs in or out. */
  reset(): void {
    this.told = false;
    void this.phone.clearAll().catch(() => {});
  }

  /**
   * Before signing out: the next person to use this phone must not get this player's notifications. The phone
   * keeps its address, so the server has to forget it. Throws if the server could not be reached.
   */
  async forget(): Promise<void> {
    this.leaving = true;
    try {
      // A sign-up still on its way could otherwise arrive last and undo this.
      await this.syncing?.catch(() => {});
      await this.changing;
      const phone = recall<string | null>('phone', null);
      if (!phone) return;
      const reply = await this.client.alerts({ forget: phone });
      // Someone the server no longer accepts is not notified either, and must still be able to sign out.
      if (!reply.ok && reply.error !== 'not-invited' && reply.error !== 'sign-in-needed')
        throw new Error(reply.error);
      await this.phone.unregister().catch(() => {});
      this.reset();
      remember('phone', null);
    } finally {
      this.leaving = false;
    }
  }

  /** Reads or changes the player's choices, one at a time, so that a slow change never undoes a later one. */
  choices(change?: AlertChange): Promise<Answer<{ alerts: Alerts }>> {
    const reply = this.changing.then(() => this.client.alerts(change));
    this.changing = reply.catch(() => {});
    return reply;
  }
}
