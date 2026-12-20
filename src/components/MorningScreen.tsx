import { GameState, TransportMode } from '../types/game';
import { CarolPortrait } from './CarolPortrait';

interface MorningScreenProps {
  state: GameState;
  onSelectTransport: (mode: TransportMode) => void;
  onMorningCoffee: (price: number, energy: number, sanity: number, name: string) => void;
}

export function MorningScreen({ state, onSelectTransport, onMorningCoffee }: MorningScreenProps) {
  const discount = state.upgrades.bilhete_unico ? 0.6 : 1;
  const busPrice = Math.max(2, Math.round(5 * discount));
  const metroPrice = Math.max(2, Math.round(5 * discount));
  const uberPrice = state.weather === 'storm' || state.weather === 'strike' ? 52 : state.weather === 'drizzle' ? 36 : 28;

  const weekLabel =
    state.day <= 7
      ? 'SEMANA 1 • AINDA TEM SALDO'
      : state.day <= 15
        ? 'SEMANA 2 • CADÊ O VR?'
        : state.day <= 23
          ? 'SEMANA 3 • ALERTA DE PERRENGUE'
          : state.day <= 30
            ? 'SEMANA 4 • RETA FINAL PRO SALÁRIO'
            : 'MODO INFINITO • LENDA DE SP';

  const specialDayNote =
    state.day === 15
      ? '💰 HOJE CAIU A QUINZENA (+R$ 450)!'
      : state.day === 19
        ? '⛈️ EVENTO ESPECIAL: SEXTA CHUVOSA NA FARIA LIMA!'
        : state.day === 26
          ? '🚨 EVENTO ESPECIAL: SEXTA DE GREVE + CAOS NO TRÂNSITO!'
          : state.day === 30
            ? '🏁 ÚLTIMO DIA DO MÊS! SOBREVIVA HOJE PRO SALÁRIO CAIR!'
            : null;

  return (
    <div>
      <div className="carol-portrait-row">
        <CarolPortrait mood={state.carolMood} size={78} />
        <div className="speech-bubble">
          <div className="speech-speaker">CAROL • {weekLabel}</div>
          <div>"{state.carolQuote}"</div>
          {specialDayNote && (
            <div className="pixel-label" style={{ color: '#ffd166', marginTop: 6 }}>
              {specialDayNote}
            </div>
          )}
        </div>
      </div>

      {/* Optional paid morning cafeteria stop */}
      <div className="pixel-box" style={{ marginBottom: 12, background: '#261d24', borderColor: '#0a0914' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div className="pixel-label" style={{ color: '#e0a96d', marginBottom: 4 }}>
              ☕ PASSAR NA CAFETERIA ANTES DE SAIR?
            </div>
            <div style={{ fontSize: 18, color: '#d7c6b8' }}>
              Recupera Energia e Sanidade antes do trajeto — mas tudo em SP é pago!
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className="pixel-btn coffee"
              style={{ fontSize: 9, padding: '8px 10px' }}
              disabled={state.stats.money - 14 < -300}
              onClick={() => onMorningCoffee(14, 20, 10, 'Espresso na Cafeteria')}
            >
              ☕ Espresso (-R$ 14)
            </button>
            <button
              className="pixel-btn coffee"
              style={{ fontSize: 9, padding: '8px 10px' }}
              disabled={state.stats.money - 28 < -300}
              onClick={() => onMorningCoffee(28, 22, 24, 'Cappuccino + Pão de Queijo')}
            >
              🥐 Cappuccino (-R$ 28)
            </button>
          </div>
        </div>
      </div>

      <div className="pixel-title" style={{ fontSize: 11, color: '#ffd166', marginBottom: 8 }}>
        COMO A CAROL VAI PRA FARIA LIMA HOJE?
      </div>

      <div className="transport-grid">
        <button className="choice-card" onClick={() => onSelectTransport('walk')}>
          <div className="choice-title">
            <span>🏃‍♀️ IR A PÉ</span>
            <span style={{ color: '#06d6a0' }}>R$ 0</span>
          </div>
          <div className="choice-desc">
            Minigame <strong>Corrida da Faria Lima</strong>! Desvie de poças, patinetes, obras e pombos. Dá pra achar moedas!
          </div>
          <div className="choice-tags">
            <span className="tag good">Grátis + Moedas</span>
            <span className="tag warn">{state.upgrades.sneakers ? 'Energia -10 (Tênis!)' : 'Gasta mais Energia'}</span>
          </div>
        </button>

        <button
          className="choice-card"
          disabled={state.stats.money - busPrice < -300}
          onClick={() => onSelectTransport('bus')}
        >
          <div className="choice-title">
            <span>🚌 PEGAR ÔNIBUS</span>
            <span style={{ color: '#ffd166' }}>R$ {busPrice}</span>
          </div>
          <div className="choice-desc">
            Minigame <strong>Mapa do Bairro!</strong> Saia de casa e corra pelas ruas atrás do ônibus — cada vez ele aparece num ponto diferente!
          </div>
          <div className="choice-tags">
            <span className="tag info">Mapa Interativo 🗺️</span>
            <span className="tag good">Econômico</span>
          </div>
        </button>

        <button
          className="choice-card"
          disabled={state.stats.money - metroPrice < -300}
          onClick={() => onSelectTransport('metro')}
        >
          <div className="choice-title">
            <span>🚇 METRÔ (L. AMARELA)</span>
            <span style={{ color: '#ffd166' }}>R$ {metroPrice}</span>
          </div>
          <div className="choice-desc">
            Minigame <strong>Baldeação no Metrô</strong>! Desvie da muvuca, acerte as linhas e saídas — cuidado pra não pegar o metrô errado!
          </div>
          <div className="choice-tags">
            <span className="tag good">Imune à Chuva</span>
            {state.weather === 'strike' ? (
              <span className="tag bad">LOTADO (GREVE!)</span>
            ) : (
              <span className="tag warn">Horário de Pico</span>
            )}
          </div>
        </button>

        <button
          className="choice-card"
          disabled={state.stats.money - uberPrice < -300}
          onClick={() => onSelectTransport('car_uber')}
        >
          <div className="choice-title">
            <span>🚗 CARRO / APP</span>
            <span style={{ color: '#ff7b89' }}>R$ {uberPrice}</span>
          </div>
          <div className="choice-desc">
            Encara o <strong>trânsito da Marginal</strong> (animação interativa!). Poupa energia, mas é caro e tem risco de atraso ou <em>baterem no carro</em>!
          </div>
          <div className="choice-tags">
            <span className="tag bad">{state.weather === 'storm' ? 'Dinâmico 3x!' : 'Caro'}</span>
            <span className="tag good">Poupa Energia</span>
          </div>
        </button>
      </div>
    </div>
  );
}
