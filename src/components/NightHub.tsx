import { useState } from 'react';
import { GameState, ShopItem } from '../types/game';
import { SHOP_ITEMS } from '../data/shop';
import { CarolPortrait } from './CarolPortrait';
import { audio } from '../engine/audio';

interface NightHubProps {
  state: GameState;
  onBuyItem: (item: ShopItem) => void;
  onSleep: () => void;
}

export function NightHub({ state, onBuyItem, onSleep }: NightHubProps) {
  const [tab, setTab] = useState<'gelateria' | 'cafeteria' | 'upgrades'>('gelateria');

  const items = SHOP_ITEMS.filter((i) => i.category === tab);

  return (
    <div>
      <div className="carol-portrait-row">
        <CarolPortrait mood={state.carolMood} size={78} />
        <div className="speech-bubble">
          <div className="speech-speaker">NOITE DO DIA {state.day} • FIM DE EXPEDIENTE</div>
          <div>"{state.carolQuote}"</div>
        </div>
      </div>

      {/* Today's short log */}
      {state.dayLog.length > 0 && (
        <div className="pixel-box" style={{ marginBottom: 12 }}>
          <div className="pixel-label" style={{ color: '#4cc9f0', marginBottom: 6 }}>
            📜 RESUMO DE HOJE:
          </div>
          <div className="log-list">
            {state.dayLog.map((line, i) => (
              <div key={i} className="log-item">
                {line}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Shop tabs */}
      <div className="shop-tabs">
        <button
          className={`pixel-btn ${tab === 'gelateria' ? 'gelato' : ''}`}
          style={{ fontSize: 10 }}
          onClick={() => {
            audio.playClick();
            setTab('gelateria');
          }}
        >
          🍨 GELATERIA
        </button>
        <button
          className={`pixel-btn ${tab === 'cafeteria' ? 'coffee' : ''}`}
          style={{ fontSize: 10 }}
          onClick={() => {
            audio.playClick();
            setTab('cafeteria');
          }}
        >
          ☕ CAFETERIAS
        </button>
        <button
          className={`pixel-btn ${tab === 'upgrades' ? 'gold' : ''}`}
          style={{ fontSize: 10 }}
          onClick={() => {
            audio.playClick();
            setTab('upgrades');
          }}
        >
          🛒 UPGRADES SP
        </button>
      </div>

      <div className="shop-grid" style={{ marginBottom: 14 }}>
        {items.map((item) => {
          const alreadyOwned = Boolean(item.upgradeId && state.upgrades[item.upgradeId]);
          const wouldBreakBank = state.stats.money - item.price < -300;
          const disabled = alreadyOwned || wouldBreakBank;

          return (
            <button
              key={item.id}
              className="choice-card"
              disabled={disabled}
              onClick={() => onBuyItem(item)}
            >
              <div className="choice-title">
                <span>
                  {item.emoji} {item.name}
                </span>
                <span style={{ color: alreadyOwned ? '#06d6a0' : '#ffd166' }}>
                  {alreadyOwned ? 'COMPRADO' : `R$ ${item.price}`}
                </span>
              </div>
              <div className="choice-desc">{item.description}</div>
              <div className="choice-tags">
                {item.sanityDelta && <span className="tag good">🧠 +{item.sanityDelta} Sanidade</span>}
                {item.energyDelta && <span className="tag info">⚡ +{item.energyDelta} Energia</span>}
                {item.upgradeId && !alreadyOwned && <span className="tag warn">Equipamento SP</span>}
                {wouldBreakBank && !alreadyOwned && <span className="tag bad">Sem saldo!</span>}
              </div>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 18, color: '#b6b0d6' }}>
          🌙 Dormir recupera <strong>+34 Energia</strong> e <strong>+5 Sanidade</strong> para o próximo dia.
        </div>
        <button
          className="pixel-btn success"
          style={{ fontSize: 11, padding: '13px 18px' }}
          onClick={() => {
            audio.playClick();
            onSleep();
          }}
        >
          🌙 DORMIR → DIA {state.day + 1}
        </button>
      </div>
    </div>
  );
}
