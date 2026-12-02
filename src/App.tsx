import { useEffect, useState } from 'react';
import { Home } from './components/Home';
import { Lobby } from './components/Lobby';
import { Table } from './components/Table';
import type { Settings } from './game/types';
import { getPlayerId, getStoredName, storeName } from './net/supabase';
import { createRoom, useLocalGame, useOnlineGame, type GameConnection } from './net/useGame';

type Screen = { kind: 'home' } | { kind: 'local'; settings: Settings; key: number } | { kind: 'online'; code: string };

const playerId = getPlayerId();

function setRoomInUrl(code: string | null) {
  const url = new URL(location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  history.replaceState(null, '', url);
}

export default function App() {
  const [name, setName] = useState(getStoredName());
  const urlCode = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? undefined;
  const [screen, setScreen] = useState<Screen>(() =>
    urlCode && getStoredName() ? { kind: 'online', code: urlCode } : { kind: 'home' },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => storeName(name.trim()), [name]);

  const goHome = () => {
    setRoomInUrl(null);
    setScreen({ kind: 'home' });
  };

  if (screen.kind === 'local') {
    return <LocalGame key={screen.key} settings={screen.settings} name={name.trim()} onExit={goHome} />;
  }
  if (screen.kind === 'online') {
    return (
      <OnlineGame
        code={screen.code}
        name={name.trim()}
        onExit={goHome}
        onMissing={() => {
          setError(`Raum ${screen.code} wurde nicht gefunden.`);
          goHome();
        }}
      />
    );
  }

  return (
    <Home
      name={name}
      onName={setName}
      initialCode={urlCode}
      busy={busy}
      error={error}
      onLocal={(settings) => setScreen({ kind: 'local', settings, key: Date.now() })}
      onJoin={(code) => {
        setError(null);
        setRoomInUrl(code);
        setScreen({ kind: 'online', code });
      }}
      onCreate={async (settings) => {
        setBusy(true);
        setError(null);
        try {
          const code = await createRoom(playerId, name.trim(), settings);
          setRoomInUrl(code);
          setScreen({ kind: 'online', code });
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e));
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}

function LocalGame({ settings, name, onExit }: { settings: Settings; name: string; onExit: () => void }) {
  const conn = useLocalGame(playerId, name, settings);
  return <GameView conn={conn} onExit={onExit} />;
}

function OnlineGame({ code, name, onExit, onMissing }: { code: string; name: string; onExit: () => void; onMissing: () => void }) {
  const conn = useOnlineGame(code, playerId, name);
  useEffect(() => {
    if (conn.status === 'missing') onMissing();
  }, [conn.status]); // eslint-disable-line react-hooks/exhaustive-deps
  return <GameView conn={conn} code={code} onExit={onExit} />;
}

function GameView({ conn, code, onExit }: { conn: GameConnection; code?: string; onExit: () => void }) {
  const { state, dispatch, error, clearError, status } = conn;

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(clearError, 3500);
    return () => clearTimeout(t);
  }, [error]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!state) {
    return (
      <main className="loading">
        <div className="spinner" />
        <p>Verbinde mit Raum {code} …</p>
      </main>
    );
  }

  return (
    <>
      {state.phase === 'lobby' && code ? (
        <Lobby state={state} code={code} playerId={playerId} dispatch={dispatch} onExit={onExit} />
      ) : (
        <Table state={state} playerId={playerId} code={code} dispatch={dispatch} onExit={onExit} status={status} />
      )}
      {error && (
        <div className="toast error" onClick={clearError}>
          {error}
        </div>
      )}
    </>
  );
}
