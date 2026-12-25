/** Gets pictures of the film out of the game, onto the phone or to friends. */
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { IN_BROWSER } from '../web/browser.ts';

export interface Picture {
  /** With its ending, and safe to use as a file name. */
  name: string;
  file: File;
}
export async function pictureOf(canvas: HTMLCanvasElement, name: string): Promise<Picture> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.92));
  if (!blob) throw new Error('This phone could not make the picture.');
  return { name, file: new File([blob], name, { type: 'image/jpeg' }) };
}

const filesOf = (pictures: readonly Picture[]) => pictures.map((p) => p.file);
const ANDROID = !IN_BROWSER && Capacitor.getPlatform() === 'android';

/** Whether pictures can go straight onto the phone. On an iPhone, "Save Image" is in the share menu instead. */
export const canKeep = ANDROID || IN_BROWSER;
export const canShare = (pictures: readonly Picture[]): boolean =>
  !IN_BROWSER || (navigator.canShare?.({ files: filesOf(pictures) }) ?? false);

const dataOf = (file: File): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done((reader.result as string).split(',')[1]!);
    reader.onerror = () => fail(reader.error ?? new Error('Unreadable'));
    reader.readAsDataURL(file);
  });

/** Puts the pictures on the phone, and says where. Older Android versions refuse, and then sharing still works. */
export async function keep(pictures: readonly Picture[]): Promise<string> {
  if (ANDROID) {
    for (const { name, file } of pictures)
      await Filesystem.writeFile({
        path: `Pictures/Strata/${name}`,
        directory: Directory.ExternalStorage,
        data: await dataOf(file),
        recursive: true,
      });
    return 'Saved to your pictures, in the folder Strata.';
  }
  for (const { name, file } of pictures) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    // Browsers drop downloads that start in the same instant.
    await new Promise((done) => setTimeout(done, 150));
  }
  return 'Saved to your downloads.';
}

/** Opens the share menu. Closing it without choosing anything is not a failure. */
export async function share(pictures: readonly Picture[]): Promise<void> {
  if (IN_BROWSER) {
    await navigator.share({ files: filesOf(pictures) }).catch((e: Error) => {
      if (e.name !== 'AbortError') throw e;
    });
    return;
  }
  const files: string[] = [];
  for (const { name, file } of pictures) {
    const { uri } = await Filesystem.writeFile({
      path: `story/${name}`,
      directory: Directory.Cache,
      data: await dataOf(file),
      recursive: true,
    });
    files.push(uri);
  }
  await Share.share({ files }).catch((e: Error) => {
    if (!/cancel/i.test(e.message)) throw e;
  });
}
