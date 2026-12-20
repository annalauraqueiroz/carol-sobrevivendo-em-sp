import { CarolPortrait } from './CarolPortrait';
import { ACHIEVEMENTS } from '../data/achievements';

interface TitleScreenProps {
  hasSavedRun: boolean;
  savedDay: number;
  bestDay: number;
  bestScore: number;
  bestDistance: number;
  unlockedAchievements: string[];
  muted: boolean;
  onToggleMute: () => void;
  onStartNew: () => void;
  onContinue: () => void;
  onStartEndlessArcade: () => void;
}

export function TitleScreen({
  hasSavedRun,
  savedDay,
  bestDay,
  bestScore,
  bestDistance,
  unlockedAchievements,
  muted,
  onToggleMute,
  onStartNew,
  onContinue,
  onStartEndlessArcade,
}: TitleScreenProps) {
  return (
    <div style={{ textAlign: 'center', padding: '10px 4px' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
        <button className="icon-btn" onClick={onToggleMute}>
          {muted ? '🔇 SOM OFF' : '🔊 SOM 8-BIT ON'}
        </button>
      </div>

      <div
        className="pixel-label"
        style={{ color: '#ff6b9d', marginBottom: 8, letterSpacing: 1 }}
      >
        ★ EDIÇÃO ARCADE FARIA LIMA ★
      </div>

      <h1
        className="pixel-title"
        style={{ fontSize: 20, color: '#ffd166', margin: '0 0 14px', lineHeight: 1.55 }}
      >
        CAROL SOBREVIVENDO
        <br />
        EM SÃO PAULO
      </h1>

      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 16,
          marginBottom: 16,
          flexWrap: 'wrap',
        }}
      >
        <CarolPortrait mood="gelato" size={96} />
        <div className="pixel-box" style={{ textAlign: 'left', maxWidth: 420 }}>
          <div className="pixel-label" style={{ color: '#4cc9f0', marginBottom: 6 }}>
            MISSÃO DO MÊS:
          </div>
          <div style={{ fontSize: 20 }}>
            Ajude a <strong>Carol</strong> a sobreviver por <strong>30 dias</strong> trabalhando na{' '}
            <strong>Faria Lima</strong> enfrentando enchentes, ônibus que passam cedo, metrô lotado,
            reuniões sem fim e até batidas no carro!
          </div>
          <div style={{ fontSize: 18, color: '#ffd166', marginTop: 6 }}>
            🍨 Gelaterias e ☕ Cafeterias salvam a sanidade — mas tudo em SP custa caro!
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 18 }}>
        {hasSavedRun && (
          <button className="pixel-btn success" style={{ fontSize: 11, padding: '14px 18px' }} onClick={onContinue}>
            ▶ CONTINUAR (DIA {savedDay})
          </button>
        )}
        <button className="pixel-btn primary" style={{ fontSize: 11, padding: '14px 18px' }} onClick={onStartNew}>
          🎮 {hasSavedRun ? 'NOVO MÊS (30 DIAS)' : 'MODO HISTÓRIA (30 DIAS)'}
        </button>
        <button className="pixel-btn gold" style={{ fontSize: 11, padding: '14px 18px' }} onClick={onStartEndlessArcade}>
          🔥 CORRIDA INFINITA {bestDistance > 0 ? `(${bestDistance}m)` : ''}
        </button>
      </div>

      <div className="pixel-box" style={{ textAlign: 'left', marginBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          <span className="pixel-label" style={{ color: '#ffd166' }}>
            🏆 RECORDE: DIA {bestDay} • {bestDistance}m • {bestScore} PTS
          </span>
          <span className="pixel-label" style={{ color: '#06d6a0' }}>
            CONQUISTAS: {unlockedAchievements.length}/{ACHIEVEMENTS.length}
          </span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {ACHIEVEMENTS.map((a) => {
            const unlocked = unlockedAchievements.includes(a.id);
            return (
              <span
                key={a.id}
                className={`tag ${unlocked ? 'good' : ''}`}
                style={{ opacity: unlocked ? 1 : 0.45 }}
                title={a.description}
              >
                {unlocked ? a.emoji : '🔒'} {a.title}
              </span>
            );
          })}
        </div>
      </div>

      <div style={{ fontSize: 17, color: '#b6b0d6' }}>
        Funciona no <strong>PC</strong> (Setas / WASD / Espaço) e no <strong>Celular</strong> (toque na tela)
      </div>
    </div>
  );
}
