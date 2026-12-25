import { Capacitor } from '@capacitor/core';
import { CUES, type Cue } from './cues.ts';
import { firstTrack, fits, nextTrack, type Playlist, WONDER_PIECE } from './tracks.ts';

export interface Volumes {
  /** 0 to 1. */
  music: number;
  effects: number;
}

const SAVED = 'strata.sound';
const NORMAL: Volumes = { music: 0.6, effects: 0.8 };
const FADE = 1.6;
/** Quiet between pieces, in seconds, so music stays welcome over a long match. */
const REST = 12;
/** The longest any one piece of news plays before the next takes over, and how fast it makes way. */
const NEWS = 3.2;
const YIELD = 0.25;

const level = (value: unknown, otherwise: number): number =>
  typeof value === 'number' && value >= 0 && value <= 1 ? value : otherwise;

function load(): Volumes {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED) ?? '{}') as Partial<Volumes> | null;
    return { music: level(saved?.music, NORMAL.music), effects: level(saved?.effects, NORMAL.effects) };
  } catch {
    return NORMAL;
  }
}

/** Ears hear loudness in ratios, so half way on a slider should be much less than half the power. */
const gainOf = (volume: number): number => volume ** 2;
const url = (folder: string, name: string): string =>
  `${import.meta.env.BASE_URL}audio/${folder}/${name}.mp3`;

/**
 * Plays the music and effects. Nothing here can stop the game: if a phone refuses to play a sound, the match
 * carries on in silence.
 */
class Sound {
  private volumes = load();
  private readonly listeners = new Set<() => void>();
  private context: AudioContext | null = null;
  private musicGain!: GainNode;
  private fadeGain!: GainNode;
  private effectsGain!: GainNode;
  private meter!: AnalyserNode;
  private player!: HTMLAudioElement;
  private readonly effects = new Map<Cue, Promise<AudioBuffer | null>>();
  private playlist: Playlist | null = null;
  private track: string | null = null;
  /** A piece the player asked to hear. Until it ends, everything else waits. */
  private asked: string | null = null;
  /**
   * Something else on the phone, such as a call or the player's own music, took over while the game was open.
   * An app cannot tell what else is playing, so coming back to the game starts its music again. A player who
   * would rather hear their own turns the music off.
   */
  private interrupted = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** The news being played or waiting its turn. */
  private news: { source: AudioBufferSourceNode; gain: GainNode }[] = [];
  private newsNumber = 0;

  constructor() {
    // Browsers stay silent until the first touch. Phones may also stop sound during a call, so every touch checks.
    for (const event of ['pointerdown', 'pointerup', 'keydown'])
      document.addEventListener(event, () => this.wake(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return this.sleep();
      this.interrupted = false;
      this.wake();
    });
    document.addEventListener(
      'click',
      (e) => {
        const button = e.target instanceof Element ? e.target.closest('button') : null;
        if (button && !button.disabled) this.tap('tap');
      },
      { capture: true },
    );
    // The installed app is allowed to start by itself.
    if (Capacitor.isNativePlatform()) this.wake();
  }

  readonly getVolumes = (): Volumes => this.volumes;
  readonly getAsked = (): string | null => this.asked;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  setVolumes(change: Partial<Volumes>): void {
    const before = this.volumes;
    this.volumes = { ...before, ...change };
    try {
      localStorage.setItem(SAVED, JSON.stringify(this.volumes));
    } catch {
      // A full phone still gets the new volume until the app closes.
    }
    this.changed();
    if (!this.context) return;
    this.applyVolumes();
    if (!this.volumes.music) this.stopMusic();
    else if (!before.music && this.playlist) this.start(firstTrack(this.playlist));
  }

  /** Chooses the music. Asking again for what is already playing changes nothing. */
  setMusic(playlist: Playlist): void {
    const { track } = this;
    this.playlist = playlist;
    if (this.asked || !this.context || !this.volumes.music) return;
    if (!track) this.start(firstTrack(playlist));
    if (!track || fits(playlist, track)) return;
    clearTimeout(this.timer);
    this.fade(0);
    this.timer = setTimeout(() => this.start(firstTrack(this.playlist!)), FADE * 1000);
  }

  /** Plays one piece from its start because the player asked for it. Null goes back to the other music. */
  listen(track: string | null): void {
    if (track === this.asked) return;
    this.asked = track;
    this.changed();
    if (!this.context || !this.volumes.music) return;
    clearTimeout(this.timer);
    const begin = () => {
      const next = this.asked ?? (this.playlist && firstTrack(this.playlist));
      if (next) this.start(next);
      else this.stopMusic();
    };
    // Between two pieces there is nothing to fade out.
    if (!this.track || this.player.ended) begin();
    else {
      this.fade(0);
      this.timer = setTimeout(begin, FADE * 1000);
    }
  }

  /** Plays other music for a while. Calling the returned function brings back what would have played by then. */
  interlude(playlist: Playlist): () => void {
    const before = this.playlist;
    this.setMusic(playlist);
    return () => {
      // Whoever asked for other music in the meantime keeps it.
      if (before && this.playlist === playlist) this.setMusic(before);
    };
  }

  /** Plays one effect at once, on top of anything else. For answering a touch. */
  tap(cue: Cue): void {
    if (!this.canPlay()) return;
    void this.effect(cue).then((buffer) => buffer && this.schedule(buffer, this.context!.currentTime));
  }

  /** Plays the news of a turn, one sound after another. It replaces any news still playing. */
  tell(cues: readonly Cue[]): void {
    if (!cues.length) return;
    this.hush();
    if (!this.canPlay()) return;
    const number = this.newsNumber;
    void Promise.all(cues.map((cue) => this.effect(cue))).then((loaded) => {
      if (number !== this.newsNumber || !this.canPlay()) return;
      let at = this.context!.currentTime;
      const ready = cues.flatMap((cue, i) => (loaded[i] ? [{ cue, buffer: loaded[i] }] : []));
      ready.forEach(({ cue, buffer }, i) => {
        const played = this.schedule(buffer, at);
        this.news.push(played);
        // The bell of a new turn is only a signal, so what follows may start while it rings.
        const signal = cue === 'new-turn';
        at += signal ? 1 : Math.min(NEWS, buffer.duration);
        if (!signal && i < ready.length - 1) played.gain.gain.setTargetAtTime(0, at - YIELD, YIELD / 2);
      });
    });
  }

  private film: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private filmNumber = 0;
  /** Whether the match's own music is held silent for a film. */
  private filming = false;
  private filmPiece: Promise<AudioBuffer | null> | undefined;
  /** Loads the music of the films, so that it can start at the same moment as the picture. */
  readyFilm(): void {
    if (this.context) this.filmPiece ??= this.recording('music', WONDER_PIECE);
  }
  /**
   * Plays the music of a film from some seconds in, and the match's own music waits. It keeps time with the picture,
   * which a piece that is still loading would not, so then it joins in where the picture is by that time.
   */
  playFilm(from: number): void {
    this.endFilm();
    if (this.context?.state !== 'running' || !this.volumes.music) return;
    const number = this.filmNumber;
    const { context } = this;
    const start = context.currentTime;
    this.filming = true;
    this.fade(0);
    this.readyFilm();
    void this.filmPiece!.then((buffer) => {
      // The next film tries again.
      if (!buffer) this.filmPiece = undefined;
      if (number !== this.filmNumber) return;
      const at = from + context.currentTime - start;
      if (!buffer || at >= buffer.duration) {
        this.endFilm();
        return;
      }
      const source = new AudioBufferSourceNode(context, { buffer });
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setTargetAtTime(1, context.currentTime, 0.04);
      source.connect(gain).connect(this.musicGain);
      source.start(0, at);
      source.onended = () => {
        if (number === this.filmNumber) this.endFilm();
      };
      this.film = { source, gain };
    });
  }
  /** Goes back to the match's own music. */
  endFilm(): void {
    this.filmNumber++;
    if (!this.filming || !this.context) return;
    this.filming = false;
    this.fade(1);
    if (!this.film) return;
    const now = this.context.currentTime;
    this.film.source.onended = null;
    this.film.gain.gain.setTargetAtTime(0, now, FADE / 5);
    this.film.source.stop(now + FADE);
    this.film = null;
  }

  /** Stops the news, for instance when the player leaves the match it is about. */
  hush(): void {
    this.newsNumber++;
    const now = this.context?.currentTime ?? 0;
    for (const { source, gain } of this.news) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, YIELD / 3);
      source.stop(now + YIELD);
    }
    this.news = [];
  }

  private canPlay(): boolean {
    return this.context?.state === 'running' && this.volumes.effects > 0 && !document.hidden;
  }
  private schedule(buffer: AudioBuffer, at: number) {
    const source = new AudioBufferSourceNode(this.context!, { buffer });
    const gain = new GainNode(this.context!);
    source.connect(gain).connect(this.effectsGain);
    source.start(at);
    return { source, gain };
  }

  /** For automatic tests: what is playing, and how loud the result is right now. */
  status(): { state: string; track: string | null; playing: boolean; level: number } {
    if (!this.context) return { state: 'off', track: null, playing: false, level: 0 };
    const wave = new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(wave);
    return {
      state: this.context.state,
      track: this.track,
      playing: !this.player.paused,
      level: Math.max(...wave.map(Math.abs)),
    };
  }

  private wake(): void {
    if (document.hidden) return;
    try {
      const first = !this.context;
      if (!this.context) this.context = this.open();
      const { context } = this;
      // An iPhone reports "interrupted" after a call, which the type list does not know about.
      if (context.state !== 'running') void context.resume().catch(() => {});
      if (first && this.playlist && this.volumes.music) this.start(firstTrack(this.playlist));
      else if (this.track && !this.interrupted && this.player.paused && !this.player.ended) this.begin();
    } catch {
      // No sound on this device.
    }
  }

  private sleep(): void {
    if (!this.context) return;
    this.player.pause();
    void this.context.suspend().catch(() => {});
  }

  private open(): AudioContext {
    const context = new AudioContext({ latencyHint: 'interactive' });
    this.meter = new AnalyserNode(context, { fftSize: 2048 });
    this.musicGain = new GainNode(context, { gain: gainOf(this.volumes.music) });
    this.fadeGain = new GainNode(context, { gain: 1 });
    this.effectsGain = new GainNode(context, { gain: gainOf(this.volumes.effects) });
    this.player = new Audio();
    this.player.preload = 'auto';
    // An iPhone ignores the volume of a plain player, so the music goes through the same mixer as the effects.
    context.createMediaElementSource(this.player).connect(this.fadeGain).connect(this.musicGain);
    this.musicGain.connect(this.meter);
    this.effectsGain.connect(this.meter);
    this.meter.connect(context.destination);
    // A pause we did not ask for. Playing again at the next touch would stop the player's own music each time.
    this.player.addEventListener('pause', () => {
      if (this.track && this.player.paused && !this.player.ended && !document.hidden) this.interrupted = true;
    });
    this.player.addEventListener('ended', () => this.rest());
    this.player.addEventListener('error', () => this.rest());
    // Loaded ahead, so the first use of each is on time.
    for (const cue of CUES) void this.effect(cue);
    return context;
  }

  private changed(): void {
    for (const listener of this.listeners) listener();
  }
  private applyVolumes(): void {
    const now = this.context!.currentTime;
    this.musicGain.gain.setTargetAtTime(gainOf(this.volumes.music), now, 0.03);
    this.effectsGain.gain.setTargetAtTime(gainOf(this.volumes.effects), now, 0.03);
  }

  private fade(to: number): void {
    const { gain } = this.fadeGain;
    const now = this.context!.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(to, now, FADE / 5);
  }

  private start(track: string): void {
    clearTimeout(this.timer);
    this.track = track;
    this.interrupted = false;
    this.player.src = url('music', track);
    this.fade(this.filming ? 0 : 1);
    this.begin();
  }
  private begin(): void {
    if (document.hidden) return;
    // Refused only until the player touches the screen, and `wake` tries again then.
    this.player.play().catch(() => {});
  }
  private stopMusic(): void {
    clearTimeout(this.timer);
    this.track = null;
    this.player.pause();
    this.answered();
  }
  /** What the player asked for is over. */
  private answered(): void {
    if (!this.asked) return;
    this.asked = null;
    this.changed();
  }
  private rest(): void {
    clearTimeout(this.timer);
    // The old piece ended while it was making way for the one the player asked for.
    if (this.asked && this.asked !== this.track) {
      this.start(this.asked);
      return;
    }
    if (this.asked) {
      // Whatever became due in the meantime, such as the music of a new war, comes first now.
      this.answered();
      this.timer = setTimeout(() => this.playlist && this.start(firstTrack(this.playlist)), REST * 1000);
      return;
    }
    this.timer = setTimeout(() => this.start(nextTrack(this.playlist!, this.track!)), REST * 1000);
  }

  private effect(cue: Cue): Promise<AudioBuffer | null> {
    let loading = this.effects.get(cue);
    if (!loading) {
      loading = this.recording('effects', cue);
      this.effects.set(cue, loading);
    }
    return loading;
  }
  private recording(folder: string, name: string): Promise<AudioBuffer | null> {
    return fetch(url(folder, name))
      .then((r) => r.arrayBuffer())
      .then((data) => this.context!.decodeAudioData(data))
      .catch(() => null);
  }
}

export const sound = new Sound();
if (new URLSearchParams(location.search).has('test'))
  Object.assign(window, { strataSound: () => sound.status() });
