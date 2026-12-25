/**
 * The real shape of the world's land, for the Earth map: 72 rows from 84° north to 58° south, each with 144
 * columns going east from 180° west. One hexadecimal digit holds four columns, and a set bit is land.
 *
 * Made from Natural Earth's 1:110m land data, which is in the public domain
 * (https://www.naturalearthdata.com/about/terms-of-use/), as packaged by world-atlas 2.0.2.
 */
const ROWS = [
  '0000000000fc03fe00000000000000000000',
  '000000002ffbffffe0000000000200000000',
  '000000023bc7ffff000f00000003c0000000',
  '00000080470fffff80020000000040000000',
  '0000007cdf007fff00000003001ff801d000',
  '00000384aa803ffe0000000600ffff600000',
  '8040007c67e01ffe01fffffffffffff7f800',
  '01ffbf3ef2780ffc000103ff240000000010',
  '3ffffffffffffffffffc00e0040000000000',
  'dffffffffffffffffff84300000000000000',
  '09fffffff01c0e00001f7fffffffffffffff',
  '03ffffffc0600e00003e7ffffffffffffeb8',
  '01d0ffffc0720000003e3ffffffffffff480',
  '00201fffe07e000002063fffffffffff0180',
  '01001ffffc7f0000021cfffffffffffc0380',
  '00000ffffeffc0000f3fffffffffffff0300',
  '000007ffffffc00001ffffffffffffff0000',
  '000007fffffa400000ffffffffffffff4000',
  '000003fffffc200001ffffffffffffff0000',
  '000003ffffff000000fbf5e7fffffffe0000',
  '000003fffff0000005ebe0effffffffc4000',
  '000003fffff000000f84e673fffffff00000',
  '000003ffffc000000f129ff7ffffff208000',
  '000001ffff80000007041ff3ffffff910000',
  '000000ffffc0000001f003ffffffff130000',
  '0000007fff00000007f003ffffffff040000',
  '0000007fff0000000ffcc3ffffffff880000',
  '0000001ff10000000fffffefffffff800000',
  '0000002f810000001ffffbf7ffffff000000',
  '0000000f810000003ffffdfbffffff000000',
  '00000007800000003ffffdfe1ffffe800000',
  '00000003808000007ffffeff0ff7f8000000',
  '00000003880000007ffffefe07c7c0000000',
  '00000001f85000003ffffe7e0783e0800000',
  '00000000700000007fffff780701e0800000',
  '000000001e0000007fffffe00301f0800000',
  '00000000061000007fffff80030170000000',
  '00000000022e00003ffffff0030121000000',
  '00000000017f00001ffffff0008000600000',
  '00000000007f80000fbffff0000082000000',
  '00000000007fe000000fffe0000282000000',
  '00000000007ff000000fffc000014e000000',
  '0000000000fff000000fff8000008e000000',
  '0000000000fffc00000fff800000ce840000',
  '0000000000ffff80000fff0000004083c000',
  '0000000000ffffc00007ff0000000001f800',
  '0000000000ffffc00007ff0000000c01e100',
  '00000000007fffc00007ff00000000401000',
  '00000000007fff800007ff00000000000000',
  '00000000007fff000007ff100000000c0000',
  '00000000003fff000007ff100000003e4000',
  '00000000001fff000007fe300000007fc000',
  '00000000000fff000007fc30000000ffe000',
  '00000000000fff000003fc60000003fff020',
  '00000000000ffc000003fc60000007fff000',
  '00000000000ff8000003f800000003fff800',
  '00000000000ff8000003f800000003fff800',
  '00000000001ff0000001f800000003fff800',
  '00000000001ff0000001f000000003fff800',
  '00000000001fe0000001e000000003c3f800',
  '00000000001f80000000000000000001f004',
  '00000000001f80000000000000000000f000',
  '00000000001e000000000000000000000002',
  '00000000003c000000000000000000002004',
  '00000000003c000000000000000000002008',
  '000000000038000000000000000000000010',
  '00000000003c000000000000000000000000',
  '000000000038000000000000000000000000',
  '000000000030000000000000000000000000',
  '000000000018000000000000000000000000',
  '00000000000c000000000000000000000000',
  '000000000000000000000000000000000000',
];
const COLUMNS = 144;
const NORTH = 84;
const SOUTH = -58;

/** Regions with too little rain for grass: south, north, west and east edges in degrees. */
const DRY = [
  [16, 31, -17, 35],
  [13, 32, 35, 58],
  [25, 38, 54, 74],
  [38, 46, 60, 110],
  [-30, -19, 115, 141],
  [-29, -17, 12, 22],
  [-29, -16, -73, -67],
  [27, 38, -117, -104],
] as const;
/** Regions of rainforest. */
const WET = [
  [-10, 5, -76, -50],
  [-5, 6, 8, 30],
  [-9, 7, 95, 152],
  [8, 20, 92, 109],
  [8, 18, -92, -82],
] as const;
/** The great mountain ranges, as points to draw a line through: latitude, longitude. */
const RANGES = [
  [
    [60, -135],
    [51, -117],
    [40, -107],
    [30, -105],
  ],
  [
    [8, -73],
    [-3, -78],
    [-15, -71],
    [-32, -70],
    [-46, -72],
  ],
  [
    [45, 7],
    [47, 13],
  ],
  [
    [43, 42],
    [36, 52],
  ],
  [
    [36, 72],
    [30, 82],
    [28, 96],
  ],
  [
    [42, 76],
    [50, 90],
  ],
  [
    [65, 60],
    [54, 58],
  ],
  [
    [12, 38],
    [-3, 36],
  ],
] as const;

const inBox = (boxes: readonly (readonly [number, number, number, number])[], lat: number, lon: number) =>
  boxes.some(([s, n, w, e]) => lat >= s && lat <= n && lon >= w && lon <= e);

export interface EarthPoint {
  lat: number;
  lon: number;
  land: boolean;
  dry: boolean;
  wet: boolean;
  /** Degrees to the nearest great mountain range. */
  toRange: number;
}

/** Where a real place is on the map, as shares of its width and height from the top left. */
export const shareAt = (lat: number, lon: number): { x: number; y: number } => ({
  x: (lon + 180) / 360,
  y: (NORTH - lat) / (NORTH - SOUTH),
});

/** The real place at a point on the map, given as shares of its width and height from the top left. */
export function earthAt(x: number, y: number): EarthPoint {
  const lat = NORTH - y * (NORTH - SOUTH);
  const lon = x * 360 - 180;
  // Look around the point as well, so that narrow lands such as Japan and Britain are not missed.
  let hits = 0;
  let exact = false;
  for (const dy of [-1, 0, 1])
    for (const dx of [-1, 0, 1]) {
      const row = Math.max(0, Math.min(ROWS.length - 1, Math.floor(y * ROWS.length + dy * 0.7)));
      const col = (Math.floor(x * COLUMNS + dx * 0.9) + COLUMNS) % COLUMNS;
      const bit = (Number.parseInt(ROWS[row]![col >> 2]!, 16) >> (3 - (col & 3))) & 1;
      hits += bit;
      if (!dx && !dy) exact = bit === 1;
    }
  // New Zealand is narrower than a tile, so the empty far south needs less to count as land.
  const land = exact || hits >= (lat < -33 ? 1 : 3);
  let toRange = Number.POSITIVE_INFINITY;
  for (const line of RANGES)
    for (let i = 1; i < line.length; i++) {
      const [aLat, aLon] = line[i - 1]!;
      const [bLat, bLon] = line[i]!;
      const [dLat, dLon] = [bLat - aLat, bLon - aLon];
      const along = ((lat - aLat) * dLat + (lon - aLon) * dLon) / (dLat * dLat + dLon * dLon);
      const t = Math.max(0, Math.min(1, along));
      toRange = Math.min(toRange, Math.hypot(lat - aLat - t * dLat, lon - aLon - t * dLon));
    }
  return { lat, lon, land, dry: inBox(DRY, lat, lon), wet: inBox(WET, lat, lon), toRange };
}
