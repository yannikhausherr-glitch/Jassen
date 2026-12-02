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

// ------------------------------------------------------------------ Kartenbild (SVG 100×150)

type Pip = [x: number, y: number];
const L = 30;
const R = 70;
const M = 50;
const col = (ys: number[]): Pip[] => ys.flatMap((y) => [[L, y] as Pip, [R, y] as Pip]);

// Anordnung der Augen wie auf den gedruckten Karten
const PIPS: Record<Deck, Partial<Record<Rank, Pip[]>>> = {
  fr: {
    6: col([34, 75, 116]),
    7: [...col([34, 75, 116]), [M, 54]],
    8: [...col([34, 75, 116]), [M, 54], [M, 96]],
    9: [...col([32, 61, 89, 118]), [M, 75]],
    10: [...col([32, 61, 89, 118]), [M, 46], [M, 104]],
  },
  de: {
    6: col([34, 75, 116]),
    7: [...col([34, 75, 116]), [M, 54]],
    8: col([30, 60, 90, 120]),
    9: [...col([30, 60, 90, 120]), [M, 75]],
  },
};

const ROBE: Record<Deck, string[]> = {
  de: ['#c8102e', '#d18f00', '#2b2b2b', '#3f7d2c'],
  fr: [FR_RED, FR_RED, '#1d3f7a', '#1d3f7a'],
};

const INK = '#1c1710';

function indexColor(deck: Deck, s: Suit) {
  if (deck === 'fr') return s <= 1 ? FR_RED : FR_BLACK;
  return INK;
}

export function CardFace({ card, deck }: { card: Card; deck: Deck }) {
  const { s, r } = card;
  const label = RANK_LABELS[deck][r];
  const color = indexColor(deck, s);
  const pips = PIPS[deck][r];
  const swissFace = deck === 'de' && r >= 11 && r <= 13;

  return (
    <svg className="card-svg" viewBox="0 0 100 150" aria-hidden="true">
      <rect x="0" y="0" width="100" height="150" rx="8" fill={deck === 'de' ? '#ffffff' : '#fffdf6'} />

      {/* Ecken (Deutschschweizer Figuren tragen stattdessen ihren Namen) */}
      {!swissFace && (
        <>
          <Corner label={label} color={color} suit={s} deck={deck} />
          <g transform="rotate(180 50 75)">
            <Corner label={label} color={color} suit={s} deck={deck} />
          </g>
        </>
      )}

      {pips && deck === 'de' && (s === 0 || s === 3) && <Stems pips={pips} />}
      {pips &&
        pips.map(([x, y], i) => (
          <SuitGlyph key={i} suit={s} deck={deck} x={x} y={y} size={deck === 'de' ? 24 : 20} flip={deck === 'fr' && y > 76} />
        ))}

      {r === 10 && deck === 'de' && <Banner suit={s} />}
      {r === 14 && <Ace suit={s} deck={deck} />}
      {swissFace && <SwissFigure rank={r} suit={s} />}
      {r >= 11 && r <= 13 && deck === 'fr' && <Figure rank={r} suit={s} deck={deck} />}
    </svg>
  );
}

function Corner({ label, color, suit, deck }: { label: string; color: string; suit: Suit; deck: Deck }) {
  return (
    <g>
      <text
        x="11"
        y="19"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize={label.length > 1 ? 13 : 16}
        fill={color}
        letterSpacing="-1"
      >
        {label}
      </text>
      {deck === 'fr' && <SuitGlyph suit={suit} deck={deck} x={11} y={29} size={11} />}
    </g>
  );
}

/** Grüne Stiele mit Blättern, die die Rosen bzw. Eicheln einer Spalte verbinden */
function Stems({ pips }: { pips: Pip[] }) {
  const cols = [L, R, M]
    .map((x) => ({ x, ys: pips.filter((p) => p[0] === x).map((p) => p[1]) }))
    .filter((c) => c.ys.length > 1);
  return (
    <g stroke={DE.ink} strokeLinecap="round">
      {cols.map(({ x, ys }) => {
        const top = Math.min(...ys);
        const bottom = Math.max(...ys);
        const d = x < 50 ? -1 : 1;
        return (
          <g key={x}>
            <path d={`M${x} ${top} V${bottom + 15}`} stroke={DE.green} strokeWidth="2.6" />
            {ys.slice(0, -1).map((y, i) => {
              const ym = (y + ys[i + 1]) / 2;
              return (
                <path
                  key={y}
                  d={`M${x} ${ym} q${d * 9} -8 ${d * 14} -2 q${-d * 6} 7 ${-d * 14} 2 Z`}
                  fill={DE.green}
                  strokeWidth="1.2"
                />
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

function Banner({ suit }: { suit: Suit }) {
  const { ink, yellow, red, blue } = DE;
  return (
    <g stroke={ink} strokeLinejoin="round">
      <path d="M24 26 V136" strokeWidth="4" strokeLinecap="round" />
      <circle cx="24" cy="23" r="4.5" fill={yellow} strokeWidth="2" />
      <path d="M26 30 C44 20 60 40 84 28 L84 102 C62 114 44 94 26 104 Z" fill="#fff" strokeWidth="2.5" />
      <path d="M26 30 C44 20 60 40 84 28 L84 38 C60 50 44 30 26 40 Z" fill={red} strokeWidth="2" />
      <path d="M26 94 C44 84 62 104 84 92 L84 102 C62 114 44 94 26 104 Z" fill={blue} strokeWidth="2" />
      <SuitGlyph suit={suit} deck="de" x={55} y={66} size={34} />
    </g>
  );
}

function Ace({ suit, deck }: { suit: Suit; deck: Deck }) {
  if (deck === 'fr') return <SuitGlyph suit={suit} deck="fr" x={50} y={75} size={46} />;
  const { ink, yellow, blue, red } = DE;
  const names = ['ROSEN', 'SCHELLEN', 'SCHILTEN', 'EICHELN'];
  return (
    <g>
      <SuitGlyph suit={suit} deck="de" x={50} y={37} size={42} />
      <SuitGlyph suit={suit} deck="de" x={50} y={113} size={42} />
      {/* Band in der Mitte */}
      <g stroke={ink} strokeLinejoin="round">
        <path d="M3 64 L16 60 H84 L97 64 L91 75 L97 86 L84 90 H16 L3 86 L9 75 Z" fill={blue} strokeWidth="2.5" />
        <path d="M14 63 H86 V87 H14 Z" fill={yellow} strokeWidth="2" />
        <path d="M14 63 Q8 57 3 64 M86 63 Q92 57 97 64 M14 87 Q8 93 3 86 M86 87 Q92 93 97 86" fill="none" stroke={red} strokeWidth="2" />
        <rect x="19" y="68" width="62" height="14" rx="7" fill="#fff" strokeWidth="1.8" />
      </g>
      <text
        x="50"
        y="78.3"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize={names[suit].length > 6 ? 8 : 9.5}
        letterSpacing="0.6"
        fill={ink}
      >
        {names[suit]}
      </text>
    </g>
  );
}

/** Deutschschweizer Hoffiguren: ganze Figur, Name oben; Under hält die Farbe unten, Ober oben */
function SwissFigure({ rank, suit }: { rank: Rank; suit: Suit }) {
  const { ink, yellow, red, green, blue } = DE;
  const skin = '#ffd9b0';
  const tunic = [red, blue, red, green][suit];
  const hose = [blue, red, yellow, red][suit];
  const label = rank === 11 ? 'UNDER' : rank === 12 ? 'OBER' : 'KÖNIG';
  const king = rank === 13;
  const ober = rank === 12;
  const glyph = rank === 11 ? { x: 24, y: 114 } : rank === 12 ? { x: 24, y: 42 } : { x: 23, y: 90 };
  const arm = rank === 11 ? 'M38 70 Q30 90 27 102' : rank === 12 ? 'M38 68 Q28 62 26 54' : 'M38 70 Q28 78 28 84';

  return (
    <g stroke={ink} strokeLinejoin="round" strokeLinecap="round">
      <text x="9" y="17" fontFamily="Georgia, 'Times New Roman', serif" fontWeight="700" fontSize="12" letterSpacing="0.6" fill={ink} stroke="none">
        {label}
      </text>

      {/* Mantel des Königs */}
      {king && <path d="M37 60 Q20 100 26 140 H74 Q80 100 63 60 Z" fill={blue} strokeWidth="2" />}

      {/* Beine & Schuhe */}
      <path d="M43 104 V131 M57 104 V131" stroke={hose} strokeWidth="9" />
      <path d="M38.5 104 V131 M47.5 104 V131 M52.5 104 V131 M61.5 104 V131" strokeWidth="1.2" fill="none" />
      <path d="M36 138 Q37 131 43 131 Q48 131 48 138 Z M52 138 Q52 131 57 131 Q63 131 64 138 Z" fill={ink} strokeWidth="1" />

      {/* Rock */}
      <path d="M36 62 Q50 56 64 62 L68 106 Q50 112 32 106 Z" fill={tunic} strokeWidth="2.2" />
      <path d="M44 62 L50 78 L56 62" fill={yellow} strokeWidth="1.5" />
      <rect x="34" y="86" width="32" height="5" fill={yellow} strokeWidth="1.5" />
      {[80, 96, 102].map((y) => (
        <circle key={y} cx="50" cy={y} r="1.4" fill={yellow} strokeWidth="0.8" />
      ))}
      {king && <path d="M32 106 Q50 112 68 106" stroke="#fff" strokeWidth="4" strokeDasharray="2 3" fill="none" />}

      {/* Arme */}
      <path d={arm} stroke={tunic} strokeWidth="8" fill="none" />
      <path d={arm} strokeWidth="1.2" fill="none" />
      <path d="M62 70 Q72 82 66 96" stroke={tunic} strokeWidth="8" fill="none" />
      <path d="M62 70 Q72 82 66 96" strokeWidth="1.2" fill="none" />
      <circle cx="66" cy="98" r="3.2" fill={skin} strokeWidth="1.2" />

      {/* Kopf */}
      <circle cx="50" cy="46" r="10" fill={skin} strokeWidth="2" />
      <circle cx="46.5" cy="45" r="1.2" fill={ink} stroke="none" />
      <circle cx="53.5" cy="45" r="1.2" fill={ink} stroke="none" />
      <path d="M50 47 V50" strokeWidth="1" />
      {king ? (
        <path d="M41 49 Q42 62 50 64 Q58 62 59 49 Q55 54 50 54 Q45 54 41 49 Z" fill="#8b5a2b" strokeWidth="1.2" />
      ) : (
        <path d="M45.5 51 Q50 54.5 54.5 51" fill="none" strokeWidth="1.4" />
      )}

      {/* Kopfbedeckung */}
      {rank === 11 && (
        <g>
          <path d="M39 40 Q42 24 58 28 Q64 30 67 38 Q52 32 39 40 Z" fill={red} strokeWidth="1.8" />
          <circle cx="67" cy="38" r="3" fill={yellow} strokeWidth="1.2" />
        </g>
      )}
      {ober && (
        <g>
          <ellipse cx="50" cy="37" rx="17" ry="4" fill={ink} strokeWidth="1" />
          <path d="M42 37 Q42 25 50 24 Q58 25 58 37 Z" fill={tunic} strokeWidth="1.8" />
          <path d="M57 28 Q68 16 80 20 Q70 22 60 32" fill="#fff" strokeWidth="1.4" />
        </g>
      )}
      {king && <path d="M39 39 L39 26 L44.5 32 L50 23 L55.5 32 L61 26 L61 39 Z" fill={yellow} strokeWidth="1.8" />}

      {/* Farbzeichen in der Hand */}
      <SuitGlyph suit={suit} deck="de" x={glyph.x} y={glyph.y} size={26} />
    </g>
  );
}

/** Stilisierte Hoffigur: Under/Bube (11), Ober/Dame (12), König (13) */
function Figure({ rank, suit, deck }: { rank: Rank; suit: Suit; deck: Deck }) {
  const robe = ROBE[deck][suit];
  const skin = '#f3cfa4';
  const gold = '#f2b705';
  const queen = deck === 'fr' && rank === 12;
  const king = rank === 13;

  // Position des Farbzeichens: Under unten, Ober oben (wie auf Deutschschweizer Karten)
  const glyph =
    deck === 'de'
      ? rank === 11
        ? { x: 70, y: 106, size: 24 }
        : rank === 12
          ? { x: 72, y: 38, size: 24 }
          : { x: 50, y: 88, size: 18 }
      : { x: 28, y: 36, size: 14 };

  return (
    <g>
      <rect x="18" y="24" width="64" height="104" rx="4" fill="#fbf3dc" stroke="#d8ccb0" strokeWidth="1.2" />
      {/* Beine */}
      {!queen && (
        <>
          <rect x="41" y="112" width="7" height="14" fill="#3b2a1a" />
          <rect x="52" y="112" width="7" height="14" fill="#3b2a1a" />
        </>
      )}
      {/* Gewand */}
      <path
        d={queen ? 'M36 70 Q50 64 64 70 L76 126 Q50 130 24 126 Z' : 'M35 70 Q50 64 65 70 L71 114 Q50 119 29 114 Z'}
        fill={robe}
        stroke={INK}
        strokeWidth="1.4"
      />
      <path d="M44 70 L50 86 L56 70" fill="#fbf3dc" stroke={INK} strokeWidth="1" />
      <rect x="32" y="93" width="36" height="4" fill={gold} stroke={INK} strokeWidth="0.8" />
      {king && <path d="M29 114 Q50 119 71 114" stroke="#fff" strokeWidth="3" fill="none" strokeDasharray="2 2" />}
      {/* Arme */}
      <path d="M36 73 Q26 86 33 100" stroke={robe} strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M36 73 Q26 86 33 100" stroke={INK} strokeWidth="1" fill="none" />
      <path
        d={deck === 'de' && rank === 12 ? 'M64 73 Q72 60 70 48' : deck === 'de' && rank === 11 ? 'M64 73 Q72 86 68 98' : 'M64 73 Q74 86 67 100'}
        stroke={robe}
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
      {/* Kopf */}
      {queen && <path d="M38 58 Q36 44 50 42 Q64 44 62 58 L64 76 Q50 70 36 76 Z" fill="#6b3a1a" />}
      <circle cx="50" cy="57" r="9.5" fill={skin} stroke={INK} strokeWidth="1.2" />
      <circle cx="46.5" cy="56" r="1.1" fill={INK} />
      <circle cx="53.5" cy="56" r="1.1" fill={INK} />
      <path d="M47 61 Q50 63 53 61" stroke={INK} strokeWidth="0.9" fill="none" />
      {king && <path d="M41 60 Q42 72 50 74 Q58 72 59 60 Q55 64 50 64 Q45 64 41 60 Z" fill="#8b5a2b" stroke={INK} strokeWidth="0.8" />}
      {rank === 11 && !queen && <path d="M40 52 Q41 41 50 40 Q59 41 60 52 Q50 48 40 52 Z" fill={robe} stroke={INK} strokeWidth="1" />}
      {rank === 12 && !queen && (
        <g>
          <ellipse cx="50" cy="49" rx="15" ry="3.2" fill={robe} stroke={INK} strokeWidth="1" />
          <path d="M42 49 Q43 38 50 37 Q57 38 58 49 Z" fill={robe} stroke={INK} strokeWidth="1" />
          <path d="M56 40 Q66 30 74 34" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
      )}
      {(king || queen) && (
        <path
          d={queen ? 'M42 48 L44 42 L47 45 L50 40 L53 45 L56 42 L58 48 Z' : 'M39 50 L39 39 L44.5 44 L50 35 L55.5 44 L61 39 L61 50 Z'}
          fill={gold}
          stroke={INK}
          strokeWidth="1"
        />
      )}
      {/* Farbzeichen */}
      <SuitGlyph suit={suit} deck={deck} x={glyph.x} y={glyph.y} size={glyph.size} />
    </g>
  );
}
