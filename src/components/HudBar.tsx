import { GameState, UpgradeId, WeatherType } from '../types/game';

interface HudBarProps {
  state: GameState;
  muted: boolean;
  onToggleMute: () => void;
  onOpenAchievements: () => void;
  onReturnTitle: () => void;
}

const WEATHER_LABELS: Record<WeatherType, { text: string; color: string }> = {
  sun: { text: '☀️ SOL NA FARIA LIMA', color: '#ffd166' },
  drizzle: { text: '🌧️ GAROA PAULISTANA', color: '#93c5fd' },
  storm: { text: '⛈️ ALERTA DE ENCHENTE', color: '#38bdf8' },
  strike: { text: '🚨 GREVE & CAOS EM SP', color: '#ff6b9d' },
};

const UPGRADE_PILLS: Record<UpgradeId, string> = {
  umbrella: '☂️ Guarda-chuva',
  bilhete_unico: '💳 Bilhete Único',
  sneakers: '👟 Tênis',
  decoy_phone: '📱 Celular Ladrão',
  car_insurance: '🚗 Seguro Auto',
  noise_cancel: '🎧 Fone NC',
};

const WEEKDAYS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];

export function HudBar({
  state,
  muted,
  onToggleMute,
  onOpenAchievements,
  onReturnTitle,
}: HudBarProps) {
  const weatherInfo = WEATHER_LABELS[state.weather];
  const ownedUpgrades = (Object.keys(state.upgrades) as UpgradeId[]).filter((id) => state.upgrades[id]);
  const weekday = WEEKDAYS[(state.day - 1) % 7];
  const isWeekend = state.day % 7 === 6 || state.day % 7 === 0;

  return (
    <div>
      <div className="top-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="day-badge">
            {state.endlessMode
              ? `👑 DIA ${state.day} (${weekday})`
              : `📅 DIA ${state.day}/30 (${weekday}${isWeekend ? ' • FDS!' : ''})`}
          </div>
          <div className="weather-badge" style={{ color: weatherInfo.color, borderColor: weatherInfo.color }}>
            {weatherInfo.text}
          </div>
        </div>
        <div className="header-actions">
          <button className="icon-btn" onClick={onOpenAchievements} title="Conquistas">
            🏆 {state.unlockedAchievements.length}
          </button>
          <button className="icon-btn" onClick={onToggleMute} title="Som 8-bit">
            {muted ? '🔇' : '🔊'}
          </button>
          <button className="icon-btn" onClick={onReturnTitle} title="Menu">
            🏠
          </button>
        </div>
      </div>

      <div className="hud-bar">
        <div className="hud-stat">
          <div className="hud-stat-top">
            <span>⚡ ENERGIA</span>
            <span style={{ color: '#ffd166' }}>{Math.round(state.stats.energy)}%</span>
          </div>
          <div className="stat-meter">
            <div className="stat-fill energy" style={{ width: `${Math.max(0, Math.min(100, state.stats.energy))}%` }} />
          </div>
        </div>

        <div className="hud-stat">
          <div className="hud-stat-top">
            <span>🧠 SANIDADE</span>
            <span style={{ color: '#4cc9f0' }}>{Math.round(state.stats.sanity)}%</span>
          </div>
          <div className="stat-meter">
            <div className="stat-fill sanity" style={{ width: `${Math.max(0, Math.min(100, state.stats.sanity))}%` }} />
          </div>
        </div>

        <div className="hud-stat">
          <div className="hud-stat-top">
            <span>💸 SALDO</span>
            <span style={{ color: '#b6b0d6', fontSize: 8 }}>LIM -300</span>
          </div>
          <div className={`money-val ${state.stats.money < 0 ? 'negative' : ''}`}>
            R$ {Math.round(state.stats.money)}
          </div>
        </div>

        <div className="hud-stat">
          <div className="hud-stat-top">
            <span>💼 RH / MORAL</span>
            <span>{state.stats.rhLives}/3</span>
          </div>
          <div className="hearts-row">
            {[0, 1, 2].map((idx) => (
              <span key={idx} style={{ opacity: idx < state.stats.rhLives ? 1 : 0.2 }}>
                ❤️
              </span>
            ))}
          </div>
        </div>
      </div>

      {ownedUpgrades.length > 0 && (
        <div className="inventory-bar">
          {ownedUpgrades.map((id) => (
            <span key={id} className="inv-pill">
              {UPGRADE_PILLS[id]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
