import { useEffect, useRef } from 'react';
import { CarolMood } from '../types/game';
import { drawCarolPortrait } from '../engine/sprites';

interface CarolPortraitProps {
  mood: CarolMood;
  size?: number;
}

export function CarolPortrait({ mood, size = 76 }: CarolPortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawCarolPortrait(ctx, mood, size);
  }, [mood, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        border: '3px solid #0a0914',
        imageRendering: 'pixelated',
        flexShrink: 0,
      }}
    />
  );
}
