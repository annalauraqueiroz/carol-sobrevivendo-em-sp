import { useEffect, useRef, useState } from 'react';
import { MinigameResult, WeatherType } from '../../types/game';
import { drawCarolSprite } from '../../engine/sprites';
import { audio } from '../../engine/audio';

interface BusMapChaseProps {
  day: number;
  weather: WeatherType;
  hasSneakers: boolean;
  hasUmbrella: boolean;
  onComplete: (result: MinigameResult) => void;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  color: string;
  accent: string;
}

interface Waypoint {
  x: number;
  y: number;
  isStop?: boolean;
  stopName?: string;
}

interface StreetHazard {
  x: number;
  y: number;
  r: number;
  kind: 'puddle' | 'cone';
}

const W = 620;
const H = 310;

// 6 City Blocks forming a crisp navigable São Paulo neighborhood street grid
const BLOCKS: Rect[] = [
  { x: 88, y: 66, w: 118, h: 72, label: 'PRÉDIOS', color: '#334155', accent: '#475569' },
  { x: 252, y: 66, w: 122, h: 72, label: 'PADARIA', color: '#7c4d2b', accent: '#a46b3e' },
  { x: 420, y: 66, w: 114, h: 72, label: 'PRAÇA SP', color: '#166534', accent: '#22c55e' },
  { x: 88, y: 182, w: 118, h: 72, label: '🏠 CASA CAROL', color: '#6e122c', accent: '#9d2246' },
  { x: 252, y: 182, w: 122, h: 72, label: 'GELATERIA', color: '#831843', accent: '#db2777' },
  { x: 420, y: 182, w: 114, h: 72, label: 'MERCADO', color: '#1e3a8a', accent: '#3b82f6' },
];

// Continuous street loop around the neighborhood with 4 Bus Stops!
const BUS_ROUTE: Waypoint[] = [
  { x: 229, y: 278, isStop: true, stopName: 'PONTO 1' },
  { x: 397, y: 278 },
  { x: 560, y: 278 },
  { x: 560, y: 160, isStop: true, stopName: 'PONTO 2' },
  { x: 560, y: 42 },
  { x: 397, y: 42 },
  { x: 312, y: 42, isStop: true, stopName: 'PONTO 3' },
  { x: 64, y: 42 },
  { x: 64, y: 160, isStop: true, stopName: 'PONTO 4' },
  { x: 229, y: 160 },
];

function collidesBlock(cx: number, cy: number, radius: number): boolean {
  for (const b of BLOCKS) {
    const closestX = Math.max(b.x, Math.min(cx, b.x + b.w));
    const closestY = Math.max(b.y, Math.min(cy, b.y + b.h));
    const dist = Math.hypot(cx - closestX, cy - closestY);
    if (dist < radius) return true;
  }
  return false;
}

export function BusMapChase({
  day,
  weather,
  hasSneakers,
  hasUmbrella,
  onComplete,
}: BusMapChaseProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [started, setStarted] = useState(false);
  const [hud, setHud] = useState({ timeLeft: 22, busStatus: 'NO MAPA!', distMeters: 120 });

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

    const totalTime = Math.max(17, 23 - Math.floor(day / 8));
    // Carol starts right outside "CASA DA CAROL" (bottom-left street)!
    let px = 64;
    let py = 278;

    // Bus spawns at a RANDOM spot along the neighborhood route every single time!
    // Exclude waypoint 8 (too close to Carol's house) so there's always a fun chase
    const validSpawnIndices = [0, 1, 2, 3, 4, 5, 6, 7, 9];
    let wpIdx = validSpawnIndices[Math.floor(Math.random() * validSpawnIndices.length)];
    let busX = BUS_ROUTE[wpIdx].x;
    let busY = BUS_ROUTE[wpIdx].y;
    let nextWpIdx = (wpIdx + 1) % BUS_ROUTE.length;
    let busAngle = 0; // 0 right, 1 down, 2 left, 3 up
    let busPauseTimer = BUS_ROUTE[wpIdx].isStop ? 1.5 : 0;

    // Bus speed scales with day (faster & trickier later in the month!)
    const busSpeed = Math.min(3.0, 1.55 + (day - 1) * 0.045);
    const baseCarolSpeed = hasSneakers ? 3.55 : 2.95;

    // Random street puddles / cones on the map
    const hazards: StreetHazard[] = [
      { x: 229, y: 102, r: 12, kind: weather === 'storm' || weather === 'drizzle' ? 'puddle' : 'cone' },
      { x: 397, y: 215, r: 12, kind: 'puddle' },
      { x: 312, y: 160, r: 12, kind: 'cone' },
    ];
    if (day >= 8 || weather === 'storm') {
      hazards.push({ x: 397, y: 102, r: 13, kind: 'puddle' });
      hazards.push({ x: 145, y: 160, r: 12, kind: 'puddle' });
    }

    const rainDrops = Array.from(
      { length: weather === 'storm' ? 60 : weather === 'drizzle' ? 24 : 0 },
      () => ({ x: Math.random() * W, y: Math.random() * H })
    );

    let timeLeft = totalTime;
    let tick = 0;
    let slowTimer = 0;
    let caught = false;
    let caughtAnimTimer = 0;
    let puddleHits = 0;

    let animId = 0;
    let last = performance.now();

    const finish = (won: boolean) => {
      if (doneRef.current) return;
      doneRef.current = true;
      cancelAnimationFrame(animId);

      const rainPenalty = weather === 'storm' ? (hasUmbrella ? 2 : 7) : weather === 'drizzle' ? (hasUmbrella ? 0 : 3) : 0;
      const elapsed = totalTime - timeLeft;

      if (won) audio.playSuccess();
      else audio.playHit();

      onCompleteRef.current({
        success: won,
        score: won ? Math.max(120, Math.round(280 + timeLeft * 12 - puddleHits * 15)) : 45,
        energyDelta: (hasSneakers ? -7 : -11) - Math.floor(elapsed * 0.25),
        sanityDelta: (won ? 5 : -15) - rainPenalty - puddleHits * 2,
        moneyDelta: 0,
        rhDelta: won ? 0 : -1,
        perfect: won && puddleHits === 0 && timeLeft >= 8,
        summary: won
          ? `Alcançou o ônibus no mapa em ${Math.ceil(elapsed)}s e embarcou rumo à Faria Lima!`
          : `O ônibus passou mais cedo e você não conseguiu alcançar no bairro! Chegou atrasada (-1 Vida RH).`,
      });
    };

    const drawTopDownBus = (x: number, y: number, angle: number, paused: boolean) => {
      ctx.save();
      ctx.translate(x, y);
      const isHorizontal = angle === 0 || angle === 2;
      const bw = isHorizontal ? 44 : 24;
      const bh = isHorizontal ? 24 : 44;

      // Pulsing boarding aura when stopped at a bus stop!
      if (paused) {
        const pulse = 4 + Math.sin(tick * 0.3) * 3;
        ctx.strokeStyle = '#06d6a0';
        ctx.lineWidth = 3;
        ctx.strokeRect(-bw / 2 - pulse, -bh / 2 - pulse, bw + pulse * 2, bh + pulse * 2);
      }

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(-bw / 2 + 3, -bh / 2 + 3, bw, bh);

      // SP Bus body (blue/silver/green roof!)
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      ctx.fillStyle = '#1d4ed8';
      if (isHorizontal) {
        ctx.fillRect(-bw / 2, -bh / 2, bw, 5);
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(-bw / 2, bh / 2 - 5, bw, 5);
        // Windshield on front side
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(angle === 0 ? bw / 2 - 7 : -bw / 2 + 2, -bh / 2 + 5, 5, bh - 10);
      } else {
        ctx.fillRect(-bw / 2, -bh / 2, 5, bh);
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(bw / 2 - 5, -bh / 2, 5, bh);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-bw / 2 + 5, angle === 1 ? bh / 2 - 7 : -bh / 2 + 2, bw - 10, 5);
      }

      // Roof AC unit
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();

      // Floating marker above bus so it's impossible to miss!
      ctx.fillStyle = paused ? '#06d6a0' : '#ffd166';
      ctx.fillRect(x - 28, y - 34, 56, 14);
      ctx.fillStyle = '#0a0914';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(paused ? 'NO PONTO!' : '🚌 BUSÃO', x, y - 24);
      ctx.textAlign = 'left';
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const fs = dt * 60;
      tick += fs;

      if (caught) {
        caughtAnimTimer += dt;
        // Bus happily pulls forward slightly during celebration
        busX += 1.2 * fs;
        if (caughtAnimTimer >= 1.35) {
          finish(true);
          return;
        }
      } else {
        timeLeft = Math.max(0, timeLeft - dt);
        if (timeLeft <= 0) {
          finish(false);
          return;
        }

        if (slowTimer > 0) slowTimer -= dt;

        // Move Carol with smooth corner sliding
        const currentCarolSpeed = (slowTimer > 0 ? baseCarolSpeed * 0.55 : baseCarolSpeed) * fs;
        let dx = 0;
        let dy = 0;
        if (keysRef.current.left) dx -= 1;
        if (keysRef.current.right) dx += 1;
        if (keysRef.current.up) dy -= 1;
        if (keysRef.current.down) dy += 1;

        if (dx === 0 && dy === 0 && pointerTargetRef.current) {
          const tx = pointerTargetRef.current.x - px;
          const ty = pointerTargetRef.current.y - py;
          const d = Math.hypot(tx, ty);
          if (d > 8) {
            dx = tx / d;
            dy = ty / d;
          }
        }

        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          const stepX = (dx / len) * currentCarolSpeed;
          const stepY = (dy / len) * currentCarolSpeed;

          const nextX = Math.max(20, Math.min(W - 20, px + stepX));
          if (!collidesBlock(nextX, py, 11)) px = nextX;

          const nextY = Math.max(22, Math.min(H - 18, py + stepY));
          if (!collidesBlock(px, nextY, 11)) py = nextY;
        }

        // Check street hazards (slow briefly)
        for (const h of hazards) {
          if (slowTimer <= 0 && Math.hypot(px - h.x, py - h.y) < h.r + 10) {
            slowTimer = 0.75;
            puddleHits += 1;
            audio.playHit();
          }
        }

        // Move Bus along neighborhood route!
        if (busPauseTimer > 0) {
          busPauseTimer -= dt;
        } else {
          const target = BUS_ROUTE[nextWpIdx];
          const bdx = target.x - busX;
          const bdy = target.y - busY;
          const bDist = Math.hypot(bdx, bdy);

          if (Math.abs(bdx) > Math.abs(bdy)) {
            busAngle = bdx >= 0 ? 0 : 2;
          } else {
            busAngle = bdy >= 0 ? 1 : 3;
          }

          if (bDist <= busSpeed * fs + 2) {
            busX = target.x;
            busY = target.y;
            wpIdx = nextWpIdx;
            nextWpIdx = (nextWpIdx + 1) % BUS_ROUTE.length;
            if (target.isStop) {
              busPauseTimer = Math.max(1.2, 2.1 - day * 0.025);
            }
          } else {
            busX += (bdx / bDist) * busSpeed * fs;
            busY += (bdy / bDist) * busSpeed * fs;
          }
        }

        // Check if Carol caught the bus! (Generous catch radius when stopped at a bus stop!)
        const distToBus = Math.hypot(px - busX, py - busY);
        const catchRadius = busPauseTimer > 0 ? 36 : 27;
        if (distToBus <= catchRadius) {
          caught = true;
          audio.playVictory();
        }

        if (Math.floor(tick) % 10 === 0) {
          setHud({
            timeLeft: Math.ceil(timeLeft),
            busStatus: busPauseTimer > 0 ? '🚏 PARADO NO PONTO!' : '🚌 EM MOVIMENTO!',
            distMeters: Math.max(0, Math.round(distToBus * 0.6)),
          });
        }
      }

      // --- DRAW NEIGHBORHOOD MINI-MAP ---
      ctx.imageSmoothingEnabled = false;

      // Base asphalt streets
      ctx.fillStyle = '#242736';
      ctx.fillRect(0, 0, W, H);

      // Dashed bus route path so player can read where the bus is going & cut corners!
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.25)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      BUS_ROUTE.forEach((wp, idx) => {
        if (idx === 0) ctx.moveTo(wp.x, wp.y);
        else ctx.lineTo(wp.x, wp.y);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw 6 City Blocks with sidewalks & roofs
      BLOCKS.forEach((b) => {
        // Sidewalk border
        ctx.fillStyle = '#64748b';
        ctx.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
        // Block body
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        // Roof inner detail
        ctx.fillStyle = b.accent;
        ctx.fillRect(b.x + 8, b.y + 8, b.w - 16, b.h - 16);
        // Label
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 4);
        ctx.textAlign = 'left';
      });

      // Draw 4 Bus Stops (🚏) along the route
      BUS_ROUTE.forEach((wp) => {
        if (!wp.isStop) return;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(wp.x - 16, wp.y - 12, 32, 24);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.strokeRect(wp.x - 16, wp.y - 12, 32, 24);
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('🚏', wp.x, wp.y + 3);
        ctx.textAlign = 'left';
      });

      // Draw street hazards (puddles / cones)
      hazards.forEach((h) => {
        if (h.kind === 'puddle') {
          ctx.fillStyle = '#2563eb';
          ctx.fillRect(h.x - 12, h.y - 8, 24, 16);
          ctx.fillStyle = '#60a5fa';
          ctx.fillRect(h.x - 8, h.y - 4, 16, 8);
        } else {
          ctx.fillStyle = '#ff6b1a';
          ctx.fillRect(h.x - 6, h.y - 6, 12, 12);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(h.x - 4, h.y - 2, 8, 4);
        }
      });

      // Draw SP Bus on the map!
      drawTopDownBus(busX, busY, busAngle, busPauseTimer > 0);

      // Draw Carol (unless already boarded!)
      if (!caught) {
        const moving =
          keysRef.current.left ||
          keysRef.current.right ||
          keysRef.current.up ||
          keysRef.current.down ||
          Boolean(pointerTargetRef.current);
        const pose = moving ? (Math.floor(tick / 6) % 2 === 0 ? 'run1' : 'run2') : 'idle';
        // Subtle glow under Carol so she pops on the map
        ctx.fillStyle = slowTimer > 0 ? 'rgba(255, 92, 119, 0.45)' : 'rgba(6, 214, 160, 0.35)';
        ctx.beginPath();
        ctx.arc(px, py + 8, 12, 0, Math.PI * 2);
        ctx.fill();
        drawCarolSprite(ctx, px - 12, py - 22, 1.75, pose, hasSneakers);

        if (slowTimer > 0) {
          ctx.fillStyle = '#ff6b9d';
          ctx.font = 'bold 9px monospace';
          ctx.fillText('POÇA!', px - 14, py - 24);
        }
      }

      // Rain particles
      if (rainDrops.length > 0) {
        ctx.fillStyle = 'rgba(147, 197, 253, 0.5)';
        rainDrops.forEach((r) => {
          r.x -= 2 * fs;
          r.y += 6 * fs;
          if (r.y > H) {
            r.y = -6;
            r.x = Math.random() * (W + 40);
          }
          ctx.fillRect(r.x, r.y, 2, 8);
        });
      }

      // Caught celebration overlay!
      if (caught) {
        ctx.fillStyle = 'rgba(13, 11, 24, 0.85)';
        ctx.fillRect(110, 112, 400, 62);
        ctx.fillStyle = '#06d6a0';
        ctx.fillRect(110, 112, 400, 3);
        ctx.fillRect(110, 171, 400, 3);
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 15px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('🚌 PEGOU O ÔNIBUS! RUMO À FARIA LIMA!', W / 2, 148);
        ctx.textAlign = 'left';
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [started, day, weather, hasSneakers, hasUmbrella]);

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
        <div className="pixel-title" style={{ fontSize: 12, color: '#06d6a0' }}>
          🗺️ CORRE PRO ÔNIBUS NO BAIRRO!
        </div>
        <div className="pixel-label" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ color: '#ffd166' }}>{hud.busStatus}</span>
          <span style={{ color: '#4cc9f0' }}>⏱ {hud.timeLeft}s</span>
          <span style={{ color: '#ff6b9d' }}>📍 {hud.distMeters}m</span>
        </div>
      </div>

      {!started ? (
        <div className="pixel-box" style={{ textAlign: 'center', padding: 18 }}>
          <div className="pixel-title" style={{ fontSize: 13, color: '#06d6a0', marginBottom: 10 }}>
            🗺️ MAPA DO BAIRRO • PEGA O ÔNIBUS!
          </div>
          <p style={{ maxWidth: 500, fontSize: 20, margin: '0 auto 10px' }}>
            A Carol saiu da <strong>🏠 CASA</strong>, mas o ônibus já está circulando em algum ponto do bairro!
            Corte caminho pelas ruas para alcançar o <strong>🚌 BUSÃO</strong> (dica: ele para rapidinho nos pontos 🚏)!
          </p>
          <div style={{ fontSize: 17, color: '#b6b0d6', marginBottom: 14 }}>
            PC: Setas ou WASD • Celular: arraste o dedo no mapa ou use os botões direcionais
          </div>
          <button
            className="pixel-btn success"
            style={{ fontSize: 11, padding: '13px 20px' }}
            onClick={() => {
              audio.playClick();
              setStarted(true);
            }}
          >
            ▶ SAIR DE CASA E CORRER!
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
