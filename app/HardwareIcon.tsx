// Component category symbols, independent of the selected product.
export function HardwareIcon({ slot }: { slot: number }) {
  const fan = (x: number, y: number, r: number) => (
    <g transform={`translate(${x} ${y}) scale(${r / 10})`}>
      <circle r="10" />
      <circle r="2" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <path
          key={a}
          transform={`rotate(${a})`}
          d="M1.5 -1.3Q3 -6 0 -8Q-4 -9 -6 -5Q-4 -6 -1 -1.7Z"
        />
      ))}
    </g>
  );
  return (
    <svg
      aria-hidden
      viewBox="0 0 36 36"
      strokeWidth="1.45"
      stroke="currentColor"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {
        [
          <g key="case">
            <path d="M5 7L22 3L31 7V29L14 33L5 29Z M5 7L14 11L31 7M14 11V33M8 11V25M11 12V26M17 14L28 11V26L17 29Z" />
            <path d="m23 6 2 1" />
          </g>,
          <g key="cpu">
            <rect x="7" y="7" width="22" height="22" rx="3" />
            <rect x="11" y="11" width="14" height="14" rx="2" />
            {[0, 90, 180, 270].map((a) => (
              <path
                key={a}
                transform={`rotate(${a} 18 18)`}
                d="M12 4V7M16 4V7M20 4V7M24 4V7"
              />
            ))}
          </g>,
          <g key="mb">
            <rect x="6" y="4" width="24" height="28" rx="1" />
            <path d="M6 7H10V17H6M13 8H21V16H13ZM24 7V18M27 7V18M9 21H21M9 24H19M9 28H19M23 23H27V28H23Z" />
          </g>,
          <g key="gpu">
            <path d="M2 9H5V28M5 11H32V25H5M10 25V27H21V25" />
            {fan(12.5, 18, 5)}
            {fan(25, 18, 5)}
          </g>,
          <g key="ram">
            <path d="M3 11H33V24H3ZM6 24V26H30V24M7 15H10V20H7ZM13 15H16V20H13ZM19 15H22V20H19ZM25 15H28V20H25Z" />
          </g>,
          <g key="ssd">
            <rect x="3" y="12" width="30" height="12" rx="1.5" />
            <path d="M6 16H8V20H6ZM11 15H17V21H11ZM20 15H26V21H20ZM29 12V24M30 16H33M30 20H33" />
          </g>,
          <g key="cooler">
            <rect x="3" y="5" width="30" height="14" rx="2" />
            {fan(11, 12, 5.4)}
            {fan(25, 12, 5.4)}
            <path d="M6 19V23Q6 29 14 29H18M10 19V22Q10 26 15 26H18" />
            <circle cx="23" cy="27" r="5" />
          </g>,
          <g key="psu">
            <rect x="4" y="7" width="28" height="22" rx="2" />
            <circle cx="15" cy="18" r="8" />
            <circle cx="15" cy="18" r="5" />
            <path d="M10 13L20 23M20 13L10 23M26 12H29V18H26ZM26 22H29" />
          </g>,
          <g key="fan">
            <rect x="5" y="5" width="26" height="26" rx="4" />
            {fan(18, 18, 10)}
            <path d="M8 8h.1M28 8h.1M8 28h.1M28 28h.1" />
          </g>,
        ][slot]
      }
    </svg>
  );
}
export function Measurement({ dims }: { dims: number[] }) {
  const [l, h, w] = dims,
    k = Math.min(300 / (l + w), 142 / h),
    y = 180 - k * h;
  return (
    <>
      <svg
        className="measure"
        viewBox="0 0 390 216"
        role="img"
        aria-label="Side and end envelopes, dimensions L1, H1 and W1"
      >
        <g fill="none" stroke="#242526">
          <rect x="36" y={y} width={l * k} height={h * k} />
          <rect x={70 + l * k} y={y} width={w * k} height={h * k} />
          <path
            strokeWidth=".8"
            d={`M36 ${y - 4}v-18m${k * l} 0v18M36 ${y - 16}h${k * l}M32 ${y}H10M32 180H10M17 ${y}V180M${70 + l * k} ${y - 4}v-18m${k * w} 0v18M${70 + l * k} ${y - 16}h${k * w}`}
          />
          <g
            textAnchor="middle"
            fill="#222"
            stroke="white"
            strokeWidth="5"
            paintOrder="stroke"
            fontSize="12"
          >
            <text x={36 + (l * k) / 2} y={y - 12}>
              L1
            </text>
            <text x="17" y={y + (h * k) / 2}>
              H1
            </text>
            <text x={70 + l * k + (w * k) / 2} y={y - 12}>
              W1
            </text>
            <text x={36 + (l * k) / 2} y="202">
              SIDE
            </text>
            <text x={70 + l * k + (w * k) / 2} y="202">
              END
            </text>
          </g>
        </g>
      </svg>
      {["L1 · Length", "H1 · Height", "W1 · Width"].map((item, i) => (
        <div className="dimline" key={item}>
          {item}
          <strong>{dims[i]} mm</strong>
        </div>
      ))}
    </>
  );
}
