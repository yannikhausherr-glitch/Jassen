import type { Deck, Suit, Trump } from '../game/types';

interface Props {
  suit: Suit;
  deck: Deck;
  size?: number | string;
  className?: string;
}

/** Farbsymbol als eigenständiges SVG (für Buttons, Anzeigen, Kartenecken) */
export function SuitIcon({ suit, deck, size = 24, className }: Props) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden="true">
      <SuitShape suit={suit} deck={deck} />
    </svg>
  );
}

/** Farbsymbol innerhalb eines anderen SVG, zentriert bei (x, y) */
export function SuitGlyph({
  suit,
  deck,
  x,
  y,
  size,
  flip,
}: {
  suit: Suit;
  deck: Deck;
  x: number;
  y: number;
  size: number;
  flip?: boolean;
}) {
  return (
    <g transform={flip ? `rotate(180 ${x} ${y})` : undefined}>
      <svg x={x - size / 2} y={y - size / 2} width={size} height={size} viewBox="0 0 100 100" overflow="visible">
        <SuitShape suit={suit} deck={deck} />
      </svg>
    </g>
  );
}

export function SuitShape({ suit, deck }: { suit: Suit; deck: Deck }) {
  return deck === 'fr' ? <FrenchSuit suit={suit} /> : <SwissSuit suit={suit} />;
}

export const FR_RED = '#c8102e';
export const FR_BLACK = '#161616';

function FrenchSuit({ suit }: { suit: Suit }) {
  switch (suit) {
    case 0: // Herz
      return <path d="M50 92 C20 68 4 50 8 30 C12 10 38 6 50 28 C62 6 88 10 92 30 C96 50 80 68 50 92 Z" fill={FR_RED} />;
    case 1: // Ecke (Karo)
      return <path d="M50 4 C60 22 74 38 90 50 C74 62 60 78 50 96 C40 78 26 62 10 50 C26 38 40 22 50 4 Z" fill={FR_RED} />;
    case 2: // Schaufel (Pik)
      return (
        <path
          d="M50 4 C38 26 8 40 10 62 C12 80 36 84 46 70 C45 82 40 90 30 96 H70 C60 90 55 82 54 70 C64 84 88 80 90 62 C92 40 62 26 50 4 Z"
          fill={FR_BLACK}
        />
      );
    case 3: // Kreuz
      return (
        <g fill={FR_BLACK}>
          <circle cx="50" cy="27" r="19" />
          <circle cx="26" cy="58" r="19" />
          <circle cx="74" cy="58" r="19" />
          <circle cx="50" cy="52" r="10" />
          <path d="M45 50 Q45 82 30 96 H70 Q55 82 55 50 Z" />
        </g>
      );
  }
}

/* Deutschschweizer Farben im Stil der traditionellen Schaffhauser Karten:
   kräftige Flächenfarben mit dicker schwarzer Kontur */
export const DE = {
  ink: '#111111',
  yellow: '#ffd21f',
  red: '#e3001b',
  green: '#2e9d3a',
  blue: '#1f6fd1',
};

function SwissSuit({ suit }: { suit: Suit }) {
  const { ink, yellow, red, green } = DE;
  switch (suit) {
    case 0: // Rosen: gelbe Blüte mit roter Mitte
      return (
        <g stroke={ink} strokeWidth="3.5" strokeLinejoin="round">
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx="50" cy="24" r="17" fill={yellow} transform={`rotate(${a} 50 50)`} />
          ))}
          <circle cx="50" cy="50" r="20" fill={yellow} stroke="none" />
          <circle cx="50" cy="50" r="15" fill={red} />
          <circle cx="50" cy="50" r="5.5" fill={yellow} strokeWidth="2.5" />
        </g>
      );
    case 1: // Schellen: gelbe Kugel, rotes Band mit Punkten, Ring und Schlitz
      return (
        <g stroke={ink} strokeLinejoin="round">
          <circle cx="50" cy="10" r="6.5" fill="none" stroke={red} strokeWidth="5" />
          <circle cx="50" cy="10" r="6.5" fill="none" strokeWidth="1.2" />
          <circle cx="50" cy="55" r="40" fill={yellow} strokeWidth="3.5" />
          <path d="M11 47 Q50 37 89 47 L89.6 61 Q50 51 10.4 61 Z" fill={red} strokeWidth="2.5" />
          {[22, 36, 50, 64, 78].map((x) => (
            <circle key={x} cx={x} cy={48.5 + ((x - 50) / 40) ** 2 * 5} r="2.6" fill={ink} stroke="none" />
          ))}
          <circle cx="62" cy="76" r="6" fill={ink} stroke="none" />
          <path d="M64 80 L74 92" strokeWidth="5" strokeLinecap="round" />
        </g>
      );
    case 2: // Schilten: Wappenschild
      return (
        <g stroke={ink} strokeLinejoin="round">
          <path d="M14 8 H86 V46 C86 72 70 86 50 95 C30 86 14 72 14 46 Z" fill={yellow} strokeWidth="3.5" />
          <path d="M40 8 H60 V92 C56 93.5 53 94.5 50 95 C47 94.5 44 93.5 40 92 Z" fill={DE.blue} strokeWidth="2.5" />
          <path d="M14 34 H86 V48 H14 Z" fill={red} strokeWidth="2.5" />
          <path d="M14 8 H86 V46 C86 72 70 86 50 95 C30 86 14 72 14 46 Z" fill="none" strokeWidth="3.5" />
        </g>
      );
    case 3: // Eicheln: gelbe Frucht mit grüner, genetzter Kappe
      return (
        <g stroke={ink} strokeLinejoin="round">
          <path d="M50 3 V14" strokeWidth="5" strokeLinecap="round" />
          <path d="M25 46 V66 C25 84 36 95 50 97 C64 95 75 84 75 66 V46 Z" fill={yellow} strokeWidth="3.5" />
          <path d="M20 48 C18 20 82 20 80 48 Z" fill={green} strokeWidth="3.5" />
          <path
            d="M26 30 L44 47 M38 21 L62 47 M54 20 L76 42 M74 30 L56 47 M62 21 L38 47 M46 20 L24 42"
            strokeWidth="1.8"
            fill="none"
          />
          <path d="M34 60 V76" stroke="#fff6b8" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
  }
}

/** Pfeil für Obenabe (von oben nach unten = ↓) bzw. Undenufe (von unten nach oben = ↑) */
function Arrow({ dir, x }: { dir: 'obe' | 'unde'; x: number }) {
  const d = dir === 'obe' ? `M${x} 5.5 V17.5 M${x - 5} 12.5 L${x} 17.5 L${x + 5} 12.5` : `M${x} 18.5 V6.5 M${x - 5} 11.5 L${x} 6.5 L${x + 5} 11.5`;
  return <path d={d} stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />;
}

export function TrumpIcon({ trump, deck, size = 22 }: { trump: Trump; deck: Deck; size?: number }) {
  if (trump === 'obe' || trump === 'unde') {
    return (
      <svg className="ou-icon" viewBox="0 0 24 24" width={size} height={size} aria-label={trump === 'obe' ? 'Obenabe' : 'Undenufe'}>
        <title>{trump === 'obe' ? 'Obenabe' : 'Undenufe'}</title>
        <circle cx="12" cy="12" r="12" fill="#17211c" />
        <Arrow dir={trump} x={12} />
      </svg>
    );
  }
  if (trump === 'slalomObe' || trump === 'slalomUnde') {
    // Slalom: Pfeile in Spielreihenfolge, links = erster Stich
    const [a, b]: ('obe' | 'unde')[] = trump === 'slalomObe' ? ['obe', 'unde'] : ['unde', 'obe'];
    const label = trump === 'slalomObe' ? 'Slalom, beginnt Obenabe' : 'Slalom, beginnt Undenufe';
    return (
      <svg className="ou-icon" viewBox="0 0 40 24" width={(size * 40) / 24} height={size} aria-label={label}>
        <title>{label}</title>
        <rect x="0" y="0" width="40" height="24" rx="12" fill="#17211c" />
        <Arrow dir={a} x={13} />
        <Arrow dir={b} x={27} />
      </svg>
    );
  }
  return <SuitIcon suit={trump} deck={deck} size={size} />;
}

/** Kleines Richtungssymbol für den aktuellen Stich */
export function DirectionIcon({ dir, size = 18 }: { dir: 'obe' | 'unde'; size?: number }) {
  return <TrumpIcon trump={dir} deck="de" size={size} />;
}
