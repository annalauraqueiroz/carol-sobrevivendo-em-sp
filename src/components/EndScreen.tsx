import { GameState } from '../types/game';
import { CarolPortrait } from './CarolPortrait';
import { audio } from '../engine/audio';

interface EndScreenProps {
  state: GameState;
  isVictory: boolean;
  onContinueEndless: () => void;
  onRestart: () => void;
}

export function EndScreen({ state, isVictory, onContinueEndless, onRestart }: EndScreenProps) {
  return (
    <div style={{ textAlign: 'center', padding: '14px 6px' }}>
      <div className="pixel-label" style={{ color: isVictory ? '#06d6a0' : '#ff6b9d', marginBottom: 8 }}>
        {isVictory ? '★ 5º DIA ÚTIL CONCLUÍDO! ★' : '✖ FIM DA LINHA EM SÃO PAULO ✖'}
      </div>

      <h2
        className="pixel-title"
        style={{ fontSize: 18, color: isVictory ? '#ffd166' : '#ff5c77', margin: '0 0 14px' }}
      >
        {isVictory ? 'CAIU O SALÁRIO! 🎉' : 'GAME OVER PAULISTANO'}
      </h2>

      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
        <CarolPortrait mood={isVictory ? 'gelato' : 'panic'} size={104} />
      </div>

      <div className="pixel-box" style={{ maxWidth: 520, margin: '0 auto 16px', textAlign: 'left' }}>
        <div style={{ fontSize: 22, marginBottom: 10, color: '#fff' }}>
          {isVictory
            ? 'A Carol venceu 30 dias de Faria Lima, enchentes, metrô lotado e perrengues de SP! O salário caiu na conta e já dá pra comemorar com muito gelato!'
            : state.gameOverReason || 'São Paulo foi intensa demais dessa vez!'}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, fontSize: 19 }}>
          <div>📅 Dia alcançado: <strong>{state.day}</strong></div>
          <div>⭐ Pontuação: <strong>{state.score}</strong></div>
          <div>💸 Saldo final: <strong>R$ {Math.round(state.stats.money)}</strong></div>
          <div>🍨 Gelatos: <strong>{state.counters.gelatosEaten}</strong></div>
          <div>☕ Cafeterias: <strong>{state.counters.coffeesDrunk}</strong></div>
          <div>💼 Dias perfeitos: <strong>{state.counters.perfectWorkDays}</strong></div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        {isVictory && (
          <button
            className="pixel-btn gold"
            style={{ fontSize: 11, padding: '14px 18px' }}
            onClick={() => {
              audio.playVictory();
              onContinueEndless();
            }}
          >
            👑 CONTINUAR NO MODO INFINITO (DIA 31+)
          </button>
        )}
        <button
          className="pixel-btn primary"
          style={{ fontSize: 11, padding: '14px 18px' }}
          onClick={() => {
            audio.playClick();
            onRestart();
          }}
        >
          🔄 JOGAR NOVO MÊS
        </button>
      </div>
    </div>
  );
}
