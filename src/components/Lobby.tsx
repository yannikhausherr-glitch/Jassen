import { useState } from 'react';
import type { Action, GameState } from '../game/types';
import { seatOf } from '../game/engine';
import { isTeamMode } from '../game/rules';
import { SettingsForm } from './SettingsForm';

interface Props {
  state: GameState;
  code: string;
  playerId: string;
  dispatch: (a: Action) => Promise<void>;
  onExit: () => void;
}

export function Lobby({ state, code, playerId, dispatch, onExit }: Props) {
  const isHost = state.hostId === playerId;
  const mySeat = seatOf(state, playerId);
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${location.pathname}?room=${code}`;
  const full = state.seats.every((s) => s !== null);
  const schieber = isTeamMode(state.settings.mode);

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Jass', text: `Komm jassen! Raum-Code: ${code}`, url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* abgebrochen */
    }
  };

  const seatCard = (i: number) => {
    const p = state.seats[i];
    return (
      <div key={i} className={`seat-slot ${schieber ? `team-${i % 2}` : ''} ${i === mySeat ? 'me' : ''}`}>
        <span className="seat-num">Platz {i + 1}</span>
        {p ? (
          <>
            <span className="seat-name">
              {p.bot ? '🤖 ' : ''}
              {p.name}
              {p.id === state.hostId && <span className="tag">Gastgeber</span>}
              {i === mySeat && <span className="tag me">Du</span>}
            </span>
            {isHost && i !== mySeat && (
              <button className="link" onClick={() => dispatch({ type: 'kick', by: playerId, seat: i })}>
                entfernen
              </button>
            )}
          </>
        ) : (
          <div className="seat-actions">
            {mySeat >= 0 && (
              <button className="btn small" onClick={() => dispatch({ type: 'sit', by: playerId, seat: i })}>
                Hierhin sitzen
              </button>
            )}
            {isHost && (
              <button className="btn small ghost" onClick={() => dispatch({ type: 'addBot', by: playerId, seat: i })}>
                + Bot
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <main className="lobby">
      <section className="panel">
        <div className="lobby-head">
          <div>
            <span className="field-label">Raum-Code</span>
            <div className="room-code">{code}</div>
          </div>
          <button className="btn" onClick={share}>
            {copied ? 'Link kopiert ✓' : 'Einladen'}
          </button>
        </div>

        <h2>Tisch</h2>
        {schieber ? (
          <div className="teams">
            <div className="team-box">
              <h3>Team 1</h3>
              {seatCard(0)}
              {seatCard(2)}
            </div>
            <div className="team-box">
              <h3>Team 2</h3>
              {seatCard(1)}
              {seatCard(3)}
            </div>
          </div>
        ) : (
          <div className="teams single">{[0, 1, 2, 3].map(seatCard)}</div>
        )}
        <p className="muted small">Gespielt wird im Gegenuhrzeigersinn: Platz 1 → 2 → 3 → 4.</p>

        <h2>Einstellungen</h2>
        <SettingsForm
          value={state.settings}
          disabled={!isHost}
          onChange={(settings) => dispatch({ type: 'settings', by: playerId, settings })}
        />

        <div className="actions">
          {isHost ? (
            <button className="btn primary" disabled={!full} onClick={() => dispatch({ type: 'start', by: playerId })}>
              {full ? 'Spiel starten' : 'Warte auf Spieler …'}
            </button>
          ) : (
            <p className="muted">Warte, bis der Gastgeber das Spiel startet …</p>
          )}
          <button
            className="btn ghost"
            onClick={async () => {
              await dispatch({ type: 'leave', by: playerId });
              onExit();
            }}
          >
            Verlassen
          </button>
        </div>
      </section>
    </main>
  );
}
