import {
  cardName,
  cardPoints,
  compareMelds,
  coiffeurRowOf,
  coiffeurRows,
  findMelds,
  isSlalom,
  legalCards,
  multiplier,
  newDeck,
  sameCard,
  shuffle,
  teamOf,
  trickTrump,
  trickWinner,
  trumpName,
} from './rules';
import type { Action, GameState, Meld, RoundResult, Settings, Trump, WeisResult } from './types';

export const DEFAULT_SETTINGS: Settings = {
  mode: 'schieber',
  deck: 'de',
  target: 1000,
  weis: true,
  multipliers: 'simple',
  slalom: true,
  rounds: 8,
};

/** Trumpf für den aktuellen Stich (berücksichtigt Slalom) */
export const currentTrump = (s: GameState) => trickTrump(s.trump!, s.tricksPlayed);

export class GameError extends Error {}

export function createGame(hostId: string, hostName: string, settings: Settings = DEFAULT_SETTINGS): GameState {
  return {
    settings,
    hostId,
    seats: [{ id: hostId, name: hostName }, null, null, null],
    phase: 'lobby',
    round: 0,
    dealer: 3,
    hands: [[], [], [], []],
    trump: null,
    chooser: 0,
    pushed: false,
    predictions: [null, null, null, null],
    trick: [],
    leader: 0,
    turn: 0,
    tricksPlayed: 0,
    lastTrick: null,
    cardPoints: [],
    tricksWon: [],
    pendingWeis: [],
    declaredWeis: [],
    weis: null,
    stoeckSeat: null,
    stoeckPlayed: 0,
    stoeckAwarded: false,
    scores: [],
    history: [],
    winner: null,
    event: null,
  };
}

export const seatOf = (s: GameState, playerId: string) => s.seats.findIndex((p) => p?.id === playerId);
const nextSeat = (seat: number) => (seat + 1) % 4;
const numScorers = (s: GameState) => (s.settings.mode === 'differenzler' ? 4 : 2);
const scorerOf = (s: GameState, seat: number) => (s.settings.mode === 'differenzler' ? seat : teamOf(seat));

/** Multiplikator für Karten-, Weis- und Stöckpunkte (Coiffeur multipliziert erst die Zeile) */
const roundMultiplier = (s: GameState, t: Trump) =>
  s.settings.mode === 'coiffeur' ? 1 : multiplier(t, s.settings.deck, s.settings.multipliers);

/** Welche Ansagen darf ein Team im Coiffeur noch machen? */
export function openCoiffeurTrumps(s: GameState, team: number): Trump[] {
  const rows = coiffeurRows(s.settings);
  return rows.flatMap((r, i) => (s.coiffeur?.[team]?.[i] == null ? r.trumps : []));
}

function withEvent(s: GameState, text: string): GameState {
  return { ...s, event: { id: (s.event?.id ?? 0) + 1, text } };
}

function nameOf(s: GameState, seat: number) {
  return s.seats[seat]?.name ?? `Platz ${seat + 1}`;
}

/** Startkarte der ersten Runde: Herz 10 (französisch) bzw. Rosen 7 (deutschschweizer) */
export const startCard = (deck: GameState['settings']['deck']) => ({ s: 0 as const, r: deck === 'fr' ? (10 as const) : (7 as const) });

function dealRound(s: GameState, round: number, dealer: number): GameState {
  const deck = shuffle(newDeck());
  const hands = [0, 1, 2, 3].map((i) => deck.slice(i * 9, i * 9 + 9));
  if (round === 1) {
    // Erste Runde: wer die Startkarte hat, beginnt (sagt an bzw. spielt aus).
    // Der Geber sitzt davor, damit es ab Runde 2 normal reihum weitergeht.
    const key = startCard(s.settings.deck);
    const holder = hands.findIndex((h) => h.some((c) => c.s === key.s && c.r === key.r));
    dealer = (holder + 3) % 4;
  }
  const n = numScorers(s);
  const base: GameState = {
    ...s,
    round,
    dealer,
    hands,
    trump: null,
    pushed: false,
    predictions: [null, null, null, null],
    trick: [],
    tricksPlayed: 0,
    lastTrick: null,
    cardPoints: Array(n).fill(0),
    tricksWon: Array(n).fill(0),
    pendingWeis: [],
    declaredWeis: [],
    weis: null,
    stoeckSeat: null,
    stoeckPlayed: 0,
    stoeckAwarded: false,
  };

  const why = round === 1 ? ` (hat ${cardName(startCard(s.settings.deck), s.settings.deck)})` : '';

  if (s.settings.mode !== 'differenzler') {
    const chooser = nextSeat(dealer);
    return withEvent(
      { ...base, phase: 'trump', chooser, leader: chooser, turn: chooser },
      `Runde ${round}: ${nameOf(s, chooser)}${why} sagt Trumpf an`,
    );
  }

  // Differenzler: Trumpf = Farbe der letzten Karte des Gebers
  const trumpCard = hands[dealer][8];
  const leader = nextSeat(dealer);
  return withEvent(
    { ...base, phase: 'predict', trump: trumpCard.s, chooser: dealer, leader, turn: leader },
    round === 1
      ? `Runde 1: Trumpf ist ${trumpName(trumpCard.s, s.settings.deck)}, ${nameOf(s, leader)}${why} spielt aus – jetzt schätzen!`
      : `Runde ${round}: Trumpf ist ${trumpName(trumpCard.s, s.settings.deck)} – jetzt schätzen!`,
  );
}

function beginPlay(s: GameState, trump: Trump): GameState {
  let next: GameState = { ...s, trump, phase: 'play', trick: [], turn: s.leader };
  if (s.settings.mode !== 'differenzler' && s.settings.weis) {
    next.pendingWeis = s.hands
      .map((hand, seat) => ({ seat, melds: findMelds(hand) }))
      .filter((w) => w.melds.length > 0);
    if (typeof trump === 'number') {
      const holder = s.hands.findIndex(
        (h) => h.some((c) => c.s === trump && c.r === 13) && h.some((c) => c.s === trump && c.r === 12),
      );
      next.stoeckSeat = holder >= 0 ? holder : null;
    }
  }
  return next;
}

/** Wertet die gewiesenen Weise aus. leader = wer den ersten Stich ausgespielt hat. */
function evaluateWeis(s: GameState, leader: number): WeisResult | null {
  const declared = s.declaredWeis ?? [];
  if (!declared.length || s.trump === null) return null;
  // Bei Slalom zählt die Richtung des ersten Stichs
  const trump = trickTrump(s.trump, 0);
  // Bester einzelner Weis entscheidet; bei Gleichstand gewinnt, wer früher am Zug ist
  let best: { seat: number; meld: Meld; order: number } | null = null;
  for (const w of declared) {
    const order = (w.seat - leader + 4) % 4;
    for (const m of w.melds) {
      if (!best) {
        best = { seat: w.seat, meld: m, order };
        continue;
      }
      const cmp = compareMelds(m, best.meld, trump);
      if (cmp > 0 || (cmp === 0 && order < best.order)) best = { seat: w.seat, meld: m, order };
    }
  }
  if (!best) return null;
  const team = teamOf(best.seat);
  const entries = declared.filter((w) => teamOf(w.seat) === team);
  const raw = entries.reduce((sum, e) => sum + e.melds.reduce((a, m) => a + m.points, 0), 0);
  return { team, entries, points: raw * roundMultiplier(s, s.trump) };
}

function finishRound(s: GameState): GameState {
  const { settings } = s;
  const trump = s.trump!;
  const history = s.history.slice();

  if (settings.mode === 'coiffeur') {
    // Nur das ansagende Team schreibt - in die Zeile der gespielten Ansage
    const team = teamOf(s.chooser);
    const rows = coiffeurRows(settings);
    const row = coiffeurRowOf(rows, trump);
    const matchTeam = s.tricksWon.findIndex((n) => n === 9);
    const card = s.cardPoints.slice();
    if (matchTeam >= 0) card[matchTeam] += 100;
    let raw = card[team];
    if (s.weis && s.weis.team === team) raw += s.weis.points;
    if (s.stoeckSeat !== null && s.stoeckAwarded && teamOf(s.stoeckSeat) === team) raw += 20;
    const coiffeur = (s.coiffeur ?? [[], []]).map((r) => r.slice());
    coiffeur[team][row] = raw;
    const roundPts = [0, 0];
    roundPts[team] = raw * rows[row].mult;
    const scores = s.scores.map((v, i) => v + roundPts[i]);
    history.push({
      round: s.round,
      trump,
      chooser: s.chooser,
      pushed: s.pushed,
      points: roundPts,
      cardPoints: card,
      match: matchTeam >= 0 ? matchTeam : undefined,
      weis: s.weis,
      stoeck: s.stoeckAwarded ? s.stoeckSeat : null,
      row,
    });
    const done = coiffeur.every((r) => rows.every((_, i) => r[i] != null));
    if (done) {
      const winnerTeam = scores[0] === scores[1] ? -1 : scores[0] > scores[1] ? 0 : 1;
      return withEvent(
        { ...s, scores, coiffeur, history, phase: 'gameOver', winner: winnerTeam < 0 ? [0, 1] : [winnerTeam] },
        'Tafel voll – Spiel beendet!',
      );
    }
    return withEvent({ ...s, scores, coiffeur, history, phase: 'roundEnd' }, matchTeam >= 0 ? 'Match! +100' : 'Runde beendet');
  }

  if (settings.mode === 'schieber') {
    const mult = multiplier(trump, settings.deck, settings.multipliers);
    const matchTeam = s.tricksWon.findIndex((n) => n === 9);
    const card = s.cardPoints.slice();
    if (matchTeam >= 0) card[matchTeam] += 100;
    const roundPts = card.map((p) => p * mult);
    if (s.weis) roundPts[s.weis.team] += s.weis.points;
    if (s.stoeckSeat !== null && s.stoeckAwarded) roundPts[teamOf(s.stoeckSeat)] += 20 * mult;
    const scores = s.scores.map((v, i) => v + roundPts[i]);
    const result: RoundResult = {
      round: s.round,
      trump,
      chooser: s.chooser,
      pushed: s.pushed,
      points: roundPts,
      cardPoints: card,
      match: matchTeam >= 0 ? matchTeam : undefined,
      weis: s.weis,
      stoeck: s.stoeckAwarded ? s.stoeckSeat : null,
    };
    history.push(result);
    const reached = scores.some((v) => v >= settings.target);
    if (reached) {
      const winnerTeam = scores[0] === scores[1] ? -1 : scores[0] > scores[1] ? 0 : 1;
      return withEvent(
        { ...s, scores, history, phase: 'gameOver', winner: winnerTeam < 0 ? [0, 1] : [winnerTeam] },
        'Spiel beendet!',
      );
    }
    return withEvent({ ...s, scores, history, phase: 'roundEnd' }, matchTeam >= 0 ? 'Match! +100' : 'Runde beendet');
  }

  // Differenzler
  const preds = s.predictions as number[];
  const diffs = s.cardPoints.map((p, i) => Math.abs(p - preds[i]));
  const scores = s.scores.map((v, i) => v + diffs[i]);
  history.push({ round: s.round, trump, points: diffs, cardPoints: s.cardPoints.slice(), predictions: preds.slice() });
  if (s.round >= settings.rounds) {
    const min = Math.min(...scores);
    const winner = scores.map((v, i) => (v === min ? i : -1)).filter((i) => i >= 0);
    return withEvent({ ...s, scores, history, phase: 'gameOver', winner }, 'Spiel beendet!');
  }
  return withEvent({ ...s, scores, history, phase: 'roundEnd' }, 'Runde beendet');
}

function playCard(s: GameState, seat: number, action: Extract<Action, { type: 'play' }>): GameState {
  if (s.phase !== 'play') throw new GameError('Gerade wird nicht gespielt');
  if (s.turn !== seat) throw new GameError('Du bist nicht am Zug');
  const hand = s.hands[seat];
  const card = hand.find((c) => sameCard(c, action.card));
  if (!card) throw new GameError('Karte nicht in deiner Hand');
  const fullTrump = s.trump!;
  const trump = currentTrump(s);
  if (!legalCards(hand, s.trick, trump).some((c) => sameCard(c, card))) {
    throw new GameError('Diese Karte darfst du nicht spielen');
  }

  const hands = s.hands.map((h, i) => (i === seat ? h.filter((c) => !sameCard(c, card)) : h));
  const trick = [...s.trick, { seat, card }];
  let next: GameState = { ...s, hands, trick };

  // Weisen: nur beim ersten Ausspielen, nur Weise, die man wirklich hat
  if (s.tricksPlayed === 0 && action.weis?.length) {
    const available = s.pendingWeis.find((w) => w.seat === seat)?.melds ?? [];
    const melds = [...new Set(action.weis)].filter((i) => i >= 0 && i < available.length).map((i) => available[i]);
    if (melds.length) {
      const pts = melds.reduce((a, m) => a + m.points, 0);
      next.declaredWeis = [...(s.declaredWeis ?? []).filter((w) => w.seat !== seat), { seat, melds }];
      next = withEvent(next, `${nameOf(s, seat)} weist ${pts}`);
    }
  }

  // Stöck
  if (s.stoeckSeat === seat && typeof fullTrump === 'number' && card.s === fullTrump && (card.r === 12 || card.r === 13)) {
    next.stoeckPlayed = s.stoeckPlayed + 1;
    if (next.stoeckPlayed === 2) {
      next.stoeckAwarded = true;
      next = withEvent(next, `${nameOf(s, seat)}: Stöck! (+20)`);
    }
  }

  if (trick.length < 4) {
    return { ...next, turn: nextSeat(seat) };
  }

  // Stich komplett
  const winner = trickWinner(trick, trump);
  const tricksPlayed = s.tricksPlayed + 1;
  let pts = trick.reduce((sum, p) => sum + cardPoints(p.card, trump), 0);
  if (tricksPlayed === 9) pts += 5;
  const scorer = scorerOf(s, winner);
  const cardPts = next.cardPoints.slice();
  cardPts[scorer] += pts;
  const tricksWon = next.tricksWon.slice();
  tricksWon[scorer] += 1;

  next = {
    ...next,
    trick: [],
    lastTrick: { cards: trick, winner },
    tricksPlayed,
    cardPoints: cardPts,
    tricksWon,
    leader: winner,
    turn: winner,
  };

  if (tricksPlayed === 1 && (next.declaredWeis ?? []).length) {
    const weis = evaluateWeis(next, s.leader);
    next = { ...next, weis };
    if (weis) {
      next = withEvent(next, `Weis zählt für ${nameOf(s, weis.team)} & ${nameOf(s, weis.team + 2)}: +${weis.points}`);
    }
  }

  if (tricksPlayed === 9) return finishRound(next);
  return next;
}

/**
 * Reiner Reducer: validiert die Aktion und liefert den neuen Zustand.
 * Wirft GameError bei ungültigen Aktionen.
 */
export function applyAction(s: GameState, a: Action): GameState {
  const seat = seatOf(s, a.by);
  const isHost = a.by === s.hostId;

  switch (a.type) {
    case 'join': {
      if (seat >= 0) return s;
      if (s.phase !== 'lobby') throw new GameError('Das Spiel läuft bereits');
      const free = s.seats.findIndex((p) => p === null);
      if (free < 0) throw new GameError('Der Tisch ist voll');
      const seats = s.seats.slice();
      seats[free] = { id: a.by, name: a.name.trim().slice(0, 20) || 'Gast' };
      return withEvent({ ...s, seats }, `${seats[free]!.name} ist beigetreten`);
    }
    case 'sit': {
      if (s.phase !== 'lobby') throw new GameError('Plätze können nur in der Lobby gewechselt werden');
      if (seat < 0) throw new GameError('Du bist nicht am Tisch');
      if (s.seats[a.seat]) throw new GameError('Platz ist besetzt');
      const seats = s.seats.slice();
      seats[a.seat] = seats[seat];
      seats[seat] = null;
      return { ...s, seats };
    }
    case 'leave': {
      if (seat < 0) return s;
      if (s.phase !== 'lobby') {
        // Während des Spiels übernimmt ein Bot
        const seats = s.seats.slice();
        seats[seat] = { id: `bot-${seat}-${Date.now()}`, name: `${s.seats[seat]!.name} (Bot)`, bot: true };
        return withEvent({ ...s, seats }, `${s.seats[seat]!.name} hat den Tisch verlassen – ein Bot übernimmt`);
      }
      const seats = s.seats.slice();
      seats[seat] = null;
      let hostId = s.hostId;
      if (isHost) hostId = seats.find((p) => p && !p.bot)?.id ?? s.hostId;
      return { ...s, seats, hostId };
    }
    case 'addBot': {
      if (!isHost) throw new GameError('Nur der Gastgeber kann Bots hinzufügen');
      if (s.phase !== 'lobby' || s.seats[a.seat]) throw new GameError('Platz nicht frei');
      const seats = s.seats.slice();
      const botNames = ['Bot Ueli', 'Bot Vreni', 'Bot Sepp', 'Bot Heidi'];
      seats[a.seat] = { id: `bot-${a.seat}-${Date.now()}`, name: botNames[a.seat], bot: true };
      return { ...s, seats };
    }
    case 'kick': {
      if (!isHost) throw new GameError('Nur der Gastgeber kann Spieler entfernen');
      if (s.phase !== 'lobby' || a.seat === seat) throw new GameError('Nicht möglich');
      const seats = s.seats.slice();
      seats[a.seat] = null;
      return { ...s, seats };
    }
    case 'settings': {
      if (!isHost) throw new GameError('Nur der Gastgeber kann Einstellungen ändern');
      if (s.phase !== 'lobby') throw new GameError('Einstellungen nur vor dem Start');
      return { ...s, settings: { ...s.settings, ...a.settings } };
    }
    case 'start':
    case 'restart': {
      if (!isHost) throw new GameError('Nur der Gastgeber kann starten');
      if (a.type === 'start' && s.phase !== 'lobby') throw new GameError('Spiel läuft bereits');
      if (s.seats.some((p) => p === null)) throw new GameError('Es braucht 4 Spieler (oder Bots)');
      const rows = coiffeurRows(s.settings).length;
      const fresh: GameState = {
        ...s,
        scores: Array(numScorers(s)).fill(0),
        coiffeur: s.settings.mode === 'coiffeur' ? [Array(rows).fill(null), Array(rows).fill(null)] : undefined,
        history: [],
        winner: null,
      };
      const firstDealer = a.type === 'start' ? 3 : (s.dealer + 1) % 4;
      return dealRound(fresh, 1, firstDealer);
    }
    case 'nextRound': {
      if (s.phase !== 'roundEnd') throw new GameError('Runde noch nicht fertig');
      if (seat < 0) throw new GameError('Du bist nicht am Tisch');
      return dealRound(s, s.round + 1, nextSeat(s.dealer));
    }
    case 'chooseTrump': {
      if (s.phase !== 'trump') throw new GameError('Gerade wird kein Trumpf gewählt');
      const decider = s.pushed ? (s.chooser + 2) % 4 : s.chooser;
      if (seat !== decider) throw new GameError('Du darfst nicht ansagen');
      if (isSlalom(a.trump) && (!s.settings.slalom || s.settings.mode === 'differenzler')) {
        throw new GameError('Slalom ist in diesem Spiel nicht erlaubt');
      }
      if (s.settings.mode === 'coiffeur' && !openCoiffeurTrumps(s, teamOf(seat)).includes(a.trump)) {
        throw new GameError('Diese Ansage hat dein Team schon gespielt');
      }
      const next = beginPlay(s, a.trump);
      const pushedTxt = s.pushed ? ' (geschoben)' : '';
      return withEvent(next, `${nameOf(s, seat)} macht ${trumpName(a.trump, s.settings.deck)}${pushedTxt}`);
    }
    case 'push': {
      if (s.phase !== 'trump' || s.pushed || seat !== s.chooser) throw new GameError('Schieben nicht möglich');
      return withEvent({ ...s, pushed: true }, `${nameOf(s, seat)} schiebt`);
    }
    case 'predict': {
      if (s.phase !== 'predict' || seat < 0) throw new GameError('Gerade wird nicht geschätzt');
      if (s.predictions[seat] !== null) throw new GameError('Du hast schon geschätzt');
      const value = Math.max(0, Math.min(157, Math.round(a.value)));
      const predictions = s.predictions.slice();
      predictions[seat] = value;
      const next = { ...s, predictions };
      if (predictions.every((p) => p !== null)) {
        return withEvent(beginPlay(next, s.trump!), 'Alle haben geschätzt – los geht’s!');
      }
      return next;
    }
    case 'play': {
      if (seat < 0) throw new GameError('Du bist nicht am Tisch');
      return playCard(s, seat, a);
    }
  }
}

/** Wer ist gerade gefordert? (für Anzeige und Bots) */
export function pendingSeats(s: GameState): number[] {
  switch (s.phase) {
    case 'trump':
      return [s.pushed ? (s.chooser + 2) % 4 : s.chooser];
    case 'predict':
      return s.predictions.map((p, i) => (p === null ? i : -1)).filter((i) => i >= 0);
    case 'play':
      return [s.turn];
    default:
      return [];
  }
}

export { cardName };
