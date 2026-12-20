import { useEffect, useRef, useState } from 'react';
import { MinigameResult } from '../../types/game';
import { CarolPortrait } from '../CarolPortrait';
import { audio } from '../../engine/audio';

interface DesktopChaosProps {
  day: number;
  hasNoiseCancel: boolean;
  bestTasks: number;
  onRecordTasks: (tasks: number, score: number) => void;
  onComplete: (result: MinigameResult) => void;
}

type WindowKind =
  | 'fornecedor'
  | 'chefe'
  | 'farialimer'
  | 'excel'
  | 'teams_mic'
  | 'call_inutil'
  | 'nf_urgente'
  | 'bonus_coffee'
  | 'bonus_gelato';

interface DesktopWindow {
  id: number;
  slot: number; // 0..5
  kind: WindowKind;
  title: string;
  headerColor: string;
  body: string;
  actionLabel: string;
  trapLabel?: string;
  closeIsCorrect?: boolean;
  timeLeft: number;
  maxTime: number;
  isBonus?: boolean;
  swapButtons?: boolean;
}

interface Template {
  kind: WindowKind;
  title: string;
  headerColor: string;
  bodies: string[];
  actionLabel: string;
  trapLabel?: string;
  closeIsCorrect?: boolean;
  isBonus?: boolean;
}

interface ShiftSummary {
  cashedOut: boolean;
  solved: number;
  bestCombo: number;
  moneyEarned: number;
  score: number;
  isNewBest: boolean;
  previousBest: number;
  fornecedores: number;
  chefes: number;
  fariaLimers: number;
  result: MinigameResult;
}

const DESKTOP_RECORDS_KEY = 'carol_sp_desktop_top_v1';

interface DesktopTopRecord {
  solved: number;
  money: number;
  day: number;
}

function loadDesktopTop(): DesktopTopRecord[] {
  try {
    const raw = localStorage.getItem(DESKTOP_RECORDS_KEY);
    if (raw) return JSON.parse(raw) as DesktopTopRecord[];
  } catch {
    // ignore
  }
  return [];
}

function saveDesktopTop(rec: DesktopTopRecord): DesktopTopRecord[] {
  const next = [...loadDesktopTop(), rec]
    .sort((a, b) => b.solved - a.solved || b.money - a.money)
    .slice(0, 5);
  try {
    localStorage.setItem(DESKTOP_RECORDS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

const TEMPLATES: Template[] = [
  {
    kind: 'fornecedor',
    title: '📞 Fornecedor.exe',
    headerColor: '#b91c1c',
    bodies: [
      'Fornecedor: "Oi Carol, cadê o pagamento da NF #4092?!"',
      'Fornecedor: "Já mandei 4 e-mails cobrando o boleto!"',
      'Fornecedor: "Preciso do comprovante HOJE antes das 16h!"',
    ],
    actionLabel: '💸 Mandar pro Financeiro',
    trapLabel: '🙈 Ignorar',
  },
  {
    kind: 'chefe',
    title: '💬 Slack — Chefe',
    headerColor: '#6d28d9',
    bodies: [
      'Chefe: "Carol, 1 min: cadê o deck atualizado?"',
      'Chefe: "Consegue subir o relatório de KPIs agora?"',
      'Chefe: "O diretor pediu os números da Faria Lima!"',
    ],
    actionLabel: '📎 Enviar PDF',
    trapLabel: '⏳ Depois vejo',
  },
  {
    kind: 'farialimer',
    title: '🦺 Enzo (Colete Puffer)',
    headerColor: '#b45309',
    bodies: [
      '"Carol! Bora falar da minha carteira de cripto e beach tennis?"',
      '"Quer ouvir um áudio de 7 min sobre mindset escalável?"',
      '"Vamos tomar um matcha e falar de startup unicórnio?"',
    ],
    actionLabel: '🚫 Cortar papo',
    trapLabel: '💬 Dar corda',
    closeIsCorrect: true,
  },
  {
    kind: 'excel',
    title: '📊 Budget_v9_FINAL.xlsx',
    headerColor: '#15803d',
    bodies: [
      'ALERTA: Excel "(Não Respondendo)" há 2 horas sem salvar!',
      'Erro #REF! apareceu na coluna do faturamento!',
    ],
    actionLabel: '💾 Salvar Ctrl+S',
    trapLabel: '❌ Fechar sem salvar',
  },
  {
    kind: 'teams_mic',
    title: '🎙️ TEAMS ALERTA!',
    headerColor: '#dc2626',
    bodies: [
      'PERIGO! Seu microfone abriu sozinho na call com 60 pessoas!',
      'CUIDADO! Sua câmera e mic ligaram na reunião geral!',
    ],
    actionLabel: '🔇 MUTAR AGORA!',
  },
  {
    kind: 'call_inutil',
    title: '📅 Agenda — 18h15',
    headerColor: '#1d4ed8',
    bodies: [
      'Convite: "Alinhamento do Alinhamento" (duração: 2h)',
      'Convite: "Call rápida" sexta às 17h50 (podia ser e-mail)',
    ],
    actionLabel: '✖ Recusar Call',
    trapLabel: '✅ Aceitar',
    closeIsCorrect: true,
  },
  {
    kind: 'nf_urgente',
    title: '🧾 Sistema ERP',
    headerColor: '#0f766e',
    bodies: [
      'Aprovação pendente: Nota fiscal do fornecedor vence hoje!',
      'Reembolso de Uber corporativo aguardando seu OK!',
    ],
    actionLabel: '✔ Aprovar NF',
    trapLabel: '🗑️ Deletar',
  },
];

const BONUS_COFFEE: Template = {
  kind: 'bonus_coffee',
  title: '☕ Copa — Café Fresco!',
  headerColor: '#7c4d2b',
  bodies: ['Cheirinho de café passado na hora! (+R$ 25 bônus)'],
  actionLabel: '☕ Pegar Café!',
  isBonus: true,
};

const BONUS_GELATO: Template = {
  kind: 'bonus_gelato',
  title: '🍨 Gelato Surpresa!',
  headerColor: '#be185d',
  bodies: ['Trouxeram gelato de pistache pro time! (+1 ❤️ ou +R$ 30)'],
  actionLabel: '🍨 Comer Gelato!',
  isBonus: true,
};

export function DesktopChaos({
  day,
  hasNoiseCancel,
  bestTasks,
  onRecordTasks,
  onComplete,
}: DesktopChaosProps) {
  const [started, setStarted] = useState(false);
  const [windows, setWindows] = useState<DesktopWindow[]>([]);
  const [hearts, setHearts] = useState(3);
  const [solved, setSolved] = useState(0);
  const [combo, setCombo] = useState(1);
  const [earnedMoney, setEarnedMoney] = useState(20);
  const [feedback, setFeedback] = useState<{ text: string; good: boolean } | null>(null);
  const [mood, setMood] = useState<'neutral' | 'happy' | 'stressed' | 'panic' | 'gelato' | 'coffee'>('neutral');
  const [summary, setSummary] = useState<ShiftSummary | null>(null);
  const [topRecords, setTopRecords] = useState<DesktopTopRecord[]>(() => loadDesktopTop());

  const windowsRef = useRef<DesktopWindow[]>([]);
  const handledIdsRef = useRef<Set<number>>(new Set());
  const nextIdRef = useRef(1);
  const spawnCooldownRef = useRef(0.05);
  const finishedRef = useRef(false);
  const heartsRef = useRef(3);
  const solvedRef = useRef(0);
  const comboRef = useRef(1);
  const maxComboRef = useRef(1);
  const moneyRef = useRef(20);
  const statsBreakdownRef = useRef({ fornecedores: 0, chefes: 0, fariaLimers: 0 });
  const onRecordRef = useRef(onRecordTasks);
  const onCompleteRef = useRef(onComplete);

  onRecordRef.current = onRecordTasks;
  onCompleteRef.current = onComplete;

  const level = 1 + Math.floor(solved / 5);
  const clockHour = Math.min(22, 9 + Math.floor(solved / 3));
  const clockMin = (solved % 3) * 20;
  const clockStr = `${String(clockHour).padStart(2, '0')}:${String(clockMin).padStart(2, '0')}`;

  const finishDesktop = (cashedOut: boolean) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    windowsRef.current = [];
    setWindows([]);

    const finalSolved = solvedRef.current;
    const rawMoney = moneyRef.current;
    const finalScore = finalSolved * 40 + (cashedOut ? 80 : 0);
    const isNewBest = finalSolved > bestTasks && finalSolved > 0;

    onRecordRef.current(finalSolved, finalScore);

    const finalMoney = cashedOut ? rawMoney : Math.max(25, Math.round(rawMoney * 0.6));
    const didPoorly = !cashedOut && finalSolved < 5;

    const updatedTop = saveDesktopTop({ solved: finalSolved, money: finalMoney, day });
    setTopRecords(updatedTop);

    if (isNewBest) audio.playVictory();
    else if (cashedOut || finalSolved >= 10) audio.playSuccess();
    else audio.playGameOver();

    const result: MinigameResult = {
      success: !didPoorly,
      score: finalScore,
      energyDelta: -11 - Math.min(7, Math.floor(finalSolved / 8)),
      sanityDelta: cashedOut
        ? finalSolved >= 10
          ? 5
          : -2
        : -(hasNoiseCancel ? 7 : 11),
      moneyDelta: finalMoney,
      rhDelta: didPoorly ? -1 : 0,
      perfect: cashedOut && heartsRef.current === 3 && finalSolved >= 10,
      summary: cashedOut
        ? `Bateu o ponto após resolver ${finalSolved} demandas no PC da firma! Faturou +R$ ${finalMoney}${isNewBest ? ' (NOVO RECORDE! 🏆)' : ''}!`
        : `Tela Azul do Estresse após ${finalSolved} demandas! Garantiu +R$ ${finalMoney}${isNewBest ? ' (NOVO RECORDE! 🏆)' : ''}.`,
    };

    setSummary({
      cashedOut,
      solved: finalSolved,
      bestCombo: maxComboRef.current,
      moneyEarned: finalMoney,
      score: finalScore,
      isNewBest,
      previousBest: bestTasks,
      fornecedores: statsBreakdownRef.current.fornecedores,
      chefes: statsBreakdownRef.current.chefes,
      fariaLimers: statsBreakdownRef.current.fariaLimers,
      result,
    });
  };

  // Main game tick (100ms precision) — uses windowsRef so React StrictMode never swallows spawns!
  useEffect(() => {
    if (!started) return;
    finishedRef.current = false;
    windowsRef.current = [];
    handledIdsRef.current.clear();
    spawnCooldownRef.current = 0.05;

    const dt = 0.1;
    const timer = setInterval(() => {
      if (finishedRef.current) return;

      const curSolved = solvedRef.current;
      const curLevel = 1 + Math.floor(curSolved / 5);
      const maxSimultaneous = Math.min(6, 2 + Math.floor(curLevel / 2));

      spawnCooldownRef.current -= dt;

      let expiredCount = 0;
      const surviving: DesktopWindow[] = [];

      for (const w of windowsRef.current) {
        if (handledIdsRef.current.has(w.id)) continue;
        const nextTime = w.timeLeft - dt;
        if (nextTime <= 0) {
          handledIdsRef.current.add(w.id);
          if (!w.isBonus) {
            expiredCount += 1;
          }
        } else {
          surviving.push({ ...w, timeLeft: nextTime });
        }
      }

      if (expiredCount > 0) {
        audio.playHit();
        comboRef.current = 1;
        setCombo(1);
        heartsRef.current = Math.max(0, heartsRef.current - expiredCount);
        setHearts(heartsRef.current);
        setMood('panic');
        setFeedback({ text: 'PERDEU O PRAZO! -1 ❤️', good: false });
        if (heartsRef.current <= 0) {
          windowsRef.current = [];
          setWindows([]);
          finishDesktop(false);
          return;
        }
      }

      // Spawn a new window into an available slot!
      if (spawnCooldownRef.current <= 0 && surviving.length < maxSimultaneous) {
        const usedSlots = new Set(surviving.map((w) => w.slot));
        const freeSlots = [0, 1, 2, 3, 4, 5].filter((s) => !usedSlots.has(s));
        if (freeSlots.length > 0) {
          const slot = freeSlots[Math.floor(Math.random() * freeSlots.length)];
          const roll = Math.random();
          let tpl: Template;
          if (roll < 0.08 && heartsRef.current < 3) {
            tpl = BONUS_GELATO;
          } else if (roll < 0.14) {
            tpl = BONUS_COFFEE;
          } else {
            tpl = TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)];
          }

          const body = tpl.bodies[Math.floor(Math.random() * tpl.bodies.length)];
          const baseDuration = tpl.isBonus
            ? 4.4
            : Math.max(3.2, 6.8 - curLevel * 0.3 - Math.min(0.8, day * 0.025));

          surviving.push({
            id: nextIdRef.current++,
            slot,
            kind: tpl.kind,
            title: tpl.title,
            headerColor: tpl.headerColor,
            body,
            actionLabel: tpl.actionLabel,
            trapLabel: tpl.trapLabel,
            closeIsCorrect: tpl.closeIsCorrect,
            timeLeft: baseDuration,
            maxTime: baseDuration,
            isBonus: tpl.isBonus,
            swapButtons: Boolean(tpl.trapLabel) && Math.random() < 0.5,
          });

          spawnCooldownRef.current = Math.max(0.58, 1.6 - curLevel * 0.12) + Math.random() * 0.35;
        }
      }

      windowsRef.current = surviving;
      setWindows(surviving);
    }, 100);

    return () => clearInterval(timer);
  }, [started, day]);

  const removeWindow = (id: number) => {
    handledIdsRef.current.add(id);
    windowsRef.current = windowsRef.current.filter((w) => w.id !== id);
    setWindows([...windowsRef.current]);
  };

  const handleWindowSuccess = (win: DesktopWindow) => {
    if (finishedRef.current || handledIdsRef.current.has(win.id)) return;
    removeWindow(win.id);

    if (win.kind === 'bonus_gelato') {
      audio.playBuy();
      setMood('gelato');
      if (heartsRef.current < 3) {
        heartsRef.current += 1;
        setHearts(heartsRef.current);
        setFeedback({ text: '🍨 GELATO NO ESCRITÓRIO! +1 ❤️!', good: true });
      } else {
        moneyRef.current += 30;
        setEarnedMoney(moneyRef.current);
        setFeedback({ text: '🍨 GELATO BÔNUS! +R$ 30!', good: true });
      }
      return;
    }

    if (win.kind === 'bonus_coffee') {
      audio.playCoin();
      setMood('coffee');
      moneyRef.current += 25;
      setEarnedMoney(moneyRef.current);
      setFeedback({ text: '☕ CAFÉ DA COPA! +R$ 25!', good: true });
      return;
    }

    if (win.kind === 'fornecedor' || win.kind === 'nf_urgente') statsBreakdownRef.current.fornecedores += 1;
    if (win.kind === 'chefe') statsBreakdownRef.current.chefes += 1;
    if (win.kind === 'farialimer') statsBreakdownRef.current.fariaLimers += 1;

    audio.playCoin();
    solvedRef.current += 1;
    setSolved(solvedRef.current);

    if (solvedRef.current % 4 === 0) {
      comboRef.current = Math.min(5, comboRef.current + 1);
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      setCombo(comboRef.current);
    }

    const gain = 5 + comboRef.current * 2;
    moneyRef.current += gain;
    setEarnedMoney(moneyRef.current);
    setMood('happy');
    setFeedback({ text: `RESOLVIDO! +R$ ${gain} (x${comboRef.current})`, good: true });
  };

  const handleWindowTrap = (win: DesktopWindow, reason?: string) => {
    if (finishedRef.current || handledIdsRef.current.has(win.id)) return;
    removeWindow(win.id);
    audio.playHit();
    comboRef.current = 1;
    setCombo(1);
    heartsRef.current = Math.max(0, heartsRef.current - 1);
    setHearts(heartsRef.current);
    setMood('panic');
    setFeedback({ text: reason || 'CLICOU ERRADO! -1 ❤️', good: false });

    if (heartsRef.current <= 0) {
      finishDesktop(false);
    }
  };

  // End-of-Shift Summary & Record Screen right inside the firm's laptop!
  if (summary) {
    return (
      <div className="desktop-monitor">
        <div className="pixel-box" style={{ background: '#17142b', textAlign: 'center', padding: 18 }}>
          <div
            className="pixel-label"
            style={{ color: summary.isNewBest ? '#06d6a0' : summary.cashedOut ? '#4cc9f0' : '#ff6b9d', marginBottom: 6 }}
          >
            {summary.isNewBest
              ? '★ NOVO RECORDE NO NOTEBOOK DA FIRMA! ★'
              : summary.cashedOut
                ? '✔ PONTO ELETRÔNICO REGISTRADO!'
                : '✖ TELA AZUL DO ESTRESSE CORPORATIVO ✖'}
          </div>

          <div
            className="pixel-title"
            style={{ fontSize: 15, color: summary.isNewBest ? '#ffd166' : '#ffffff', marginBottom: 14 }}
          >
            {summary.cashedOut ? '🏁 EXPEDIENTE CONCLUÍDO!' : '💻 NOTEBOOK TRAVOU!'}
          </div>

          <div className="carol-portrait-row" style={{ textAlign: 'left', marginBottom: 14 }}>
            <CarolPortrait mood={summary.cashedOut ? 'happy' : 'stressed'} size={80} />
            <div className="speech-bubble">
              <div className="speech-speaker">RESUMO DO EXPEDIENTE • DIA {day}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6, fontSize: 19, marginTop: 4 }}>
                <div>✔ Demandas: <strong style={{ color: '#06d6a0' }}>{summary.solved}</strong></div>
                <div>🏆 Recorde: <strong style={{ color: '#ffd166' }}>{Math.max(summary.solved, summary.previousBest)}</strong></div>
                <div>💰 Faturado: <strong style={{ color: '#06d6a0' }}>+R$ {summary.moneyEarned}</strong></div>
                <div>🔥 Melhor Combo: <strong style={{ color: '#ff6b9d' }}>x{summary.bestCombo}</strong></div>
                <div>📞 Fornecedores: <strong>{summary.fornecedores}</strong></div>
                <div>🦺 Faria Limers cortados: <strong>{summary.fariaLimers}</strong></div>
              </div>
              {!summary.cashedOut && (
                <div style={{ fontSize: 16, color: '#ff8fa3', marginTop: 6 }}>
                  Como deu Tela Azul antes de bater o ponto, você garantiu 60% do bônus (+R$ {summary.moneyEarned}).
                </div>
              )}
            </div>
          </div>

          {topRecords.length > 0 && (
            <div className="pixel-box" style={{ textAlign: 'left', marginBottom: 14, background: '#1e1a36' }}>
              <div className="pixel-label" style={{ color: '#ffd166', marginBottom: 6 }}>
                🏆 TOP 5 EXPEDIENTES NO NOTEBOOK:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 18 }}>
                {topRecords.map((r, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      borderBottom: '1px dashed #39335e',
                      paddingBottom: 2,
                    }}
                  >
                    <span>
                      #{i + 1} — <strong style={{ color: '#06d6a0' }}>{r.solved} demandas</strong> (Dia {r.day})
                    </span>
                    <span style={{ color: '#ffd166' }}>+R$ {r.money}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            className="pixel-btn primary"
            style={{ fontSize: 11, padding: '13px 22px' }}
            onClick={() => {
              audio.playClick();
              onCompleteRef.current(summary.result);
            }}
          >
            CONTINUAR O DIA ▶
          </button>
        </div>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="pixel-box" style={{ textAlign: 'center', padding: 18 }}>
        <div className="pixel-title" style={{ fontSize: 13, color: '#4cc9f0', marginBottom: 10 }}>
          💻 DESKTOP DO CAOS • FARIALIMA OS 98
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
          <CarolPortrait mood="stressed" size={82} />
        </div>
        <p style={{ fontSize: 20, maxWidth: 530, margin: '0 auto 12px' }}>
          As janelas do computador da Carol não param de pipocar! Resolva{' '}
          <strong>fornecedores cobrando NF</strong>, <strong>chefe no Slack</strong>,{' '}
          <strong>Excel travando</strong> e corte o papo do <strong>Faria Limer de colete</strong> antes que o tempo de cada janela acabe!
        </p>
        <div style={{ fontSize: 18, color: '#ffd166', marginBottom: 14 }}>
          🔥 Infinito: quanto mais demandas resolver, mais R$ ganha! Após 8 resolvidas, você pode{' '}
          <strong>Bater o Ponto</strong> pra garantir 100% do saldo! (🏆 Recorde: {bestTasks})
        </div>
        <button
          className="pixel-btn blue"
          style={{ fontSize: 11, padding: '13px 20px' }}
          onClick={() => {
            audio.playClick();
            setStarted(true);
          }}
        >
          ▶ LIGAR NOTEBOOK DA FIRMA!
        </button>
      </div>
    );
  }

  return (
    <div className="desktop-monitor">
      <div className="desktop-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CarolPortrait mood={mood} size={40} />
          <div>
            <div className="pixel-label" style={{ color: '#ffd166' }}>
              💻 FARIALIMA OS • NV.{level}
            </div>
            <div style={{ fontSize: 16, color: feedback ? (feedback.good ? '#06d6a0' : '#ff7b89') : '#b6b0d6' }}>
              {feedback ? feedback.text : 'Resolva as janelas antes do tempo zerar!'}
            </div>
          </div>
        </div>

        <div className="pixel-label" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <span>{'❤️'.repeat(hearts)}{'🖤'.repeat(Math.max(0, 3 - hearts))}</span>
          <span style={{ color: '#06d6a0' }}>✔ {solved}</span>
          <span style={{ color: '#ffd166' }}>🏆 {Math.max(bestTasks, solved)}</span>
          {combo >= 2 && <span style={{ color: '#ff6b9d' }}>🔥 x{combo}</span>}
        </div>
      </div>

      {/* 6-slot Desktop Screen — instant onPointerDown response so clicks never get missed! */}
      <div className="desktop-grid">
        {[0, 1, 2, 3, 4, 5].map((slotIdx) => {
          const win = windows.find((w) => w.slot === slotIdx);
          if (!win) {
            return (
              <div key={`empty-${slotIdx}`} className="desktop-slot-empty">
                <span style={{ opacity: 0.16, fontSize: 15 }}>
                  {slotIdx === 0
                    ? '📁 Planilhas'
                    : slotIdx === 1
                      ? '📁 NFs_2026'
                      : slotIdx === 2
                        ? '💬 Slack'
                        : slotIdx === 3
                          ? '📞 Fornecedores'
                          : slotIdx === 4
                            ? '🍨 Gelato.txt'
                            : '🗑️ Lixeira'}
                </span>
              </div>
            );
          }

          const pct = Math.max(0, Math.min(100, (win.timeLeft / win.maxTime) * 100));
          const trapReason =
            win.kind === 'farialimer'
              ? 'FICOU PRESA NO PAPO DE CRIPTO! -1 ❤️'
              : 'DEU RUIM NO TRAMPO! -1 ❤️';

          return (
            <div key={`win-${win.id}`} className={`os-window ${win.isBonus ? 'bonus' : ''}`}>
              <div className="os-titlebar" style={{ background: win.headerColor }}>
                <span className="os-title-text">{win.title}</span>
                <button
                  type="button"
                  className="os-close-btn"
                  title="Fechar janela"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (win.closeIsCorrect) {
                      handleWindowSuccess(win);
                    } else if (win.isBonus) {
                      removeWindow(win.id);
                    } else {
                      handleWindowTrap(win, 'FECHOU SEM RESOLVER! -1 ❤️');
                    }
                  }}
                >
                  ✖
                </button>
              </div>

              <div className="os-timer-track">
                <div
                  className="os-timer-fill"
                  style={{
                    width: `${pct}%`,
                    background: win.isBonus ? '#ffd166' : pct > 40 ? '#06d6a0' : pct > 20 ? '#ffd166' : '#ef4444',
                  }}
                />
              </div>

              <div className="os-body">
                <div className="os-msg">{win.body}</div>
                <div className="os-actions">
                  {win.swapButtons && win.trapLabel && (
                    <button
                      type="button"
                      className="os-btn os-default"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        handleWindowTrap(win, trapReason);
                      }}
                    >
                      {win.trapLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    className={`os-btn ${win.isBonus || !win.trapLabel ? 'good' : 'os-default'}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleWindowSuccess(win);
                    }}
                  >
                    {win.actionLabel}
                  </button>
                  {!win.swapButtons && win.trapLabel && (
                    <button
                      type="button"
                      className="os-btn os-default"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        handleWindowTrap(win, trapReason);
                      }}
                    >
                      {win.trapLabel}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="desktop-taskbar">
        <div className="pixel-label" style={{ color: '#ffd166' }}>
          🕒 {clockStr} • 💰 +R$ {earnedMoney}
        </div>
        <button
          type="button"
          className="pixel-btn success"
          style={{ fontSize: 9, padding: '8px 12px' }}
          disabled={solved < 8}
          onPointerDown={(e) => {
            if (solved < 8) return;
            e.preventDefault();
            audio.playClick();
            finishDesktop(true);
          }}
        >
          {solved < 8
            ? `🏁 BATER PONTO (resolva ${8 - solved} mais)`
            : `🏁 BATER PONTO E GUARDAR +R$ ${earnedMoney}!`}
        </button>
      </div>
    </div>
  );
}
