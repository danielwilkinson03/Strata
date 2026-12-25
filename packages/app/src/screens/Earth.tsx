/** The drawings on the main menu: a city under the sky, and what lies in the ground below it. */

const TOWN =
  'M20,96v-34h20v-18h16v52zM62,96v-60l9,-10 9,10v60zM86,96v-30h24v30zM116,96v-76h5v-16h3v16h5v76zM134,96v-44h22v44zM160,96v-30q14,-18 28,0v30zM196,96v-58h16v58zM216,96v-36h26v36zM248,96v-92l7,-14 7,14v92zM268,96v-50h20v50zM294,96v-28h30v28zM334,96v-66h6v66zM334,34h34v5h-34zM376,96v-42h18v42zM398,96v-24h20v24z';
const WINDOWS =
  'M66,44h3v4h-3zM73,52h3v4h-3zM66,64h3v4h-3zM252,20h3v4h-3zM257,34h3v4h-3zM252,48h3v4h-3zM201,48h3v4h-3zM206,60h3v4h-3zM140,62h3v4h-3zM148,72h3v4h-3zM274,56h3v4h-3zM281,68h3v4h-3z';
/** One stretch of hills, as wide as the town. Its ends meet, so any number can stand side by side. */
const HILLS = 'M0,76L52,44 96,68 160,24 214,64 268,36 330,70 380,40 427,76V100H0Z';

/** The rocket is a picture of its own, so that a phone can move it without drawing the city again and again. */
export const Skyline = () => (
  <div className="skyline">
    <svg viewBox="0 0 427 330" aria-hidden="true">
      <circle cx="118" cy="290" r="46" fill="#ffe6b0" />
      {[-3, -2, -1, 0, 1, 2, 3].map((n) => (
        <path key={n} d={HILLS} transform={`translate(${n * 427} 234)`} fill="#2f6f70" opacity="0.75" />
      ))}
    </svg>
    <svg className="rocket" viewBox="333 10 36 240" aria-hidden="true">
      <defs>
        <linearGradient id="trail" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fff3dc" stopOpacity="0" />
          <stop offset="1" stopColor="#fff3dc" />
        </linearGradient>
      </defs>
      <path d="M352,248C352,168 348,98 346,50L356,50C356,98 360,168 366,248Z" fill="url(#trail)" />
      <path
        d="M351,14q9,14 9,30v14l7,10h-32l7,-10v-14q0,-16 9,-30z"
        fill="#fff3dc"
        stroke="#123c4a"
        strokeWidth="1"
      />
      <circle cx="351" cy="40" r="3.4" fill="#b4472a" />
    </svg>
    <svg viewBox="0 0 427 330" aria-hidden="true">
      <g transform="translate(0 234)">
        <path d={TOWN} fill="#143c42" />
        <path d={WINDOWS} fill="#ffe6b0" opacity="0.85" />
      </g>
    </svg>
  </div>
);

const FINDS = {
  /** A cogwheel, from the age of steam. */
  cog: (
    <>
      <circle cx="28" cy="34" r="14" />
      <circle cx="28" cy="34" r="22" strokeDasharray="8 9.28" strokeWidth="7" strokeLinecap="butt" />
    </>
  ),
  /** A broken column. */
  column: <path d="M6,8h44M10,16h36M14,16v44M22,16v44M30,16v30l8,8M42,16v22M8,64h36" />,
  /** A jar with two handles. */
  jar: (
    <path d="M18,4h16M20,4q2,10 -8,18q-10,16 8,38h12q18,-22 8,-38q-10,-8 -8,-18M13,24q-12,-14 5,-17M39,24q12,-14 -5,-17M10,32h32M13,44h26" />
  ),
};

/** Something buried in a layer of the menu. */
export const Find = ({ of }: { of: keyof typeof FINDS }) => (
  <svg className="find" viewBox="0 0 56 68" aria-hidden="true">
    {FINDS[of]}
  </svg>
);
