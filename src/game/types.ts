// Interne Farben 0–3. Anzeige je nach Kartenset:
//   0 = Rosen / Herz, 1 = Schellen / Ecke, 2 = Schilten / Schaufel, 3 = Eicheln / Kreuz
export type Suit = 0 | 1 | 2 | 3;
// 6–10 = Zahlen, 11 = Under/Bube, 12 = Ober/Dame, 13 = König, 14 = Ass
export type Rank = 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  s: Suit;
  r: Rank;
}

/** Trumpf: eine Farbe, Obenabe, Undenufe oder Slalom (abwechselnd, beginnend mit obe bzw. unde) */
export type Trump = Suit | 'obe' | 'unde' | 'slalomObe' | 'slalomUnde';
/** Trumpf, der für einen einzelnen Stich gilt */
export type TrickTrump = Suit | 'obe' | 'unde';

export type GameMode = 'schieber' | 'differenzler' | 'coiffeur';
export type Deck = 'de' | 'fr';
export type Multipliers = 'simple' | 'classic';

export interface Settings {
  mode: GameMode;
  deck: Deck;
  /** Schieber: Zielpunktzahl */
  target: number;
  /** Schieber: Weisen & Stöck */
  weis: boolean;
  /** Schieber: Multiplikatoren */
  multipliers: Multipliers;
  /** Schieber: Slalom als Ansage erlaubt */
  slalom: boolean;
  /** Differenzler: Anzahl Runden */
  rounds: number;
}

export interface Seat {
  id: string;
  name: string;
  bot?: boolean;
}

export interface PlayedCard {
  seat: number;
  card: Card;
}

export interface Meld {
  kind: 'seq' | 'four';
  suit?: Suit;
  /** höchster Rang der Folge bzw. Rang des Vierlings */
  high: Rank;
  /** niedrigster Rang der Folge */
  low: Rank;
  len: number;
  points: number;
}

export interface WeisResult {
  team: number;
  entries: { seat: number; melds: Meld[] }[];
  points: number; // bereits multipliziert
}

export interface RoundResult {
  round: number;
  trump: Trump;
  chooser?: number;
  pushed?: boolean;
  /** Schieber: pro Team, Differenzler: pro Spieler (Differenz) */
  points: number[];
  cardPoints: number[];
  predictions?: number[];
  match?: number; // Team mit Match
  weis?: WeisResult | null;
  stoeck?: number | null; // Seat
  /** Coiffeur: gespielte Zeile der Tafel */
  row?: number;
}

export type Phase = 'lobby' | 'trump' | 'predict' | 'play' | 'roundEnd' | 'gameOver';

export interface GameEvent {
  id: number;
  text: string;
}

export interface GameState {
  settings: Settings;
  hostId: string;
  seats: (Seat | null)[];
  phase: Phase;

  round: number;
  dealer: number;
  hands: Card[][];
  trump: Trump | null;
  /** Schieber: wer Trumpf ansagt (Vorhand) */
  chooser: number;
  pushed: boolean;
  /** Differenzler: Schätzungen */
  predictions: (number | null)[];

  trick: PlayedCard[];
  leader: number;
  turn: number;
  tricksPlayed: number;
  lastTrick: { cards: PlayedCard[]; winner: number } | null;

  /** Schieber: [Team0, Team1]; Differenzler: pro Spieler */
  cardPoints: number[];
  tricksWon: number[];
  /** Mögliche Weise pro Spieler (vorberechnet) */
  pendingWeis: { seat: number; melds: Meld[] }[];
  /** Tatsächlich gewiesene Weise (Spieler entscheidet beim 1. Ausspielen); gewertet nach dem 1. Stich */
  declaredWeis?: { seat: number; melds: Meld[] }[];
  weis: WeisResult | null;
  stoeckSeat: number | null;
  stoeckPlayed: number; // wie viele der beiden Stöck-Karten bereits gespielt
  stoeckAwarded: boolean;

  scores: number[];
  /** Coiffeur: Tafel pro Team, Rohpunkte pro Zeile (null = noch nicht gespielt) */
  coiffeur?: (number | null)[][];
  history: RoundResult[];
  winner: number[] | null;
  event: GameEvent | null;
}

export type Action =
  | { type: 'join'; by: string; name: string }
  | { type: 'sit'; by: string; seat: number }
  | { type: 'leave'; by: string }
  | { type: 'addBot'; by: string; seat: number }
  | { type: 'kick'; by: string; seat: number }
  | { type: 'settings'; by: string; settings: Partial<Settings> }
  | { type: 'start'; by: string }
  | { type: 'chooseTrump'; by: string; trump: Trump }
  | { type: 'push'; by: string }
  | { type: 'predict'; by: string; value: number }
  /** weis: Indizes der Weise (aus pendingWeis), die beim ersten Stich gewiesen werden */
  | { type: 'play'; by: string; card: Card; weis?: number[] }
  | { type: 'nextRound'; by: string }
  | { type: 'restart'; by: string };
