import { coiffeurRowName, coiffeurRows, isTeamMode, meldLabel, trumpName } from '../game/rules';
import type { GameState } from '../game/types';
import { TrumpIcon } from './SuitIcon';

interface Props {
  state: GameState;
  mySeat: number;
  isHost: boolean;
  historyOnly?: boolean;
  onNext?: () => void;
  onRestart?: () => void;
  onExit?: () => void;
  onClose?: () => void;
}

export function RoundSummary({ state, mySeat, isHost, historyOnly, onNext, onRestart, onExit, onClose }: Props) {
  const { settings, history, scores } = state;
  const deck = settings.deck;
  const schieber = isTeamMode(settings.mode);
  const coiffeur = settings.mode === 'coiffeur';
  const rows = coiffeurRows(settings);
  const last = history[history.length - 1];
  const gameOver = state.phase === 'gameOver' && !historyOnly;
  const name = (seat: number) => state.seats[seat]?.name ?? `Platz ${seat + 1}`;
  const teamName = (t: number) => {
    const names = `${name(t)} & ${name(t + 2)}`;
    if (mySeat < 0) return names;
    return t === mySeat % 2 ? `Wir (${names})` : `Ihr (${names})`;
  };

  let title = historyOnly ? 'Punkte' : `Runde ${state.round} beendet`;
  if (gameOver && state.winner) {
    if (schieber) {
      title = state.winner.length > 1 ? 'Unentschieden!' : mySeat >= 0 && state.winner[0] === mySeat % 2 ? '🎉 Gewonnen!' : `${teamName(state.winner[0])} gewinnt`;
    } else {
      title = state.winner.includes(mySeat) ? '🎉 Gewonnen!' : `${state.winner.map(name).join(' & ')} gewinnt`;
    }
  }

  return (
    <div className="modal-backdrop" onClick={historyOnly ? onClose : undefined}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>

        {!historyOnly && last && (
          <div className="round-detail">
            <div className="muted">
              Trumpf: <TrumpIcon trump={last.trump} deck={deck} size={16} /> {trumpName(last.trump, deck)}
              {last.pushed ? ' (geschoben)' : ''}
            </div>
            {schieber ? (
              <ul className="round-lines">
                {[0, 1].map((t) => (
                  <li key={t} className={`team-${t}`}>
                    <span>{teamName(t)}</span>
                    <strong>+{last.points[t]}</strong>
                  </li>
                ))}
                {last.match !== undefined && <li className="highlight-line">Match für {teamName(last.match)}! (+100)</li>}
                {last.weis && (
                  <li className="small">
                    Weis: {last.weis.entries.flatMap((e) => e.melds.map((m) => `${meldLabel(m, deck)} (${name(e.seat)})`)).join(', ')} = +
                    {last.weis.points}
                  </li>
                )}
                {last.stoeck !== null && last.stoeck !== undefined && <li className="small">Stöck: {name(last.stoeck)} (+20)</li>}
              </ul>
            ) : (
              <table className="score-table">
                <thead>
                  <tr>
                    <th>Spieler</th>
                    <th>Geschätzt</th>
                    <th>Gemacht</th>
                    <th>Differenz</th>
                  </tr>
                </thead>
                <tbody>
                  {[0, 1, 2, 3].map((s) => (
                    <tr key={s} className={s === mySeat ? 'me' : ''}>
                      <td>{name(s)}</td>
                      <td>{last.predictions?.[s]}</td>
                      <td>{last.cardPoints[s]}</td>
                      <td>
                        <strong>{last.points[s]}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        <h3>{coiffeur ? 'Gesamt' : schieber ? `Gesamt (Ziel ${settings.target})` : 'Gesamt (weniger ist besser)'}</h3>
        {schieber ? (
          <div className="totals">
            {[0, 1].map((t) => (
              <div key={t} className={`total team-${t}`}>
                <span>{teamName(t)}</span>
                <strong>{scores[t]}</strong>
                {!coiffeur && (
                  <div className="progress">
                    <div style={{ width: `${Math.min(100, (scores[t] / settings.target) * 100)}%` }} />
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <ol className="ranking">
            {[0, 1, 2, 3]
              .slice()
              .sort((a, b) => scores[a] - scores[b])
              .map((s) => (
                <li key={s} className={s === mySeat ? 'me' : ''}>
                  <span>{name(s)}</span>
                  <strong>{scores[s]}</strong>
                </li>
              ))}
          </ol>
        )}

        {coiffeur && state.coiffeur && (
          <table className="score-table coiffeur-table">
            <thead>
              <tr>
                <th>Tafel</th>
                <th>×</th>
                <th>{mySeat >= 0 ? (mySeat % 2 === 0 ? 'Wir' : 'Ihr') : 'T1'}</th>
                <th>{mySeat >= 0 ? (mySeat % 2 === 1 ? 'Wir' : 'Ihr') : 'T2'}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.key} className={last?.row === i && !historyOnly ? 'just-played' : ''}>
                  <td>
                    <TrumpIcon trump={r.trumps[0]} deck={deck} size={14} /> {coiffeurRowName(r, deck)}
                  </td>
                  <td>{r.mult}</td>
                  {[0, 1].map((t) => {
                    const v = state.coiffeur![t][i];
                    return (
                      <td key={t} className={v == null ? 'open' : ''}>
                        {v == null ? '–' : (
                          <>
                            {v} <span className="muted">= {v * r.mult}</span>
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {history.length > 0 && (
          <details className="history" open={historyOnly && !coiffeur}>
            <summary>Verlauf ({history.length} Runden)</summary>
            <table className="score-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Trumpf</th>
                  {schieber ? (
                    <>
                      <th>{mySeat >= 0 ? (mySeat % 2 === 0 ? 'Wir' : 'Ihr') : 'T1'}</th>
                      <th>{mySeat >= 0 ? (mySeat % 2 === 1 ? 'Wir' : 'Ihr') : 'T2'}</th>
                    </>
                  ) : (
                    [0, 1, 2, 3].map((s) => <th key={s}>{name(s)}</th>)
                  )}
                </tr>
              </thead>
              <tbody>
                {history.map((r) => (
                  <tr key={r.round}>
                    <td>{r.round}</td>
                    <td>
                      <TrumpIcon trump={r.trump} deck={deck} size={14} />
                    </td>
                    {r.points.map((p, i) => (
                      <td key={i}>{p}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}

        <div className="actions">
          {historyOnly ? (
            <button className="btn primary" onClick={onClose}>
              Schliessen
            </button>
          ) : gameOver ? (
            <>
              {isHost ? (
                <button className="btn primary" onClick={onRestart}>
                  Neues Spiel
                </button>
              ) : (
                <p className="muted">Der Gastgeber kann ein neues Spiel starten.</p>
              )}
              <button className="btn ghost" onClick={onExit}>
                Zur Startseite
              </button>
            </>
          ) : mySeat >= 0 ? (
            <button className="btn primary" onClick={onNext}>
              Nächste Runde
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
