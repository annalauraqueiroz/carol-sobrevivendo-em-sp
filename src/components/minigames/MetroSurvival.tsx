import { useEffect, useRef, useState } from 'react';
import { MinigameResult, WeatherType } from '../../types/game';
import { drawCarolSprite } from '../../engine/sprites';
import { audio } from '../../engine/audio';

interface MetroSurvivalProps {
  day: number;
  weather: WeatherType;
  hasNoiseCancel: boolean;
  onComplete: (result: MinigameResult) => void;
}

interface Commuter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  hasBackpack: boolean;
}

interface GateOption {
  label: string;
  shortLabel: string;
  color: string;
  textColor: string;
  isCorrect: boolean;
  wrongMessage: string;
  wrongTrainColor: string;
}

interface TransferStage {
  stationTitle: string;
  objective: string;
  trainColor: string;
  arrivalMessage: string;
  gates: GateOption[];
}

const STAGES: TransferStage[] = [
  {
    stationTitle: 'BALDEAÇÃO 1/3 • ESTAÇÃO SÉ / REPÚBLICA',
    objective: 'PEGUE A LINHA 4-AMARELA (SENTIDO FARIA LIMA)',
    trainColor: '#eab308',
    arrivalMessage: 'EMBARCOU NA LINHA AMARELA! PRÓXIMA: PAULISTA...',
    gates: [
      {
        label: 'L.3 VERMELHA',
        shortLabel: 'ITAQUERA',
        color: '#dc2626',
        textColor: '#ffffff',
        isCorrect: false,
        wrongMessage: 'METRÔ ERRADO! INDO PRA ITAQUERA! VOLTA CAROL!',
        wrongTrainColor: '#dc2626',
      },
      {
        label: 'L.4 AMARELA',
        shortLabel: 'FARIA LIMA',
        color: '#eab308',
        textColor: '#111827',
        isCorrect: true,
        wrongMessage: '',
        wrongTrainColor: '#eab308',
      },
      {
        label: 'L.1 AZUL',
        shortLabel: 'JABAQUARA',
        color: '#2563eb',
        textColor: '#ffffff',
        isCorrect: false,
        wrongMessage: 'OPS! PEGOU A LINHA AZUL PRO JABAQUARA!',
        wrongTrainColor: '#2563eb',
      },
    ],
  },
  {
    stationTitle: 'BALDEAÇÃO 2/3 • CONSOLAÇÃO / PAULISTA',
    objective: 'ESCOLHA O SENTIDO CERTO: VILA SÔNIA (FARIA LIMA)',
    trainColor: '#eab308',
    arrivalMessage: 'TREM CERTO! RUMO À ESTAÇÃO FARIA LIMA...',
    gates: [
      {
        label: 'SENT. LUZ',
        shortLabel: 'VOLTANDO!',
        color: '#ca8a04',
        textColor: '#111827',
        isCorrect: false,
        wrongMessage: 'SENTIDO CONTRÁRIO! TÁ VOLTANDO PRA LUZ!',
        wrongTrainColor: '#ca8a04',
      },
      {
        label: 'L.2 VERDE',
        shortLabel: 'V. MADALENA',
        color: '#16a34a',
        textColor: '#ffffff',
        isCorrect: false,
        wrongMessage: 'ERROU A BALDEAÇÃO! FOI PRA LINHA VERDE!',
        wrongTrainColor: '#16a34a',
      },
      {
        label: 'VILA SÔNIA',
        shortLabel: 'FARIA LIMA',
        color: '#facc15',
        textColor: '#111827',
        isCorrect: true,
        wrongMessage: '',
        wrongTrainColor: '#facc15',
      },
    ],
  },
  {
    stationTitle: 'BALDEAÇÃO 3/3 • ESTAÇÃO FARIA LIMA',
    objective: 'ENCONTRE A SAÍDA CERTA: AV. FARIA LIMA!',
    trainColor: '#06d6a0',
    arrivalMessage: 'CHEGOU NA AV. FARIA LIMA! MISSÃO CUMPRIDA!',
    gates: [
      {
        label: 'BUTANTÃ',
        shortLabel: 'PASSOU DO PONTO',
        color: '#9333ea',
        textColor: '#ffffff',
        isCorrect: false,
        wrongMessage: 'PASSOU DO PONTO! PAROU NO BUTANTÃ!',
        wrongTrainColor: '#9333ea',
      },
      {
        label: 'SAÍDA A',
        shortLabel: 'AV. FARIA LIMA',
        color: '#06d6a0',
        textColor: '#052e23',
        isCorrect: true,
        wrongMessage: '',
        wrongTrainColor: '#06d6a0',
      },
      {
        label: 'SAÍDA B',
        shortLabel: 'PINHEIROS',
        color: '#ea580c',
        textColor: '#ffffff',
        isCorrect: false,
        wrongMessage: 'SAÍDA ERRADA! ANDOU 15 MIN PRO LADO OPOSTO!',
        wrongTrainColor: '#ea580c',
      },
    ],
  },
];

function shuffleGates(gates: GateOption[]): GateOption[] {
  const arr = [...gates];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const W = 620;
const H = 300;
const GATE_W = 108;
const GATE_H = 66;
const GATE_POSITIONS_Y = [40, 118, 196];

interface RideAnim {
  active: boolean;
  timer: number;
  duration: number;
  isWrong: boolean;
  trainColor: string;
  bannerText: string;
  onEndAction: 'next_stage' | 'retry_stage' | 'finish' | 'start_stage_1';
}

function drawMetroRideScene(
  ctx: CanvasRenderingContext2D,
  tick: number,
  progress: number, // 0..1
  trainColor: string,
  bannerText: string,
  isWrong: boolean
) {
  // Tunnel background
  ctx.fillStyle = '#0c0f1d';
  ctx.fillRect(0, 0, W, H);

  // Passing tunnel pillars & lights
  const speed = isWrong ? 15 : 12;
  const scroll = (tick * speed) % 120;
  for (let x = -120; x < W + 120; x += 120) {
    const px = x - scroll;
    ctx.fillStyle = '#1c2238';
    ctx.fillRect(px, 34, 18, H - 68);
    // Tunnel ceiling light streaking past
    ctx.fillStyle = isWrong ? '#ff5c77' : '#fef08a';
    ctx.fillRect(px + 42, 46, 26, 6);
  }

  // Track rails & sleepers at bottom
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, H - 52, W, 52);
  ctx.fillStyle = '#475569';
  const sleeperScroll = (tick * speed) % 36;
  for (let sx = -36; sx < W + 36; sx += 36) {
    ctx.fillRect(sx - sleeperScroll, H - 40, 14, 8);
  }
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, H - 42, W, 4);
  ctx.fillRect(0, H - 24, W, 4);

  // Train position (slides smoothly across center, shakes gently!)
  const enterOffset = progress < 0.18 ? -160 * (1 - progress / 0.18) : 0;
  const exitOffset = progress > 0.84 ? 220 * ((progress - 0.84) / 0.16) : 0;
  const tx = 86 + enterOffset + exitOffset;
  const bob = Math.sin(tick * 0.55) * 1.6;
  const ty = 94 + bob;
  const trainW = 446;
  const trainH = 148;

  // Train body (metallic SP metro car)
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(tx, ty, trainW, trainH);
  // Roof
  ctx.fillStyle = '#64748b';
  ctx.fillRect(tx + 8, ty - 8, trainW - 16, 10);
  // Nose front curve accent (right side)
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(tx + trainW - 18, ty + 6, 18, trainH - 12);
  // Headlight beam
  ctx.fillStyle = isWrong ? 'rgba(255, 92, 119, 0.35)' : 'rgba(254, 240, 138, 0.32)';
  ctx.beginPath();
  ctx.moveTo(tx + trainW, ty + trainH - 36);
  ctx.lineTo(tx + trainW + 110, ty + trainH - 68);
  ctx.lineTo(tx + trainW + 110, ty + trainH + 6);
  ctx.lineTo(tx + trainW, ty + trainH - 20);
  ctx.fill();

  // SP Metro Line colored stripe!
  ctx.fillStyle = trainColor;
  ctx.fillRect(tx, ty + 16, trainW, 18);
  ctx.fillRect(tx, ty + trainH - 22, trainW, 10);

  // Train windows + interior light
  const winY = ty + 42;
  const winH = 74;
  const windows = [
    { x: tx + 22, w: 92 },
    { x: tx + 132, w: 120 }, // Carol's center window!
    { x: tx + 270, w: 92 },
  ];

  windows.forEach((win, idx) => {
    // Window frame
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(win.x - 4, winY - 4, win.w + 8, winH + 8);
    // Warm lit interior
    ctx.fillStyle = isWrong ? '#4a1d2a' : '#2e3856';
    ctx.fillRect(win.x, winY, win.w, winH);
    // Handrail bar inside metro
    ctx.fillStyle = '#facc15';
    ctx.fillRect(win.x, winY + 12, win.w, 3);
    // Hanging straps
    ctx.fillStyle = '#e2e8f0';
    for (let hx = win.x + 18; hx < win.x + win.w - 14; hx += 28) {
      const sway = Math.sin(tick * 0.3 + hx) * 2;
      ctx.fillRect(hx + sway, winY + 15, 2, 10);
      ctx.fillRect(hx - 2 + sway, winY + 25, 6, 5);
    }

    if (idx === 1) {
      // Draw Carol inside the central metro window!
      ctx.save();
      ctx.beginPath();
      ctx.rect(win.x, winY, win.w, winH);
      ctx.clip();

      // Another commuter next to her
      ctx.fillStyle = '#475569';
      ctx.fillRect(win.x + 14, winY + 34, 24, 42);
      ctx.fillStyle = '#e2b49a';
      ctx.fillRect(win.x + 19, winY + 19, 14, 15);

      // Carol (wine hair, red glasses, social dress shirt!)
      drawCarolSprite(ctx, win.x + 48, winY + 14 + Math.sin(tick * 0.45) * 1, 3.0, 'idle');

      // Exclamation mark if wrong train!
      if (isWrong && Math.floor(tick / 6) % 2 === 0) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(win.x + 92, winY + 12, 6, 16);
        ctx.fillRect(win.x + 92, winY + 32, 6, 6);
      }
      ctx.restore();
    } else {
      // Silhouettes of other SP passengers
      ctx.fillStyle = '#334155';
      ctx.fillRect(win.x + 16, winY + 34, 22, 40);
      ctx.fillRect(win.x + 52, winY + 38, 22, 36);
      ctx.fillStyle = '#d6a489';
      ctx.fillRect(win.x + 20, winY + 20, 14, 14);
      ctx.fillRect(win.x + 56, winY + 24, 14, 14);
    }
  });

  // Front cab window
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(tx + 382, winY, 44, 52);
  ctx.fillStyle = '#38bdf844';
  ctx.fillRect(tx + 386, winY + 4, 36, 16);

  // Wheels underneath
  ctx.fillStyle = '#0a0a0f';
  [tx + 54, tx + 114, tx + 326, tx + 386].forEach((wx) => {
    ctx.fillRect(wx, ty + trainH - 4, 28, 16);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(wx + 8, ty + trainH, 12, 6);
    ctx.fillStyle = '#0a0a0f';
  });

  // Top banner with status message
  ctx.fillStyle = isWrong ? '#991b1b' : '#161329';
  ctx.fillRect(0, 0, W, 38);
  ctx.fillStyle = isWrong ? '#ffd166' : '#06d6a0';
  ctx.fillRect(0, 35, W, 3);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(bannerText, W / 2, 23);
  ctx.textAlign = 'left';
}

export function MetroSurvival({ day, weather, hasNoiseCancel, onComplete }: MetroSurvivalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [started, setStarted] = useState(false);
  const [hud, setHud] = useState({
    stage: 1,
    timeLeft: 30,
    bumps: 0,
    wrongTrains: 0,
    objective: STAGES[0].objective,
  });
  const keysRef = useRef({ up: false, down: false, left: false, right: false });
  const pointerTargetRef = useRef<{ x: number; y: number } | null>(null);
  const doneRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowUp', 'KeyW'].includes(e.code)) {
        e.preventDefault();
        keysRef.current.up = true;
      }
      if (['ArrowDown', 'KeyS'].includes(e.code)) {
        e.preventDefault();
        keysRef.current.down = true;
      }
      if (['ArrowLeft', 'KeyA'].includes(e.code)) {
        e.preventDefault();
        keysRef.current.left = true;
      }
      if (['ArrowRight', 'KeyD'].includes(e.code)) {
        e.preventDefault();
        keysRef.current.right = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (['ArrowUp', 'KeyW'].includes(e.code)) keysRef.current.up = false;
      if (['ArrowDown', 'KeyS'].includes(e.code)) keysRef.current.down = false;
      if (['ArrowLeft', 'KeyA'].includes(e.code)) keysRef.current.left = false;
      if (['ArrowRight', 'KeyD'].includes(e.code)) keysRef.current.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    if (!started) return;
    doneRef.current = false;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const totalTime = 30;
    const crowdCount = Math.min(17, 8 + Math.floor(day * 0.3) + (weather === 'strike' ? 4 : 0));
    const speedMult = Math.min(1.8, 1 + (day - 1) * 0.028);

    let px = 28;
    let py = H / 2 - 20;
    let invuln = 0;
    let stageIdx = 0;
    let bumps = 0;
    let wrongTrains = 0;
    let timeRemaining = totalTime;
    let tick = 0;

    let currentGates: GateOption[] = shuffleGates(STAGES[0].gates);
    const colors = ['#475569', '#64748b', '#334155', '#4f46e5', '#0f766e', '#7c2d12'];
    const commuters: Commuter[] = [];

    const spawnWave = (idx: number) => {
      px = 24;
      py = H / 2 - 20;
      invuln = 25;
      pointerTargetRef.current = null;
      currentGates = shuffleGates(STAGES[idx].gates);
      commuters.length = 0;
      for (let i = 0; i < crowdCount + idx; i++) {
        const hasBackpack = Math.random() < 0.45;
        commuters.push({
          x: 105 + Math.random() * (W - GATE_W - 145),
          y: 44 + Math.random() * (H - 88),
          vx: (Math.random() - 0.5) * 2.1 * speedMult,
          vy: (Math.random() < 0.5 ? 1 : -1) * (1.05 + Math.random() * 1.35) * speedMult,
          r: hasBackpack ? 14 : 11,
          color: colors[i % colors.length],
          hasBackpack,
        });
      }
      setHud((h) => ({ ...h, stage: idx + 1, objective: STAGES[idx].objective }));
    };

    // Start with a quick, charming metro intro ride!
    let rideAnim: RideAnim = {
      active: true,
      timer: 0,
      duration: 2.0,
      isWrong: false,
      trainColor: '#2563eb',
      bannerText: '🚇 CAROL NO METRÔ! PREPARA PRA BALDEAÇÃO NA SÉ...',
      onEndAction: 'start_stage_1',
    };

    spawnWave(0);

    let animId = 0;
    let last = performance.now();

    const finish = (won: boolean) => {
      if (doneRef.current) return;
      doneRef.current = true;
      cancelAnimationFrame(animId);

      if (won) audio.playSuccess();
      else audio.playHit();

      const bumpPenalty = bumps * (hasNoiseCancel ? 2 : 4);
      const wrongPenalty = wrongTrains * 6;

      onCompleteRef.current({
        success: won,
        score: won
          ? Math.max(100, 340 - bumps * 20 - wrongTrains * 45 + Math.round(timeRemaining * 8))
          : 60,
        energyDelta: -9 - bumps * 2 - wrongTrains * 3,
        sanityDelta: (won ? 5 : -14) - bumpPenalty - wrongPenalty,
        moneyDelta: 0,
        rhDelta: won ? (wrongTrains >= 3 ? -1 : 0) : -1,
        perfect: won && bumps === 0 && wrongTrains === 0,
        summary: won
          ? wrongTrains === 0
            ? `Baldeação perfeita até a Estação Faria Lima! (${bumps} esbarrões)`
            : `Chegou na Faria Lima, mas pegou ${wrongTrains} metrô(s) errado(s) na baldeação!`
          : `Se perdeu na baldeação do metrô e chegou atrasada! (-1 Vida RH)`,
      });
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const fs = dt * 60;
      tick += fs;

      ctx.imageSmoothingEnabled = false;

      // 1) If metro train animation is playing, render train riding through tunnel!
      if (rideAnim.active) {
        rideAnim.timer += dt;
        const progress = Math.min(1, rideAnim.timer / rideAnim.duration);
        drawMetroRideScene(ctx, tick, progress, rideAnim.trainColor, rideAnim.bannerText, rideAnim.isWrong);

        if (rideAnim.timer >= rideAnim.duration) {
          rideAnim.active = false;
          if (rideAnim.onEndAction === 'start_stage_1') {
            spawnWave(0);
          } else if (rideAnim.onEndAction === 'next_stage') {
            stageIdx += 1;
            spawnWave(stageIdx);
          } else if (rideAnim.onEndAction === 'retry_stage') {
            spawnWave(stageIdx);
          } else if (rideAnim.onEndAction === 'finish') {
            finish(true);
            return;
          }
        }
        animId = requestAnimationFrame(loop);
        return;
      }

      // 2) Active platform transfer gameplay
      timeRemaining = Math.max(0, timeRemaining - dt);
      if (timeRemaining <= 0) {
        finish(false);
        return;
      }

      const moveSpeed = 3.7 * fs;
      let dx = 0;
      let dy = 0;
      if (keysRef.current.left) dx -= 1;
      if (keysRef.current.right) dx += 1;
      if (keysRef.current.up) dy -= 1;
      if (keysRef.current.down) dy += 1;

      if (dx === 0 && dy === 0 && pointerTargetRef.current) {
        const tx = pointerTargetRef.current.x - (px + 14);
        const ty = pointerTargetRef.current.y - (py + 20);
        const dist = Math.hypot(tx, ty);
        if (dist > 8) {
          dx = tx / dist;
          dy = ty / dist;
        }
      }

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        px += (dx / len) * moveSpeed;
        py += (dy / len) * moveSpeed;
      }

      px = Math.max(12, Math.min(W - 36, px));
      py = Math.max(34, Math.min(H - 54, py));
      if (invuln > 0) invuln -= fs;

      // Update commuters
      const cxPlayer = px + 14;
      const cyPlayer = py + 22;

      commuters.forEach((c) => {
        c.x += c.vx * fs;
        c.y += c.vy * fs;
        if (c.x < 92 || c.x > W - GATE_W - 22) c.vx *= -1;
        if (c.y < 42 || c.y > H - 36) c.vy *= -1;

        const dist = Math.hypot(cxPlayer - c.x, cyPlayer - c.y);
        if (invuln <= 0 && dist < c.r + 11) {
          bumps += 1;
          invuln = 42;
          px = Math.max(14, px - 22);
          audio.playHit();
        }
      });

      // Check if Carol entered any of the 3 transfer doors/exits!
      if (px + 26 >= W - GATE_W + 6) {
        for (let i = 0; i < currentGates.length; i++) {
          const gy = GATE_POSITIONS_Y[i];
          if (cyPlayer >= gy && cyPlayer <= gy + GATE_H) {
            const chosenGate = currentGates[i];
            const stageData = STAGES[stageIdx];

            if (chosenGate.isCorrect) {
              audio.playCoin();
              const isLast = stageIdx >= STAGES.length - 1;
              rideAnim = {
                active: true,
                timer: 0,
                duration: 1.9,
                isWrong: false,
                trainColor: stageData.trainColor,
                bannerText: `🚇 ${stageData.arrivalMessage}`,
                onEndAction: isLast ? 'finish' : 'next_stage',
              };
            } else {
              audio.playHit();
              wrongTrains += 1;
              timeRemaining = Math.max(2, timeRemaining - 3.5);
              rideAnim = {
                active: true,
                timer: 0,
                duration: 2.0,
                isWrong: true,
                trainColor: chosenGate.wrongTrainColor,
                bannerText: `❌ ${chosenGate.wrongMessage} (-3.5s)`,
                onEndAction: 'retry_stage',
              };
            }
            break;
          }
        }
      }

      // --- DRAW PLATFORM / BALDEAÇÃO ---
      ctx.fillStyle = '#232838';
      ctx.fillRect(0, 0, W, H);

      // Station floor tiles
      ctx.strokeStyle = '#30374d';
      ctx.lineWidth = 2;
      for (let gx = 0; gx < W - GATE_W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 32);
        ctx.lineTo(gx, H - 18);
        ctx.stroke();
      }
      for (let gy = 32; gy < H - 18; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W - GATE_W, gy);
        ctx.stroke();
      }

      // Yellow safety tactile strip before the platform doors
      ctx.fillStyle = '#eab308';
      ctx.fillRect(W - GATE_W - 8, 32, 6, H - 50);

      // Top station objective bar
      const stageData = STAGES[stageIdx];
      ctx.fillStyle = '#141126';
      ctx.fillRect(0, 0, W, 32);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 29, W, 3);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`🎯 ${stageData.objective}`, 12, 20);

      // Bottom station bar
      ctx.fillStyle = '#141126';
      ctx.fillRect(0, H - 20, W, 20);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(stageData.stationTitle, 12, H - 6);

      // Draw the 3 Transfer Doors / Exits on the right side
      currentGates.forEach((gate, i) => {
        const gy = GATE_POSITIONS_Y[i];
        const gx = W - GATE_W;

        // Door frame
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(gx, gy, GATE_W, GATE_H);

        // Colored sign plate
        ctx.fillStyle = gate.color;
        ctx.fillRect(gx + 4, gy + 4, GATE_W - 8, GATE_H - 8);

        // Subtle animated entrance arrow
        const arrowShift = Math.floor(tick / 10) % 2 === 0 ? 0 : 3;
        ctx.fillStyle = gate.textColor;
        ctx.font = 'bold 11px monospace';
        ctx.fillText('▶', gx + 8 + arrowShift, gy + 38);

        // Label text
        ctx.font = 'bold 10px monospace';
        ctx.fillText(gate.label, gx + 22, gy + 28);
        ctx.font = 'bold 9px monospace';
        ctx.fillText(gate.shortLabel, gx + 22, gy + 46);
      });

      // Draw commuters
      commuters.forEach((c) => {
        if (c.hasBackpack) {
          ctx.fillStyle = '#1e1b4b';
          ctx.fillRect(c.x - c.r - 3, c.y - 8, 10, 18);
        }
        ctx.fillStyle = c.color;
        ctx.fillRect(c.x - 10, c.y - 6, 20, 18);
        ctx.fillStyle = '#f1c27d';
        ctx.fillRect(c.x - 7, c.y - 14, 14, 10);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(c.x - 7, c.y - 16, 14, 4);
      });

      // Draw Carol
      const hide = invuln > 0 && Math.floor(invuln / 4) % 2 === 0;
      if (!hide) {
        const moving = dx !== 0 || dy !== 0;
        const pose = moving ? (Math.floor(tick / 7) % 2 === 0 ? 'run1' : 'run2') : 'idle';
        drawCarolSprite(ctx, px, py, 2.0, pose);
      }

      if (Math.floor(tick) % 10 === 0) {
        setHud({
          stage: stageIdx + 1,
          timeLeft: Math.ceil(timeRemaining),
          bumps,
          wrongTrains,
          objective: stageData.objective,
        });
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [started, day, weather, hasNoiseCancel]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!started) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    pointerTargetRef.current = {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
          flexWrap: 'wrap',
          gap: 6,
        }}
      >
        <div className="pixel-title" style={{ fontSize: 12, color: '#eab308' }}>
          🚇 BALDEAÇÃO DO METRÔ SP
        </div>
        <div style={{ display: 'flex', gap: 10 }} className="pixel-label">
          <span style={{ color: '#06d6a0' }}>BALDEAÇÃO {hud.stage}/3</span>
          <span style={{ color: '#4cc9f0' }}>⏱ {hud.timeLeft}s</span>
          <span style={{ color: '#ff6b9d' }}>❌ {hud.wrongTrains} ERRADOS</span>
        </div>
      </div>

      {!started ? (
        <div className="pixel-box" style={{ textAlign: 'center', padding: 18 }}>
          <div className="pixel-title" style={{ fontSize: 13, color: '#eab308', marginBottom: 10 }}>
            🚇 HORA DA BALDEAÇÃO EM SÃO PAULO!
          </div>
          <p style={{ maxWidth: 500, fontSize: 20, margin: '0 auto 10px' }}>
            Leia a placa no topo e leve a Carol até a <strong>linha / saída certa</strong> sem esbarrar na multidão!
            Se entrar na porta errada, ela pega o <strong>metrô errado</strong> e perde tempo voltando!
          </p>
          <div style={{ fontSize: 17, color: '#b6b0d6', marginBottom: 14 }}>
            PC: Setas ou WASD • Celular: arraste o dedo na estação ou use os botões direcionais
          </div>
          <button
            className="pixel-btn gold"
            style={{ fontSize: 11, padding: '13px 20px' }}
            onClick={() => {
              audio.playClick();
              setStarted(true);
            }}
          >
            ▶ EMBARCAR NO METRÔ!
          </button>
        </div>
      ) : (
        <>
          <div className="canvas-wrapper">
            <canvas
              ref={canvasRef}
              width={W}
              height={H}
              className="pixel-canvas"
              style={{ touchAction: 'none' }}
              onPointerDown={(e) => {
                e.preventDefault();
                handleCanvasPointer(e);
              }}
              onPointerMove={(e) => {
                if (e.pointerType === 'touch' || e.buttons > 0) {
                  e.preventDefault();
                  handleCanvasPointer(e);
                }
              }}
              onPointerUp={() => {
                pointerTargetRef.current = null;
              }}
              onPointerCancel={() => {
                pointerTargetRef.current = null;
              }}
              onPointerLeave={() => {
                pointerTargetRef.current = null;
              }}
            />
          </div>

          <div className="dpad-grid">
            <div />
            <button
              type="button"
              className="touch-btn"
              style={{ minHeight: 44 }}
              onPointerDown={(e) => {
                e.preventDefault();
                keysRef.current.up = true;
              }}
              onPointerUp={() => (keysRef.current.up = false)}
              onPointerCancel={() => (keysRef.current.up = false)}
              onPointerLeave={() => (keysRef.current.up = false)}
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              className="touch-btn"
              style={{ minHeight: 44 }}
              onPointerDown={(e) => {
                e.preventDefault();
                keysRef.current.left = true;
              }}
              onPointerUp={() => (keysRef.current.left = false)}
              onPointerCancel={() => (keysRef.current.left = false)}
              onPointerLeave={() => (keysRef.current.left = false)}
            >
              ◀
            </button>
            <button
              type="button"
              className="touch-btn"
              style={{ minHeight: 44 }}
              onPointerDown={(e) => {
                e.preventDefault();
                keysRef.current.down = true;
              }}
              onPointerUp={() => (keysRef.current.down = false)}
              onPointerCancel={() => (keysRef.current.down = false)}
              onPointerLeave={() => (keysRef.current.down = false)}
            >
              ▼
            </button>
            <button
              type="button"
              className="touch-btn"
              style={{ minHeight: 44 }}
              onPointerDown={(e) => {
                e.preventDefault();
                keysRef.current.right = true;
              }}
              onPointerUp={() => (keysRef.current.right = false)}
              onPointerCancel={() => (keysRef.current.right = false)}
              onPointerLeave={() => (keysRef.current.right = false)}
            >
              ▶
            </button>
          </div>
        </>
      )}
    </div>
  );
}
