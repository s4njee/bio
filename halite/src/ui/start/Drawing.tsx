import type { JSX } from '@solidjs/web';

/* Small drawings of everyday things, 64 units wide. Ours, so they can be used freely. */

const LINE = { stroke: '#0a0a0c', 'stroke-width': '1.5', 'stroke-linejoin': 'round' } as const;

const DRAWINGS: Readonly<Record<string, () => JSX.Element>> = {
  salt: () => (
    <>
      <path d="M22 20h20l4 34a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4z" fill="#dfe8f2" {...LINE} />
      <path d="M20.5 36h23l2.3 18a3 3 0 0 1-3 3H21.3a3 3 0 0 1-3-3z" fill="#fff" />
      <path d="M21 20c0-8 5-13 11-13s11 5 11 13z" fill="#9aa7b8" {...LINE} />
      <g fill="#22262e">
        <circle cx="27" cy="14" r="1.4" />
        <circle cx="32" cy="12" r="1.4" />
        <circle cx="37" cy="14" r="1.4" />
      </g>
    </>
  ),
  diamond: () => (
    <>
      <circle cx="32" cy="43" r="15" fill="none" stroke="#d9b04a" stroke-width="4" />
      <path d="M22 10h20l7 8-17 18L15 18z" fill="#bfe6ff" {...LINE} />
      <path d="M22 10l3 8 7 18 7-18 3-8M15 18h34" fill="none" stroke="#5a9cc9" stroke-width="1.2" />
      <path d="M25 18l7-8 7 8z" fill="#f2fbff" />
    </>
  ),
  graphite: () => (
    <g transform="rotate(45 32 32)">
      <path d="M27 2h10v8H27z" fill="#e58a95" {...LINE} />
      <path d="M27 9h10v5H27z" fill="#aeb4bd" {...LINE} />
      <path d="M27 14h10v32H27z" fill="#f2b441" {...LINE} />
      <path d="M30.3 14h3.4v32h-3.4z" fill="#ffd377" />
      <path d="M27 46h10l-5 14z" fill="#f0d3ab" {...LINE} />
      <path d="M30 54.500h4L32 60z" fill="#2c2f36" />
    </g>
  ),
  ice: () => (
    <>
      <path d="M32 7l22 11v26L32 57 10 44V18z" fill="#9fd2f5" {...LINE} />
      <path d="M32 7l22 11-22 11L10 18z" fill="#e6f6ff" />
      <path d="M32 29v28L10 44V18z" fill="#c3e5fb" />
      <path
        d="M17 26l5 3v10M44 25v14"
        fill="none"
        stroke="#fff"
        stroke-width="2"
        stroke-linecap="round"
      />
    </>
  ),
  quartz: () => (
    <>
      <circle cx="47" cy="15" r="7" fill="#f7d774" />
      <path
        d="M4 46c10-12 19-9 27-5s18 5 29-2v14a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"
        fill="#e4c58c"
        {...LINE}
      />
      <path d="M22 38v-9h4v-4h3v4h6v-4h3v4h4v11c-7 1-13-1-20-4z" fill="#d6b06f" {...LINE} />
      <g fill="#b98f4d">
        <circle cx="14" cy="50" r="1.2" />
        <circle cx="25" cy="53" r="1.2" />
        <circle cx="38" cy="50" r="1.2" />
        <circle cx="49" cy="53" r="1.2" />
      </g>
    </>
  ),
  iron: () => (
    <g transform="rotate(35 32 32)">
      <path d="M21 6h22v6H21z" fill="#c9ced6" {...LINE} />
      <path d="M28.500 12h7v36L32 60l-3.500-12z" fill="#98a0ab" {...LINE} />
      <path d="M30 13h2v36h-2z" fill="#d5dae1" />
    </g>
  ),
  gold: () => (
    <>
      <ellipse cx="32" cy="34" rx="24" ry="20" fill="#b98a22" {...LINE} />
      <ellipse cx="32" cy="30" rx="24" ry="20" fill="#f3c64c" {...LINE} />
      <ellipse cx="32" cy="30" rx="16" ry="12.500" fill="#0c0c10" {...LINE} />
      <path
        d="M12 24c3-7 9-11 17-12"
        fill="none"
        stroke="#fff0b8"
        stroke-width="2.500"
        stroke-linecap="round"
      />
    </>
  ),
  silicon: () => (
    <>
      <g stroke="#c9ced6" stroke-width="3" stroke-linecap="round">
        <path d="M22 6v10M32 6v10M42 6v10M22 48v10M32 48v10M42 48v10M6 22h10M6 32h10M6 42h10M48 22h10M48 32h10M48 42h10" />
      </g>
      <rect x="13" y="13" width="38" height="38" rx="4" fill="#2f3a4d" {...LINE} />
      <rect x="21" y="21" width="22" height="22" rx="2" fill="#7f9cc9" />
      <path d="M21 29h22M21 36h22M29 21v22M36 21v22" stroke="#526c99" stroke-width="1.500" />
    </>
  ),
  'dry-ice': () => (
    <>
      <path d="M16 30h32l-3 24a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4z" fill="#7a8494" {...LINE} />
      <g fill="#eef4fa">
        <circle cx="18" cy="26" r="8" />
        <circle cx="30" cy="21" r="10" />
        <circle cx="43" cy="25" r="9" />
        <circle cx="10" cy="36" r="6" />
        <circle cx="54" cy="37" r="6" />
        <circle cx="37" cy="12" r="5" />
      </g>
    </>
  ),
  sugar: () => (
    <>
      <path d="M10 34l14-6 14 6v15l-14 7-14-7z" fill="#f6f1e7" {...LINE} />
      <path d="M24 41v15l-14-7V34z" fill="#ddd4c3" />
      <path d="M28 20l13-6 13 6v15l-13 7-13-7z" fill="#fffdf8" {...LINE} />
      <path d="M41 26v16l-13-7V20z" fill="#e7dfcf" />
      <g fill="#c9bda6">
        <circle cx="46" cy="33" r="1" />
        <circle cx="50" cy="29" r="1" />
        <circle cx="29" cy="47" r="1" />
        <circle cx="34" cy="43" r="1" />
      </g>
    </>
  ),
  chalk: () => (
    <>
      <path
        d="M32 54C14 48 8 34 10 22c5 1 8 0 10-6 5 3 8 2 12-6 4 8 7 9 12 6 2 6 5 7 10 6 2 12-4 26-22 32z"
        fill="#f3d9c4"
        {...LINE}
      />
      <path
        d="M32 53V13M31 53L20 18M33 53l11-35M30 53L11 26M34 53l19-27"
        fill="none"
        stroke="#c99a7a"
        stroke-width="1.500"
      />
    </>
  ),
  pyrite: () => (
    <>
      <path d="M34 8l20 8v22l-20 9-19-9V16z" fill="#c9a53d" {...LINE} />
      <path d="M34 8l20 8-20 8-19-8z" fill="#f4dd85" />
      <path d="M34 24v23l-19-9V16z" fill="#e2c15a" />
      <path d="M12 38l12-5 12 5v13l-12 6-12-6z" fill="#b8932f" {...LINE} />
      <path d="M12 38l12-5 12 5-12 5z" fill="#efd575" />
    </>
  ),
  enamel: () => (
    <path
      d="M32 14c-5-6-19-7-20 7-.700 8 3 13 4.500 20 1.300 7 2.500 15 6 15 4 0 3.500-16 9.500-16s5.500 16 9.500 16c3.500 0 4.700-8 6-15C49 34 52.700 29 52 21c-1-14-15-13-20-7z"
      fill="#fbfaf5"
      {...LINE}
    />
  ),
  battery: () => (
    <>
      <rect x="17" y="4" width="30" height="56" rx="6" fill="#2f3a4d" {...LINE} />
      <rect x="20.500" y="9" width="23" height="44" rx="2" fill="#10141c" />
      <rect
        x="25"
        y="17"
        width="14"
        height="26"
        rx="2.500"
        fill="none"
        stroke="#6bd586"
        stroke-width="2"
      />
      <path d="M29.500 14.500h5v2h-5z" fill="#6bd586" />
      <path d="M27.500 27h9v13.500h-9z" fill="#6bd586" />
    </>
  ),
  sunscreen: () => (
    <>
      <path d="M20 16h24l-3 40H23z" fill="#f7a94a" {...LINE} />
      <path d="M23 56h18v4H23z" fill="#fff" {...LINE} />
      <path d="M19 8h26v8H19z" fill="#e98f2c" {...LINE} />
      <circle cx="32" cy="34" r="6" fill="#fff3c4" />
      <path
        d="M32 24v-2M32 46v-2M42 34h-2M24 34h-2M39 27l-1.500 1.500M26.500 39.500L25 41M39 41l-1.500-1.500M26.500 28.500L25 27"
        stroke="#fff3c4"
        stroke-width="2"
        stroke-linecap="round"
      />
    </>
  ),
  zeolite: () => (
    <>
      <path d="M12 18h34v40H12z" fill="#5b9dff" {...LINE} />
      <path d="M46 18l8-6v40l-8 6z" fill="#3b78d1" {...LINE} />
      <path d="M12 18l8-6h34l-8 6z" fill="#8dbdff" {...LINE} />
      <g fill="none" stroke="#fff" stroke-width="2">
        <circle cx="24" cy="34" r="6" />
        <circle cx="35" cy="41" r="4.500" />
        <circle cx="34" cy="28" r="3" />
      </g>
    </>
  ),
  rust: () => (
    <>
      <path d="M8 30L32 10l24 20v28H8z" fill="#a63d2a" {...LINE} />
      <path
        d="M4 32L32 8l28 24"
        fill="none"
        stroke="#6d2418"
        stroke-width="4"
        stroke-linejoin="round"
      />
      <path d="M22 36h20v22H22z" fill="#c9533c" stroke="#f3ded6" stroke-width="2" />
      <path d="M22 36l20 22M42 36L22 58" stroke="#f3ded6" stroke-width="2" />
    </>
  ),
  magnetite: () => (
    <>
      <path d="M12 12h12v22a8 8 0 0 0 16 0V12h12v22a20 20 0 0 1-40 0z" fill="#d6453f" {...LINE} />
      <path d="M12 12h12v9H12zM40 12h12v9H40z" fill="#e4e8ee" {...LINE} />
    </>
  ),
};

/** Whether there is a drawing of the thing that an entry is found in. */
export const hasDrawing = (id: string): boolean => id in DRAWINGS;

export function Drawing(props: { id: string }) {
  return (
    <svg class="drawing" viewBox="0 0 64 64" aria-hidden="true">
      {DRAWINGS[props.id]?.()}
    </svg>
  );
}
