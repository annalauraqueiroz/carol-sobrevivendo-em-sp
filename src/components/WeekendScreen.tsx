import { useState } from 'react';
import { CarolMood, GameState } from '../types/game';
import { CarolPortrait } from './CarolPortrait';
import { audio } from '../engine/audio';

export interface WeekendChoiceResult {
  id: 'rest' | 'barzinho' | 'passeio';
  energyDelta: number;
  sanityDelta: number;
  moneyDelta: number;
  scoreBonus: number;
  mood: CarolMood;
  logText: string;
  quote: string;
}

interface WeekendScreenProps {
  state: GameState;
  onResolve: (result: WeekendChoiceResult) => void;
}

export function WeekendScreen({ state, onResolve }: WeekendScreenProps) {
  const [picked, setPicked] = useState<WeekendChoiceResult | null>(null);
  const isSaturday = state.day % 7 === 6;
  const dayName = isSaturday ? 'SÁBADO' : 'DOMINGO';

  const canAffordBar = state.stats.money - 300 >= -300;
  const canAffordPasseio = state.stats.money - 85 >= -300;

  const choose = (choice: WeekendChoiceResult) => {
    if (choice.id === 'barzinho') audio.playVictory();
    else if (choice.id === 'passeio') audio.playBuy();
    else audio.playSuccess();
    setPicked(choice);
  };

  if (picked) {
    return (
      <div className="pixel-box">
        <div className="pixel-title" style={{ fontSize: 13, color: '#06d6a0', marginBottom: 12 }}>
          🎉 FIM DE SEMANA • {dayName}
        </div>
        <div className="carol-portrait-row">
          <CarolPortrait mood={picked.mood} size={82} />
          <div className="speech-bubble">
            <div className="speech-speaker">RESUMO DO {dayName}</div>
            <div>"{picked.quote}"</div>
            <div className="choice-tags" style={{ marginTop: 10 }}>
              {picked.energyDelta !== 0 && (
                <span className={`tag ${picked.energyDelta > 0 ? 'good' : 'bad'}`}>
                  ⚡ Energia {picked.energyDelta > 0 ? `+${picked.energyDelta}` : picked.energyDelta}
                </span>
              )}
              {picked.sanityDelta !== 0 && (
                <span className={`tag ${picked.sanityDelta > 0 ? 'good' : 'bad'}`}>
                  🧠 Sanidade {picked.sanityDelta > 0 ? `+${picked.sanityDelta}` : picked.sanityDelta}
                </span>
              )}
              {picked.moneyDelta !== 0 && (
                <span className="tag bad">💸 -R$ {Math.abs(picked.moneyDelta)}</span>
              )}
            </div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <button
            className="pixel-btn primary"
            onClick={() => {
              audio.playClick();
              onResolve(picked);
            }}
          >
            IR PRA NOITE ▶
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="carol-portrait-row">
        <CarolPortrait mood="happy" size={80} />
        <div className="speech-bubble">
          <div className="speech-speaker">🎉 FINAL DE SEMANA • {dayName} (SEM FARIA LIMA!)</div>
          <div>
            "{isSaturday
              ? 'Sabadou! Hoje não tem planilha nem metrô lotado! Bora descansar em casa ou sair ali no barzinho?'
              : 'Domingou em São Paulo! Como vamos aproveitar antes da segunda-feira chegar?'}"
          </div>
        </div>
      </div>

      <div className="pixel-title" style={{ fontSize: 11, color: '#ffd166', marginBottom: 10 }}>
        O QUE A CAROL VAI FAZER NESTE {dayName}?
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button
          className="choice-card"
          onClick={() =>
            choose({
              id: 'rest',
              energyDelta: 45,
              sanityDelta: 22,
              moneyDelta: 0,
              scoreBonus: 60,
              mood: 'happy',
              logText: `🛋️ ${dayName}: Descansou em casa de pijama maratonando série (+45⚡, +22🧠).`,
              quote: 'Dormi até meio-dia, maratonei série no sofá e não gastei 1 real. Paz absoluta!',
            })
          }
        >
          <div className="choice-title">
            <span>🛋️ DESCANSAR EM CASA</span>
            <span style={{ color: '#06d6a0' }}>R$ 0</span>
          </div>
          <div className="choice-desc">
            Ficar de pijama, dormir até tarde, maratonar série e fingir que a Faria Lima não existe.
          </div>
          <div className="choice-tags">
            <span className="tag good">⚡ +45 Energia</span>
            <span className="tag info">🧠 +22 Sanidade</span>
            <span className="tag good">Economiza grana</span>
          </div>
        </button>

        <button
          className="choice-card"
          disabled={!canAffordBar}
          style={{ borderColor: canAffordBar ? '#ff6b9d' : undefined }}
          onClick={() =>
            choose({
              id: 'barzinho',
              energyDelta: -14,
              sanityDelta: 65,
              moneyDelta: -300,
              scoreBonus: 180,
              mood: 'happy',
              logText: `🍻 ${dayName}: Saiu e foi ali no barzinho em SP (-R$ 300, +65🧠, -14⚡)!`,
              quote:
                'A gente falou "vamos só ali no barzinho" e deu R$ 300 de drinks, petisco e Uber... mas minha sanidade zerou o estresse!',
            })
          }
        >
          <div className="choice-title">
            <span>🍻 SAIR E "IR ALI NO BARZINHO"</span>
            <span style={{ color: '#ff7b89' }}>R$ 300</span>
          </div>
          <div className="choice-desc">
            Rolê clássico em Pinheiros / Vila Madalena: drinks superfaturados, porção, risadas e Uber de volta. Caríssimo, mas cura qualquer trauma da semana!
          </div>
          <div className="choice-tags">
            <span className="tag good">🧠 +65 Sanidade!!</span>
            <span className="tag bad">💸 -R$ 300</span>
            <span className="tag warn">⚡ -14 Energia (madrugada)</span>
            {!canAffordBar && <span className="tag bad">Sem limite no banco!</span>}
          </div>
        </button>

        <button
          className="choice-card"
          disabled={!canAffordPasseio}
          onClick={() =>
            choose({
              id: 'passeio',
              energyDelta: 18,
              sanityDelta: 38,
              moneyDelta: -85,
              scoreBonus: 100,
              mood: 'gelato',
              logText: `🍨 ${dayName}: Passeio tranquilo com cafeteria + gelato (-R$ 85, +18⚡, +38🧠).`,
              quote: 'Caminhadinha no bairro, café especial e gelato artesanal. Fim de semana chique e equilibrado!',
            })
          }
        >
          <div className="choice-title">
            <span>🍨 PASSEIO CALMO: CAFETERIA + GELATO</span>
            <span style={{ color: '#ffd166' }}>R$ 85</span>
          </div>
          <div className="choice-desc">
            Meio-termo paulistano: passear tranquila, tomar um café especial e fechar com gelato.
          </div>
          <div className="choice-tags">
            <span className="tag good">🧠 +38 Sanidade</span>
            <span className="tag info">⚡ +18 Energia</span>
            <span className="tag warn">💸 -R$ 85</span>
          </div>
        </button>
      </div>
    </div>
  );
}
