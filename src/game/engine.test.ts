import { describe, expect, it } from 'vitest';
import { applyAction, createGame } from './engine';
import { botAction } from './bot';
import { cardPoints, coiffeurRows, findMelds, isSlalom, legalCards, newDeck, trickTrump, trickWinner } from './rules';
import type { Card, GameState, Settings } from './types';

const C = (s: 0 | 1 | 2 | 3, r: Card['r']): Card => ({ s, r });

function botGame(settings: Partial<Settings>): GameState {
  let s = createGame('host', 'Host');
  s = applyAction(s, { type: 'settings', by: 'host', settings });
  // Host selbst ist auch ein Bot für die Simulation
  s = { ...s, seats: [{ id: 'host', name: 'Host', bot: true }, null, null, null] };
  for (const seat of [1, 2, 3]) s = applyAction(s, { type: 'addBot', by: 'host', seat });
  s = applyAction(s, { type: 'start', by: 'host' });
  let guard = 0;
  while (s.phase !== 'gameOver' && guard++ < 20000) {
    if (s.phase === 'roundEnd') {
      s = applyAction(s, { type: 'nextRound', by: 'host' });
      continue;
    }
    const a = botAction(s);
    if (!a) throw new Error('Kein Bot-Zug in Phase ' + s.phase);
    s = applyAction(s, a);
  }
  return s;
}

describe('Regeln', () => {
  it('Kartenpunkte ergeben 152 (+5 letzter Stich = 157) in jedem Modus', () => {
    for (const t of [0, 1, 2, 3, 'obe', 'unde'] as const) {
      expect(newDeck().reduce((s, c) => s + cardPoints(c, t), 0)).toBe(152);
    }
  });

  it('Buur sticht Nell sticht Ass', () => {
    const trick = [
      { seat: 0, card: C(0, 14) },
      { seat: 1, card: C(0, 9) },
      { seat: 2, card: C(0, 11) },
      { seat: 3, card: C(1, 14) },
    ];
    expect(trickWinner(trick, 0)).toBe(2);
    expect(trickWinner(trick, 'obe')).toBe(0);
    expect(trickWinner(trick, 'unde')).toBe(1);
  });

  it('Buur muss nicht angegeben werden', () => {
    const hand = [C(0, 11), C(1, 6), C(2, 7)];
    const legal = legalCards(hand, [{ seat: 0, card: C(0, 6) }], 0);
    expect(legal).toHaveLength(3);
  });

  it('Untertrumpfen ist verboten', () => {
    const hand = [C(0, 6), C(0, 11), C(2, 7)];
    const trick = [
      { seat: 0, card: C(1, 14) },
      { seat: 1, card: C(0, 14) },
    ];
    const legal = legalCards(hand, trick, 0);
    expect(legal).toContainEqual(C(0, 11));
    expect(legal).toContainEqual(C(2, 7));
    expect(legal).not.toContainEqual(C(0, 6));
  });

  it('Weis werden erkannt', () => {
    const hand = [C(0, 6), C(0, 7), C(0, 8), C(0, 9), C(1, 11), C(2, 11), C(3, 11), C(0, 11), C(2, 14)];
    const melds = findMelds(hand);
    expect(melds.find((m) => m.kind === 'seq')?.points).toBe(50);
    expect(melds.find((m) => m.kind === 'four')?.points).toBe(200);
  });
});

describe('Simulation', () => {
  it('Schieber läuft bis zum Ende, jede Runde 157 bzw. 257 Kartenpunkte', () => {
    for (let i = 0; i < 20; i++) {
      const s = botGame({ mode: 'schieber', target: 1500, multipliers: i % 2 ? 'classic' : 'simple' });
      expect(s.phase).toBe('gameOver');
      for (const r of s.history) {
        if (isSlalom(r.trump)) continue; // Slalom: Summe hängt von den Stichen ab
        const sum = r.cardPoints[0] + r.cardPoints[1];
        expect(r.match !== undefined ? 257 : 157).toBe(sum);
      }
      expect(Math.max(...s.scores)).toBeGreaterThanOrEqual(1500);
    }
  });

  it('Differenzler läuft die eingestellten Runden', () => {
    const s = botGame({ mode: 'differenzler', rounds: 6, deck: 'fr' });
    expect(s.phase).toBe('gameOver');
    expect(s.history).toHaveLength(6);
    for (const r of s.history) expect(r.cardPoints.reduce((a, b) => a + b, 0)).toBe(157);
  });

  it('Slalom wechselt Stich für Stich zwischen Obenabe und Undenufe', () => {
    expect([0, 1, 2, 3].map((i) => trickTrump('slalomObe', i))).toEqual(['obe', 'unde', 'obe', 'unde']);
    expect([0, 1].map((i) => trickTrump('slalomUnde', i))).toEqual(['unde', 'obe']);

    let s = createGame('host', 'Host');
    s = { ...s, seats: [{ id: 'host', name: 'Host', bot: true }, null, null, null] };
    for (const seat of [1, 2, 3]) s = applyAction(s, { type: 'addBot', by: 'host', seat });
    s = applyAction(s, { type: 'start', by: 'host' });
    const decider = s.seats[s.chooser]!.id;
    s = applyAction(s, { type: 'chooseTrump', by: decider, trump: 'slalomObe' });
    // 9 Stiche durchspielen, jeden Stich gegen die erwartete Richtung prüfen
    let total = 0;
    while (s.phase === 'play') {
      const before = s.tricksPlayed;
      const t = trickTrump('slalomObe', before);
      const a = botAction(s)!;
      const next = applyAction(s, a);
      if (next.tricksPlayed > before || next.phase !== 'play') {
        const trick = next.lastTrick!.cards;
        expect(next.lastTrick!.winner).toBe(trickWinner(trick, t));
        total += trick.reduce((sum, p) => sum + cardPoints(p.card, t), 0);
      }
      s = next;
    }
    const last = s.history[s.history.length - 1];
    expect(last.trump).toBe('slalomObe');
    expect(last.cardPoints[0] + last.cardPoints[1]).toBe(total + 5 + (last.match !== undefined ? 100 : 0));
  });

  it('Slalom: Startrichtung gilt im ersten Stich, danach wird gewechselt', () => {
    const fixed: Card[][] = [
      [C(0, 10), C(1, 9)],
      [C(0, 6), C(1, 7)],
      [C(0, 14), C(1, 14)],
      [C(0, 8), C(1, 6)],
    ];
    const run = (trump: 'slalomObe' | 'slalomUnde') => {
      let s = createGame('me', 'Ich');
      for (const seat of [1, 2, 3]) s = applyAction(s, { type: 'addBot', by: 'me', seat });
      s = applyAction(s, { type: 'start', by: 'me' });
      const rest = newDeck().filter((c) => !fixed.flat().some((f) => f.s === c.s && f.r === c.r) && c.s >= 2);
      const hands = fixed.map((h, i) => [...h, ...rest.slice(i * 7, i * 7 + 7)]);
      s = { ...s, hands, chooser: 0, leader: 0, turn: 0, pushed: false };
      s = applyAction(s, { type: 'chooseTrump', by: 'me', trump });
      const ids = s.seats.map((p) => p!.id);
      // Stich 1: Rosen 10, 6, Ass, 8
      for (const [seat, card] of [[0, C(0, 10)], [1, C(0, 6)], [2, C(0, 14)], [3, C(0, 8)]] as const) {
        s = applyAction(s, { type: 'play', by: ids[seat], card });
      }
      const first = s.lastTrick!.winner;
      // Stich 2: Gewinner spielt aus – Schellen 7, Ass, 6, 9 (in Spielreihenfolge ab Gewinner)
      const second: Record<number, Card> = { 0: C(1, 9), 1: C(1, 7), 2: C(1, 14), 3: C(1, 6) };
      for (let k = 0; k < 4; k++) {
        const seat = (first + k) % 4;
        s = applyAction(s, { type: 'play', by: ids[seat], card: second[seat] });
      }
      return [first, s.lastTrick!.winner];
    };
    // Undenufe zuerst: Rosen 6 gewinnt (Platz 1), dann Obenabe: Schellen Ass gewinnt (Platz 2)
    expect(run('slalomUnde')).toEqual([1, 2]);
    // Obenabe zuerst: Rosen Ass gewinnt (Platz 2), dann Undenufe: Schellen 6 gewinnt (Platz 3)
    expect(run('slalomObe')).toEqual([2, 3]);
  });

  it('Slalom lässt sich abschalten', () => {
    let s = createGame('host', 'Host');
    s = applyAction(s, { type: 'settings', by: 'host', settings: { slalom: false } });
    for (const seat of [1, 2, 3]) s = applyAction(s, { type: 'addBot', by: 'host', seat });
    s = applyAction(s, { type: 'start', by: 'host' });
    const decider = s.seats[s.chooser]!.id;
    expect(() => applyAction(s, { type: 'chooseTrump', by: decider, trump: 'slalomUnde' })).toThrow();
  });

  it('Weisen ist freiwillig: nur gewiesene Weise zählen', () => {
    const setup = () => {
      let s = createGame('me', 'Ich');
      for (const seat of [1, 2, 3]) s = applyAction(s, { type: 'addBot', by: 'me', seat });
      s = applyAction(s, { type: 'start', by: 'me' });
      // Ich (Platz 0) spiele aus und habe sicher einen Dreiblatt; die Bots haben keinen Weis
      const hand: Card[] = [C(0, 6), C(0, 7), C(0, 8), C(1, 10), C(1, 12), C(2, 6), C(2, 13), C(3, 9), C(3, 14)];
      const rest = newDeck().filter((c) => !hand.some((h) => h.s === c.s && h.r === c.r));
      s = { ...s, hands: [hand, rest.slice(0, 9), rest.slice(9, 18), rest.slice(18, 27)], chooser: 0, leader: 0, turn: 0, pushed: false };
      s = applyAction(s, { type: 'chooseTrump', by: 'me', trump: 'obe' });
      s = { ...s, pendingWeis: s.pendingWeis.filter((w) => w.seat === 0) };
      expect(s.pendingWeis[0].melds[0].points).toBe(20);
      return s;
    };
    const finishTrick = (s: GameState) => {
      while (s.tricksPlayed === 0) s = applyAction(s, botAction(s)!);
      return s;
    };

    const without = finishTrick(applyAction(setup(), { type: 'play', by: 'me', card: C(3, 14) }));
    expect(without.weis).toBeNull();

    const withWeis = finishTrick(applyAction(setup(), { type: 'play', by: 'me', card: C(3, 14), weis: [0] }));
    expect(withWeis.weis?.team).toBe(0);
    expect(withWeis.weis?.points).toBe(20);
  });

  it('Coiffeur: jede Zeile der Tafel wird pro Team genau einmal gespielt', () => {
    for (const slalom of [true, false]) {
      for (let i = 0; i < 5; i++) {
        const s = botGame({ mode: 'coiffeur', slalom });
        const rows = coiffeurRows({ slalom });
        expect(s.phase).toBe('gameOver');
        expect(s.history).toHaveLength(rows.length * 2);
        for (const team of [0, 1]) {
          const played = s.history.filter((r) => r.chooser! % 2 === team).map((r) => r.row);
          expect(new Set(played).size).toBe(rows.length);
          expect(s.coiffeur![team].every((v) => v !== null)).toBe(true);
          const total = rows.reduce((sum, r, idx) => sum + s.coiffeur![team][idx]! * r.mult, 0);
          expect(s.scores[team]).toBe(total);
        }
      }
    }
  });

  it('Erste Runde beginnt, wer Rosen 7 (DE) bzw. Herz 10 (FR) hat', () => {
    for (const deck of ['de', 'fr'] as const) {
      for (const mode of ['schieber', 'coiffeur', 'differenzler'] as const) {
        for (let i = 0; i < 20; i++) {
          let s = createGame('host', 'Host');
          s = applyAction(s, { type: 'settings', by: 'host', settings: { deck, mode } });
          for (const seat of [1, 2, 3]) s = applyAction(s, { type: 'addBot', by: 'host', seat });
          s = applyAction(s, { type: 'start', by: 'host' });
          const rank = deck === 'fr' ? 10 : 7;
          const holder = s.hands.findIndex((h) => h.some((c) => c.s === 0 && c.r === rank));
          if (mode === 'differenzler') expect(s.leader).toBe(holder);
          else expect([s.chooser, s.leader, s.turn]).toEqual([holder, holder, holder]);
          // Runde 2: normal reihum ab dem Startspieler
          s = { ...s, phase: 'roundEnd' };
          s = applyAction(s, { type: 'nextRound', by: 'host' });
          expect(mode === 'differenzler' ? s.leader : s.chooser).toBe((holder + 1) % 4);
        }
      }
    }
  });
});

