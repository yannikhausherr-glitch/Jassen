import { useState } from 'react';
import { DEFAULT_SETTINGS } from '../game/engine';
import type { Settings } from '../game/types';
import { onlineAvailable } from '../net/supabase';
import { SettingsForm } from './SettingsForm';
import { SuitIcon } from './SuitIcon';

interface Props {
  name: string;
  onName: (n: string) => void;
  initialCode?: string;
  busy: boolean;
  error: string | null;
  onCreate: (settings: Settings) => void;
  onJoin: (code: string) => void;
  onLocal: (settings: Settings) => void;
}

export function Home({ name, onName, initialCode, busy, error, onCreate, onJoin, onLocal }: Props) {
  const [tab, setTab] = useState<'new' | 'join'>(initialCode ? 'join' : 'new');
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      const saved = localStorage.getItem('jass.settings');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });
  const [code, setCode] = useState(initialCode ?? '');
  const nameOk = name.trim().length > 0;

  const update = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    try {
      localStorage.setItem('jass.settings', JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  return (
    <main className="home">
      <header className="brand">
        <div className="brand-suits">
          <SuitIcon suit={0} deck="de" size={34} />
          <SuitIcon suit={1} deck="de" size={34} />
          <SuitIcon suit={2} deck="de" size={34} />
          <SuitIcon suit={3} deck="de" size={34} />
        </div>
        <h1>Jass</h1>
        <p>Online mit Freunden jassen – Schieber oder Differenzler.</p>
      </header>

      <section className="panel">
        <label className="field">
          <span className="field-label">Dein Name</span>
          <input
            className="input"
            value={name}
            maxLength={20}
            placeholder="z. B. Vreni"
            onChange={(e) => onName(e.target.value)}
            autoFocus={!name}
          />
        </label>

        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'new'} className={tab === 'new' ? 'active' : ''} onClick={() => setTab('new')}>
            Neues Spiel
          </button>
          <button role="tab" aria-selected={tab === 'join'} className={tab === 'join' ? 'active' : ''} onClick={() => setTab('join')}>
            Beitreten
          </button>
        </div>

        {tab === 'new' ? (
          <>
            <SettingsForm value={settings} onChange={update} />
            <div className="actions">
              <button className="btn primary" disabled={!nameOk || busy || !onlineAvailable} onClick={() => onCreate(settings)}>
                {busy ? 'Erstelle Raum …' : 'Online-Raum erstellen'}
              </button>
              <button className="btn ghost" disabled={!nameOk} onClick={() => onLocal(settings)}>
                Gegen Bots üben
              </button>
            </div>
          </>
        ) : (
          <form
            className="join"
            onSubmit={(e) => {
              e.preventDefault();
              if (nameOk && code.trim()) onJoin(code.trim().toUpperCase());
            }}
          >
            <label className="field">
              <span className="field-label">Raum-Code</span>
              <input
                className="input code-input"
                value={code}
                maxLength={5}
                placeholder="ABCDE"
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              />
            </label>
            <button className="btn primary" type="submit" disabled={!nameOk || code.length < 5 || !onlineAvailable}>
              Beitreten
            </button>
          </form>
        )}

        {!onlineAvailable && (
          <p className="notice">
            Online-Modus ist noch nicht eingerichtet: Lege eine <code>.env</code> mit <code>VITE_SUPABASE_URL</code> und{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> an (siehe README). Gegen Bots kannst du trotzdem spielen.
          </p>
        )}
        {error && <p className="notice error">{error}</p>}
      </section>
    </main>
  );
}
