/** Smoke, dust, sparks and blasts. Each is a handful of soft round puffs that grow, rise and fade. */
interface Puff {
  x: number;
  y: number;
  height: number;
  /** Movement in world units each second. */
  across: number;
  along: number;
  up: number;
  size: number;
  grow: number;
  /** Seconds since it began. Below zero it has not begun. */
  age: number;
  life: number;
  colour: string;
  glow: boolean;
  /** Carried round this place, by so many radians each second. */
  round?: { x: number; y: number; rate: number };
}
export type Burst = 'dust' | 'smoke' | 'hit' | 'blast' | 'cheer' | 'wisp' | 'rumble' | 'chips';

const PARTS: Record<
  Burst,
  { count: number; colours: string[]; size: number; speed: number; up: number; life: number; glow?: true }[]
> = {
  dust: [{ count: 7, colours: ['190,168,128', '160,140,106'], size: 1, speed: 3.2, up: 1.4, life: 0.8 }],
  smoke: [
    { count: 3, colours: ['255,214,120'], size: 0.9, speed: 1.5, up: 0.5, life: 0.18, glow: true },
    { count: 8, colours: ['226,224,218', '188,186,182'], size: 1.1, speed: 2.6, up: 1.8, life: 1.3 },
  ],
  hit: [
    { count: 6, colours: ['255,226,150', '255,170,80'], size: 0.5, speed: 7, up: 5, life: 0.35, glow: true },
    { count: 6, colours: ['170,150,120'], size: 1, speed: 3, up: 2, life: 0.8 },
  ],
  blast: [
    { count: 10, colours: ['255,190,90', '255,120,40'], size: 1.7, speed: 4, up: 4, life: 0.5, glow: true },
    { count: 14, colours: ['70,66,64', '110,104,98'], size: 1.8, speed: 4, up: 4.5, life: 1.5 },
  ],
  wisp: [{ count: 1, colours: ['206,202,198'], size: 0.55, speed: 0.4, up: 2.4, life: 2.6 }],
  rumble: [
    { count: 2, colours: ['82,76,74', '120,112,108'], size: 0.95, speed: 0.8, up: 5, life: 2.6 },
    { count: 1, colours: ['255,120,40'], size: 0.8, speed: 0.4, up: 1, life: 0.4, glow: true },
  ],
  chips: [{ count: 6, colours: ['214,196,164', '184,166,134'], size: 0.45, speed: 1.6, up: 0.7, life: 1.1 }],
  cheer: [
    {
      count: 26,
      colours: ['255,226,138', '255,255,240', '255,190,90'],
      size: 0.35,
      speed: 7,
      up: 11,
      life: 1.1,
      glow: true,
    },
  ],
};
const MOST = 400;

export class Effects {
  private puffs: Puff[] = [];
  get busy(): boolean {
    return this.puffs.length > 0;
  }
  clear(): void {
    this.puffs = [];
  }

  burst(kind: Burst, x: number, y: number, height = 1.5, late = 0): void {
    for (const p of PARTS[kind])
      for (let i = 0; i < p.count && this.puffs.length < MOST; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = p.speed * (0.3 + Math.random() * 0.7);
        this.puffs.push({
          x: x + Math.cos(angle) * p.size * 0.6,
          y: y + Math.sin(angle) * p.size * 0.6,
          height: height + Math.random() * p.size,
          across: Math.cos(angle) * speed,
          along: Math.sin(angle) * speed,
          up: p.up * (0.5 + Math.random() * 0.7),
          size: p.size * (0.7 + Math.random() * 0.6),
          grow: p.glow ? 0.4 : 1.6,
          age: -late - Math.random() * 0.08,
          life: p.life * (0.7 + Math.random() * 0.5),
          colour: p.colours[i % p.colours.length]!,
          glow: !!p.glow,
        });
      }
  }

  /** One puff that behaves exactly as told. */
  puff(p: Partial<Puff> & Pick<Puff, 'x' | 'y'>): void {
    if (this.puffs.length < MOST)
      this.puffs.push({
        height: 1,
        across: 0,
        along: 0,
        up: 0,
        size: 1,
        grow: 0.5,
        age: 0,
        life: 1.5,
        colour: '255,255,255',
        glow: false,
        ...p,
      });
  }

  /** The cloud of a nuclear weapon: a flash, a stem and a rolling cap. */
  cloud(x: number, y: number): void {
    const add = (p: Partial<Puff>) =>
      this.puffs.push({
        x,
        y,
        height: 1,
        across: 0,
        along: 0,
        up: 0,
        size: 3,
        grow: 1,
        age: 0,
        life: 3,
        colour: '120,108,100',
        glow: false,
        ...p,
      });
    add({ size: 30, grow: 0.6, life: 0.7, colour: '255,250,230', glow: true, height: 6 });
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2;
      add({
        across: Math.cos(angle) * 9,
        along: Math.sin(angle) * 9,
        size: 3.4,
        age: -0.1,
        life: 2,
        colour: '176,154,122',
      });
    }
    for (let i = 0; i < 22; i++)
      add({
        height: i * 1.05,
        up: 3,
        size: 3 + Math.random(),
        age: -0.15 - i * 0.03,
        life: 3,
        colour: i % 2 ? '128,104,90' : '92,80,76',
      });
    for (let i = 0; i < 40; i++) {
      const angle = Math.random() * Math.PI * 2;
      const out = Math.random();
      add({
        height: 14,
        up: 6.5,
        across: Math.cos(angle) * out * 4.5,
        along: Math.sin(angle) * out * 3,
        size: 4 + Math.random() * 2,
        age: -0.35 - Math.random() * 0.2,
        life: 3.2,
        colour: i % 3 ? '118,96,86' : '236,140,70',
        glow: i % 3 === 0,
      });
    }
  }

  advance(ms: number): void {
    const s = ms / 1000;
    for (const p of this.puffs) {
      p.age += s;
      if (p.age < 0) continue;
      p.x += p.across * s;
      p.y += p.along * s;
      p.height += p.up * s;
      if (p.round) {
        const [dx, dy] = [p.x - p.round.x, p.y - p.round.y];
        const [sin, cos] = [Math.sin(p.round.rate * s), Math.cos(p.round.rate * s)];
        p.x = p.round.x + dx * cos - dy * sin;
        p.y = p.round.y + dx * sin + dy * cos;
      }
      const drag = Math.exp(-s * 1.8);
      p.across *= drag;
      p.along *= drag;
      p.up *= drag;
      p.size *= 1 + p.grow * s;
    }
    this.puffs = this.puffs.filter((p) => p.age < p.life);
  }

  draw(
    pen: CanvasRenderingContext2D,
    spot: (x: number, y: number, rise: number) => { x: number; y: number; scale: number },
    points: number,
  ): void {
    for (const p of this.puffs) {
      if (p.age < 0) continue;
      const s = spot(p.x, p.y, p.height);
      const r = p.size * s.scale * points;
      const left = 1 - p.age / p.life;
      const alpha = Math.min(1, left * 1.6) * (p.glow ? 0.9 : 0.55);
      const g = pen.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
      g.addColorStop(0, `rgba(${p.colour},${alpha})`);
      g.addColorStop(0.5, `rgba(${p.colour},${alpha * 0.6})`);
      g.addColorStop(1, `rgba(${p.colour},0)`);
      pen.globalCompositeOperation = p.glow ? 'lighter' : 'source-over';
      pen.fillStyle = g;
      pen.fillRect(s.x - r, s.y - r, r * 2, r * 2);
    }
    pen.globalCompositeOperation = 'source-over';
  }
}
