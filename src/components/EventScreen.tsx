import { useState } from 'react';
import { EventChoice, GameEvent, GameState } from '../types/game';
import { CarolPortrait } from './CarolPortrait';
import { audio } from '../engine/audio';

interface EventScreenProps {
  event: GameEvent;
  state: GameState;
  onResolve: (choice: EventChoice) => void;
}

export function EventScreen({ event, state, onResolve }: EventScreenProps) {
  const [picked, setPicked] = useState<EventChoice | null>(null);

  const handlePick = (choice: EventChoice) => {
    if (choice.moneyDelta < 0 || choice.sanityDelta < -10) {
      audio.playHit();
    } else {
      audio.playBuy();
    }
    setPicked(choice);
  };

  if (picked) {
    return (
      <div className="pixel-box">
        <div className="pixel-title" style={{ fontSize: 13, color: '#ffd166', marginBottom: 12 }}>
          {event.emoji} {event.title}
        </div>
        <div className="carol-portrait-row">
          <CarolPortrait mood={picked.mood || 'neutral'} size={78} />
          <div className="speech-bubble">
            <div className="speech-speaker">RESULTADO DO PERRENGUE</div>
            <div>{picked.outcomeText}</div>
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
                <span className={`tag ${picked.moneyDelta > 0 ? 'good' : 'bad'}`}>
                  💸 {picked.moneyDelta > 0 ? `+R$ ${picked.moneyDelta}` : `-R$ ${Math.abs(picked.moneyDelta)}`}
                </span>
              )}
              {picked.rhDelta && picked.rhDelta !== 0 && (
                <span className={`tag ${picked.rhDelta > 0 ? 'good' : 'bad'}`}>
                  💼 RH {picked.rhDelta > 0 ? `+${picked.rhDelta}` : picked.rhDelta}
                </span>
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
            CONTINUAR ▶
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pixel-box">
      <div className="pixel-label" style={{ color: '#ff6b9d', marginBottom: 6 }}>
        ⚡ ACONTECEU EM SÃO PAULO!
      </div>
      <div className="pixel-title" style={{ fontSize: 14, color: '#ffd166', marginBottom: 12 }}>
        {event.emoji} {event.title}
      </div>

      <div className="carol-portrait-row">
        <CarolPortrait mood="stressed" size={78} />
        <div className="speech-bubble">{event.description}</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {event.choices.map((choice) => {
          const missingUpgrade = choice.requiresUpgrade && !state.upgrades[choice.requiresUpgrade];
          const cantAfford = choice.moneyDelta < 0 && state.stats.money + choice.moneyDelta < -300;
          const disabled = Boolean(missingUpgrade || cantAfford);

          return (
            <button
              key={choice.label}
              className="choice-card"
              disabled={disabled}
              style={{
                borderColor: choice.requiresUpgrade && !missingUpgrade ? '#06d6a0' : undefined,
              }}
              onClick={() => handlePick(choice)}
            >
              <div className="choice-title">
                <span>
                  {choice.requiresUpgrade && !missingUpgrade ? '⭐ ' : ''}
                  {choice.label}
                </span>
              </div>
              <div className="choice-desc" style={{ fontSize: 18 }}>
                {missingUpgrade ? `🔒 ${choice.hint}` : cantAfford ? '💸 Sem limite no cheque especial!' : choice.hint}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
