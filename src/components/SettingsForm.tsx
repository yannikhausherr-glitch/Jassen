import type { Settings } from '../game/types';
import { SuitIcon } from './SuitIcon';

interface Props {
  value: Settings;
  onChange: (patch: Partial<Settings>) => void;
  disabled?: boolean;
}

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: { value: T; label: React.ReactNode; hint?: string }[];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={o.value === value ? 'active' : ''}
          onClick={() => onChange(o.value)}
          disabled={disabled}
        >
          <span className="seg-label">{o.label}</span>
          {o.hint && <span className="seg-hint">{o.hint}</span>}
        </button>
      ))}
    </div>
  );
}

export function SettingsForm({ value, onChange, disabled }: Props) {
  return (
    <div className="settings">
      <div className="field" role="group">
        <span className="field-label">Modus</span>
        <Segmented
          disabled={disabled}
          value={value.mode}
          onChange={(mode) => onChange({ mode })}
          options={[
            { value: 'schieber', label: 'Schieber', hint: '2 gegen 2' },
            { value: 'differenzler', label: 'Differenzler', hint: 'Jeder für sich' },
            { value: 'coiffeur', label: 'Coiffeur', hint: '2 gegen 2, Tafel' },
          ]}
        />
      </div>

      <div className="field" role="group">
        <span className="field-label">Jasskarten</span>
        <Segmented
          disabled={disabled}
          value={value.deck}
          onChange={(deck) => onChange({ deck })}
          options={[
            {
              value: 'de',
              label: (
                <span className="deck-preview">
                  {[0, 1, 2, 3].map((s) => (
                    <SuitIcon key={s} suit={s as 0} deck="de" size={20} />
                  ))}
                </span>
              ),
              hint: 'Deutschschweizer',
            },
            {
              value: 'fr',
              label: (
                <span className="deck-preview">
                  {[0, 1, 2, 3].map((s) => (
                    <SuitIcon key={s} suit={s as 0} deck="fr" size={20} />
                  ))}
                </span>
              ),
              hint: 'Französisch',
            },
          ]}
        />
      </div>

      {value.mode === 'coiffeur' && (
        <p className="muted small mode-info">
          Jedes Team füllt seine Tafel: {value.deck === 'de' ? 'Rosen ×1, Schellen ×2, Schilten ×3, Eicheln ×4' : 'Herz ×1, Ecke ×2, Schaufel ×3, Kreuz ×4'},
          Obenabe ×5, Undenufe ×6{value.slalom ? ', Slalom ×7' : ''}. Jede Ansage einmal – gezählt wird nur das ansagende Team.
        </p>
      )}
      {value.mode !== 'differenzler' ? (
        <>
          {value.mode === 'schieber' && (
          <>
          <div className="field" role="group">
            <span className="field-label">Spiel bis</span>
            <Segmented
              disabled={disabled}
              value={value.target}
              onChange={(target) => onChange({ target })}
              options={[1000, 1500, 2500, 5000].map((v) => ({ value: v, label: String(v) }))}
            />
          </div>
          <div className="field" role="group">
            <span className="field-label">Zählweise</span>
            <Segmented
              disabled={disabled}
              value={value.multipliers}
              onChange={(multipliers) => onChange({ multipliers })}
              options={[
                { value: 'simple', label: 'Einfach', hint: 'alles ×1' },
                { value: 'classic', label: 'Klassisch', hint: value.deck === 'de' ? 'Schellen/Schilten ×2, Obe/Unde ×3, Slalom ×4' : 'Schaufel/Kreuz ×2, Obe/Unde ×3, Slalom ×4' },
              ]}
            />
          </div>
          </>
          )}
          <div className="field" role="group">
            <span className="field-label">Weisen & Stöck</span>
            <Segmented
              disabled={disabled}
              value={value.weis ? 'on' : 'off'}
              onChange={(v) => onChange({ weis: v === 'on' })}
              options={[
                { value: 'on', label: 'Mit Weis', hint: 'beim 1. Ausspielen wählbar' },
                { value: 'off', label: 'Ohne' },
              ]}
            />
          </div>
          <div className="field" role="group">
            <span className="field-label">Slalom</span>
            <Segmented
              disabled={disabled}
              value={value.slalom ? 'on' : 'off'}
              onChange={(v) => onChange({ slalom: v === 'on' })}
              options={[
                { value: 'on', label: 'Mit Slalom', hint: 'Stiche abwechselnd Obenabe / Undenufe' },
                { value: 'off', label: 'Ohne' },
              ]}
            />
          </div>
        </>
      ) : (
        <div className="field" role="group">
          <span className="field-label">Runden</span>
          <Segmented
            disabled={disabled}
            value={value.rounds}
            onChange={(rounds) => onChange({ rounds })}
            options={[4, 8, 12, 16].map((v) => ({ value: v, label: String(v) }))}
          />
        </div>
      )}
    </div>
  );
}
