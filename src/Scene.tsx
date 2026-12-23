import type { ReactNode } from 'react'
import type { SceneKind } from './data'

const C = {
  ink: '#1D1F5A',
  pea: '#005A63',
  teal: '#0C8A8F',
  pink: '#D6246E',
  rose: '#F4709F',
  gold: '#FFB21A',
  orange: '#F26B21',
  sky: '#BFE6EA',
  leaf: '#23875A',
  lime: '#8CC152',
  white: '#FFFFFF',
  violet: '#5B4BA8',
  lilac: '#A79BDB',
  sand: '#F6D08A',
}

/** A sun drawn like a truck-panel flower: petals around a disc. */
const Sun = ({
  x,
  y,
  r,
  a = C.gold,
  b = C.orange,
}: {
  x: number
  y: number
  r: number
  a?: string
  b?: string
}) => (
  <g>
    {Array.from({ length: 14 }, (_, i) => (
      <ellipse
        key={i}
        cx={x}
        cy={y - r * 1.22}
        rx={r * 0.2}
        ry={r * 0.42}
        fill={i % 2 ? a : b}
        transform={`rotate(${(i * 360) / 14} ${x} ${y})`}
      />
    ))}
    <circle cx={x} cy={y} r={r} fill={a} />
    <circle cx={x} cy={y} r={r * 0.7} fill={b} />
    <circle cx={x} cy={y} r={r * 0.4} fill={a} />
  </g>
)
/** A peak with a shaded side and a zigzag snow cap. */
const Peak = ({
  x,
  y,
  w,
  h,
  c = C.violet,
  d = C.ink,
  snow = 0.42,
}: {
  x: number
  y: number
  w: number
  h: number
  c?: string
  d?: string
  snow?: number
}) => {
  const L = x - w / 2,
    R = x + w / 2,
    T = y - h,
    s = h * snow,
    k = (w / 2) * snow
  return (
    <g>
      <path d={`M${L} ${y}L${x} ${T}L${R} ${y}Z`} fill={c} />
      <path
        d={`M${x} ${T}L${R} ${y}H${x + w * 0.08}L${x - w * 0.05} ${y - h * 0.45}L${x + w * 0.04} ${y - h * 0.7}Z`}
        fill={d}
      />
      <path
        d={`M${x} ${T}L${x + k} ${T + s}L${x + k * 0.6} ${T + s * 0.78}L${x + k * 0.3} ${T + s * 1.12}L${x} ${T + s * 0.8}L${x - k * 0.35} ${T + s * 1.15}L${x - k * 0.62} ${T + s * 0.8}L${x - k} ${T + s}Z`}
        fill={C.white}
      />
    </g>
  )
}
const Hill = ({ y, c, a = 18, flip = 1 }: { y: number; c: string; a?: number; flip?: number }) => (
  <path
    d={`M0 ${y}C70 ${y - a * flip} 130 ${y - a * flip} 200 ${y}S340 ${y + a * flip} 400 ${y - 4}V260H0Z`}
    fill={c}
  />
)
const Pine = ({ x, y, h, c = C.pea }: { x: number; y: number; h: number; c?: string }) => (
  <g fill={c}>
    <rect x={x - 1.5} y={y - 4} width="3" height="8" fill={C.ink} />
    {[0, 1, 2].map((i) => (
      <path
        key={i}
        d={`M${x} ${y - h + i * h * 0.24}l${h * (0.16 + i * 0.05)} ${h * 0.4}h${-2 * h * (0.16 + i * 0.05)}z`}
      />
    ))}
  </g>
)
const Poplar = ({ x, y, h, c = C.lime }: { x: number; y: number; h: number; c?: string }) => (
  <g>
    <rect x={x - 1.5} y={y - 6} width="3" height="8" fill={C.ink} />
    <ellipse cx={x} cy={y - h / 2 - 4} rx={h * 0.13} ry={h / 2} fill={c} />
  </g>
)
const Blossom = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g>
    <path d={`M${x} ${y}V${y - r * 1.4}`} stroke={C.ink} strokeWidth="3" />
    {[
      [0, -2.1],
      [-0.8, -1.6],
      [0.8, -1.6],
      [-0.35, -1.2],
      [0.45, -1.15],
    ].map(([a, b], i) => (
      <circle key={i} cx={x + a * r} cy={y + b * r} r={r * 0.62} fill={i % 2 ? C.rose : '#FBC1D6'} />
    ))}
  </g>
)
const Cabin = ({ x, y, s = 1, c = C.orange }: { x: number; y: number; s?: number; c?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-16" y="-18" width="32" height="18" fill={c} />
    <path d="M-22 -16L0 -36L22 -16Z" fill={C.pink} />
    <path d="M-22 -16L0 -36L22 -16" fill="none" stroke={C.gold} strokeWidth="2.5" />
    <rect x="-4" y="-12" width="8" height="12" fill={C.ink} />
    <rect x="-13" y="-13" width="6" height="6" fill={C.gold} />
    <rect x="7" y="-13" width="6" height="6" fill={C.gold} />
  </g>
)
const Boat = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-28 -6Q0 6 28 -6L20 8H-20Z" fill={C.pink} />
    <path d="M-25 -2Q0 9 25 -2" fill="none" stroke={C.gold} strokeWidth="2.5" />
    <path d="M-14 -6V-20H14V-6" fill="none" stroke={C.ink} strokeWidth="2" />
    <path d="M-18 -19Q0 -30 18 -19Z" fill={C.gold} />
    <path d="M-32 12h18M2 14h26" stroke={C.white} strokeWidth="2" strokeLinecap="round" />
  </g>
)
const Waves = ({ y, n = 3, c = C.white }: { y: number; n?: number; c?: string }) => (
  <g stroke={c} strokeWidth="2.2" strokeLinecap="round" fill="none" opacity=".75">
    {Array.from({ length: n * 3 }, (_, i) => (
      <path
        key={i}
        d={`M${(i % 3) * 140 + (Math.floor(i / 3) % 2) * 60 + 8} ${y + Math.floor(i / 3) * 14}q8 -6 16 0t16 0`}
      />
    ))}
  </g>
)
const Dome = ({
  x,
  y,
  r,
  c = C.white,
  d = C.gold,
}: {
  x: number
  y: number
  r: number
  c?: string
  d?: string
}) => (
  <g>
    <path
      d={`M${x - r} ${y}C${x - r * 1.25} ${y - r * 0.9} ${x - r * 0.3} ${y - r * 1.15} ${x} ${y - r * 1.6}C${x + r * 0.3} ${y - r * 1.15} ${x + r * 1.25} ${y - r * 0.9} ${x + r} ${y}Z`}
      fill={c}
    />
    <path d={`M${x} ${y - r * 1.55}v${-r * 0.45}`} stroke={d} strokeWidth="2.5" />
    <circle cx={x} cy={y - r * 1.75} r={Math.max(2, r * 0.1)} fill={d} />
    <rect x={x - r} y={y - 3} width={r * 2} height="4" fill={d} />
  </g>
)
const Minaret = ({
  x,
  y,
  h,
  c = C.white,
  t = C.gold,
}: {
  x: number
  y: number
  h: number
  c?: string
  t?: string
}) => (
  <g>
    <rect x={x - 4} y={y - h} width="8" height={h} fill={c} />
    <path d={`M${x - 6} ${y - h}L${x} ${y - h - 20}L${x + 6} ${y - h}Z`} fill={t} />
    <rect x={x - 7} y={y - h * 0.72} width="14" height="4" fill={t} />
    <rect x={x - 7} y={y - h - 1} width="14" height="4" fill={t} />
  </g>
)
const Arches = ({
  x,
  y,
  n,
  w,
  h,
  c,
}: {
  x: number
  y: number
  n: number
  w: number
  h: number
  c: string
}) => (
  <g fill={c}>
    {Array.from({ length: n }, (_, i) => (
      <path
        key={i}
        d={`M${x + i * w + 3} ${y}v${-h * 0.55}q0 ${-h * 0.25} ${(w - 6) / 2} ${-h * 0.45}q${(w - 6) / 2} ${h * 0.2} ${(w - 6) / 2} ${h * 0.45}v${h * 0.55}z`}
      />
    ))}
  </g>
)
const Sky = ({ c }: { c: string[] }) => (
  <g>
    {c.map((k, i) => (
      <rect key={i} y={(i * 170) / c.length} width="400" height={260} fill={k} />
    ))}
  </g>
)

const scenes: Record<SceneKind, ReactNode> = {
  hunza: (
    <>
      <Sky c={['#7CCAD6', '#A5DBE0', '#D3EEEE']} />
      <Sun x={306} y={58} r={22} />
      <Peak x={80} y={190} w={210} h={130} c={C.lilac} d={C.violet} />
      <Peak x={205} y={200} w={240} h={176} />
      <Peak x={345} y={200} w={200} h={118} c={C.lilac} d={C.violet} />
      <Hill y={184} c={C.teal} />
      <g transform="translate(262 176)">
        <path d="M-44 0L-38 -34H38L44 0Z" fill={C.sand} />
        <rect x="-30" y="-50" width="24" height="18" fill={C.white} />
        <rect x="0" y="-44" width="30" height="12" fill={C.white} />
        <path d="M-34 -50h32M-3 -44h36" stroke={C.pink} strokeWidth="4" />
        <Arches x={-30} y={-6} n={5} w={12} h={18} c={C.ink} />
      </g>
      <Hill y={206} c={C.leaf} flip={-1} />
      <Poplar x={40} y={216} h={62} />
      <Poplar x={58} y={222} h={48} c={C.gold} />
      <Poplar x={356} y={222} h={58} />
      <Blossom x={112} y={238} r={17} />
      <Blossom x={318} y={246} r={15} />
      <Hill y={238} c={C.lime} a={8} />
      <Blossom x={186} y={256} r={19} />
    </>
  ),
  skardu: (
    <>
      <Sky c={['#F7B267', '#FBD19B', '#FDE8CB']} />
      <Sun x={104} y={66} r={24} a={C.white} b={C.gold} />
      <Peak x={40} y={176} w={190} h={100} c={C.lilac} d={C.violet} />
      <Peak x={250} y={180} w={230} h={150} />
      <Peak x={372} y={180} w={170} h={100} c={C.lilac} d={C.violet} />
      <rect y="170" width="400" height="40" fill={C.teal} />
      <Waves y={182} n={2} />
      <path d="M0 206C60 180 120 184 176 212S300 224 400 188V260H0Z" fill={C.sand} />
      <path
        d="M96 190C130 192 150 200 176 212C150 226 120 236 60 260H0V230C50 222 88 208 96 190Z"
        fill="#E9A94F"
      />
      <path d="M400 214C340 214 280 232 230 260H400Z" fill="#E9A94F" />
      <g transform="translate(272 214)" fill={C.ink}>
        <path d="M-24 0V-14Q-22 -22 -14 -20Q-10 -32 -3 -20Q3 -32 9 -20Q15 -18 16 -12L22 -26L30 -25L28 -21L24 -20L18 -4V0H15V-8H-16V0Z" />
        <path d="M-14 -20h22v6h-22z" fill={C.pink} />
      </g>
    </>
  ),
  fairy: (
    <>
      <Sky c={['#4DA9C4', '#86C9D8', '#C2E5EA']} />
      <Peak x={70} y={196} w={200} h={100} c={C.lilac} d={C.violet} />
      <Peak x={214} y={210} w={340} h={196} snow={0.6} />
      <Peak x={360} y={200} w={170} h={96} c={C.lilac} d={C.violet} />
      <Hill y={178} c={C.pea} />
      {[14, 36, 58, 82, 300, 324, 346, 370, 392].map((x, i) => (
        <Pine key={x} x={x} y={190 + (i % 3) * 4} h={46 + (i % 3) * 12} c={i % 2 ? '#0F6E5A' : C.ink} />
      ))}
      <Hill y={200} c={C.lime} flip={-1} a={12} />
      <Cabin x={130} y={226} s={1.2} />
      <Cabin x={206} y={214} s={0.9} c={C.sand} />
      <Cabin x={272} y={232} s={1.3} />
      {[40, 84, 170, 226, 330, 368].map((x, i) => (
        <circle key={x} cx={x} cy={242 - (i % 2) * 10} r="4" fill={i % 2 ? C.pink : C.white} />
      ))}
    </>
  ),
  swat: (
    <>
      <Sky c={['#F9C5D6', '#FBDDE4', '#FDF0F0']} />
      <Sun x={84} y={62} r={22} a={C.pink} b={C.rose} />
      <Peak x={290} y={180} w={210} h={126} c={C.lilac} d={C.violet} />
      <Peak x={170} y={180} w={170} h={86} c={C.lilac} d={C.violet} />
      <Hill y={150} c={C.teal} a={26} />
      <Hill y={176} c={C.leaf} a={24} flip={-1} />
      <path
        d="M214 150C170 178 268 196 206 218S150 244 150 260H292C292 236 262 232 276 210S236 176 222 150Z"
        fill={C.sky}
      />
      <path
        d="M222 172q10 8 16 18M214 226q-8 10 -8 22"
        stroke={C.white}
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      {[20, 46, 74, 104, 310, 338, 364, 388].map((x, i) => (
        <Pine key={x} x={x} y={214 + (i % 3) * 14} h={50 + (i % 3) * 14} c={i % 2 ? C.pea : C.ink} />
      ))}
      <Cabin x={136} y={206} s={0.9} />
      <Cabin x={318} y={196} s={0.75} c={C.sand} />
    </>
  ),
  naran: (
    <>
      <Sky c={['#5B4BA8', '#8D7CC8', '#D9A6CF']} />
      <circle cx="318" cy="52" r="20" fill={C.white} />
      <Peak x={64} y={170} w={210} h={118} c={C.teal} d={C.pea} />
      <Peak x={208} y={172} w={220} h={150} c="#3C56A6" d={C.ink} />
      <Peak x={350} y={170} w={200} h={106} c={C.teal} d={C.pea} />
      <rect y="166" width="400" height="94" fill="#2C9FB0" />
      <path d="M118 166L208 236L296 166Z" fill={C.ink} opacity=".28" />
      <Waves y={196} n={4} />
      <Boat x={128} y={214} s={1.3} />
      <Boat x={300} y={190} s={0.75} />
      <path d="M0 260V226Q40 214 74 240T130 260ZM400 260V220Q360 222 336 260Z" fill={C.leaf} />
      {[20, 48, 372, 390].map((x, i) => (
        <circle key={x} cx={x} cy={238 + (i % 2) * 8} r="5" fill={i % 2 ? C.gold : C.pink} />
      ))}
    </>
  ),
  neelum: (
    <>
      <Sky c={['#FFD166', '#FFE09A', '#FFF0CC']} />
      <Sun x={200} y={74} r={24} a={C.orange} b={C.pink} />
      <path d="M0 60L70 96L120 90L200 176H0Z" fill={C.teal} />
      <path d="M400 40L330 84L276 96L196 180H400Z" fill={C.pea} />
      <path d="M0 116Q90 120 168 190L120 260H0Z" fill={C.leaf} />
      <path d="M400 110Q310 120 236 190L300 260H400Z" fill="#1B6F52" />
      <path d="M196 172C176 200 226 214 176 260H270C290 220 214 206 212 172Z" fill="#35B6B4" />
      <path
        d="M206 200q12 12 14 26M228 236q4 8 0 18"
        stroke={C.white}
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <Cabin x={60} y={176} s={0.95} />
      <Cabin x={106} y={214} s={1.2} c={C.sand} />
      <Cabin x={326} y={168} s={0.95} c={C.sand} />
      <Cabin x={352} y={222} s={1.3} />
      {[18, 32, 300, 384, 280].map((x, i) => (
        <Pine key={x} x={x} y={i < 2 ? 160 : 190} h={44} c={C.ink} />
      ))}
    </>
  ),
  lahore: (
    <>
      <Sky c={['#F26B21', '#F8964A', '#FCC27C']} />
      <Sun x={200} y={92} r={46} a={C.gold} b="#FFD873" />
      <Minaret x={48} y={214} h={138} c={C.pink} />
      <Minaret x={352} y={214} h={138} c={C.pink} />
      <Dome x={200} y={136} r={40} />
      <Dome x={124} y={150} r={27} />
      <Dome x={276} y={150} r={27} />
      <rect x="84" y="150" width="232" height="64" fill={C.pink} />
      <path d="M84 152H316" stroke={C.gold} strokeWidth="5" />
      <Arches x={92} y={214} n={3} w={26} h={46} c={C.ink} />
      <Arches x={230} y={214} n={3} w={26} h={46} c={C.ink} />
      <path d="M174 214V152q26 -26 52 0V214Z" fill={C.white} />
      <path d="M184 214V166q16 -20 32 0V214Z" fill={C.pea} />
      <rect y="212" width="400" height="48" fill={C.sand} />
      <path d="M176 260L190 212H210L224 260Z" fill={C.teal} />
      <path d="M200 218v36" stroke={C.white} strokeWidth="3" strokeDasharray="6 5" />
      {[20, 128, 272, 380].map((x) => (
        <Poplar key={x} x={x} y={238} h={44} c={C.leaf} />
      ))}
    </>
  ),
  coast: (
    <>
      <Sky c={['#F4709F', '#F9A38D', '#FDD0A2']} />
      <Sun x={130} y={128} r={32} a={C.gold} b={C.white} />
      <rect y="132" width="400" height="80" fill={C.teal} />
      <path d="M98 140h64M108 152h44M116 164h28" stroke={C.gold} strokeWidth="4" strokeLinecap="round" />
      <Waves y={176} n={2} />
      <path d="M400 60L372 66L360 100L338 92L322 128L296 122L276 160L250 172L400 214Z" fill="#C9763B" />
      <path d="M400 100L374 108L352 148L322 150L300 186L400 214Z" fill="#8E3F4C" />
      <path d="M0 214Q90 194 190 206T400 190V260H0Z" fill={C.sand} />
      <path d="M0 218Q90 198 190 210T400 194" stroke={C.white} strokeWidth="5" fill="none" />
      <g transform="translate(96 240)">
        <path d="M-34 0L0 -40L34 0Z" fill={C.pink} />
        <path d="M0 -40L-10 0H10Z" fill={C.ink} />
        <path d="M-34 0L0 -40L34 0" stroke={C.gold} strokeWidth="3" fill="none" />
      </g>
      <g transform="translate(176 246) scale(.8)">
        <path d="M-34 0L0 -40L34 0Z" fill={C.pea} />
        <path d="M0 -40L-10 0H10Z" fill={C.gold} />
      </g>
      <path d="M226 248q5 -14 0 -20q14 8 10 20z" fill={C.orange} />
    </>
  ),
  istanbul: (
    <>
      <Sky c={['#0C8A8F', '#5CB8B5', '#BFE6EA']} />
      <circle cx="322" cy="56" r="22" fill={C.gold} />
      <circle cx="331" cy="51" r="18" fill="#0C8A8F" />
      <g fill={C.lilac}>
        <rect x="0" y="140" width="50" height="50" />
        <rect x="54" y="152" width="40" height="38" />
        <rect x="306" y="146" width="44" height="44" />
        <rect x="354" y="132" width="50" height="58" />
      </g>
      {[96, 132, 268, 304].map((x, i) => (
        <Minaret key={x} x={x} y={180} h={i % 3 ? 118 : 96} t={C.pink} />
      ))}
      <Dome x={200} y={128} r={46} c={C.white} d={C.pink} />
      <Dome x={152} y={150} r={22} d={C.pink} />
      <Dome x={248} y={150} r={22} d={C.pink} />
      <rect x="120" y="148" width="160" height="38" fill={C.white} />
      <Arches x={126} y={186} n={8} w={18.5} h={28} c={C.ink} />
      <rect y="182" width="400" height="78" fill={C.ink} />
      <Waves y={202} n={4} c={C.sky} />
      <g transform="translate(216 226)">
        <path d="M-64 -8H64L52 14H-54Z" fill={C.pink} />
        <rect x="-44" y="-26" width="82" height="18" fill={C.white} />
        <rect x="-30" y="-40" width="44" height="14" fill={C.white} />
        <rect x="-4" y="-56" width="12" height="18" fill={C.gold} />
        {[-38, -24, -10, 4, 18].map((x) => (
          <rect key={x} x={x} y="-21" width="8" height="7" fill={C.teal} />
        ))}
      </g>
    </>
  ),
  baku: (
    <>
      <Sky c={['#1D1F5A', '#4A3C93', '#B0568F']} />
      {[
        [40, 40],
        [96, 24],
        [150, 56],
        [250, 30],
        [330, 48],
        [376, 22],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="2.5" fill={C.gold} />
      ))}
      {[
        [258, 1, C.orange],
        [300, 1.2, C.gold],
        [342, 0.95, C.pink],
      ].map(([x, s, c]) => (
        <g key={x as number} transform={`translate(${x} 184) scale(${s})`}>
          <path d="M-18 0C-24 -50 -14 -78 6 -112C12 -78 24 -46 18 0Z" fill={c as string} />
          <path d="M-8 0C-12 -40 -4 -62 5 -86C8 -60 12 -34 8 0Z" fill={C.white} opacity=".35" />
        </g>
      ))}
      <rect y="176" width="400" height="84" fill={C.teal} />
      <g fill={C.sand}>
        <path d="M56 206V104q26 -14 52 0V206Z" />
        <rect x="0" y="162" width="230" height="44" />
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x={i * 20} y="152" width="11" height="12" />
        ))}
      </g>
      <path
        d="M56 120q26 -12 52 0M56 138q26 -12 52 0M56 156q26 -12 52 0"
        stroke="#C9763B"
        strokeWidth="4"
        fill="none"
      />
      <Arches x={128} y={206} n={3} w={28} h={34} c={C.ink} />
      <rect x="76" y="176" width="12" height="30" fill={C.ink} />
      <Waves y={222} n={3} />
    </>
  ),
}
export const Scene = ({ kind, className = '' }: { kind: SceneKind; className?: string }) => (
  <svg
    className={'scene ' + className}
    viewBox="0 0 400 260"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    {scenes[kind]}
  </svg>
)

const Flower = ({
  x,
  y,
  r,
  a = C.pink,
  b = C.gold,
}: {
  x: number
  y: number
  r: number
  a?: string
  b?: string
}) => (
  <g>
    {Array.from({ length: 8 }, (_, i) => (
      <ellipse
        key={i}
        cx={x}
        cy={y - r * 0.62}
        rx={r * 0.24}
        ry={r * 0.4}
        fill={a}
        transform={`rotate(${i * 45} ${x} ${y})`}
      />
    ))}
    <circle cx={x} cy={y} r={r * 0.3} fill={b} />
  </g>
)
const Wheel = ({ x }: { x: number }) => (
  <g className="wheel" style={{ transformOrigin: `${x}px 252px` }}>
    <circle cx={x} cy="252" r="24" fill="#14163F" />
    <circle cx={x} cy="252" r="16" fill={C.gold} />
    {Array.from({ length: 6 }, (_, i) => (
      <path key={i} d={`M${x} 252l-4 -14h8z`} fill={C.pink} transform={`rotate(${i * 60} ${x} 252)`} />
    ))}
    <circle cx={x} cy="252" r="4" fill={C.white} />
  </g>
)

/** The painted truck on the first screen. */
export const Truck = () => (
  <svg viewBox="0 0 400 290" className="truck" aria-hidden="true">
    <g className="truck-body">
      <rect x="20" y="222" width="350" height="16" fill={C.ink} />
      <rect x="24" y="76" width="222" height="148" fill={C.pink} />
      <path d="M24 76H246V88H24zM24 212H246V224H24z" fill={C.gold} />
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={i} cx={32 + i * 15.9} cy="82" r="3.4" fill={i % 2 ? C.pea : C.white} />
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={i} cx={32 + i * 15.9} cy="218" r="3.4" fill={i % 2 ? C.pea : C.white} />
      ))}
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${32 + i * 70} 96)`}>
          <path
            d="M0 108V36C0 20 12 22 16 14C22 4 27 6 33 0C39 6 44 4 50 14C54 22 66 20 66 36V108Z"
            fill={C.gold}
          />
          <svg x="4" y="6" width="58" height="99" viewBox="0 0 58 99">
            <clipPath id={'p' + i}>
              <path d="M0 99V31C0 18 10 19 13 12C18 3 23 5 29 0C35 5 40 3 45 12C48 19 58 18 58 31V99Z" />
            </clipPath>
            <g clipPath={`url(#p${i})`}>
              <svg
                width="58"
                height="99"
                viewBox={['130 0 152 260', '60 0 152 260', '130 0 152 260'][i]}
                preserveAspectRatio="xMidYMid slice"
              >
                {scenes[(['hunza', 'naran', 'lahore'] as const)[i]]}
              </svg>
            </g>
          </svg>
        </g>
      ))}
      {/* crown over the cab */}
      <path
        d="M246 76H376C388 58 384 36 366 26C350 18 338 30 322 20C304 8 286 22 268 22C254 22 246 34 246 46Z"
        fill={C.pea}
      />
      <path
        d="M246 76H376C388 58 384 36 366 26C350 18 338 30 322 20C304 8 286 22 268 22C254 22 246 34 246 46Z"
        fill="none"
        stroke={C.gold}
        strokeWidth="4"
      />
      <Flower x={276} y={50} r={17} />
      <Flower x={314} y={48} r={21} a={C.white} b={C.orange} />
      <Flower x={352} y={52} r={17} />
      <path d="M246 80H362L372 150V224H246Z" fill={C.orange} />
      <path d="M296 94H350L358 146H296Z" fill={C.sky} />
      <path d="M304 100h16l-14 38h-2z" fill={C.white} opacity=".7" />
      <rect x="254" y="94" width="34" height="52" fill={C.sky} />
      <path d="M254 146V94h34v52z" fill="none" stroke={C.gold} strokeWidth="4" />
      <path d="M296 94H350L358 146H296Z" fill="none" stroke={C.gold} strokeWidth="4" />
      <rect x="246" y="152" width="126" height="8" fill={C.gold} />
      <Flower x={276} y={188} r={19} a={C.white} b={C.pink} />
      <Flower x={316} y={188} r={19} a={C.gold} b={C.pea} />
      <circle cx="360" cy="188" r="9" fill={C.white} stroke={C.gold} strokeWidth="4" />
      {Array.from({ length: 11 }, (_, i) => (
        <g key={i} className="chain">
          <path d={`M${254 + i * 11.6} 224v14`} stroke={C.white} strokeWidth="1.6" />
          <circle cx={254 + i * 11.6} cy="240" r="3" fill={C.gold} />
        </g>
      ))}
      {Array.from({ length: 19 }, (_, i) => (
        <g key={i} className="chain">
          <path d={`M${30 + i * 11.6} 224v14`} stroke={C.white} strokeWidth="1.6" />
          <circle cx={30 + i * 11.6} cy="240" r="3" fill={C.gold} />
        </g>
      ))}
    </g>
    <Wheel x={78} />
    <Wheel x={132} />
    <Wheel x={322} />
  </svg>
)
export const ArchDefs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <clipPath id="arch" clipPathUnits="objectBoundingBox">
      <path d="M0 1V.34C0 .2 .15 .23 .2 .15C.26 .06 .4 .08 .5 0C.6 .08 .74 .06 .8 .15C.85 .23 1 .2 1 .34V1Z" />
    </clipPath>
  </svg>
)
