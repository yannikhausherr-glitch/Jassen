import type { Card, Deck, GameMode, Meld, Multipliers, PlayedCard, Rank, Suit, TrickTrump, Trump } from './types';

export const SUITS: Suit[] = [0, 1, 2, 3];
export const RANKS: Rank[] = [6, 7, 8, 9, 10, 11, 12, 13, 14];

export const SUIT_NAMES: Record<Deck, string[]> = {
  de: ['Rosen', 'Schellen', 'Schilten', 'Eicheln'],
  fr: ['Herz', 'Ecke', 'Schaufel', 'Kreuz'],
};

export const RANK_LABELS: Record<Deck, Record<Rank, string>> = {
  de: { 6: '6', 7: '7', 8: '8', 9: '9', 10: '10', 11: 'U', 12: 'O', 13: 'K', 14: 'A' },
  fr: { 6: '6', 7: '7', 8: '8', 9: '9', 10: '10', 11: 'B', 12: 'D', 13: 'K', 14: 'A' },
};

export const RANK_NAMES: Record<Deck, Record<Rank, string>> = {
  de: { 6: 'Sechs', 7: 'Sieben', 8: 'Acht', 9: 'Nüün', 10: 'Banner', 11: 'Under', 12: 'Ober', 13: 'König', 14: 'Ass' },
  fr: { 6: 'Sechs', 7: 'Sieben', 8: 'Acht', 9: 'Nüün', 10: 'Zehn', 11: 'Bauer', 12: 'Dame', 13: 'König', 14: 'Ass' },
};

export function trumpName(t: Trump, deck: Deck): string {
  if (t === 'obe') return 'Obenabe';
  if (t === 'unde') return 'Undenufe';
  if (t === 'slalomObe') return 'Slalom Obenabe';
  if (t === 'slalomUnde') return 'Slalom Undenufe';
  return SUIT_NAMES[deck][t];
}

export const isSlalom = (t: Trump | null) => t === 'slalomObe' || t === 'slalomUnde';

/** Slalom: Stiche wechseln zwischen Obenabe und Undenufe (Stich 0 = Startrichtung) */
export function trickTrump(t: Trump, trickIndex: number): TrickTrump {
  if (t === 'slalomObe') return trickIndex % 2 === 0 ? 'obe' : 'unde';
  if (t === 'slalomUnde') return trickIndex % 2 === 0 ? 'unde' : 'obe';
  return t;
}

export function cardName(c: Card, deck: Deck): string {
  return `${SUIT_NAMES[deck][c.s]} ${RANK_NAMES[deck][c.r]}`;
}

/** Multiplikator für eine Runde */
export function multiplier(t: Trump, deck: Deck, mode: Multipliers): number {
  if (mode === 'simple') return 1;
  if (t === 'slalomObe' || t === 'slalomUnde') return 4;
  if (t === 'obe' || t === 'unde') return 3;
  // Klassisch: DE Rosen/Eicheln ×1, Schellen/Schilten ×2 — FR Herz/Ecke ×1, Schaufel/Kreuz ×2
  const table = deck === 'de' ? [1, 2, 2, 1] : [1, 1, 2, 2];
  return table[t];
}

export const sameCard = (a: Card, b: Card) => a.s === b.s && a.r === b.r;

export function newDeck(): Card[] {
  const cards: Card[] = [];
  for (const s of SUITS) for (const r of RANKS) cards.push({ s, r });
  return cards;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  const rnd = (n: number) => {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] % n;
    }
    return Math.floor(Math.random() * n);
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const isSuitTrump = (t: Trump | TrickTrump | null): t is Suit => typeof t === 'number';

// Trumpf-Reihenfolge: 6 < 7 < 8 < 10 < O < K < A < Nell(9) < Buur(U)
const TRUMP_ORDER: Rank[] = [6, 7, 8, 10, 12, 13, 14, 9, 11];
const trumpStrength = (r: Rank) => TRUMP_ORDER.indexOf(r);

/** Stärke einer Karte im aktuellen Stich (höher = besser). 0 = kann nicht stechen. */
export function cardStrength(c: Card, lead: Suit, trump: TrickTrump): number {
  if (isSuitTrump(trump) && c.s === trump) return 100 + trumpStrength(c.r);
  if (c.s !== lead) return 0;
  return trump === 'unde' ? 20 - c.r : c.r;
}

export function trickWinner(trick: PlayedCard[], trump: TrickTrump): number {
  const lead = trick[0].card.s;
  let best = trick[0];
  for (const p of trick.slice(1)) {
    if (cardStrength(p.card, lead, trump) > cardStrength(best.card, lead, trump)) best = p;
  }
  return best.seat;
}

export function cardPoints(c: Card, trump: TrickTrump): number {
  if (isSuitTrump(trump) && c.s === trump) {
    return ({ 11: 20, 9: 14, 14: 11, 13: 4, 12: 3, 10: 10 } as Record<number, number>)[c.r] ?? 0;
  }
  if (trump === 'obe') return ({ 14: 11, 13: 4, 12: 3, 11: 2, 10: 10, 8: 8 } as Record<number, number>)[c.r] ?? 0;
  if (trump === 'unde') return ({ 6: 11, 13: 4, 12: 3, 11: 2, 10: 10, 8: 8 } as Record<number, number>)[c.r] ?? 0;
  return ({ 14: 11, 13: 4, 12: 3, 11: 2, 10: 10 } as Record<number, number>)[c.r] ?? 0;
}

/** Welche Karten aus der Hand dürfen gespielt werden? */
export function legalCards(hand: Card[], trick: PlayedCard[], trump: TrickTrump): Card[] {
  if (trick.length === 0) return hand;
  const lead = trick[0].card.s;
  const follow = hand.filter((c) => c.s === lead);

  if (!isSuitTrump(trump)) {
    return follow.length ? follow : hand;
  }

  // Trumpf ausgespielt: Trumpf angeben, ausser man hat nur noch den Buur
  if (lead === trump) {
    const withoutBuur = follow.filter((c) => c.r !== 11);
    return withoutBuur.length ? follow : hand;
  }

  // Nicht-Trumpf ausgespielt: angeben oder stechen, aber nicht untertrumpfen
  const trumpsInTrick = trick.filter((p) => p.card.s === trump).map((p) => trumpStrength(p.card.r));
  const highestTrump = trumpsInTrick.length ? Math.max(...trumpsInTrick) : -1;
  const onlyTrumps = hand.every((c) => c.s === trump);
  const trumpOk = (c: Card) => onlyTrumps || trumpStrength(c.r) > highestTrump;

  const candidates = follow.length ? [...follow, ...hand.filter((c) => c.s === trump)] : hand;
  const allowed = candidates.filter((c) => c.s !== trump || trumpOk(c));
  return allowed.length ? allowed : candidates;
}

// ---------------------------------------------------------------- Weis

const SEQ_POINTS: Record<number, number> = { 3: 20, 4: 50, 5: 100, 6: 150, 7: 200, 8: 250, 9: 300 };

export function findMelds(hand: Card[]): Meld[] {
  const melds: Meld[] = [];
  for (const s of SUITS) {
    const ranks = hand.filter((c) => c.s === s).map((c) => c.r).sort((a, b) => a - b);
    let start = 0;
    for (let i = 1; i <= ranks.length; i++) {
      if (i === ranks.length || ranks[i] !== ranks[i - 1] + 1) {
        const len = i - start;
        if (len >= 3) {
          melds.push({ kind: 'seq', suit: s, low: ranks[start], high: ranks[i - 1], len, points: SEQ_POINTS[len] });
        }
        start = i;
      }
    }
  }
  for (const r of [11, 9, 14, 13, 12, 10] as Rank[]) {
    if (hand.filter((c) => c.r === r).length === 4) {
      melds.push({ kind: 'four', high: r, low: r, len: 4, points: r === 11 ? 200 : r === 9 ? 150 : 100 });
    }
  }
  return melds;
}

/** Vergleich zweier Weise: >0 wenn a besser */
export function compareMelds(a: Meld, b: Meld, trump: TrickTrump): number {
  if (a.points !== b.points) return a.points - b.points;
  if (a.len !== b.len) return a.len - b.len;
  if (a.kind !== b.kind) return a.kind === 'four' ? 1 : -1;
  // Bei Undenufe gewinnt die tiefere Folge
  const ha = trump === 'unde' ? 20 - a.low : a.high;
  const hb = trump === 'unde' ? 20 - b.low : b.high;
  if (ha !== hb) return ha - hb;
  const ta = isSuitTrump(trump) && a.suit === trump ? 1 : 0;
  const tb = isSuitTrump(trump) && b.suit === trump ? 1 : 0;
  return ta - tb;
}

const BLATT: Record<number, string> = { 3: 'Dreiblatt', 4: 'Vierblatt', 5: 'Fünfblatt', 6: 'Sechsblatt', 7: 'Siebenblatt', 8: 'Achtblatt', 9: 'Neunblatt' };

/** Ausführlich, z. B. "Vierblatt Schellen 10 bis Ass" oder "Vier Under" */
export function meldLabel(m: Meld, deck: Deck): string {
  if (m.kind === 'four') return `Vier ${RANK_NAMES[deck][m.high]}`;
  return `${BLATT[m.len]} ${SUIT_NAMES[deck][m.suit!]} ${RANK_NAMES[deck][m.low]} bis ${RANK_NAMES[deck][m.high]}`;
}

/** Kompakt, z. B. "Vierblatt Schellen bis Ass" oder "Vier Under" */
export function meldCompact(m: Meld, deck: Deck): string {
  if (m.kind === 'four') return `Vier ${RANK_NAMES[deck][m.high]}`;
  return `${BLATT[m.len]} ${SUIT_NAMES[deck][m.suit!]} bis ${RANK_NAMES[deck][m.high]}`;
}

/** Kurz, z. B. "Vierblatt" oder "Vier Under" */
export function meldShort(m: Meld, deck: Deck): string {
  return m.kind === 'four' ? `Vier ${RANK_NAMES[deck][m.high]}` : BLATT[m.len];
}

/** Alle Weise eines Spielers als Text mit Punkten */
export function meldsText(melds: Meld[], deck: Deck): string {
  return melds.map((m) => `${meldLabel(m, deck)} (${m.points})`).join(', ');
}

export function sortHand(hand: Card[], trump: Trump | null): Card[] {
  // Farben abwechselnd rot/schwarz, Trumpf zuerst
  const baseOrder: Suit[] = [0, 2, 1, 3];
  const order = isSuitTrump(trump) ? [trump, ...baseOrder.filter((s) => s !== trump)] : baseOrder;
  return hand.slice().sort((a, b) => {
    if (a.s !== b.s) return order.indexOf(a.s) - order.indexOf(b.s);
    if (isSuitTrump(trump) && a.s === trump) return trumpStrength(b.r) - trumpStrength(a.r);
    return trump === 'unde' ? a.r - b.r : b.r - a.r;
  });
}

export const teamOf = (seat: number) => seat % 2;

/** Schieber und Coiffeur werden 2 gegen 2 gespielt */
export const isTeamMode = (mode: GameMode) => mode !== 'differenzler';

export interface CoiffeurRow {
  key: string;
  mult: number;
  /** Ansagen, die diese Zeile füllen (Slalom: beide Startrichtungen) */
  trumps: Trump[];
}

/** Zeilen der Coiffeur-Tafel: 4 Farben x1-x4, Obenabe x5, Undenufe x6, Slalom x7 */
export function coiffeurRows(settings: { slalom: boolean }): CoiffeurRow[] {
  const rows: CoiffeurRow[] = ([0, 1, 2, 3] as Suit[]).map((s) => ({ key: `s${s}`, mult: s + 1, trumps: [s] }));
  rows.push({ key: 'obe', mult: 5, trumps: ['obe'] }, { key: 'unde', mult: 6, trumps: ['unde'] });
  if (settings.slalom) rows.push({ key: 'slalom', mult: 7, trumps: ['slalomObe', 'slalomUnde'] });
  return rows;
}

export const coiffeurRowOf = (rows: CoiffeurRow[], t: Trump) => rows.findIndex((r) => r.trumps.includes(t));

export function coiffeurRowName(row: CoiffeurRow, deck: Deck): string {
  if (row.key === 'slalom') return 'Slalom';
  return trumpName(row.trumps[0], deck);
}
