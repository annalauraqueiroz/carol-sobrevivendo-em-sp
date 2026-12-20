import { useEffect, useRef, useState } from 'react';
import { MinigameResult, WeatherType } from '../../types/game';
import {
  drawCarolSprite,
  drawCoffeePickup,
  drawCoinPickup,
  drawFloodPuddle,
  drawPigeon,
  drawSabespCone,
  drawScooterFariaLimer,
  drawSpBus,
  drawThiefBike,
} from '../../engine/sprites';
import { audio } from '../../engine/audio';

interface FariaLimaRunnerProps {
  day: number;
  weather: WeatherType;
  mode: 'walk' | 'bus_chase';
  hasSneakers: boolean;
  hasUmbrella: boolean;
  onComplete: (result: MinigameResult) => void;
}

interface Obstacle {
  id: number;
  kind: 'flood' | 'cone' | 'scooter' | 'thief' | 'pigeon';
  x: number;
  y: number;
  w: number;
  h: number;
  speedBonus: number;
}

interface Pickup {
  id: number;
  kind: 'coin' | 'coffee';
  x: number;
  y: number;
  w: number;
  h: number;
  collected: boolean;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const CANVAS_W = 640;
const CANVAS_H = 260;
const GROUND_Y = 212;

function getRunnerTier(day: number): { level: number; label: string; color: string } {
  if (day <= 4) return { level: 1, label: 'NV.1 TRANQUILO', color: '#06d6a0' };
  if (day <= 10) return { level: 2, label: 'NV.2 RUSH MATINAL', color: '#4cc9f0' };
  if (day <= 18) return { level: 3, label: 'NV.3 FARIA LIMA TURBO', color: '#ffd166' };
  if (day <= 25) return { level: 4, label: 'NV.4 CAOS PAULISTANO', color: '#ff8c42' };
  return { level: 5, label: 'NV.5 MODO SOBREVIVÊNCIA', color: '#ff5c77' };
}

export function FariaLimaRunner({
  day,
  weather,
  mode,
  hasSneakers,
  hasUmbrella,
  onComplete,
}: FariaLimaRunnerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [started, setStarted] = useState(false);
  const tier = getRunnerTier(day);
  const [hudInfo, setHudInfo] = useState({
    timeLeft: 22,
    hits: 0,
    coins: 0,
    busProgress: 20,
    speedDisplay: '1.0x',
  });

  const keysRef = useRef({ jump: false, duck: false });
  const finishedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const triggerJump = () => {
    keysRef.current.jump = true;
    setTimeout(() => {
      keysRef.current.jump = false;
    }, 120);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!started) {
          setStarted(true);
          return;
        }
        keysRef.current.jump = true;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        keysRef.current.duck = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        keysRef.current.jump = false;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        keysRef.current.duck = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [started]);

  useEffect(() => {
    if (!started) return;
    finishedRef.current = false;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Progressive difficulty scaling across days + in-run speed ramp!
    const dayMult = Math.min(2.35, 1 + (day - 1) * 0.052);
    const startSpeed = (mode === 'bus_chase' ? 5.0 : 4.4) * dayMult;
    const maxInRunBoost = Math.min(0.55, 0.25 + day * 0.012); // accelerates up to +55% during the run!
    const totalDuration = mode === 'bus_chase' ? 21 : Math.min(29, 20 + Math.floor(day / 4));

    // Slightly snappier jump physics at higher speeds so rapid obstacles stay fair & crisp!
    const jumpStrength = (hasSneakers ? -13.0 : -12.1) * Math.min(1.16, 1 + (dayMult - 1) * 0.14);
    const gravity = 0.68 * Math.min(1.34, 1 + (dayMult - 1) * 0.28);

    let playerY = GROUND_Y - 56;
    let playerVy = 0;
    const playerX = 78;
    let onGround = true;
    let invulnFrames = 0;

    let obstacles: Obstacle[] = [];
    let pickups: Pickup[] = [];
    let floats: FloatingText[] = [];
    let nextId = 1;
    let spawnTimer = 50;
    let pickupTimer = 80;
    let tick = 0;
    let scrollTick = 0;
    let elapsed = 0;
    let hits = 0;
    let coinsCollected = 0;
    let coffeesCollected = 0;
    let busProgress = 25;
    let announcedMidBoost = false;
    let announcedFinalSprint = false;
    let officeDoorX = CANVAS_W + 200;
    let arrivedTimer = 0;
    let arrived = false;

    const rainDrops = Array.from({ length: weather === 'storm' ? 68 : weather === 'drizzle' ? 30 : 0 }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      len: weather === 'storm' ? 13 : 7,
    }));

    const buildings = [
      { x: 0, w: 68, h: 120, color: '#262447' },
      { x: 80, w: 54, h: 155, color: '#2d325a' },
      { x: 150, w: 82, h: 135, color: '#1f2847' },
      { x: 250, w: 60, h: 165, color: '#313763' },
      { x: 330, w: 90, h: 115, color: '#23274a' },
      { x: 440, w: 64, h: 150, color: '#2b325c' },
      { x: 525, w: 80, h: 130, color: '#222444' },
      { x: 620, w: 72, h: 145, color: '#2d3460' },
    ];

    let animId = 0;
    let lastTime = performance.now();

    const finishGame = (caughtBus = false) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      cancelAnimationFrame(animId);

      const rainPenalty = weather === 'storm' ? (hasUmbrella ? 3 : 8) : weather === 'drizzle' ? (hasUmbrella ? 1 : 4) : 0;
      const hitSanityPenalty = hits * (hasUmbrella && weather === 'storm' ? 5 : 7);
      const hitEnergyPenalty = hits * 4;
      const baseEnergy = mode === 'walk' ? (hasSneakers ? -10 : -15) : -12;
      const coinValue = 12 + Math.floor(day / 7) * 3; // Higher risk on later days = bigger coin reward!

      if (mode === 'bus_chase') {
        const won = caughtBus || busProgress >= 88;
        if (won) audio.playSuccess();
        else audio.playHit();

        onCompleteRef.current({
          success: won,
          score: Math.max(50, Math.round(busProgress * 3 + coinsCollected * 25 + day * 8 - hits * 35)),
          energyDelta: baseEnergy - hitEnergyPenalty + coffeesCollected * 8,
          sanityDelta: (won ? 4 : -14) - hitSanityPenalty - rainPenalty,
          moneyDelta: coinsCollected * coinValue,
          rhDelta: won ? 0 : -1,
          perfect: hits === 0 && won,
          summary: won
            ? `Você alcançou o busão correndo de calça social! (${hits} tropeços, +R$ ${coinsCollected * coinValue})`
            : `O ônibus escapou! Você chegou atrasada e ofegante na Faria Lima (-1 Vida RH).`,
        });
      } else {
        const survivedWell = hits <= 3;
        if (survivedWell) audio.playSuccess();
        else audio.playHit();

        onCompleteRef.current({
          success: survivedWell,
          score: Math.max(40, 220 + day * 12 + coinsCollected * 30 - hits * 40),
          energyDelta: baseEnergy - hitEnergyPenalty + coffeesCollected * 8,
          sanityDelta: (hits === 0 ? 6 : -hitSanityPenalty) - rainPenalty,
          moneyDelta: coinsCollected * coinValue,
          rhDelta: hits >= 5 ? -1 : 0,
          perfect: hits === 0,
          summary:
            hits === 0
              ? `Trajeto impecável no ritmo ${tier.label}! Zero tropeços e +R$ ${coinsCollected * coinValue} achados!`
              : hits >= 5
                ? `Caos total no trajeto (${hits} perrengues)! Você chegou atrasada na firma.`
                : `Chegou viva na Faria Lima desviando dos perrengues (${hits} esbarrões, +R$ ${coinsCollected * coinValue}).`,
        });
      }
    };

    const spawnSingleObstacle = (xOffset: number, forcedKind?: Obstacle['kind']) => {
      const roll = Math.random();
      let kind: Obstacle['kind'] = forcedKind || 'cone';

      if (!forcedKind) {
        if ((weather === 'storm' || weather === 'drizzle') && roll < 0.3) {
          kind = 'flood';
        } else if (day <= 3) {
          // Early days: calmer mix
          if (roll < 0.35) kind = 'cone';
          else if (roll < 0.62) kind = 'flood';
          else if (roll < 0.85) kind = 'pigeon';
          else kind = 'scooter';
        } else if (day <= 10) {
          if (roll < 0.22) kind = 'cone';
          else if (roll < 0.44) kind = 'pigeon';
          else if (roll < 0.68) kind = 'scooter';
          else if (roll < 0.85) kind = 'flood';
          else kind = 'thief';
        } else {
          // Later days: way more scooters, bike thieves, swooping pigeons, big floods!
          if (roll < 0.14) kind = 'cone';
          else if (roll < 0.38) kind = 'pigeon';
          else if (roll < 0.62) kind = 'scooter';
          else if (roll < 0.80) kind = 'thief';
          else kind = 'flood';
        }
      }

      const speedScale = Math.min(1.6, 1 + day * 0.02);

      if (kind === 'flood') {
        const floodW = day >= 12 || weather === 'storm' ? 68 : 54;
        obstacles.push({ id: nextId++, kind, x: CANVAS_W + xOffset, y: GROUND_Y - 12, w: floodW, h: 14, speedBonus: 0 });
      } else if (kind === 'cone') {
        obstacles.push({ id: nextId++, kind, x: CANVAS_W + xOffset, y: GROUND_Y - 28, w: 24, h: 28, speedBonus: 0 });
      } else if (kind === 'scooter') {
        obstacles.push({
          id: nextId++,
          kind,
          x: CANVAS_W + xOffset,
          y: GROUND_Y - 46,
          w: 34,
          h: 46,
          speedBonus: 1.2 * speedScale,
        });
      } else if (kind === 'thief') {
        obstacles.push({
          id: nextId++,
          kind,
          x: CANVAS_W + xOffset,
          y: GROUND_Y - 38,
          w: 44,
          h: 38,
          speedBonus: 1.8 * speedScale,
        });
      } else {
        // Pigeon: high (duck!) or on Day 10+ sometimes low-mid (jump!)
        const lowPigeon = day >= 10 && Math.random() < 0.25;
        obstacles.push({
          id: nextId++,
          kind,
          x: CANVAS_W + xOffset,
          y: lowPigeon ? GROUND_Y - 26 : GROUND_Y - 56,
          w: 22,
          h: 16,
          speedBonus: 1.45 * speedScale,
        });
      }
    };

    const spawnPattern = (currentSpeed: number) => {
      spawnSingleObstacle(20);

      // Starting Day 6+, chance of exciting jump->duck or double-dodge combos!
      const comboChance = day < 6 ? 0 : Math.min(0.48, (day - 5) * 0.025);
      if (Math.random() < comboChance) {
        const comboSpacing = Math.max(155, currentSpeed * 28);
        const followUp: Obstacle['kind'] = Math.random() < 0.65 ? 'pigeon' : 'cone';
        spawnSingleObstacle(20 + comboSpacing, followUp);
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const frameScale = dt * 60;
      tick += frameScale;
      if (!arrived) {
        scrollTick += frameScale;
        elapsed += dt;
      }

      // Smooth in-run acceleration!
      const runProgress = Math.min(1, elapsed / totalDuration);
      const currentSpeed = startSpeed * (1 + runProgress * maxInRunBoost);

      if (!announcedMidBoost && runProgress >= 0.42) {
        announcedMidBoost = true;
        floats.push({ x: CANVAS_W / 2 - 70, y: 82, text: '⚡ ACELERANDO!', color: '#ffd166', life: 55 });
      }
      if (!announcedFinalSprint && runProgress >= 0.75) {
        announcedFinalSprint = true;
        floats.push({ x: CANVAS_W / 2 - 80, y: 82, text: '🔥 SPRINT FINAL!', color: '#ff6b9d', life: 55 });
      }

      // Stop spawning obstacles near the end in 'walk' mode so Carol reaches the office door cleanly!
      const timeRemaining = totalDuration - elapsed;
      if (mode === 'walk' && timeRemaining <= 2.4 && !arrived) {
        if (officeDoorX > CANVAS_W + 120) {
          officeDoorX = CANVAS_W + 60;
        }
        officeDoorX -= currentSpeed * frameScale;
        if (officeDoorX <= playerX + 26) {
          arrived = true;
          officeDoorX = playerX + 26;
          onGround = true;
          playerY = GROUND_Y - 56;
          audio.playSuccess();
          floats.push({ x: playerX - 24, y: playerY - 18, text: '🏢 CHEGOU NO SERVIÇO!', color: '#06d6a0', life: 70 });
        }
      }

      if (arrived) {
        arrivedTimer += dt;
      }

      // Player physics
      const isDucking = !arrived && keysRef.current.duck && onGround;
      const playerH = isDucking ? 34 : 56;
      const playerW = 30;

      if (!arrived && keysRef.current.jump && onGround) {
        playerVy = jumpStrength;
        onGround = false;
        audio.playJump();
      }

      if (!arrived) {
        playerVy += gravity * frameScale;
        playerY += playerVy * frameScale;
      }

      if (playerY >= GROUND_Y - playerH) {
        playerY = GROUND_Y - playerH;
        playerVy = 0;
        onGround = true;
      }

      if (invulnFrames > 0) invulnFrames -= frameScale;

      // Bus chase progress
      if (mode === 'bus_chase') {
        busProgress = Math.min(100, busProgress + dt * 4.7);
        if (busProgress >= 100) {
          finishGame(true);
          return;
        }
      }

      // Spawn obstacles & pickups (stop spawning in last 3s of walk mode for clean arrival!)
      spawnTimer -= frameScale;
      const allowSpawn = !arrived && (mode === 'bus_chase' || timeRemaining > 2.9);
      if (spawnTimer <= 0 && allowSpawn) {
        spawnPattern(currentSpeed);
        const minGap = Math.max(30, 72 - day * 1.45 - runProgress * 12);
        const randomGap = Math.max(16, 42 - day * 0.7);
        spawnTimer = minGap + Math.random() * randomGap;
      }

      pickupTimer -= frameScale;
      if (pickupTimer <= 0 && allowSpawn) {
        const isCoffee = Math.random() < 0.34;
        pickups.push({
          id: nextId++,
          kind: isCoffee ? 'coffee' : 'coin',
          x: CANVAS_W + 20,
          y: GROUND_Y - (Math.random() < 0.55 ? 82 : 34),
          w: 18,
          h: 18,
          collected: false,
        });
        pickupTimer = Math.max(55, 86 - day * 0.8) + Math.random() * 55;
      }

      // Update obstacles
      const pBox = { x: playerX + 6, y: playerY + 4, w: playerW - 10, h: playerH - 6 };

      obstacles.forEach((ob) => {
        ob.x -= (currentSpeed + ob.speedBonus) * frameScale;
        if (
          invulnFrames <= 0 &&
          pBox.x < ob.x + ob.w - 4 &&
          pBox.x + pBox.w > ob.x + 4 &&
          pBox.y < ob.y + ob.h - 4 &&
          pBox.y + pBox.h > ob.y + 4
        ) {
          hits += 1;
          invulnFrames = 50;
          audio.playHit();
          if (mode === 'bus_chase') {
            busProgress = Math.max(5, busProgress - 16);
          }
          const labels: Record<Obstacle['kind'], string> = {
            flood: 'ENCHENTE!',
            cone: 'OBRA SABESP!',
            scooter: 'PATINETE!',
            thief: 'ASSALTO!',
            pigeon: 'POMBO!',
          };
          floats.push({ x: playerX, y: playerY - 12, text: labels[ob.kind], color: '#ff5c77', life: 45 });
        }
      });
      obstacles = obstacles.filter((ob) => ob.x + ob.w > -60);

      // Update pickups
      const coinVal = 12 + Math.floor(day / 7) * 3;
      pickups.forEach((pk) => {
        pk.x -= currentSpeed * frameScale;
        if (
          !pk.collected &&
          pBox.x < pk.x + pk.w &&
          pBox.x + pBox.w > pk.x &&
          pBox.y < pk.y + pk.h &&
          pBox.y + pBox.h > pk.y
        ) {
          pk.collected = true;
          audio.playCoin();
          if (pk.kind === 'coin') {
            coinsCollected += 1;
            floats.push({ x: pk.x, y: pk.y - 8, text: `+R$ ${coinVal}`, color: '#ffd166', life: 36 });
          } else {
            coffeesCollected += 1;
            floats.push({ x: pk.x, y: pk.y - 8, text: '+ENERGIA!', color: '#06d6a0', life: 36 });
          }
        }
      });
      pickups = pickups.filter((pk) => !pk.collected && pk.x > -30);

      floats.forEach((f) => {
        f.y -= 0.7 * frameScale;
        f.life -= frameScale;
      });
      floats = floats.filter((f) => f.life > 0);

      // --- DRAW ---
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle =
        weather === 'storm' ? '#171d33' : weather === 'drizzle' ? '#252f4d' : weather === 'strike' ? '#36233c' : '#2d4785';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      if (weather === 'sun') {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(540, 22, 34, 34);
      } else {
        ctx.fillStyle = '#475569';
        for (let i = 0; i < 4; i++) {
          const cx = ((i * 190 - tick * 0.45) % (CANVAS_W + 120) + (CANVAS_W + 120)) % (CANVAS_W + 120) - 60;
          ctx.fillRect(cx, 18 + (i % 2) * 14, 72, 18);
          ctx.fillRect(cx + 12, 10 + (i % 2) * 14, 44, 12);
        }
      }

      // Parallax Faria Lima skyline (moves faster with speed, stops when arrived!)
      const parallaxRatio = currentSpeed / 4.4;
      buildings.forEach((b) => {
        const bx = ((b.x - scrollTick * 0.85 * parallaxRatio) % (CANVAS_W + 100) + (CANVAS_W + 100)) % (CANVAS_W + 100) - 90;
        const by = GROUND_Y - b.h;
        ctx.fillStyle = b.color;
        ctx.fillRect(bx, by, b.w, b.h);
        ctx.fillStyle = weather === 'storm' ? '#38bdf844' : '#93c5fd44';
        for (let wy = by + 10; wy < GROUND_Y - 20; wy += 16) {
          for (let wx = bx + 8; wx < bx + b.w - 10; wx += 14) {
            ctx.fillRect(wx, wy, 7, 8);
          }
        }
      });

      // Speed wind lines when going fast!
      if (!arrived && currentSpeed >= 6.4) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        for (let i = 0; i < 6; i++) {
          const lx = ((i * 130 - scrollTick * currentSpeed * 1.6) % (CANVAS_W + 80) + (CANVAS_W + 80)) % (CANVAS_W + 80) - 40;
          const ly = 36 + i * 28;
          ctx.fillRect(lx, ly, 36, 2);
        }
      }

      // Street sign "AV. FARIA LIMA"
      const signX = ((500 - scrollTick * 1.7 * parallaxRatio) % (CANVAS_W + 220) + (CANVAS_W + 220)) % (CANVAS_W + 220) - 100;
      ctx.fillStyle = '#64748b';
      ctx.fillRect(signX + 38, GROUND_Y - 58, 4, 58);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(signX, GROUND_Y - 72, 82, 18);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8px monospace';
      ctx.fillText('FARIA LIMA', signX + 10, GROUND_Y - 60);

      // Sidewalk & Asphalt
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, GROUND_Y - 4, CANVAS_W, 8);
      ctx.fillStyle = '#1e202b';
      ctx.fillRect(0, GROUND_Y + 4, CANVAS_W, CANVAS_H - GROUND_Y);

      // Moving road dashes
      ctx.fillStyle = '#ffd166';
      for (let i = 0; i < 12; i++) {
        const dx = ((i * 70 - scrollTick * currentSpeed) % (CANVAS_W + 70) + (CANVAS_W + 70)) % (CANVAS_W + 70) - 35;
        ctx.fillRect(dx, GROUND_Y + 24, 32, 5);
      }

      // SP Bus in bus_chase mode
      if (mode === 'bus_chase') {
        const busX = 140 + ((100 - busProgress) / 100) * 390;
        drawSpBus(ctx, busX, GROUND_Y - 54 + Math.sin(tick * 0.25) * 1.5);
      }

      // Pickups
      pickups.forEach((pk) => {
        if (pk.kind === 'coin') drawCoinPickup(ctx, pk.x, pk.y, tick);
        else drawCoffeePickup(ctx, pk.x, pk.y);
      });

      // Obstacles
      obstacles.forEach((ob) => {
        if (ob.kind === 'flood') drawFloodPuddle(ctx, ob.x, ob.y, ob.w, ob.h, tick);
        else if (ob.kind === 'cone') drawSabespCone(ctx, ob.x, ob.y);
        else if (ob.kind === 'scooter') drawScooterFariaLimer(ctx, ob.x, ob.y);
        else if (ob.kind === 'thief') drawThiefBike(ctx, ob.x, ob.y);
        else drawPigeon(ctx, ob.x, ob.y, tick);
      });

      // Office Building & Entrance Door in 'walk' mode!
      if (mode === 'walk' && officeDoorX < CANVAS_W + 100) {
        const ox = Math.floor(officeDoorX);
        // Tall Faria Lima glass office building
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(ox, 28, 175, GROUND_Y - 28);
        ctx.fillStyle = '#334155';
        ctx.fillRect(ox + 6, 34, 163, GROUND_Y - 34);
        // Reflective corporate windows
        ctx.fillStyle = '#38bdf866';
        for (let wy = 44; wy < GROUND_Y - 96; wy += 20) {
          for (let wx = ox + 14; wx < ox + 158; wx += 26) {
            ctx.fillRect(wx, wy, 18, 12);
          }
        }
        // Corporate building marquee sign
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(ox + 10, GROUND_Y - 94, 148, 22);
        ctx.fillStyle = '#06d6a0';
        ctx.fillRect(ox + 10, GROUND_Y - 74, 148, 3);
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 10px monospace';
        ctx.fillText('🏢 FARIA LIMA CORP', ox + 20, GROUND_Y - 80);

        // Glowing glass entrance door ("PORTINHA DO SERVIÇO")
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(ox + 14, GROUND_Y - 68, 56, 68);
        ctx.fillStyle = arrived ? '#06d6a0' : '#4cc9f0';
        ctx.fillRect(ox + 18, GROUND_Y - 64, 22, 62);
        ctx.fillRect(ox + 44, GROUND_Y - 64, 22, 62);
        // Door handles
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(ox + 36, GROUND_Y - 34, 3, 10);
        ctx.fillRect(ox + 45, GROUND_Y - 34, 3, 10);
        // Entrance welcome mat
        ctx.fillStyle = '#8b1e3f';
        ctx.fillRect(ox + 10, GROUND_Y - 3, 64, 5);
        // "ENTRADA" label
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px monospace';
        ctx.fillText('ENTRADA', ox + 22, GROUND_Y - 52);
      }

      // Carol! Legs cycle faster as speed increases; stands smiling at office door when arrived!
      const blinkHide = invulnFrames > 0 && Math.floor(invulnFrames / 4) % 2 === 0;
      if (!blinkHide) {
        const runAnimRate = Math.max(4, Math.round(9 - currentSpeed * 0.45));
        const pose = arrived
          ? 'idle'
          : !onGround
            ? 'jump'
            : isDucking
              ? 'duck'
              : Math.floor(tick / runAnimRate) % 2 === 0
                ? 'run1'
                : 'run2';
        drawCarolSprite(ctx, playerX, playerY, 2.8, pose, hasSneakers);
      }

      // Arrival celebration banner inside canvas!
      if (arrived) {
        ctx.fillStyle = 'rgba(15, 13, 28, 0.88)';
        ctx.fillRect(140, 58, 360, 44);
        ctx.fillStyle = '#06d6a0';
        ctx.fillRect(140, 58, 360, 3);
        ctx.fillRect(140, 99, 360, 3);
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 15px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('✔ CHEGOU NO SERVIÇO! BORA TRAMPAR!', CANVAS_W / 2, 85);
        ctx.textAlign = 'left';
      }

      // Rain overlay
      if (rainDrops.length > 0) {
        ctx.fillStyle = 'rgba(147, 197, 253, 0.55)';
        rainDrops.forEach((r) => {
          r.x -= (2.4 + currentSpeed * 0.25) * frameScale;
          r.y += 7.8 * frameScale;
          if (r.y > CANVAS_H) {
            r.y = -10;
            r.x = Math.random() * (CANVAS_W + 80);
          }
          ctx.fillRect(r.x, r.y, 2, r.len);
        });
      }

      // Floating texts
      floats.forEach((f) => {
        ctx.fillStyle = '#0a0914';
        ctx.font = 'bold 13px monospace';
        ctx.fillText(f.text, f.x + 1, f.y + 1);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      });

      const timeLeft = Math.max(0, Math.ceil(totalDuration - elapsed));
      if (Math.floor(tick) % 10 === 0) {
        setHudInfo({
          timeLeft,
          hits,
          coins: coinsCollected,
          busProgress: Math.round(busProgress),
          speedDisplay: `${(currentSpeed / 4.4).toFixed(1)}x`,
        });
      }

      if (mode === 'walk') {
        if (arrived && arrivedTimer >= 1.25) {
          finishGame(false);
          return;
        }
        if (!arrived && elapsed >= totalDuration + 1.5) {
          finishGame(false);
          return;
        }
      } else if (elapsed >= totalDuration) {
        finishGame(false);
        return;
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [started, day, weather, mode, hasSneakers, hasUmbrella, tier.label]);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
        <div className="pixel-title" style={{ fontSize: 12, color: '#ffd166' }}>
          {mode === 'bus_chase' ? '🚌 PEGA O BUSÃO!' : '🏃‍♀️ CORRIDA DA FARIA LIMA'}
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }} className="pixel-label">
          <span style={{ color: tier.color }}>⚡ {tier.label} ({hudInfo.speedDisplay})</span>
          <span style={{ color: '#4cc9f0' }}>⏱ {hudInfo.timeLeft}s</span>
          <span style={{ color: '#ffd166' }}>🪙 {hudInfo.coins}</span>
          <span style={{ color: '#ff6b9d' }}>💥 {hudInfo.hits}</span>
          {mode === 'bus_chase' && <span style={{ color: '#06d6a0' }}>🚌 {hudInfo.busProgress}%</span>}
        </div>
      </div>

      {!started ? (
        <div className="pixel-box" style={{ textAlign: 'center', padding: 18 }}>
          <div className="pixel-label" style={{ color: tier.color, marginBottom: 6 }}>
            {tier.label} • DIA {day}
          </div>
          <div className="pixel-title" style={{ fontSize: 13, color: '#ffd166', marginBottom: 10 }}>
            {mode === 'bus_chase' ? 'O ÔNIBUS PASSOU MAIS CEDO!' : '🏃‍♀️ CAMINHO PRA FARIA LIMA'}
          </div>
          <p style={{ maxWidth: 490, fontSize: 20, margin: '0 auto 10px' }}>
            {mode === 'bus_chase'
              ? 'Desvie dos obstáculos enquanto acelera para alcançar o ônibus antes que ele fuja!'
              : 'A corrida acelera durante o trajeto e fica mais intensa nos dias avançados! Pule obstáculos e abaixe dos pombos até chegar na portinha do serviço!'}
          </p>
          <div style={{ fontSize: 17, color: '#b6b0d6', marginBottom: 14 }}>
            PC: Espaço / ↑ (Pular) e ↓ (Abaixar) • Celular: botões abaixo ou toque na tela
          </div>
          <button
            className="pixel-btn primary"
            style={{ fontSize: 11, padding: '13px 20px' }}
            onClick={() => {
              audio.playClick();
              setStarted(true);
            }}
          >
            ▶ COMEÇAR CORRIDA!
          </button>
        </div>
      ) : (
        <>
          <div
            className="canvas-wrapper"
            onPointerDown={(e) => {
              e.preventDefault();
              triggerJump();
            }}
          >
            <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} className="pixel-canvas" style={{ touchAction: 'none' }} />
          </div>

          <div className="touch-controls">
            <button
              type="button"
              className="touch-btn"
              onPointerDown={(e) => {
                e.preventDefault();
                keysRef.current.duck = true;
              }}
              onPointerUp={() => {
                keysRef.current.duck = false;
              }}
              onPointerCancel={() => {
                keysRef.current.duck = false;
              }}
              onPointerLeave={() => {
                keysRef.current.duck = false;
              }}
            >
              ⬇ ABAIXAR (POMBOS)
            </button>
            <button
              type="button"
              className="touch-btn"
              style={{ background: '#8b1e3f' }}
              onPointerDown={(e) => {
                e.preventDefault();
                triggerJump();
              }}
            >
              ⬆ PULAR OBSTÁCULO
            </button>
          </div>
        </>
      )}
    </div>
  );
}
