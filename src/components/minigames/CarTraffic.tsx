import { useEffect, useRef, useState } from 'react';
import { MinigameResult, WeatherType } from '../../types/game';
import { drawCarolSprite } from '../../engine/sprites';
import { audio } from '../../engine/audio';

interface CarTrafficProps {
  day: number;
  weather: WeatherType;
  hasNoiseCancel: boolean;
  onComplete: (result: MinigameResult) => void;
}

const W = 620;
const H = 270;

export function CarTraffic({ day, weather, hasNoiseCancel, onComplete }: CarTrafficProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [honkCount, setHonkCount] = useState(0);
  const [musicOn, setMusicOn] = useState(false);
  const [etaMin, setEtaMin] = useState(weather === 'storm' || weather === 'strike' ? 58 : 34);
  const [progressPct, setProgressPct] = useState(0);

  const honkBurstRef = useRef(0);
  const musicOnRef = useRef(false);
  const doneRef = useRef(false);

  const isHeavyTraffic = weather === 'storm' || weather === 'strike' || day >= 16;
  const durationSec = isHeavyTraffic ? 6.5 : 5.2;

  const finishTraffic = (skipped = false) => {
    if (doneRef.current) return;
    doneRef.current = true;

    const baseSanityLoss =
      weather === 'storm' || weather === 'strike'
        ? 14
        : weather === 'drizzle'
          ? 9
          : 5;
    const musicBonus = musicOnRef.current ? 4 : 0;
    const noiseBonus = hasNoiseCancel ? 2 : 0;
    const finalSanityDelta = -Math.max(2, baseSanityLoss - musicBonus - noiseBonus);

    // Severe congestion on storm/strike days can cause a late warning if very unlucky
    const gotStuckHard = (weather === 'storm' || weather === 'strike') && Math.random() < 0.22;

    if (gotStuckHard) audio.playHit();
    else audio.playSuccess();

    onComplete({
      success: !gotStuckHard,
      score: 65 + (musicOnRef.current ? 20 : 0) + (skipped ? 0 : 15),
      energyDelta: -4,
      sanityDelta: finalSanityDelta,
      moneyDelta: 0,
      rhDelta: gotStuckHard ? -1 : 0,
      summary: gotStuckHard
        ? `Trânsito PARADO na Marginal Pinheiros! Chegou atrasada na Faria Lima (-1 Vida RH, ${finalSanityDelta}🧠).`
        : musicOnRef.current
          ? `Encarou o trânsito da Marginal ouvindo playlist boa (${finalSanityDelta}🧠). Chegou seca na firma!`
          : `Pegou trânsito travado na Marginal / Faria Lima (${finalSanityDelta}🧠), mas chegou inteira!`,
    });
  };

  useEffect(() => {
    doneRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rainDrops = Array.from(
      { length: weather === 'storm' ? 75 : weather === 'drizzle' ? 32 : 0 },
      () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        len: weather === 'storm' ? 12 : 7,
      })
    );

    const buildings = [
      { x: 0, w: 68, h: 112, color: '#242344' },
      { x: 76, w: 58, h: 142, color: '#2b3058' },
      { x: 146, w: 84, h: 126, color: '#1f2745' },
      { x: 242, w: 64, h: 152, color: '#2f3561' },
      { x: 320, w: 92, h: 110, color: '#23274a' },
      { x: 426, w: 72, h: 138, color: '#293058' },
      { x: 512, w: 80, h: 124, color: '#202442' },
      { x: 604, w: 66, h: 132, color: '#2b325c' },
    ];

    let tick = 0;
    let elapsed = 0;
    let motoX = -90;
    let motoTimer = 1.4;
    let roadOffset = 0;
    let animId = 0;
    let last = performance.now();

    const drawOtherCar = (x: number, y: number, bodyColor: string, brakeOn: boolean) => {
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(x + 4, y + 48, 122, 8);
      // Car body
      ctx.fillStyle = bodyColor;
      ctx.fillRect(x, y + 18, 128, 30);
      ctx.fillRect(x + 20, y, 76, 20);
      // Windows
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 26, y + 4, 28, 14);
      ctx.fillRect(x + 60, y + 4, 30, 14);
      // Brake lights (glowing red in SP traffic!)
      ctx.fillStyle = brakeOn ? '#ff2a4b' : '#7f1d1d';
      ctx.fillRect(x, y + 22, 6, 12);
      if (brakeOn) {
        ctx.fillStyle = 'rgba(255, 42, 75, 0.35)';
        ctx.fillRect(x - 10, y + 18, 12, 20);
      }
      // Headlight
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x + 122, y + 24, 6, 9);
      // Wheels
      ctx.fillStyle = '#09090b';
      ctx.fillRect(x + 18, y + 40, 20, 14);
      ctx.fillRect(x + 88, y + 40, 20, 14);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 24, y + 44, 8, 6);
      ctx.fillRect(x + 94, y + 44, 8, 6);
    };

    const drawCarolCar = (x: number, y: number, brakeOn: boolean, engineIdle: number) => {
      const cy = y + engineIdle;
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x + 6, y + 54, 152, 9);
      // Cute silver/lilac hatchback
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x, cy + 20, 162, 34);
      ctx.fillRect(x + 22, cy - 2, 102, 24);
      // Roof accent
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 26, cy - 4, 94, 4);
      // Rear window
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 28, cy + 2, 26, 18);

      // Driver window — CAROL CLEARLY VISIBLE INSIDE!
      const winX = x + 60;
      const winY = cy + 2;
      const winW = 58;
      const winH = 22;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(winX - 2, winY - 2, winW + 4, winH + 4);
      ctx.fillStyle = musicOnRef.current ? '#283655' : '#322645';
      ctx.fillRect(winX, winY, winW, winH);

      ctx.save();
      ctx.beginPath();
      ctx.rect(winX, winY, winW, winH);
      ctx.clip();
      // Draw Carol sitting at the steering wheel (head + wine hair + crisp red glasses + shirt collar!)
      drawCarolSprite(ctx, winX + 10, winY - 1, 2.3, 'idle');
      // Steering wheel on right side of driver window
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(winX + 44, winY + 11, 5, 11);
      ctx.fillRect(winX + 41, winY + 14, 10, 3);
      ctx.restore();

      // Brake lights
      ctx.fillStyle = brakeOn ? '#ff2a4b' : '#7f1d1d';
      ctx.fillRect(x, cy + 25, 7, 13);
      if (brakeOn) {
        ctx.fillStyle = 'rgba(255, 42, 75, 0.38)';
        ctx.fillRect(x - 10, cy + 20, 12, 22);
      }
      // Headlights
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x + 155, cy + 26, 7, 10);
      // Wheels
      ctx.fillStyle = '#09090b';
      ctx.fillRect(x + 22, y + 44, 24, 16);
      ctx.fillRect(x + 112, y + 44, 24, 16);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 29, y + 49, 10, 6);
      ctx.fillRect(x + 119, y + 49, 10, 6);

      // Music notes floating if playlist is on!
      if (musicOnRef.current) {
        const floatY = (tick * 0.6) % 18;
        ctx.fillStyle = '#06d6a0';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('♪', x + 76, cy - 8 - floatY);
        ctx.fillStyle = '#ffd166';
        ctx.fillText('♫', x + 100, cy - 14 - ((floatY + 9) % 18));
      }

      // Honk bubble!
      if (honkBurstRef.current > 0) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(x + 128, cy - 26, 76, 20);
        ctx.fillStyle = '#0a0914';
        ctx.font = 'bold 11px monospace';
        ctx.fillText('BI-BIII!!', x + 136, cy - 12);
      }
    };

    const drawMotoboy = (x: number, y: number) => {
      // Delivery box on back (classic SP motoboy!)
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x, y + 4, 16, 14);
      // Bike
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x + 4, y + 20, 10, 10);
      ctx.fillRect(x + 30, y + 20, 10, 10);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 10, y + 14, 24, 9);
      // Rider + helmet
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 16, y + 5, 10, 11);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x + 18, y - 3, 9, 8);
      // Beep label
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('BI-BI!', x + 6, y - 8);
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const fs = dt * 60;
      tick += fs;
      elapsed += dt;
      if (honkBurstRef.current > 0) honkBurstRef.current -= fs;

      // Stop-and-go SP traffic crawl! Moves 1 second, stops 2 seconds!
      const stopAndGoPhase = elapsed % 2.4;
      const isCrawling = stopAndGoPhase > 1.5;
      const crawlSpeed = isCrawling ? 1.15 : 0;
      roadOffset += crawlSpeed * fs;

      // Motoboy corridor pass!
      motoTimer -= dt;
      if (motoTimer <= 0) {
        motoX += 7.5 * fs;
        if (motoX > W + 80) {
          motoX = -90;
          motoTimer = 1.6 + Math.random() * 1.2;
        }
      }

      // --- DRAW ---
      ctx.imageSmoothingEnabled = false;

      // Sky
      ctx.fillStyle =
        weather === 'storm' ? '#161c33' : weather === 'drizzle' ? '#25304d' : weather === 'strike' ? '#362138' : '#2e4a87';
      ctx.fillRect(0, 0, W, H);

      // Faria Lima / Marginal skyline (barely moving because traffic is jammed!)
      buildings.forEach((b) => {
        const bx = ((b.x - roadOffset * 0.25) % (W + 90) + (W + 90)) % (W + 90) - 80;
        const by = 148 - b.h;
        ctx.fillStyle = b.color;
        ctx.fillRect(bx, by, b.w, b.h);
        ctx.fillStyle = 'rgba(147, 197, 253, 0.22)';
        for (let wy = by + 10; wy < 138; wy += 16) {
          for (let wx = bx + 8; wx < bx + b.w - 10; wx += 14) {
            ctx.fillRect(wx, wy, 7, 8);
          }
        }
      });

      // Highway sign "MARGINAL PINHEIROS -> FARIA LIMA"
      ctx.fillStyle = '#475569';
      ctx.fillRect(462, 62, 6, 86);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(390, 48, 150, 26);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('MARGINAL PINHEIROS', 402, 59);
      ctx.fillText('▶ SAÍDA FARIA LIMA', 402, 70);

      // Asphalt highway (3 lanes)
      ctx.fillStyle = '#1e202c';
      ctx.fillRect(0, 144, W, H - 144);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, 142, W, 5);

      // Lane dashes
      ctx.fillStyle = '#cbd5e1';
      for (let i = 0; i < 12; i++) {
        const dx = ((i * 68 - roadOffset) % (W + 68) + (W + 68)) % (W + 68) - 34;
        ctx.fillRect(dx, 186, 28, 4);
        ctx.fillRect(dx, 232, 28, 4);
      }

      // Background lane cars (also stuck!)
      drawOtherCar(48, 128, '#475569', !isCrawling);
      drawOtherCar(260, 128, '#1e3a8a', !isCrawling);
      drawOtherCar(468, 128, '#7f1d1d', !isCrawling);

      // Motoboy zipping through the corridor!
      if (motoX > -85 && motoX < W + 75) {
        drawMotoboy(motoX, 166);
      }

      // Foreground lane — bumper-to-bumper traffic with Carol in the center!
      const engineIdle = Math.sin(tick * 0.6) * 0.7;
      drawOtherCar(24, 186, '#334155', !isCrawling);
      drawCarolCar(206, 182, !isCrawling, engineIdle);
      drawOtherCar(418, 186, '#b45309', !isCrawling);

      // Random other driver honk text!
      if (!isCrawling && Math.floor(tick / 45) % 3 === 1) {
        ctx.fillStyle = '#ff6b9d';
        ctx.font = 'bold 10px monospace';
        ctx.fillText('ANDA LOGOOO!', 36, 174);
      }

      // Rain overlay
      if (rainDrops.length > 0) {
        ctx.fillStyle = 'rgba(147, 197, 253, 0.55)';
        rainDrops.forEach((r) => {
          r.x -= 2.2 * fs;
          r.y += 7.5 * fs;
          if (r.y > H) {
            r.y = -10;
            r.x = Math.random() * (W + 60);
          }
          ctx.fillRect(r.x, r.y, 2, r.len);
        });
      }

      // Top Waze / GPS Banner
      ctx.fillStyle = 'rgba(15, 13, 28, 0.92)';
      ctx.fillRect(0, 0, W, 34);
      ctx.fillStyle = isCrawling ? '#ffd166' : '#ef4444';
      ctx.fillRect(0, 31, W, 3);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px monospace';
      const statusTxt = isCrawling ? '🟡 ANDANDO A 6 KM/H...' : '🔴 TRÂNSITO PARADO NA MARGINAL!';
      ctx.fillText(`${statusTxt}   |   GPS: FARIA LIMA`, 14, 21);

      const pct = Math.min(100, Math.round((elapsed / durationSec) * 100));
      if (Math.floor(tick) % 12 === 0) {
        setProgressPct(pct);
        const baseEta = isHeavyTraffic ? 58 : 34;
        // Waze ETA humorously ticks UP slightly mid-jam before arriving!
        setEtaMin(Math.max(5, Math.round(baseEta - (elapsed / durationSec) * 14 + (isCrawling ? 0 : 4))));
      }

      if (elapsed >= durationSec) {
        finishTraffic(false);
        return;
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [day, weather, durationSec, isHeavyTraffic]);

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
        <div className="pixel-title" style={{ fontSize: 12, color: '#ff6b9d' }}>
          🚗 TRÂNSITO DE SÃO PAULO
        </div>
        <div className="pixel-label" style={{ display: 'flex', gap: 10 }}>
          <span style={{ color: '#ffd166' }}>🕒 GPS: {etaMin} MIN</span>
          <span style={{ color: '#4cc9f0' }}>📍 {progressPct}%</span>
        </div>
      </div>

      <div className="canvas-wrapper">
        <canvas ref={canvasRef} width={W} height={H} className="pixel-canvas" />
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <button
          className="pixel-btn gold"
          style={{ flex: 1, fontSize: 10 }}
          onClick={() => {
            audio.playHit();
            honkBurstRef.current = 32;
            setHonkCount((c) => c + 1);
          }}
        >
          📯 BUZINAR {honkCount > 0 ? `(${honkCount})` : ''}
        </button>
        <button
          className={`pixel-btn ${musicOn ? 'success' : 'blue'}`}
          style={{ flex: 1, fontSize: 10 }}
          disabled={musicOn}
          onClick={() => {
            audio.playBuy();
            musicOnRef.current = true;
            setMusicOn(true);
          }}
        >
          {musicOn ? '🎵 PLAYLIST ON (+4🧠)' : '🎵 LIGAR PLAYLIST'}
        </button>
        <button
          className="pixel-btn"
          style={{ fontSize: 10 }}
          onClick={() => {
            audio.playClick();
            finishTraffic(true);
          }}
        >
          ⏭ PULAR
        </button>
      </div>
    </div>
  );
}
