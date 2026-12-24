import { Share } from '@capacitor/share';
import { IN_BROWSER } from '../web/browser.ts';

export const CODE_LENGTH = 12;
/** Always the newest Android version. */
export const DOWNLOAD = 'https://github.com/danielwilkinson03/Strata/releases/download/test-build/Strata.apk';

/** The web version, for iPhones. Empty until there is one. */
const WEB = import.meta.env.VITE_WEB_URL || (IN_BROWSER ? location.origin : '');

const message = (code: string) =>
  `Join my Strata match with this code: ${code}\n\nGet the game for Android: ${DOWNLOAD}${
    WEB ? `\n\nOn an iPhone, open ${WEB}` : ''
  }`;

/** Finds the match code in whatever was typed or pasted, including a whole invitation. */
export function readCode(text: string): string {
  const typed = text.trim().toLowerCase();
  return /code:\s*([a-z0-9]{12})\b/.exec(typed)?.[1] ?? typed.replace(/[\s-]/g, '');
}

/** Opens the phone's share menu. Returns true if the invitation was copied instead, where there is no menu. */
export async function invite(code: string): Promise<boolean> {
  if ((await Share.canShare()).value) {
    // Closing the menu without choosing anything counts as an error, which nobody needs to hear about.
    await Share.share({ text: message(code), dialogTitle: 'Invite friends' }).catch(() => {});
    return false;
  }
  await navigator.clipboard.writeText(message(code));
  return true;
}
