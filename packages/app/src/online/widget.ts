/**
 * The home screen widget on this phone. The phone's own code draws it and asks the server by itself, also while the
 * app is closed. The app only gives it a key, takes that away when the player signs out, and opens the tapped match.
 */
import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { OnlineClient } from '../client/client.ts';

export interface WidgetStatus {
  /** Whether it has a key. */
  connected: boolean;
  /** Whether the player has put one on their home screen. */
  placed: boolean;
  /** Whether the app may offer to put one there. An iPhone leaves that to the player. */
  canAdd: boolean;
}
/** HomeWidgetPlugin in the Android and iPhone apps. */
interface HomeWidget {
  status(): Promise<WidgetStatus>;
  connect(options: { server: string; key: string }): Promise<void>;
  /** Returns the key it had. */
  disconnect(): Promise<{ key: string | null }>;
  /** Asks the player whether to put one on the home screen. */
  add(): Promise<void>;
}

/** The match in the address that a tap on the widget opens the app with, or null if it is not one of those. */
export const tappedMatch = (url: string): string | null =>
  /^strata:\/\/match\/([a-z0-9]{12})$/.exec(url)?.[1] ?? null;

/** For tests in a browser. */
function pretend(): HomeWidget {
  const KEY = 'strata.pretend-widget';
  const PLACED = 'strata.pretend-widget-placed';
  return {
    status: async () => ({
      connected: localStorage.getItem(KEY) !== null,
      placed: localStorage.getItem(PLACED) !== null,
      canAdd: true,
    }),
    connect: async ({ key }) => localStorage.setItem(KEY, key),
    async disconnect() {
      const key = localStorage.getItem(KEY);
      localStorage.removeItem(KEY);
      return { key };
    },
    add: async () => localStorage.setItem(PLACED, '1'),
  };
}

export class PhoneWidget {
  /** Null in a browser, which has no widgets. */
  private readonly phone: HomeWidget | null;
  private syncing: Promise<void> | null = null;
  /** Set while signing out, so that nothing connects it again. */
  private leaving = false;

  constructor(
    testName: string | null,
    private readonly client: OnlineClient,
    private readonly server: string,
  ) {
    this.phone = Capacitor.isNativePlatform()
      ? registerPlugin<HomeWidget>('HomeWidget')
      : testName
        ? pretend()
        : null;
  }

  status = async (): Promise<WidgetStatus | null> => (this.phone ? this.phone.status() : null);
  add = async (): Promise<void> => this.phone?.add();

  /** Calls back whenever the player returns to the app, until the returned function is called. */
  onReturn(look: () => void): () => void {
    document.addEventListener('visibilitychange', look);
    // The phone's question about adding a widget covers the app without hiding it, which a page does not notice.
    const listener = Capacitor.isNativePlatform() ? App.addListener('resume', look) : null;
    return () => {
      document.removeEventListener('visibilitychange', look);
      void listener?.then((l) => l.remove());
    };
  }

  listen(onTap: (match: string) => void): void {
    if (!Capacitor.isNativePlatform()) return;
    void App.addListener('appUrlOpen', ({ url }) => {
      const match = tappedMatch(url);
      if (match) onTap(match);
    });
  }

  /** Gives the widget a key if it has none. Call it often while signed in: a failed try is repeated by the next. */
  sync(): Promise<void> {
    if (this.leaving) return Promise.resolve();
    this.syncing ??= this.connect().finally(() => {
      this.syncing = null;
    });
    return this.syncing;
  }
  private async connect(): Promise<void> {
    if (!this.phone || (await this.phone.status()).connected) return;
    const reply = await this.client.widget();
    if (reply.ok && reply.key) await this.phone.connect({ server: this.server, key: reply.key });
  }

  /** Someone else may be using this phone now. Call it when a player has signed in. */
  async reset(): Promise<void> {
    await this.phone?.disconnect();
  }

  /** Empties the widget, then signs out. Until that is done, nothing may connect it again. */
  async leave(signOut: () => Promise<void>): Promise<void> {
    this.leaving = true;
    try {
      await this.syncing?.catch(() => {});
      const key = (await this.phone?.disconnect())?.key;
      // If this does not get through, no harm is done: nobody has the key any more.
      if (key) await this.client.widget(key);
      await signOut();
    } finally {
      this.leaving = false;
    }
  }
}
