import { useEffect, useRef, useState } from 'react';
import { EndlessRunRecord, MinigameResult } from '../../types/game';
import { drawCarolBackSprite } from '../../engine/sprites';
import { audio } from '../../engine/audio';

interface EndlessFariaLimaProps {
  mode: 'arcade' | 'work_day';
  day?: number;
  hasSneakers?: boolean;
  bestDistance: number;
  topRuns?: EndlessRunRecord[];
  onRecordDistance: (record: EndlessRunRecord) => void;
  onCompleteWork?: (result: MinigameResult) => void;
  onExitArcade?: () => void;
}

type ObstacleKind = 'bus' | 'barrier' | 'flood' | 'overhead_sign' | 'scooter';
type PickupKind = 'coin' | 'coffee_turbo' | 'gelato_heal';

interface LaneObstacle {
  id: number;
  lane: number; // 0 = left, 1 = center, 2 = right
  z: number; // 1.0 = horizon -> 0.0 = player -> -0.2 = passed
  kind: ObstacleKind;
  smashed?: boolean;
  passed?: boolean;
}

interface LanePickup {
  id: number;
  lane: number;
  z: number;
  kind: PickupKind;
  collected?: boolean;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface ZoneTheme {
  name: string;
  skyTop: string;
  skyBottom: string;
  roadColor: string;
  sidewalkColor: string;
  buildingColor: string;
  windowColor: string;
  hasRain: boolean;
  heavyRain: boolean;
  isNight: boolean;
}

const ZONES: ZoneTheme[] = [
  {
    name: '☀️ MANHÃ NA FARIA LIMA',
    skyTop: '#1d3c78',
    skyBottom: '#4b79c2',
    roadColor: '#252936',
    sidewalkColor: '#64748b',
    buildingColor: '#273154',
    windowColor: 'rgba(186, 230, 253, 0.35)',
    hasRain: false,
    heavyRain: false,
    isNight: false,
  },
  {
    name: '🌧️ GAROA PAULISTANA',
    skyTop: '#1f293d',
    skyBottom: '#3e4e6c',
    roadColor: '#1e2430',
    sidewalkColor: '#475569',
    buildingColor: '#1e253b',
    windowColor: 'rgba(186, 230, 253, 0.28)',
    hasRain: true,
    heavyRain: false,
    isNight: false,
  },
  {
    name: '⛈️ TEMPORAL NA MARGINAL',
    skyTop: '#0f1629',
    skyBottom: '#21304f',
    roadColor: '#172033',
    sidewalkColor: '#334155',
    buildingColor: '#151c33',
    windowColor: 'rgba(56, 189, 248, 0.35)',
    hasRain: true,
    heavyRain: true,
    isNight: false,
  },
  {
    name: '🌆 RUSH DE FIM DE TARDE',
    skyTop: '#3c1e4a',
    skyBottom: '#b84a62',
    roadColor: '#262030',
    sidewalkColor: '#5c4b66',
    buildingColor: '#2a1d3b',
    windowColor: 'rgba(255, 209, 102, 0.48)',
    hasRain: false,
    heavyRain: false,
    isNight: false,
  },
  {
    name: '🌃 NOITE NEON EM SP',
    skyTop: '#090816',
    skyBottom: '#1c1538',
    roadColor: '#161524',
    sidewalkColor: '#312c4d',
    buildingColor: '#14122b',
    windowColor: 'rgba(255, 107, 157, 0.5)',
    hasRain: false,
    heavyRain: false,
    isNight: true,
  },
];

const W = 640;
const H = 310;
const HORIZON_Y = 98;
const PLAYER_Y = 278;
const ROAD_TOP_HALF = 46;
const ROAD_BOT_HALF = 228;

// Perspective projection from depth z (1 = horizon, 0 = player feet) to screen y & scale
function projectDepth(z: number): { y: number; scale: number; halfRoadW: number } {
  const clampedZ = Math.max(-0.22, Math.min(1.0, z));
  // Smooth non-linear perspective (objects accelerate visually as they approach!)
  const p = Math.pow(Math.max(0, 1 - clampedZ), 1.75);
  const y = HORIZON_Y + p * (PLAYER_Y - HORIZON_Y);
  const halfRoadW = ROAD_TOP_HALF + p * (ROAD_BOT_HALF - ROAD_TOP_HALF);
  const scale = 0.22 + p * 0.92;
  return { y, scale, halfRoadW };
}

function getLaneScreenX(lanePos: number, halfRoadW: number): number {
  // lanePos: 0 (left), 1 (center), 2 (right) -> offset -1, 0, +1
  const laneOffset = (lanePos - 1) * (halfRoadW * 0.64);
  return W / 2 + laneOffset;
}

export function EndlessFariaLima({
  mode,
  day = 1,
  hasSneakers = false,
  bestDistance,
  topRuns = [],
  onRecordDistance,
  onCompleteWork,
  onExitArcade,
}: EndlessFariaLimaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [runId, setRunId] = useState(1);
  const [started, setStarted] = useState(false);
  const [arcadeSummary, setArcadeSummary] = useState<{
    meters: number;
    score: number;
    coins: number;
    zone: string;
    isNewBest: boolean;
  } | null>(null);

  const [hud, setHud] = useState({
    meters: 0,
    hearts: 3,
    coins: 0,
    combo: 1,
    speedX: '1.0x',
    zoneName: ZONES[0].name,
    turboSec: 0,
    earnedMoney: 0,
  });

  const actionQueueRef = useRef<{ move: -1 | 0 | 1; jump: boolean; duck: boolean }>({
    move: 0,
    jump: false,
    duck: false,
  });
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const cashOutRef = useRef(false);
  const finishedRef = useRef(false);
  const bestDistanceRef = useRef(bestDistance);
  const onRecordDistanceRef = useRef(onRecordDistance);
  const onCompleteWorkRef = useRef(onCompleteWork);

  bestDistanceRef.current = bestDistance;
  onRecordDistanceRef.current = onRecordDistance;
  onCompleteWorkRef.current = onCompleteWork;

  // Draw crisp 3-lane Faria Lima preview frame before the run begins
  useEffect(() => {
    if (started) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const zone = ZONES[0];
    ctx.imageSmoothingEnabled = false;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
    skyGrad.addColorStop(0, zone.skyTop);
    skyGrad.addColorStop(1, zone.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, HORIZON_Y + 4);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(W / 2 - 22, 18, 44, 44);
    ctx.fillStyle = zone.sidewalkColor;
    ctx.fillRect(0, HORIZON_Y, W, H - HORIZON_Y);
    ctx.fillStyle = zone.roadColor;
    ctx.beginPath();
    ctx.moveTo(W / 2 - ROAD_TOP_HALF, HORIZON_Y);
    ctx.lineTo(W / 2 + ROAD_TOP_HALF, HORIZON_Y);
    ctx.lineTo(W / 2 + ROAD_BOT_HALF, H);
    ctx.lineTo(W / 2 - ROAD_BOT_HALF, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W / 2 - ROAD_TOP_HALF, HORIZON_Y);
    ctx.lineTo(W / 2 - ROAD_BOT_HALF, H);
    ctx.moveTo(W / 2 + ROAD_TOP_HALF, HORIZON_Y);
    ctx.lineTo(W / 2 + ROAD_BOT_HALF, H);
    ctx.stroke();
    const { y: footY, halfRoadW } = projectDepth(0.04);
    const carolX = getLaneScreenX(1, halfRoadW);
    drawCarolBackSprite(ctx, carolX - 14 * 1.6, footY - 20 * 3.2 + 6, 3.2, 'run1', hasSneakers);
  }, [started, hasSneakers]);

  const moveLeft = () => {
    actionQueueRef.current.move = -1;
  };
  const moveRight = () => {
    actionQueueRef.current.move = 1;
  };
  const triggerJump = () => {
    actionQueueRef.current.jump = true;
  };
  const triggerDuck = () => {
    actionQueueRef.current.duck = true;
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'KeyA'].includes(e.code)) {
        e.preventDefault();
        if (started) moveLeft();
      } else if (['ArrowRight', 'KeyD'].includes(e.code)) {
        e.preventDefault();
        if (started) moveRight();
      } else if (['ArrowUp', 'KeyW', 'Space'].includes(e.code)) {
        e.preventDefault();
        if (!started && !arcadeSummary) {
          setStarted(true);
        } else if (started) {
          triggerJump();
        }
      } else if (['ArrowDown', 'KeyS'].includes(e.code)) {
        e.preventDefault();
        if (started) triggerDuck();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [started, arcadeSummary]);

  useEffect(() => {
    if (!started) return;
    finishedRef.current = false;
    cashOutRef.current = false;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let targetLane = 1; // 0, 1, 2
    let visualLane = 1;
    let jumpOffset = 0; // height above ground in px
    let jumpVy = 0;
    let duckTimer = 0;
    let invulnFrames = 0;

    let hearts = 3;
    let distanceMeters = 0;
    let coinsCollected = 0;
    let obstaclesDodged = 0;
    let combo = 1;
    let turboTimer = 0;
    let lastZoneIdx = 0;
    let beatBestAnnounced = false;

    let obstacles: LaneObstacle[] = [];
    let pickups: LanePickup[] = [];
    let floats: FloatingText[] = [];
    let nextId = 1;
    let spawnTimer = 0.75;
    let pickupTimer = 1.0;
    let tick = 0;
    let roadPhase = 0;

    const rainDrops = Array.from({ length: 72 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
    }));

    let animId = 0;
    let last = performance.now();

    const calcMoneyEarned = (meters: number, coins: number) => {
      return Math.round(20 + Math.floor(meters / 25) * 3 + coins * 6);
    };

    const finishRun = (cashedOut: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      cancelAnimationFrame(animId);

      const finalMeters = Math.floor(distanceMeters);
      const zoneIdx = Math.floor(finalMeters / 420) % ZONES.length;
      const zoneName = ZONES[zoneIdx].name;
      const finalScore = Math.round(finalMeters * 2 + coinsCollected * 25 + obstaclesDodged * 15);
      const isNewBest = finalMeters > bestDistanceRef.current;

      onRecordDistanceRef.current({ meters: finalMeters, score: finalScore, zone: zoneName });

      if (mode === 'arcade') {
        if (isNewBest) audio.playVictory();
        else audio.playGameOver();
        setStarted(false);
        setArcadeSummary({
          meters: finalMeters,
          score: finalScore,
          coins: coinsCollected,
          zone: zoneName,
          isNewBest,
        });
        return;
      }

      const rawEarned = calcMoneyEarned(finalMeters, coinsCollected);
      const finalMoney = cashedOut ? rawEarned : Math.max(25, Math.round(rawEarned * 0.65));
      const didPoorly = !cashedOut && finalMeters < 180;

      if (cashedOut || finalMeters >= 350) audio.playSuccess();
      else audio.playHit();

      if (onCompleteWorkRef.current) {
        onCompleteWorkRef.current({
          success: !didPoorly,
          score: finalScore,
          energyDelta: -12 - Math.min(8, Math.floor(finalMeters / 350)),
          sanityDelta: cashedOut ? (finalMeters >= 400 ? 6 : 0) : -8,
          moneyDelta: finalMoney,
          rhDelta: didPoorly ? -1 : 0,
          perfect: cashedOut && hearts === 3 && finalMeters >= 350,
          summary: cashedOut
            ? `Bateu o ponto com ${finalMeters}m na Faria Lima Surfers! Faturou +R$ ${finalMoney}${isNewBest ? ' (NOVO RECORDE! 🏆)' : ''}!`
            : `Correu ${finalMeters}m desviando dos ônibus e barreiras! Garantiu +R$ ${finalMoney}${isNewBest ? ' (NOVO RECORDE! 🏆)' : ''}.`,
        });
      }
    };

    const spawnWave = () => {
      const m = distanceMeters;
      const lanes = [0, 1, 2];
      // Shuffle lanes
      for (let i = lanes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
      }

      // How many lanes get an obstacle in this row? (1 early, often 2 later — NEVER 3 impassable buses!)
      const twoLaneChance = Math.min(0.68, 0.25 + m / 1200);
      const count = Math.random() < twoLaneChance ? 2 : 1;

      const pickKind = (): ObstacleKind => {
        const r = Math.random();
        if (r < 0.28) return 'bus'; // Full-lane SP Bus (must switch lane!)
        if (r < 0.50) return 'barrier'; // Low Sabesp barrier (jump or switch!)
        if (r < 0.70) return 'flood'; // Flood puddle (jump or switch!)
        if (r < 0.86) return 'overhead_sign'; // High barrier / swooping pigeons (duck or switch!)
        return 'scooter'; // Faria Limer scooter (jump or switch!)
      };

      for (let i = 0; i < count; i++) {
        obstacles.push({
          id: nextId++,
          lane: lanes[i],
          z: 1.0,
          kind: pickKind(),
        });
      }

      // Put a fun 3-coin Subway Surfers trail in the FREE lane!
      if (Math.random() < 0.65) {
        const freeLane = lanes[2];
        for (let c = 0; c < 3; c++) {
          pickups.push({
            id: nextId++,
            lane: freeLane,
            z: 0.96 + c * 0.08,
            kind: 'coin',
          });
        }
      }
    };

    const spawnPowerup = () => {
      const lane = Math.floor(Math.random() * 3);
      const r = Math.random();
      let kind: PickupKind = 'coin';
      if (r < 0.35 && hearts < 3) kind = 'gelato_heal';
      else if (r < 0.65) kind = 'coffee_turbo';
      else kind = 'gelato_heal';

      pickups.push({
        id: nextId++,
        lane,
        z: 1.0,
        kind,
      });
    };

    const drawObstacle3D = (ob: LaneObstacle) => {
      const { y, scale, halfRoadW } = projectDepth(ob.z);
      const cx = getLaneScreenX(ob.lane, halfRoadW);
      const s = scale;

      if (ob.kind === 'bus') {
        // Big iconic São Paulo bus coming down the lane (Subway Surfers train equivalent!)
        const bw = 96 * s;
        const bh = 86 * s;
        const bx = cx - bw / 2;
        const by = y - bh;
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(bx - 4 * s, y - 6 * s, bw + 8 * s, 9 * s);
        // Bus body (SP blue + silver + green)
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(bx, by, bw, bh * 0.22);
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(bx, by + bh * 0.72, bw, bh * 0.2);
        // Front windshield
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx + bw * 0.1, by + bh * 0.24, bw * 0.8, bh * 0.34);
        ctx.fillStyle = 'rgba(147, 197, 253, 0.28)';
        ctx.fillRect(bx + bw * 0.14, by + bh * 0.27, bw * 0.32, bh * 0.14);
        // LED sign "FARIA LIMA"
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(bx + bw * 0.2, by + bh * 0.08, bw * 0.6, bh * 0.09);
        // Headlights
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(bx + bw * 0.1, by + bh * 0.62, bw * 0.16, bh * 0.09);
        ctx.fillRect(bx + bw * 0.74, by + bh * 0.62, bw * 0.16, bh * 0.09);
        // Tires
        ctx.fillStyle = '#09090b';
        ctx.fillRect(bx + bw * 0.08, by + bh * 0.88, bw * 0.18, bh * 0.14);
        ctx.fillRect(bx + bw * 0.74, by + bh * 0.88, bw * 0.18, bh * 0.14);
      } else if (ob.kind === 'barrier') {
        // Low orange/white Sabesp construction barrier (JUMP over!)
        const bw = 92 * s;
        const bh = 32 * s;
        const bx = cx - bw / 2;
        const by = y - bh;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx + 8 * s, by + bh * 0.4, 8 * s, bh * 0.6);
        ctx.fillRect(bx + bw - 16 * s, by + bh * 0.4, 8 * s, bh * 0.6);
        ctx.fillStyle = '#ff6b1a';
        ctx.fillRect(bx, by, bw, bh * 0.56);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(bx + bw * 0.18, by, bw * 0.16, bh * 0.56);
        ctx.fillRect(bx + bw * 0.64, by, bw * 0.16, bh * 0.56);
      } else if (ob.kind === 'flood') {
        // Wide blue SP flood puddle (JUMP over!)
        const pw = 104 * s;
        const ph = 20 * s;
        ctx.fillStyle = '#1e5b8c';
        ctx.fillRect(cx - pw / 2, y - ph * 0.7, pw, ph);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cx - pw * 0.42, y - ph * 0.55, pw * 0.84, ph * 0.65);
        ctx.fillStyle = '#bae6fd';
        const ripple = Math.sin(tick * 0.25 + ob.id) * 6 * s;
        ctx.fillRect(cx - 18 * s + ripple, y - ph * 0.35, 22 * s, 3 * s);
      } else if (ob.kind === 'overhead_sign') {
        // High road sign / overhead barrier with swooping pigeons (DUCK under!)
        const bw = 98 * s;
        const postH = 82 * s;
        const barH = 26 * s;
        const bx = cx - bw / 2;
        const topY = y - postH;
        // Side poles
        ctx.fillStyle = '#64748b';
        ctx.fillRect(bx, topY, 8 * s, postH);
        ctx.fillRect(bx + bw - 8 * s, topY, 8 * s, postH);
        // High sign board (leaves gap underneath for ducking!)
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(bx - 4 * s, topY, bw + 8 * s, barH);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(bx, topY + 4 * s, bw, 4 * s);
        ctx.fillRect(bx, topY + barH - 8 * s, bw, 4 * s);
        if (s > 0.45) {
          ctx.fillStyle = '#ffffff';
          ctx.font = `bold ${Math.max(8, Math.round(11 * s))}px monospace`;
          ctx.textAlign = 'center';
          ctx.fillText('⬇ ABAIXE! ⬇', cx, topY + barH * 0.66);
          ctx.textAlign = 'left';
        }
      } else {
        // Scooter Faria Limer coming straight ahead (JUMP or switch lane!)
        const sw = 42 * s;
        const sh = 54 * s;
        const sx = cx - sw / 2;
        const sy = y - sh;
        ctx.fillStyle = '#06d6a0';
        ctx.fillRect(sx + sw * 0.25, sy + sh * 0.72, sw * 0.5, sh * 0.22);
        ctx.fillStyle = '#1e293b'; // navy puffer vest!
        ctx.fillRect(sx + sw * 0.2, sy + sh * 0.24, sw * 0.6, sh * 0.42);
        ctx.fillStyle = '#f1c27d'; // head
        ctx.fillRect(sx + sw * 0.28, sy, sw * 0.44, sh * 0.24);
        ctx.fillStyle = '#0f172a'; // wheel
        ctx.fillRect(sx + sw * 0.4, sy + sh * 0.85, sw * 0.2, sh * 0.16);
      }
    };

    const drawPickup3D = (pk: LanePickup) => {
      const { y, scale, halfRoadW } = projectDepth(pk.z);
      const cx = getLaneScreenX(pk.lane, halfRoadW);
      const bob = Math.sin(tick * 0.25 + pk.id) * 4 * scale;
      const py = y - 28 * scale + bob;

      if (pk.kind === 'coin') {
        const r = 13 * scale;
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(cx - r, py - r, r * 2, r * 2);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(cx - r * 0.7, py - r * 0.7, r * 1.4, r * 1.4);
      } else if (pk.kind === 'coffee_turbo') {
        const cw = 22 * scale;
        const ch = 26 * scale;
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(cx - cw * 0.65, py - ch * 0.65, cw * 1.3, ch * 1.3);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(cx - cw / 2, py - ch / 2, cw, ch);
        ctx.fillStyle = '#7c4d2b';
        ctx.fillRect(cx - cw / 2, py - ch * 0.15, cw, ch * 0.45);
      } else {
        // Gelato Heal!
        const gw = 22 * scale;
        const gh = 28 * scale;
        ctx.fillStyle = '#ff85b3';
        ctx.fillRect(cx - gw * 0.5, py - gh * 0.5, gw * 0.6, gh * 0.4);
        ctx.fillStyle = '#8cd98e';
        ctx.fillRect(cx - gw * 0.05, py - gh * 0.6, gw * 0.6, gh * 0.4);
        ctx.fillStyle = '#d49a6a';
        ctx.fillRect(cx - gw * 0.25, py - gh * 0.1, gw * 0.5, gh * 0.55);
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const fs = dt * 60;
      tick += fs;

      if (cashOutRef.current) {
        finishRun(true);
        return;
      }

      // Consume queued lane/jump/duck inputs
      if (actionQueueRef.current.move !== 0) {
        const nextLane = Math.max(0, Math.min(2, targetLane + actionQueueRef.current.move));
        if (nextLane !== targetLane) {
          targetLane = nextLane;
          audio.playClick();
        }
        actionQueueRef.current.move = 0;
      }
      if (actionQueueRef.current.jump) {
        if (jumpOffset <= 1) {
          jumpVy = hasSneakers ? 12.8 : 11.8;
          duckTimer = 0;
          audio.playJump();
        }
        actionQueueRef.current.jump = false;
      }
      if (actionQueueRef.current.duck) {
        duckTimer = 0.52;
        if (jumpOffset > 0) jumpVy = -14; // Fast slam down like Subway Surfers!
        actionQueueRef.current.duck = false;
      }

      // Smooth lane slide
      visualLane += (targetLane - visualLane) * Math.min(1, dt * 16);

      // Jump & duck physics
      if (jumpOffset > 0 || jumpVy !== 0) {
        jumpOffset += jumpVy * fs;
        jumpVy -= 0.74 * fs;
        if (jumpOffset <= 0) {
          jumpOffset = 0;
          jumpVy = 0;
        }
      }
      if (duckTimer > 0) duckTimer = Math.max(0, duckTimer - dt);
      if (invulnFrames > 0) invulnFrames -= fs;
      if (turboTimer > 0) turboTimer = Math.max(0, turboTimer - dt);

      // Infinite speed scaling (z units per second)
      const baseZSpeed = mode === 'work_day' ? Math.min(0.88, 0.58 + (day - 1) * 0.01) : 0.6;
      const zSpeed = (baseZSpeed + Math.min(0.62, distanceMeters * 0.00028)) * (turboTimer > 0 ? 1.2 : 1);

      distanceMeters += zSpeed * dt * 52;
      roadPhase = (roadPhase + zSpeed * dt * 4.5) % 1;

      const zoneIdx = Math.floor(distanceMeters / 420) % ZONES.length;
      const zone = ZONES[zoneIdx];
      if (zoneIdx !== lastZoneIdx) {
        lastZoneIdx = zoneIdx;
        floats.push({ x: W / 2, y: 74, text: zone.name, color: '#ffd166', life: 68 });
      }
      if (!beatBestAnnounced && bestDistanceRef.current > 0 && distanceMeters > bestDistanceRef.current) {
        beatBestAnnounced = true;
        audio.playVictory();
        floats.push({ x: W / 2, y: 108, text: '🏆 NOVO RECORDE!', color: '#06d6a0', life: 72 });
      }

      // Spawning
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnWave();
        spawnTimer = Math.max(0.42, 1.05 - distanceMeters * 0.00022) + Math.random() * 0.25;
      }
      pickupTimer -= dt;
      if (pickupTimer <= 0) {
        spawnPowerup();
        pickupTimer = 2.6 + Math.random() * 1.8;
      }

      // Move obstacles & check collisions around z ≈ 0.0..0.11 (where Carol stands!)
      const isJumping = jumpOffset > 22;
      const isDucking = duckTimer > 0;

      obstacles.forEach((ob) => {
        ob.z -= zSpeed * dt;

        if (!ob.passed && ob.z < -0.04) {
          ob.passed = true;
          obstaclesDodged += 1;
          if (obstaclesDodged % 5 === 0) combo = Math.min(5, combo + 1);
        }

        const inHitDepth = ob.z <= 0.10 && ob.z >= -0.03;
        const inSameLane = Math.abs(visualLane - ob.lane) < 0.42;

        if (!ob.smashed && inHitDepth && inSameLane) {
          // Check jump / duck avoidance!
          const jumpedOver = (ob.kind === 'barrier' || ob.kind === 'flood' || ob.kind === 'scooter') && isJumping;
          const duckedUnder = ob.kind === 'overhead_sign' && isDucking;

          if (jumpedOver || duckedUnder) {
            return;
          }

          if (turboTimer > 0) {
            ob.smashed = true;
            audio.playCoin();
            coinsCollected += 2;
            floats.push({ x: W / 2, y: 170, text: '☕ TURBO SMASH!', color: '#ffd166', life: 42 });
          } else if (invulnFrames <= 0) {
            ob.smashed = true;
            hearts -= 1;
            combo = 1;
            invulnFrames = 60;
            audio.playHit();
            const labelMap: Record<ObstacleKind, string> = {
              bus: 'BUSÃO NA FAIXA! -1 ❤️',
              barrier: 'OBRA SABESP! -1 ❤️',
              flood: 'ENCHENTE! -1 ❤️',
              overhead_sign: 'BATEU A CABEÇA! -1 ❤️',
              scooter: 'PATINETE! -1 ❤️',
            };
            floats.push({ x: W / 2, y: 165, text: labelMap[ob.kind], color: '#ff5c77', life: 48 });
            if (hearts <= 0) {
              finishRun(false);
              return;
            }
          }
        }
      });
      if (finishedRef.current) return;
      obstacles = obstacles.filter((ob) => !ob.smashed && ob.z > -0.2);

      // Move pickups & collect
      pickups.forEach((pk) => {
        pk.z -= zSpeed * dt;
        const inDepth = pk.z <= 0.11 && pk.z >= -0.05;
        const inLane = Math.abs(visualLane - pk.lane) < 0.48;
        if (!pk.collected && inDepth && inLane) {
          pk.collected = true;
          if (pk.kind === 'coin') {
            audio.playCoin();
            const gain = turboTimer > 0 ? 2 : 1;
            coinsCollected += gain;
          } else if (pk.kind === 'coffee_turbo') {
            audio.playVictory();
            turboTimer = 4.2;
            floats.push({ x: W / 2, y: 150, text: '☕ CAFÉ TURBO INVENCÍVEL!', color: '#ffd166', life: 55 });
          } else {
            audio.playBuy();
            if (hearts < 3) {
              hearts += 1;
              floats.push({ x: W / 2, y: 150, text: '🍨 GELATO +1 ❤️!', color: '#ff85b3', life: 55 });
            } else {
              coinsCollected += 4;
              floats.push({ x: W / 2, y: 150, text: '🍨 GELATO BÔNUS +4 🪙!', color: '#8cd98e', life: 55 });
            }
          }
        }
      });
      pickups = pickups.filter((pk) => !pk.collected && pk.z > -0.18);

      floats.forEach((f) => {
        f.y -= 0.7 * fs;
        f.life -= fs;
      });
      floats = floats.filter((f) => f.life > 0);

      // ================= RENDER 3-LANE SUBWAY SURFERS VIEW =================
      ctx.imageSmoothingEnabled = false;

      // Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
      skyGrad.addColorStop(0, zone.skyTop);
      skyGrad.addColorStop(1, zone.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, HORIZON_Y + 4);

      // Stars or sun
      if (zone.isNight) {
        ctx.fillStyle = '#fef08a';
        for (let s = 0; s < 22; s++) {
          ctx.fillRect((s * 67 + 13) % W, (s * 29 + 7) % (HORIZON_Y - 16), 2, 2);
        }
      } else if (!zone.hasRain) {
        ctx.fillStyle = zoneIdx === 3 ? '#ff8c42' : '#ffd166';
        ctx.fillRect(W / 2 - 22, 18, 44, 44);
      }

      // Distant Faria Lima Skyline on Horizon!
      const skyline = [
        { x: 10, w: 46, h: 66 },
        { x: 62, w: 38, h: 82 },
        { x: 108, w: 54, h: 58 },
        { x: 170, w: 42, h: 74 },
        { x: 222, w: 50, h: 48 },
        { x: 368, w: 52, h: 52 },
        { x: 428, w: 46, h: 76 },
        { x: 482, w: 56, h: 62 },
        { x: 544, w: 42, h: 84 },
        { x: 592, w: 44, h: 64 },
      ];
      skyline.forEach((b) => {
        ctx.fillStyle = zone.buildingColor;
        ctx.fillRect(b.x, HORIZON_Y - b.h, b.w, b.h);
        ctx.fillStyle = zone.windowColor;
        for (let wy = HORIZON_Y - b.h + 8; wy < HORIZON_Y - 8; wy += 12) {
          for (let wx = b.x + 6; wx < b.x + b.w - 8; wx += 10) {
            ctx.fillRect(wx, wy, 5, 6);
          }
        }
      });

      // Ground outside road (sidewalks & city edges)
      ctx.fillStyle = zone.sidewalkColor;
      ctx.fillRect(0, HORIZON_Y, W, H - HORIZON_Y);

      // Perspective 3-Lane Road Trapezoid!
      ctx.fillStyle = zone.roadColor;
      ctx.beginPath();
      ctx.moveTo(W / 2 - ROAD_TOP_HALF, HORIZON_Y);
      ctx.lineTo(W / 2 + ROAD_TOP_HALF, HORIZON_Y);
      ctx.lineTo(W / 2 + ROAD_BOT_HALF, H);
      ctx.lineTo(W / 2 - ROAD_BOT_HALF, H);
      ctx.closePath();
      ctx.fill();

      // Road curb yellow/white borders
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(W / 2 - ROAD_TOP_HALF, HORIZON_Y);
      ctx.lineTo(W / 2 - ROAD_BOT_HALF, H);
      ctx.moveTo(W / 2 + ROAD_TOP_HALF, HORIZON_Y);
      ctx.lineTo(W / 2 + ROAD_BOT_HALF, H);
      ctx.stroke();

      // Animated Perspective Lane Dividers & Streetlights rushing past!
      for (let i = 0; i < 8; i++) {
        const zA = ((i / 8) - roadPhase / 8 + 1) % 1;
        const zB = Math.max(0, zA - 0.06);
        const pA = projectDepth(zA);
        const pB = projectDepth(zB);

        // Two lane divider dashed lines (separating Left | Center | Right)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = Math.max(1.5, 4 * pA.scale);
        [-0.33, 0.33].forEach((frac) => {
          ctx.beginPath();
          ctx.moveTo(W / 2 + pA.halfRoadW * frac, pA.y);
          ctx.lineTo(W / 2 + pB.halfRoadW * frac, pB.y);
          ctx.stroke();
        });

        // Sidewalk streetlights / neon poles rushing past on both edges!
        if (i % 2 === 0) {
          const poleH = 68 * pA.scale;
          const poleW = Math.max(2, 6 * pA.scale);
          const leftX = W / 2 - pA.halfRoadW - 18 * pA.scale;
          const rightX = W / 2 + pA.halfRoadW + 18 * pA.scale;
          ctx.fillStyle = '#334155';
          ctx.fillRect(leftX, pA.y - poleH, poleW, poleH);
          ctx.fillRect(rightX, pA.y - poleH, poleW, poleH);
          ctx.fillStyle = zone.isNight ? '#ff6b9d' : '#fef08a';
          ctx.fillRect(leftX - 2, pA.y - poleH, poleW + 8 * pA.scale, Math.max(2, 5 * pA.scale));
          ctx.fillRect(rightX - 6 * pA.scale, pA.y - poleH, poleW + 8 * pA.scale, Math.max(2, 5 * pA.scale));
        }
      }

      // Depth-sorted entities (far -> near)!
      type RenderItem = { z: number; draw: () => void };
      const renderList: RenderItem[] = [];

      obstacles.forEach((ob) => {
        renderList.push({ z: ob.z, draw: () => drawObstacle3D(ob) });
      });
      pickups.forEach((pk) => {
        renderList.push({ z: pk.z, draw: () => drawPickup3D(pk) });
      });

      // Add Carol at z = 0.04 so obstacles behind her draw behind and ones she passed draw cleanly!
      renderList.push({
        z: 0.04,
        draw: () => {
          const { y: footY, halfRoadW } = projectDepth(0.04);
          const carolX = getLaneScreenX(visualLane, halfRoadW);
          const scale = 3.2;

          // Ground shadow under Carol (shrinks when jumping!)
          const shadowScale = Math.max(0.45, 1 - jumpOffset / 110);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
          ctx.beginPath();
          ctx.ellipse(carolX, footY + 2, 22 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
          ctx.fill();

          // Golden Coffee Turbo aura!
          if (turboTimer > 0) {
            ctx.fillStyle = Math.floor(tick / 4) % 2 === 0 ? 'rgba(255, 209, 102, 0.35)' : 'rgba(6, 214, 160, 0.32)';
            ctx.beginPath();
            ctx.arc(carolX, footY - 30 - jumpOffset, 36, 0, Math.PI * 2);
            ctx.fill();
          }

          const blinkHide = invulnFrames > 0 && Math.floor(invulnFrames / 4) % 2 === 0;
          if (!blinkHide) {
            const pose =
              jumpOffset > 4
                ? 'jump'
                : duckTimer > 0
                  ? 'duck'
                  : Math.floor(tick / 6) % 2 === 0
                    ? 'run1'
                    : 'run2';
            const spriteH = pose === 'duck' ? 13 * scale : 20 * scale;
            const spriteW = 14 * scale;
            drawCarolBackSprite(
              ctx,
              carolX - spriteW / 2,
              footY - spriteH - jumpOffset + 6,
              scale,
              pose,
              hasSneakers
            );
          }
        },
      });

      renderList.sort((a, b) => b.z - a.z);
      renderList.forEach((item) => item.draw());

      // Rain overlay if current SP zone is rainy
      if (zone.hasRain) {
        const count = zone.heavyRain ? 72 : 30;
        ctx.fillStyle = 'rgba(147, 197, 253, 0.52)';
        for (let i = 0; i < count; i++) {
          const r = rainDrops[i];
          r.x -= 2.2 * fs;
          r.y += 9 * fs;
          if (r.y > H) {
            r.y = -10;
            r.x = Math.random() * (W + 60);
          }
          ctx.fillRect(r.x, r.y, 2, zone.heavyRain ? 13 : 8);
        }
      }

      // Floating texts
      floats.forEach((f) => {
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0a0914';
        ctx.fillText(f.text, f.x + 1, f.y + 1);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.textAlign = 'left';
      });

      if (Math.floor(tick) % 8 === 0) {
        setHud({
          meters: Math.floor(distanceMeters),
          hearts,
          coins: coinsCollected,
          combo,
          speedX: `${(zSpeed / 0.6).toFixed(1)}x`,
          zoneName: zone.name,
          turboSec: Math.ceil(turboTimer),
          earnedMoney: calcMoneyEarned(distanceMeters, coinsCollected),
        });
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [started, runId, mode, day, hasSneakers]);

  // Swipe gestures on canvas for mobile Subway Surfers feel!
  const handleTouchStart = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!started && !arcadeSummary) {
      setStarted(true);
      return;
    }
    touchStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleTouchEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!started || !touchStartRef.current) return;
    const dx = e.clientX - touchStartRef.current.x;
    const dy = e.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) {
      triggerJump();
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) moveLeft();
      else moveRight();
    } else {
      if (dy < 0) triggerJump();
      else triggerDuck();
    }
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
        <div className="pixel-title" style={{ fontSize: 12, color: '#ffd166' }}>
          🔥 {mode === 'work_day' ? 'FARIA LIMA SURFERS • EXPEDIENTE' : 'FARIA LIMA SURFERS • INFINITO'}
        </div>
        <div className="pixel-label" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <span>{'❤️'.repeat(hud.hearts)}{'🖤'.repeat(Math.max(0, 3 - hud.hearts))}</span>
          <span style={{ color: '#06d6a0' }}>{hud.meters}m</span>
          <span style={{ color: '#ffd166' }}>🏆 {Math.max(bestDistance, hud.meters)}m</span>
          <span style={{ color: '#4cc9f0' }}>⚡ {hud.speedX}</span>
          {hud.combo >= 2 && <span style={{ color: '#ff6b9d' }}>🔥 x{hud.combo}</span>}
          {hud.turboSec > 0 && <span style={{ color: '#ffd166' }}>☕ TURBO {hud.turboSec}s!</span>}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <span className="tag info">{hud.zoneName}</span>
        {mode === 'work_day' && started && (
          <button
            className="pixel-btn success"
            style={{ fontSize: 9, padding: '7px 12px' }}
            disabled={hud.meters < 120}
            onClick={() => {
              audio.playClick();
              cashOutRef.current = true;
            }}
          >
            {hud.meters < 120
              ? `🏁 BATER PONTO (libera em 120m)`
              : `🏁 BATER PONTO E GUARDAR +R$ ${hud.earnedMoney}!`}
          </button>
        )}
        {mode === 'arcade' && onExitArcade && (
          <button
            className="icon-btn"
            onClick={() => {
              audio.playClick();
              onExitArcade();
            }}
          >
            ⬅ VOLTAR AO MENU
          </button>
        )}
      </div>

      <div className="canvas-wrapper">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="pixel-canvas"
          style={{ touchAction: 'none' }}
          onPointerDown={handleTouchStart}
          onPointerUp={handleTouchEnd}
        />

        {!started && !arcadeSummary && (
          <div
            onClick={() => {
              audio.playClick();
              setStarted(true);
            }}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(13, 11, 24, 0.78)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              textAlign: 'center',
              gap: 9,
              cursor: 'pointer',
            }}
          >
            <div className="pixel-title" style={{ fontSize: 13, color: '#ffd166' }}>
              🏃‍♀️ FARIA LIMA SURFERS!
            </div>
            <div style={{ maxWidth: 520, fontSize: 19 }}>
              {mode === 'work_day'
                ? 'Troque entre as 3 faixas para desviar dos ônibus, pule poças/barreiras e abaixe nas placas! Quanto mais metros, mais R$ você fatura hoje!'
                : 'Estilo Subway Surfers em São Paulo! Desvie dos ônibus nas 3 faixas, pule barreiras/enchentes, abaixe nas placas e pegue ☕ Café Turbo e 🍨 Gelato (+❤️)!'}
            </div>
            <div style={{ fontSize: 17, color: '#b6b0d6' }}>
              PC: ← → (Faixas), ↑/Espaço (Pular), ↓ (Abaixar) • Celular: arraste na tela ou use os botões!
            </div>
            <button
              className="pixel-btn primary"
              onClick={(e) => {
                e.stopPropagation();
                audio.playClick();
                setStarted(true);
              }}
            >
              ▶ COMEÇAR CORRIDA!
            </button>
          </div>
        )}

        {arcadeSummary && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(13, 11, 24, 0.93)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 14,
              textAlign: 'center',
              gap: 8,
            }}
          >
            <div className="pixel-title" style={{ fontSize: 14, color: arcadeSummary.isNewBest ? '#06d6a0' : '#ffd166' }}>
              {arcadeSummary.isNewBest ? '🏆 NOVO RECORDE EM SP!!' : '💥 FIM DA CORRIDA!'}
            </div>
            <div style={{ fontSize: 22 }}>
              Distância: <strong style={{ color: '#06d6a0' }}>{arcadeSummary.meters}m</strong> •{' '}
              Moedas: <strong style={{ color: '#ffd166' }}>{arcadeSummary.coins}</strong> •{' '}
              Pontos: <strong>{arcadeSummary.score}</strong>
            </div>
            <div style={{ fontSize: 17, color: '#b6b0d6' }}>Chegou até: {arcadeSummary.zone}</div>
            <div style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                className="pixel-btn primary"
                onClick={(e) => {
                  e.stopPropagation();
                  audio.playClick();
                  setArcadeSummary(null);
                  setRunId((r) => r + 1);
                  setStarted(true);
                }}
              >
                🔄 SÓ MAIS UMA!
              </button>
              {onExitArcade && (
                <button
                  className="pixel-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    audio.playClick();
                    onExitArcade();
                  }}
                >
                  🏠 MENU
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 4 Subway-Surfers Arcade Controls for Mobile & Mouse */}
      <div className="touch-controls" style={{ gap: 6 }}>
        <button
          className="touch-btn"
          onPointerDown={() => {
            if (!started && !arcadeSummary) setStarted(true);
            else moveLeft();
          }}
        >
          ◀ ESQ
        </button>
        <button
          className="touch-btn"
          onPointerDown={() => {
            if (!started && !arcadeSummary) setStarted(true);
            else triggerDuck();
          }}
        >
          ⬇ ABAIXAR
        </button>
        <button
          className="touch-btn"
          style={{ background: '#8b1e3f' }}
          onPointerDown={() => {
            if (!started && !arcadeSummary) setStarted(true);
            else triggerJump();
          }}
        >
          ⬆ PULAR
        </button>
        <button
          className="touch-btn"
          onPointerDown={() => {
            if (!started && !arcadeSummary) setStarted(true);
            else moveRight();
          }}
        >
          DIR ▶
        </button>
      </div>

      {mode === 'arcade' && topRuns.length > 0 && (
        <div className="pixel-box" style={{ marginTop: 12 }}>
          <div className="pixel-label" style={{ color: '#ffd166', marginBottom: 6 }}>
            🏆 TOP 5 CORRIDAS • FARIA LIMA SURFERS:
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 18 }}>
            {topRuns.map((run, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderBottom: '1px dashed #3a3463',
                  paddingBottom: 2,
                }}
              >
                <span>
                  #{idx + 1} — <strong style={{ color: '#06d6a0' }}>{run.meters}m</strong> ({run.zone})
                </span>
                <span style={{ color: '#ffd166' }}>{run.score} pts</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
