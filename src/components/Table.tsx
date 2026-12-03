import { useEffect, useMemo, useState } from 'react';
import { currentTrump, openCoiffeurTrumps, pendingSeats, seatOf } from '../game/engine';
import { coiffeurRowOf, coiffeurRows, isSlalom, isTeamMode, legalCards, meldCompact, meldLabel, meldShort, meldsText, multiplier, sameCard, sortHand, trumpName } from '../game/rules';
import type { Action, Card, GameState, Trump } from '../game/types';
import { CardBack, PlayingCard } from './PlayingCard';
import { RoundSummary } from './RoundSummary';
import { DirectionIcon, TrumpIcon } from './SuitIcon';
import { playerName, shortName, teamNames } from './names';

interface Props {
  state: GameState;
  playerId: string;
  code?: string;
  dispatch: (a: Action) => Promise<void>;
  onExit: () => void;
  status: string;
}

const POS = ['bottom', 'right', 'top', 'left'] as const;

export function Table({ state, playerId, code, dispatch, onExit, status }: Props) {
  const mySeatRaw = seatOf(state, playerId);
  const spectator = mySeatRaw < 0;
  const mySeat = spectator ? 0 : mySeatRaw;
  const { settings } = state;
  const deck = settings.deck;
  const teams = isTeamMode(settings.mode);
  const coiffeur = settings.mode === 'coiffeur';
  const rel = (seat: number) => (seat - mySeat + 4) % 4;
  const pending = pendingSeats(state);
  const myTurn = !spectator && state.phase === 'play' && state.turn === mySeat;

  const hand = useMemo(() => (spectator ? [] : sortHand(state.hands[mySeat], state.trump)), [state.hands, state.trump, mySeat, spectator]);
  const legal = useMemo(
    () => (myTurn && state.trump !== null ? legalCards(state.hands[mySeat], state.trick, currentTrump(state)) : []),
    [myTurn, state, mySeat],
  );

  // Toast für Ereignisse
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!state.event) return;
    setToast(state.event.text);
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [state.event?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const [confirmExit, setConfirmExit] = useState(false);
  const [showScores, setShowScores] = useState(false);

  const showingLast = state.trick.length === 0 && state.lastTrick && state.phase === 'play';
  const centerCards = showingLast ? state.lastTrick!.cards : state.trick;
  // Weisen: im ersten Stich kann man wählen, welche Weise man zeigt
  const myMelds = useMemo(
    () => (spectator ? [] : state.pendingWeis.find((w) => w.seat === mySeat)?.melds ?? []),
    [state.pendingWeis, mySeat, spectator],
  );
  const canWeis = !spectator && state.phase === 'play' && state.tricksPlayed === 0 && myMelds.length > 0 && !state.trick.some((p) => p.seat === mySeat);
  const [weisPick, setWeisPick] = useState<number[]>([]);
  useEffect(() => setWeisPick(myMelds.map((_, i) => i)), [myMelds]);
  const toggleWeis = (i: number) => setWeisPick((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
  const play = (card: Card) =>
    dispatch({ type: 'play', by: playerId, card, ...(canWeis && weisPick.length ? { weis: weisPick } : {}) });

  const teamLabel = (t: number) => teamNames(state, t, true);
  const slalomNow = state.trump !== null && isSlalom(state.trump) && state.phase === 'play' ? (currentTrump(state) as 'obe' | 'unde') : null;
  const coiffeurTable = coiffeurRows(settings);
  // Faktor einer Ansage: Coiffeur = Zeile der Tafel, Schieber = Zählweise
  const multFor = (t: Trump) =>
    coiffeur ? coiffeurTable[coiffeurRowOf(coiffeurTable, t)]?.mult ?? 1 : teams ? multiplier(t, deck, settings.multipliers) : 1;
  const mult = state.trump !== null ? multFor(state.trump) : 1;
  const trumpOptions: Trump[] = coiffeur
    ? openCoiffeurTrumps(state, mySeat % 2)
    : ([0, 1, 2, 3, 'obe', 'unde', ...(settings.slalom ? ['slalomObe', 'slalomUnde'] : [])] as Trump[]);

  return (
    <div className={`table-screen deck-${deck}`}>
      <header className="topbar">
        <button className="icon-btn" onClick={() => setConfirmExit(true)} aria-label="Spiel verlassen">
          ✕
        </button>
        <div className={`trump-badge ${state.trump !== null && isSlalom(state.trump) ? "is-slalom" : ""}`} title={state.trump !== null ? trumpName(state.trump, deck) : "Trumpf"}>
          {state.trump !== null ? (
            <>
              <TrumpIcon trump={state.trump} deck={deck} />
              <span className="trump-name">{isSlalom(state.trump) ? 'Slalom' : trumpName(state.trump, deck)}</span>
              {slalomNow && (
                <span className="slalom-now" title={slalomNow === 'obe' ? 'Dieser Stich: Obenabe' : 'Dieser Stich: Undenufe'}>
                  jetzt <DirectionIcon dir={slalomNow} size={16} />
                </span>
              )}
              {mult > 1 && <span className="mult">×{mult}</span>}
            </>
          ) : (
            <span className="muted">Trumpf offen</span>
          )}
        </div>
        <button className="scorebar" onClick={() => setShowScores(true)} aria-label="Punkte anzeigen">
          {teams ? (
            [0, 1].map((t) => (
              <span key={t} className={`score team-${t} ${!spectator && t === mySeat % 2 ? 'mine' : ''}`}>
                <span className="score-label" title={teamNames(state, t)}>{teamLabel(t)}</span>
                <span className="score-value">
                  <strong>{state.scores[t]}</strong>
                  {state.phase === 'play' && <span className="score-live">+{state.cardPoints[t]}</span>}
                </span>
              </span>
            ))
          ) : (
            <span className="score">
              <span className="score-label">Runde</span>
              <strong>
                {state.round}/{settings.rounds}
              </strong>
            </span>
          )}
          {settings.mode === 'schieber' && <span className="score-target">/ {settings.target}</span>}
        </button>
      </header>

      <div className="felt">
        {[1, 2, 3].map((r) => {
          const seat = (mySeat + r) % 4;
          const p = state.seats[seat];
          const count = state.hands[seat]?.length ?? 0;
          return (
            <div key={seat} className={`opponent pos-${POS[r]} ${pending.includes(seat) ? 'active' : ''}`}>
              <PlayerTag state={state} seat={seat} name={p?.name ?? '—'} bot={p?.bot} teams={teams} mySeat={mySeat} />
              <div className="mini-hand">
                {Array.from({ length: count }).map((_, i) => (
                  <CardBack key={i} className="mini" />
                ))}
              </div>
            </div>
          );
        })}

        <div className={`trick ${showingLast ? 'faded' : ''}`}>
          {centerCards.map((p) => (
            <PlayingCard
              key={`${p.seat}-${p.card.s}-${p.card.r}`}
              card={p.card}
              deck={deck}
              className={`trick-card at-${POS[rel(p.seat)]}`}
              highlight={!!showingLast && state.lastTrick!.winner === p.seat}
            />
          ))}
          {slalomNow && (
            <div className="direction-chip">
              <DirectionIcon dir={slalomNow} size={16} /> Stich {state.tricksPlayed + 1}: {slalomNow === 'obe' ? 'Obenabe' : 'Undenufe'}
            </div>
          )}
          {state.phase === 'play' && state.trick.length === 0 && !state.lastTrick && (
            <div className="trick-hint">{myTurn ? 'Du spielst aus' : `${state.seats[state.turn]?.name} spielt aus`}</div>
          )}
        </div>

        {/* Gewertete Weise: kompakt unten rechts, nur was zählt */}
        {teams && state.phase === 'play' && state.weis && (
          <aside className={`weis-box team-${state.weis.team}`} aria-label="Gewerteter Weis">
            <div className="weis-box-head">
              <span>Weis {teamNames(state, state.weis.team, true)}</span>
              <strong>+{state.weis.points}</strong>
            </div>
            {state.weis.entries.flatMap((e) =>
              e.melds.map((m, i) => (
                <div key={`${e.seat}-${i}`} className="weis-box-line">
                  <span className="weis-box-who">{shortName(playerName(state, e.seat))}</span>
                  <span className="weis-box-what">{meldCompact(m, deck)}</span>
                  <span className="weis-box-pts">{m.points}</span>
                </div>
              )),
            )}
          </aside>
        )}

        {!teams && state.phase === 'play' && !spectator && (
          <div className="predict-banner">
            Deine Schätzung: <strong>{state.predictions[mySeat]}</strong> · bisher <strong>{state.cardPoints[mySeat]}</strong>
          </div>
        )}
      </div>

      <div className={`my-area ${pending.includes(mySeat) && !spectator ? 'active' : ''}`}>
        {!spectator && (
          <PlayerTag state={state} seat={mySeat} name="Du" teams={teams} mySeat={mySeat} />
        )}
        {spectator ? (
          <p className="muted">Du schaust zu.</p>
        ) : (
          <div className="hand" style={{ ['--n' as string]: hand.length }}>
            {hand.map((c, i) => {
              const ok = legal.some((l) => sameCard(l, c));
              return (
                <PlayingCard
                  key={`${c.s}-${c.r}`}
                  card={c}
                  deck={deck}
                  playable={myTurn && ok}
                  disabled={myTurn && !ok}
                  trump={state.trump === c.s}
                  onClick={myTurn && ok ? () => play(c) : undefined}
                  className="hand-card"
                  style={{ ['--i' as string]: i }}
                />
              );
            })}
          </div>
        )}
        {myTurn && <div className="your-turn">Du bist am Zug</div>}
        {canWeis && (
          <div className="weis-picker" role="group" aria-label="Weisen">
            <span className="weis-title">{myTurn ? 'Weisen? Mit der nächsten Karte:' : 'Du hast Weis – wähle, was du weisen willst:'}</span>
            <div className="weis-options">
              {myMelds.map((m, i) => (
                <label key={i} className={`weis-chip ${weisPick.includes(i) ? 'on' : ''}`}>
                  <input type="checkbox" checked={weisPick.includes(i)} onChange={() => toggleWeis(i)} />
                  {meldLabel(m, deck)} <strong>{m.points}</strong>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {state.phase === 'trump' && !spectator && pending[0] === mySeat && (
        <TrumpPicker
          deck={deck}
          canPush={!state.pushed}
          pushedFrom={state.pushed ? state.seats[state.chooser]?.name : undefined}
          options={trumpOptions}
          multFor={multFor}
          title={coiffeur ? 'Was spielt ihr? (Coiffeur-Tafel)' : 'Trumpf ansagen'}
          onChoose={(trump) => dispatch({ type: 'chooseTrump', by: playerId, trump })}
          onPush={() => dispatch({ type: 'push', by: playerId })}
        />
      )}
      {state.phase === 'trump' && (spectator || pending[0] !== mySeat) && (
        <div className="waiting-chip">{state.seats[pending[0]]?.name} wählt Trumpf …</div>
      )}

      {state.phase === 'predict' && !spectator && state.predictions[mySeat] === null && (
        <PredictDialog trump={state.trump!} deck={deck} onSubmit={(value) => dispatch({ type: 'predict', by: playerId, value })} />
      )}
      {state.phase === 'predict' && (spectator || state.predictions[mySeat] !== null) && (
        <div className="waiting-chip">Warte auf Schätzungen von {pending.map((s) => state.seats[s]?.name).join(', ')} …</div>
      )}

      {(state.phase === 'roundEnd' || state.phase === 'gameOver') && (
        <RoundSummary
          state={state}
          mySeat={spectator ? -1 : mySeat}
          isHost={state.hostId === playerId}
          onNext={() => dispatch({ type: 'nextRound', by: playerId })}
          onRestart={() => dispatch({ type: 'restart', by: playerId })}
          onExit={onExit}
        />
      )}

      {showScores && (
        <RoundSummary state={state} mySeat={spectator ? -1 : mySeat} isHost={false} historyOnly onClose={() => setShowScores(false)} />
      )}

      {confirmExit && (
        <div className="modal-backdrop" onClick={() => setConfirmExit(false)}>
          <div className="modal small" onClick={(e) => e.stopPropagation()}>
            <h2>Tisch verlassen?</h2>
            <p className="muted">
              {code ? 'Ein Bot übernimmt deinen Platz. Mit dem Raum-Code kannst du später nicht mehr einsteigen.' : 'Das Übungsspiel wird beendet.'}
            </p>
            <div className="actions">
              <button className="btn ghost" onClick={() => setConfirmExit(false)}>
                Bleiben
              </button>
              <button
                className="btn danger"
                onClick={async () => {
                  if (code && !spectator) await dispatch({ type: 'leave', by: playerId });
                  onExit();
                }}
              >
                Verlassen
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && state.phase !== 'roundEnd' && state.phase !== 'gameOver' && <div className="toast">{toast}</div>}
      {code && (
        <div className="room-chip">
          Raum {code}
          {status === 'polling' && <span title="Realtime nicht verbunden – lade regelmässig nach"> · ⟳</span>}
        </div>
      )}
    </div>
  );
}

function PlayerTag({
  state,
  seat,
  name,
  bot,
  teams,
  mySeat,
}: {
  state: GameState;
  seat: number;
  name: string;
  bot?: boolean;
  teams: boolean;
  mySeat: number;
}) {
  const isDealer = state.dealer === seat;
  const isChooser = teams && state.trump !== null && (state.pushed ? (state.chooser + 2) % 4 : state.chooser) === seat;
  const partner = teams && seat !== mySeat && seat % 2 === mySeat % 2;
  return (
    <div className={`player-tag ${teams ? `team-${seat % 2}` : ''}`}>
      <span className="pname">
        {bot ? '🤖 ' : ''}
        {name}
      </span>
      {partner && <span className="tag">Partner</span>}
      {isDealer && <span className="tag" title="Geber">G</span>}
      {isChooser && <span className="tag trump-tag" title="Hat Trumpf angesagt">T</span>}
      {teams && state.phase === 'play' && state.tricksPlayed === 0 && (() => {
        const w = (state.declaredWeis ?? []).find((d) => d.seat === seat);
        return w ? (
          <span className="tag weis-tag" title={meldsText(w.melds, state.settings.deck)}>
            {w.melds.map((m) => meldShort(m, state.settings.deck)).join(' + ')} · {w.melds.reduce((a, m) => a + m.points, 0)}
          </span>
        ) : null;
      })()}
      {!teams && state.phase !== 'predict' && state.cardPoints[seat] !== undefined && state.phase === 'play' && (
        <span className="tag">{state.cardPoints[seat]} P.</span>
      )}
    </div>
  );
}

function TrumpPicker({
  deck,
  canPush,
  pushedFrom,
  options,
  multFor,
  title,
  onChoose,
  onPush,
}: {
  deck: GameState['settings']['deck'];
  canPush: boolean;
  pushedFrom?: string;
  options: Trump[];
  multFor: (t: Trump) => number;
  title: string;
  onChoose: (t: Trump) => void;
  onPush: () => void;
}) {
  return (
    <div className="sheet">
      <h2>{pushedFrom ? `${pushedFrom} hat geschoben – du musst ansagen` : title}</h2>
      <div className="trump-grid">
        {options.map((t) => {
          const m = multFor(t);
          return (
            <button key={String(t)} className="trump-option" onClick={() => onChoose(t)}>
              <TrumpIcon trump={t} deck={deck} size={34} />
              <span>{trumpName(t, deck)}</span>
              {m > 1 && <span className="mult">×{m}</span>}
            </button>
          );
        })}
      </div>
      {canPush && (
        <button className="btn ghost wide" onClick={onPush}>
          Schieben ↔ Partner
        </button>
      )}
    </div>
  );
}

function PredictDialog({ trump, deck, onSubmit }: { trump: Trump; deck: GameState['settings']['deck']; onSubmit: (v: number) => void }) {
  const [value, setValue] = useState(40);
  return (
    <div className="sheet">
      <h2>
        Trumpf: <TrumpIcon trump={trump} deck={deck} /> {trumpName(trump, deck)}
      </h2>
      <p className="muted">Wie viele Punkte machst du in dieser Runde? (0–157)</p>
      <div className="predict-row">
        <button className="btn small" onClick={() => setValue((v) => Math.max(0, v - 5))}>
          −5
        </button>
        <input
          className="input predict-input"
          type="number"
          inputMode="numeric"
          min={0}
          max={157}
          value={value}
          onChange={(e) => setValue(Math.max(0, Math.min(157, Number(e.target.value) || 0)))}
        />
        <button className="btn small" onClick={() => setValue((v) => Math.min(157, v + 5))}>
          +5
        </button>
      </div>
      <input type="range" min={0} max={157} value={value} onChange={(e) => setValue(Number(e.target.value))} className="range" />
      <button className="btn primary wide" onClick={() => onSubmit(value)}>
        Schätzung abgeben
      </button>
    </div>
  );
}
