import { cardPoints, cardStrength, legalCards, teamOf, trickWinner } from './rules';
import { currentTrump, openCoiffeurTrumps, pendingSeats } from './engine';
import type { Action, Card, GameState, Suit, TrickTrump, Trump } from './types';

const TRUMP_VALUE: Record<number, number> = { 11: 12, 9: 9, 14: 6, 13: 4, 12: 3, 10: 3, 8: 2, 7: 2, 6: 2 };

function evaluateTrump(hand: Card[], t: Trump): number {
  if (t === 'slalomObe' || t === 'slalomUnde') {
    // Slalom braucht hohe UND tiefe Karten – etwas abwerten
    return Math.min(evaluateTrump(hand, 'obe'), evaluateTrump(hand, 'unde')) * 1.6;
  }
  if (typeof t === 'number') {
    let v = 0;
    for (const c of hand) {
      if (c.s === t) v += TRUMP_VALUE[c.r];
      else if (c.r === 14) v += 4;
      else if (c.r === 13) v += 1;
    }
    return v;
  }
  // Obenabe / Undenufe: hohe bzw. tiefe Karten + Länge
  const top = t === 'obe' ? [14, 13, 12] : [6, 7, 8];
  let v = 0;
  for (const c of hand) {
    if (c.r === top[0]) v += 8;
    else if (c.r === top[1]) v += 3;
    else if (c.r === top[2]) v += 1;
  }
  return v;
}

function chooseTrump(hand: Card[], options: Trump[]): { trump: Trump; value: number } {
  let best = { trump: options[0], value: -1 };
  for (const t of options) {
    const value = evaluateTrump(hand, t);
    if (value > best.value) best = { trump: t, value };
  }
  return best;
}

function estimatePoints(hand: Card[], trump: Suit): number {
  let est = 0;
  for (const c of hand) {
    if (c.s === trump) {
      est += c.r === 11 || c.r === 9 ? cardPoints(c, trump) + 8 : c.r >= 13 ? 7 : 3;
    } else if (c.r === 14) est += 14;
    else if (c.r === 13) est += 5;
    else if (c.r === 10) est += 2;
  }
  return Math.max(0, Math.min(157, Math.round(est)));
}

function pickCard(s: GameState, seat: number): Card {
  const hand = s.hands[seat];
  const trump: TrickTrump = currentTrump(s);
  const legal = legalCards(hand, s.trick, trump);
  const pts = (c: Card) => cardPoints(c, trump);
  const lowest = (cards: Card[]) =>
    cards.slice().sort((a, b) => pts(a) - pts(b) || cardStrength(a, a.s, trump) - cardStrength(b, b.s, trump))[0];

  if (s.trick.length === 0) {
    // Ausspielen: Ass (bzw. 6 bei Undenufe) einer Nebenfarbe, sonst etwas Tiefes
    const winnerRank = trump === 'unde' ? 6 : 14;
    const sure = legal.find((c) => c.r === winnerRank && c.s !== trump);
    if (sure) return sure;
    const buur = legal.find((c) => c.s === trump && c.r === 11);
    if (buur) return buur;
    return lowest(legal);
  }

  const lead = s.trick[0].card.s;
  const currentWinner = trickWinner(s.trick, trump);
  const partnerWins = s.settings.mode !== 'differenzler' && teamOf(currentWinner) === teamOf(seat);
  const bestStrength = cardStrength(s.trick.find((p) => p.seat === currentWinner)!.card, lead, trump);
  const winning = legal.filter((c) => cardStrength(c, lead, trump) > bestStrength);
  const isLast = s.trick.length === 3;

  if (partnerWins && (isLast || s.trick.length === 2)) {
    // Partner sticht: Punkte "schmieren"
    const nonTrump = legal.filter((c) => c.s !== trump);
    const pool = nonTrump.length ? nonTrump : legal;
    return pool.slice().sort((a, b) => pts(b) - pts(a))[0];
  }
  if (winning.length) {
    const trickPts = s.trick.reduce((sum, p) => sum + pts(p.card), 0);
    const cheapest = winning.slice().sort((a, b) => cardStrength(a, lead, trump) - cardStrength(b, lead, trump))[0];
    if (isLast || trickPts >= 10 || cheapest.s === lead) return cheapest;
  }
  return lowest(legal);
}

/** Liefert die nächste Bot-Aktion, falls ein Bot am Zug ist */
export function botAction(s: GameState): Action | null {
  for (const seat of pendingSeats(s)) {
    const p = s.seats[seat];
    if (!p?.bot) continue;
    const hand = s.hands[seat];
    if (s.phase === 'trump') {
      let options: Trump[] = [0, 1, 2, 3, 'obe', 'unde'];
      if (s.settings.slalom) options.push('slalomObe', 'slalomUnde');
      if (s.settings.mode === 'coiffeur') options = openCoiffeurTrumps(s, teamOf(seat));
      const best = chooseTrump(hand, options);
      if (!s.pushed && best.value < 22) return { type: 'push', by: p.id };
      return { type: 'chooseTrump', by: p.id, trump: best.trump };
    }
    if (s.phase === 'predict') {
      return { type: 'predict', by: p.id, value: estimatePoints(hand, s.trump as Suit) };
    }
    if (s.phase === 'play') {
      // Bots weisen immer alles, was sie haben
      const own = s.tricksPlayed === 0 ? s.pendingWeis.find((w) => w.seat === seat)?.melds ?? [] : [];
      return { type: 'play', by: p.id, card: pickCard(s, seat), weis: own.map((_, i) => i) };
    }
  }
  return null;
}
