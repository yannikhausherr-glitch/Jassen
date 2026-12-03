import type { GameState } from '../game/types';

export const playerName = (s: GameState, seat: number) => s.seats[seat]?.name ?? `Platz ${seat + 1}`;

/** Kurzform für knappe Anzeigen: "Bot Sepp" -> "Sepp", "Vreni (Bot)" -> "Vreni" */
export const shortName = (name: string) => name.replace(/^Bot\s+/, '').replace(/\s*\(Bot\)$/, '');

/** Teamname aus den beiden Spielern, z. B. "Yannik & Sepp" */
export const teamNames = (s: GameState, team: number, short = false) => {
  const a = playerName(s, team);
  const b = playerName(s, team + 2);
  return short ? `${shortName(a)} & ${shortName(b)}` : `${a} & ${b}`;
};
