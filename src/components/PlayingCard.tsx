import type { Card, Deck, Rank, Suit } from '../game/types';
import { cardName, RANK_LABELS } from '../game/rules';
import { DE, FR_BLACK, FR_RED, SuitGlyph } from './SuitIcon';

interface Props {
  card: Card;
  deck: Deck;
  playable?: boolean;
  disabled?: boolean;
  highlight?: boolean;
  trump?: boolean;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

export function PlayingCard({ card, deck, playable, disabled, highlight, trump, onClick, className = '', style }: Props) {
  const classes = [
    'card',
    `deck-${deck}`,
    playable ? 'playable' : '',
    disabled ? 'disabled' : '',
    highlight ? 'highlight' : '',
    trump ? 'is-trump' : '',
    className,
  ].join(' ');
  const face = <CardFace card={card} deck={deck} />;

  if (onClick) {
    return (
      <button type="button" className={classes} onClick={onClick} disabled={disabled} style={style} aria-label={cardName(card, deck)}>
        {face}
      </button>
    );
  }
  return (
    <div className={classes} style={style} aria-label={cardName(card, deck)} role="img">
      {face}
    </div>
  );
}

export function CardBack({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={`card back ${className}`} style={style} aria-hidden="true" />;
}

// ------------------------------------------------------------------ Kartenbild (SVG 100×150, doppelköpfig)

type Pip = [x: number, y: number];
const SERIF = "Georgia, 'Times New Roman', serif";
const INK = DE.ink;
const SKIN = '#ffd9b0';

/** Augen: untere Hälfte steht auf dem Kopf (doppelköpfige Karten) */
const PIPS: Record<Deck, Partial<Record<Rank, Pip[]>>> = {
  de: {
    6: [[28, 34], [72, 34], [28, 75], [72, 75], [28, 116], [72, 116]],
    7: [[28, 34], [72, 34], [28, 75], [72, 75], [28, 116], [72, 116], [50, 75]],
    8: [[28, 30], [72, 30], [28, 60], [72, 60], [28, 90], [72, 90], [28, 120], [72, 120]],
    9: [[25, 34], [50, 34], [75, 34], [25, 75], [50, 75], [75, 75], [25, 116], [50, 116], [75, 116]],
  },
  fr: {
    6: [[30, 34], [70, 34], [30, 75], [70, 75], [30, 116], [70, 116]],
    7: [[30, 34], [70, 34], [30, 75], [70, 75], [30, 116], [70, 116], [50, 54]],
    8: [[30, 34], [70, 34], [30, 75], [70, 75], [30, 116], [70, 116], [50, 54], [50, 96]],
    9: [[30, 32], [70, 32], [30, 61], [70, 61], [30, 89], [70, 89], [30, 118], [70, 118], [50, 75]],
    10: [[30, 32], [70, 32], [30, 61], [70, 61], [30, 89], [70, 89], [30, 118], [70, 118], [50, 46], [50, 104]],
  },
};

/** Mittel-Ornamente (Ranken) der Deutschschweizer Zahlkarten: [von, bis] */
const ORNAMENTS: Partial<Record<Rank, [number, number][]>> = {
  6: [[26, 124]],
  7: [[26, 60], [90, 124]],
  8: [[24, 126]],
};

function indexColor(deck: Deck, s: Suit) {
  if (deck === 'fr') return s <= 1 ? FR_RED : FR_BLACK;
  return INK;
}

export function CardFace({ card, deck }: { card: Card; deck: Deck }) {
  const { s, r } = card;
  const label = RANK_LABELS[deck][r];
  const color = indexColor(deck, s);
  const pips = PIPS[deck][r];
  const isFace = r >= 11 && r <= 13;
  const swiss = deck === 'de';

  return (
    <svg className="card-svg" viewBox="0 0 100 150" aria-hidden="true">
      <rect x="0" y="0" width="100" height="150" rx="8" fill="#ffffff" />

      {swiss && ORNAMENTS[r]?.map(([a, b]) => <Ornament key={a} y1={a} y2={b} />)}

      {pips?.map(([x, y], i) => (
        <SuitGlyph key={i} suit={s} deck={deck} x={x} y={y} size={swiss ? 22 : 20} flip={y > 76} />
      ))}

      {swiss && r === 10 && <Banner suit={s} />}
      {swiss && r === 14 && <SwissAce suit={s} />}
      {swiss && isFace && <SwissCourt rank={r} suit={s} />}

      {!swiss && r === 14 && <FrenchAce suit={s} />}
      {!swiss && isFace && <FrenchCourt rank={r} suit={s} />}

      {/* Indizes in allen vier Ecken (Ass und Deutschschweizer Figuren ohne) */}
      {r !== 14 && !(swiss && isFace) && (
        <>
          <Index label={label} color={color} suit={s} deck={deck} />
          <g transform="rotate(180 50 75)">
            <Index label={label} color={color} suit={s} deck={deck} />
          </g>
        </>
      )}
    </svg>
  );
}

function Index({ label, color, suit, deck }: { label: string; color: string; suit: Suit; deck: Deck }) {
  const size = label.length > 1 ? 10.5 : 13;
  return (
    <g>
      {[9, 91].map((x) => (
        <g key={x}>
          <text x={x} y="15" textAnchor="middle" fontFamily={SERIF} fontWeight="700" fontSize={size} fill={color} letterSpacing="-0.8">
            {label}
          </text>
          {deck === 'fr' && <SuitGlyph suit={suit} deck="fr" x={x} y={23} size={8} />}
        </g>
      ))}
    </g>
  );
}

/** Rankenornament mit Blättern und Blüten */
function Ornament({ y1, y2 }: { y1: number; y2: number }) {
  const { green, red, yellow } = DE;
  const mid = (y1 + y2) / 2;
  const h = y2 - y1;
  const leaves = [0.2, 0.4, 0.6, 0.8].map((t) => y1 + h * t);
  return (
    <g stroke={INK} strokeLinejoin="round">
      <path d={`M50 ${y1} C56 ${y1 + h * 0.25} 44 ${y1 + h * 0.4} 50 ${mid} S44 ${y2 - h * 0.25} 50 ${y2}`} stroke={green} strokeWidth="2.2" fill="none" />
      {leaves.map((y, i) => {
        const d = i % 2 ? 1 : -1;
        return <path key={y} d={`M50 ${y} q${d * 7} -6 ${d * 11} -1 q${-d * 5} 6 ${-d * 11} 1 Z`} fill={green} strokeWidth="0.9" />;
      })}
      {[y1 + 2, mid, y2 - 2].map((y) => (
        <g key={y}>
          {[0, 90, 180, 270].map((a) => (
            <circle key={a} cx="50" cy={y - 3} r="2.2" fill={red} strokeWidth="0.7" transform={`rotate(${a} 50 ${y})`} />
          ))}
          <circle cx="50" cy={y} r="1.8" fill={yellow} strokeWidth="0.7" />
        </g>
      ))}
    </g>
  );
}

function Banner({ suit }: { suit: Suit }) {
  const { yellow, red, blue } = DE;
  // Schräge Fahnenstange von unten links nach oben rechts, Fahne weht nach links
  return (
    <g stroke={INK} strokeLinejoin="round">
      <path d="M79 22 L26 136" stroke="#8a5a12" strokeWidth="4" strokeLinecap="round" />
      <path d="M79 22 L26 136" strokeWidth="0.8" fill="none" />
      <circle cx="80" cy="20" r="4.5" fill={yellow} strokeWidth="1.5" />
      <path d="M78 27 C60 16 36 44 14 32 L16 102 C32 112 44 86 49 88 Z" fill="#fff" strokeWidth="2" />
      <path d="M78 27 C60 16 36 44 14 32 L14.3 42 C36 54 58 28 74 36 Z" fill={red} strokeWidth="1.5" />
      <path d="M16 92 C32 102 44 78 53 79 L49 88 C44 86 32 112 16 102 Z" fill={blue} strokeWidth="1.5" />
      <SuitGlyph suit={suit} deck="de" x={38} y={62} size={28} />
      {/* Index 10 */}
      <text x="9" y="15" textAnchor="middle" fontFamily={SERIF} fontWeight="700" fontSize="10.5" fill={INK} stroke="none">
        10
      </text>
      <text x="91" y="15" textAnchor="middle" fontFamily={SERIF} fontWeight="700" fontSize="10.5" fill={INK} stroke="none" transform="rotate(180 91 75)">
        10
      </text>
    </g>
  );
}

/** Deutschschweizer Ass: zwei grosse Zeichen, verbunden durch ein geschwungenes Band */
function SwissAce({ suit }: { suit: Suit }) {
  const { blue, red } = DE;
  const ribbon = 'M70 22 C96 40 22 56 50 75 S4 110 30 128';
  return (
    <g>
      <path d={ribbon} stroke={INK} strokeWidth="11" fill="none" strokeLinecap="round" />
      <path d={ribbon} stroke={blue} strokeWidth="8.5" fill="none" strokeLinecap="round" />
      <path d={ribbon} stroke={red} strokeWidth="2.5" fill="none" strokeDasharray="5 4" />
      <SuitGlyph suit={suit} deck="de" x={34} y={38} size={42} />
      <SuitGlyph suit={suit} deck="de" x={66} y={112} size={42} flip />
    </g>
  );
}

function FrenchAce({ suit }: { suit: Suit }) {
  return (
    <g>
      <SuitGlyph suit={suit} deck="fr" x={50} y={75} size={40} />
      {[
        [9, 11],
        [91, 11],
      ].map(([x, y]) => (
        <g key={x}>
          <SuitGlyph suit={suit} deck="fr" x={x} y={y} size={9} />
          <SuitGlyph suit={suit} deck="fr" x={100 - x} y={150 - y} size={9} flip />
        </g>
      ))}
    </g>
  );
}

// ------------------------------------------------------------------ Figuren (Halbfigur oben, gespiegelt unten)

type FigureKind = 'under' | 'ober' | 'koenig' | 'bauer' | 'dame';

interface FigureColors {
  coat: string;
  trim: string;
  hat: string;
}

/** Obere Hälfte einer Hoffigur (Kopf bis Gürtel), Bereich y 18–75 */
function HalfFigure({ kind, colors, holdAt }: { kind: FigureKind; colors: FigureColors; holdAt?: Pip }) {
  const { yellow } = DE;
  const king = kind === 'koenig';
  const queen = kind === 'dame';
  const { coat, trim, hat } = colors;
  // Arm zum Farbzeichen (falls die Figur es hält), sonst angewinkelt
  const leftArm = holdAt ? `M36 56 Q${holdAt[0] + 2} ${Math.max(holdAt[1] + 14, 56)} ${holdAt[0] + 3} ${holdAt[1] + 6}` : 'M36 56 Q28 64 33 72';

  return (
    <g stroke={INK} strokeLinejoin="round" strokeLinecap="round">
      {/* Mantel / Haare hinter dem Körper */}
      {king && <path d="M28 75 L32 50 Q50 42 68 50 L72 75 Z" fill={hat} strokeWidth="1.6" />}
      {queen && <path d="M38 40 Q36 24 50 22 Q64 24 62 40 L66 62 Q50 56 34 62 Z" fill="#7a3d12" strokeWidth="1.4" />}

      {/* Oberkörper */}
      <path d="M33 75 L35 52 Q50 45 65 52 L67 75 Z" fill={coat} strokeWidth="1.8" />
      <path d="M44 52 L50 63 L56 52" fill={trim} strokeWidth="1.3" />
      <path d="M50 63 V75" strokeWidth="1" />
      {[67, 72].map((y) => (
        <circle key={y} cx="50" cy={y} r="1.2" fill={yellow} strokeWidth="0.6" />
      ))}
      <path d="M35 60 Q50 64 65 60" stroke={trim} strokeWidth="2.5" fill="none" />

      {/* Arme */}
      <path d={leftArm} stroke={coat} strokeWidth="7" fill="none" />
      <path d={leftArm} strokeWidth="1" fill="none" />
      <path d="M64 56 Q72 64 67 72" stroke={coat} strokeWidth="7" fill="none" />
      <path d="M64 56 Q72 64 67 72" strokeWidth="1" fill="none" />
      {king && (
        <g>
          <path d="M70 72 L74 30" stroke={yellow} strokeWidth="3" />
          <path d="M70 72 L74 30" strokeWidth="0.6" fill="none" />
          <circle cx="74" cy="28" r="3" fill={yellow} strokeWidth="1" />
        </g>
      )}

      {/* Kopf */}
      <circle cx="50" cy="37" r="9" fill={SKIN} strokeWidth="1.6" />
      <circle cx="46.8" cy="36" r="1.1" fill={INK} stroke="none" />
      <circle cx="53.2" cy="36" r="1.1" fill={INK} stroke="none" />
      <path d="M50 37.5 V40" strokeWidth="0.9" />
      {king || kind === 'ober' ? (
        <path d="M41.5 40 Q42 51 50 53 Q58 51 58.5 40 Q55 44.5 50 44.5 Q45 44.5 41.5 40 Z" fill="#8b5a2b" strokeWidth="1" />
      ) : (
        <path d="M46 41.5 Q50 44 54 41.5" fill="none" strokeWidth="1.1" />
      )}

      {/* Kopfbedeckung */}
      {kind === 'under' && (
        <g>
          <path d="M40 32 Q42 18 56 20 Q63 22 67 30 Q53 25 40 32 Z" fill={hat} strokeWidth="1.5" />
          <circle cx="67" cy="30" r="2.6" fill={yellow} strokeWidth="1" />
        </g>
      )}
      {kind === 'bauer' && <path d="M41 32 Q41 22 50 21 Q59 22 59 32 Z" fill={hat} strokeWidth="1.5" />}
      {kind === 'ober' && (
        <g>
          <ellipse cx="50" cy="29" rx="15" ry="3.4" fill={hat} strokeWidth="1" />
          <path d="M43 29 Q43 19 50 18 Q57 19 57 29 Z" fill={hat} strokeWidth="1.5" />
          <path d="M56 22 Q66 12 76 15 Q68 17 59 26" fill="#fff" strokeWidth="1.2" />
        </g>
      )}
      {(king || queen) && (
        <path
          d={queen ? 'M42 29 L43.5 22 L47 26 L50 20 L53 26 L56.5 22 L58 29 Z' : 'M40 30 L40 19 L45 24 L50 16 L55 24 L60 19 L60 30 Z'}
          fill={yellow}
          strokeWidth="1.4"
        />
      )}
    </g>
  );
}

/** Deutschschweizer Hoffiguren: Name oben links, doppelköpfig, Farbzeichen je nach Rang */
function SwissCourt({ rank, suit }: { rank: Rank; suit: Suit }) {
  const { red, blue, green, yellow } = DE;
  const kind: FigureKind = rank === 11 ? 'under' : rank === 12 ? 'ober' : 'koenig';
  const label = rank === 11 ? 'UNDER' : rank === 12 ? 'OBER' : 'KÖNIG';
  const coats = [red, blue, red, green];
  const colors: FigureColors = { coat: coats[suit], trim: yellow, hat: kind === 'koenig' ? blue : red };
  // König: Zeichen oben rechts; Ober: hochgehalten links; Under: tief links
  const pip: Pip = rank === 13 ? [80, 30] : rank === 12 ? [22, 36] : [22, 66];
  const holds = rank !== 13;

  const half = (
    <g>
      <HalfFigure kind={kind} colors={colors} holdAt={holds ? pip : undefined} />
      <SuitGlyph suit={suit} deck="de" x={pip[0]} y={pip[1]} size={rank === 13 ? 16 : 20} />
      <text x="7" y="13" fontFamily={SERIF} fontWeight="700" fontSize="9" letterSpacing="0.4" fill={INK}>
        {label}
      </text>
    </g>
  );

  return (
    <g>
      {half}
      <g transform="rotate(180 50 75)">{half}</g>
      <path d="M14 75 H86" stroke={INK} strokeWidth="1" />
    </g>
  );
}

/** Französische Hoffiguren im Rahmen, doppelköpfig */
function FrenchCourt({ rank, suit }: { rank: Rank; suit: Suit }) {
  const red = suit <= 1;
  const kind: FigureKind = rank === 11 ? 'bauer' : rank === 12 ? 'dame' : 'koenig';
  const colors: FigureColors = red
    ? { coat: FR_RED, trim: DE.yellow, hat: '#1d3f7a' }
    : { coat: '#1d3f7a', trim: DE.yellow, hat: FR_RED };

  const half = (
    <g>
      <HalfFigure kind={kind} colors={colors} />
      <SuitGlyph suit={suit} deck="fr" x={26} y={28} size={11} />
    </g>
  );
  return (
    <g>
      <rect x="17" y="16" width="66" height="118" fill="#fbf3dc" stroke={INK} strokeWidth="1" />
      <svg x="17" y="16" width="66" height="118" viewBox="17 16 66 118">
        {half}
        <g transform="rotate(180 50 75)">{half}</g>
      </svg>
      <path d="M17 75 H83" stroke={INK} strokeWidth="0.8" />
    </g>
  );
}
