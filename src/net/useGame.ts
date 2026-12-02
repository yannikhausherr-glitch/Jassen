import { useCallback, useEffect, useRef, useState } from 'react';
import { applyAction, createGame, GameError } from '../game/engine';
import { botAction } from '../game/bot';
import type { Action, GameState, Settings } from '../game/types';
import { randomRoomCode, supabase } from './supabase';

type Dispatch = (action: Action) => Promise<void>;

export interface GameConnection {
  state: GameState | null;
  dispatch: Dispatch;
  error: string | null;
  clearError: () => void;
  status: 'connecting' | 'live' | 'polling' | 'local' | 'missing';
}

interface Snapshot {
  state: GameState;
  version: number;
}

const BOT_DELAY = 750;
const TRICK_PAUSE = 1300;

/** Lässt Bots ziehen. Läuft nur beim Gastgeber, damit Bots nicht doppelt spielen. */
function useBots(state: GameState | null, isDriver: boolean, dispatch: Dispatch) {
  useEffect(() => {
    if (!state || !isDriver) return;
    const action = botAction(state);
    if (!action) return;
    // Nach einem fertigen Stich etwas länger warten, damit man ihn sieht
    const delay = state.trick.length === 0 && state.lastTrick ? TRICK_PAUSE : BOT_DELAY;
    const t = setTimeout(() => void dispatch(action), delay);
    return () => clearTimeout(t);
  }, [state, isDriver, dispatch]);
}

/** Lokales Spiel gegen 3 Bots (ohne Datenbank) */
export function useLocalGame(playerId: string, name: string, settings: Settings): GameConnection {
  const [state, setState] = useState<GameState>(() => {
    let s = createGame(playerId, name, settings);
    for (const seat of [1, 2, 3]) s = applyAction(s, { type: 'addBot', by: playerId, seat });
    return applyAction(s, { type: 'start', by: playerId });
  });
  const [error, setError] = useState<string | null>(null);
  const ref = useRef(state);
  ref.current = state;

  const dispatch = useCallback<Dispatch>(async (action) => {
    try {
      const next = applyAction(ref.current, action);
      ref.current = next;
      setState(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useBots(state, true, dispatch);
  return { state, dispatch, error, clearError: () => setError(null), status: 'local' };
}

export async function createRoom(playerId: string, name: string, settings: Settings): Promise<string> {
  if (!supabase) throw new Error('Supabase ist nicht konfiguriert');
  for (let i = 0; i < 5; i++) {
    const code = randomRoomCode();
    const { error } = await supabase.from('rooms').insert({ code, state: createGame(playerId, name, settings), version: 0 });
    if (!error) return code;
    if (error.code !== '23505') throw new Error(error.message);
  }
  throw new Error('Konnte keinen Raum erstellen');
}

/** Online-Spiel über eine Supabase-Zeile mit optimistischer Versionierung */
export function useOnlineGame(code: string, playerId: string, name: string): GameConnection {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<GameConnection['status']>('connecting');
  const ref = useRef<Snapshot | null>(null);

  const accept = useCallback((next: Snapshot) => {
    if (!ref.current || next.version > ref.current.version) {
      ref.current = next;
      setSnap(next);
    }
  }, []);

  const fetchRoom = useCallback(async () => {
    if (!supabase) return null;
    const { data, error } = await supabase.from('rooms').select('state, version').eq('code', code).maybeSingle();
    if (error) {
      setError(error.message);
      return null;
    }
    if (!data) {
      setStatus('missing');
      return null;
    }
    const s = { state: data.state as GameState, version: data.version as number };
    accept(s);
    return s;
  }, [code, accept]);

  const dispatch = useCallback<Dispatch>(
    async (action) => {
      if (!supabase) return;
      for (let attempt = 0; attempt < 6; attempt++) {
        const cur = ref.current ?? (await fetchRoom());
        if (!cur) return;
        let next: GameState;
        try {
          next = applyAction(cur.state, action);
        } catch (e) {
          // Nach einem Konflikt kann die Aktion hinfällig sein – nur beim ersten Versuch melden
          if (attempt === 0 || !(e instanceof GameError)) setError(e instanceof Error ? e.message : String(e));
          return;
        }
        if (next === cur.state) return;
        const { data, error } = await supabase
          .from('rooms')
          .update({ state: next, version: cur.version + 1, updated_at: new Date().toISOString() })
          .eq('code', code)
          .eq('version', cur.version)
          .select('state, version')
          .maybeSingle();
        if (error) {
          setError(error.message);
          return;
        }
        if (data) {
          accept({ state: data.state as GameState, version: data.version as number });
          return;
        }
        // Versionskonflikt: neu laden und nochmals versuchen
        await fetchRoom();
      }
      setError('Konflikt beim Speichern – bitte nochmals versuchen');
    },
    [code, fetchRoom, accept],
  );

  // Laden, beitreten und Realtime abonnieren
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    const client = supabase;

    (async () => {
      const s = await fetchRoom();
      if (cancelled || !s) return;
      if (!s.state.seats.some((p) => p?.id === playerId)) {
        await dispatch({ type: 'join', by: playerId, name });
      }
    })();

    const channel = client
      .channel(`room-${code}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `code=eq.${code}` }, (payload) => {
        const row = payload.new as { state: GameState; version: number };
        accept({ state: row.state, version: row.version });
      })
      .subscribe((st) => {
        if (cancelled) return;
        if (st === 'SUBSCRIBED') {
          setStatus((prev) => (prev === 'missing' ? prev : 'live'));
          void fetchRoom();
        } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') {
          setStatus((prev) => (prev === 'missing' ? prev : 'polling'));
        }
      });

    // Sicherheitsnetz: regelmässig nachladen (falls Realtime hängt)
    const poll = setInterval(() => void fetchRoom(), 4000);
    const onFocus = () => void fetchRoom();
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      clearInterval(poll);
      window.removeEventListener('focus', onFocus);
      void client.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, playerId]);

  const state = snap?.state ?? null;
  useBots(state, !!state && state.hostId === playerId, dispatch);

  return { state, dispatch, error, clearError: () => setError(null), status };
}
