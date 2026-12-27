import { type Colour, css, INK } from './pen.ts';

/**
 * Draws bold little symbols from path outlines on a square of 48 by 48. They are seen about 24 points
 * across, so a detail smaller than 3 is lost. Shapes tell signs apart, not details.
 */
export class Stamp {
  constructor(
    private readonly c: CanvasRenderingContext2D,
    /** What a symbol is drawn in, and what shows through its holes. */
    readonly ink: Colour,
    readonly back: Colour,
    /** How thick a dark edge every shape gets. */
    private readonly edge = 0,
  ) {
    c.lineCap = c.lineJoin = 'round';
  }

  private stroke(path: Path2D, width: number, colour: Colour): void {
    this.c.lineWidth = width;
    this.c.strokeStyle = css(colour);
    this.c.stroke(path);
  }
  fill(d: string, colour: Colour = this.ink): this {
    const path = new Path2D(d);
    if (this.edge) this.stroke(path, this.edge * 2, INK);
    this.c.fillStyle = css(colour);
    this.c.fill(path);
    return this;
  }
  line(d: string, width: number, colour: Colour = this.ink): this {
    const path = new Path2D(d);
    if (this.edge) this.stroke(path, width + this.edge * 2, INK);
    this.stroke(path, width, colour);
    return this;
  }
  dot(x: number, y: number, r: number, colour: Colour = this.ink): this {
    return this.fill(ring(x, y, r), colour);
  }
  /** Marks inside a shape, without an edge of their own. */
  cut(d: string, colour: Colour = this.back): this {
    this.c.fillStyle = css(colour);
    this.c.fill(new Path2D(d));
    return this;
  }
  slit(d: string, width: number, colour: Colour = this.back): this {
    this.stroke(new Path2D(d), width, colour);
    return this;
  }
  hole(x: number, y: number, r: number, colour: Colour = this.back): this {
    return this.cut(ring(x, y, r), colour);
  }
}
const ring = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
