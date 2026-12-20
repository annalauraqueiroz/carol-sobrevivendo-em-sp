import { CarolMood } from '../types/game';

const PALETTE: Record<string, string> = {
  '.': 'transparent',
  // Wine / burgundy hair
  H: '#6e122c',
  h: '#992044',
  d: '#46081a',
  // Skin
  S: '#f5c6a5',
  s: '#dda07a',
  // Red glasses
  R: '#e61c34',
  L: '#dff6ff',
  // Eyes / mouth
  E: '#1b1426',
  M: '#c95c6b',
  // White/light social dress shirt
  W: '#f3f6fc',
  w: '#cdd8e8',
  B: '#8da0bd', // buttons / collar line
  // Black social pants
  P: '#191a24',
  p: '#2f3245',
  // Shoes
  K: '#0c0c12',
  // Gelato / Coffee accents
  G: '#8cd98e', // pistachio gelato
  C: '#d49a6a', // cone / coffee cup
  F: '#6b3e26', // coffee dark
  T: '#4cc9f0', // sweat drop
};

// 14x20 pixel sprite: Carol standing / idle (100% symmetrical red glasses!)
const CAROL_IDLE: string[] = [
  '....HHHHHH....',
  '...HhhHHhhH...',
  '..HhhHHHHhhH..',
  '.HHSSSSSSSSHH.',
  '.HHRRRRRRRRHH.',
  '.HHRERSSRERHH.',
  '.HHRRRSSRRRHH.',
  '.HHSSSMMSSSHH.',
  '..dHSSssSSHd..',
  '..dHWWBBWWdH..',
  '...SWWWWWWS...',
  '...SWWWBWWWS..',
  '...SWWWWWWS...',
  '...sWwwwwWs...',
  '....PPPPPP....',
  '....PPpPPP....',
  '....PP..PP....',
  '....PP..PP....',
  '....PP..PP....',
  '...KKK..KKK...',
];

// 14x20 pixel sprite: Carol running frame 1
const CAROL_RUN_1: string[] = [
  '....HHHHHH....',
  '...HhhHHhhH...',
  '..HhhHHHHhhH..',
  '.HHSSSSSSSSHH.',
  '.HHRRRRRRRRHH.',
  '.HHRERSSRERHH.',
  '.HHRRRSSRRRHH.',
  '.HHSSSSSSSSHH.',
  '..dHWWBBWWdH..',
  '..SWWWWWWWWS..',
  '.SSWWWBWWWW...',
  '...WWWWWWWS...',
  '....WwwwwW....',
  '....PPPPPP....',
  '...PPP..PPP...',
  '..PPP....PP...',
  '..PP.....PP...',
  '.KKK......KK..',
  '..............',
  '..............',
];

// 14x20 pixel sprite: Carol running frame 2
const CAROL_RUN_2: string[] = [
  '....HHHHHH....',
  '...HhhHHhhH...',
  '..HhhHHHHhhH..',
  '.HHSSSSSSSSHH.',
  '.HHRRRRRRRRHH.',
  '.HHRERSSRERHH.',
  '.HHRRRSSRRRHH.',
  '.HHSSSSSSSSHH.',
  '..dHWWBBWWdH..',
  '...WWWWWWWS...',
  '...WWWBWWWSS..',
  '..SWWWWWWW....',
  '....WwwwwW....',
  '....PPPPPP....',
  '....PP..PP....',
  '....PP..PP....',
  '...PP....PP...',
  '...KK....KKK..',
  '..............',
  '..............',
];

// 14x20 pixel sprite: Carol jumping
const CAROL_JUMP: string[] = [
  '....HHHHHH....',
  '...HhhHHhhH...',
  '..HhhHHHHhhH..',
  '.HHSSSSSSSSHH.',
  '.HHRRRRRRRRHH.',
  '.HHRERSSRERHH.',
  '.HHRRRSSRRRHH.',
  '.HHSSSSSSSSHH.',
  '.SSdWWBBWWdSS.',
  '..SWWWWWWWWS..',
  '...WWWBWWWW...',
  '...WWWWWWWW...',
  '....PPPPPP....',
  '...PPP..PPP...',
  '..PP......PP..',
  '..KK......KK..',
  '..............',
  '..............',
  '..............',
  '..............',
];

// 14x13 pixel sprite: Carol ducking
const CAROL_DUCK: string[] = [
  '....HHHHHH....',
  '...HhhHHhhH...',
  '..HhhHHHHhhH..',
  '.HHSSSSSSSSHH.',
  '.HHRRRRRRRRHH.',
  '.HHRERSSRERHH.',
  '.HHRRRSSRRRHH.',
  '..dHWWBBWWdH..',
  '..SWWWWWWWWS..',
  '...PPPPPPPP...',
  '..PPP....PPP..',
  '..KKK....KKK..',
  '..............',
];

export function drawPixelGrid(
  ctx: CanvasRenderingContext2D,
  grid: string[],
  x: number,
  y: number,
  scale: number,
  overridePalette?: Record<string, string>
) {
  const pal = overridePalette ? { ...PALETTE, ...overridePalette } : PALETTE;
  for (let row = 0; row < grid.length; row++) {
    const line = grid[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      if (ch === '.') continue;
      const color = pal[ch];
      if (!color || color === 'transparent') continue;
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(x + col * scale), Math.floor(y + row * scale), Math.ceil(scale), Math.ceil(scale));
    }
  }
}

export function drawCarolSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  pose: 'idle' | 'run1' | 'run2' | 'jump' | 'duck',
  hasSneakers = false
) {
  const grid =
    pose === 'run1'
      ? CAROL_RUN_1
      : pose === 'run2'
        ? CAROL_RUN_2
        : pose === 'jump'
          ? CAROL_JUMP
          : pose === 'duck'
            ? CAROL_DUCK
            : CAROL_IDLE;

  const overrides = hasSneakers ? { K: '#ff5d8f' } : undefined;
  drawPixelGrid(ctx, grid, x, y, scale, overrides);
}

// --- CAROL BACK VIEW SPRITES (SUBWAY SURFERS 3-LANE VIEW!) ---
// 14x20 pixel sprite: Carol running seen from behind (wine hair flowing down back, red glasses temples peeking, white social shirt, black social pants!)
const CAROL_BACK_RUN_1: string[] = [
  '....HHHHHH....',
  '...HhhHHhhH...',
  '..HhhHHHHhhH..',
  '..HHHHHHHHHH..',
  '.RHhhHHHHhhHR.',
  '..HhhHHHHhhH..',
  '..dHHHHHHHHd..',
  '..dHHhhhhHHd..',
  '..SWdHHHHdWS..',
  '.SSWWdHHdWW...',
  '..SWWWWWWWWS..',
  '...WWWWWWWW...',
  '...WWwwwwWW...',
  '....PPPPPP....',
  '...PPP..PPP...',
  '...PP....PPP..',
  '...PP.....KK..',
  '..KKK.........',
  '..............',
  '..............',
];

const CAROL_BACK_RUN_2: string[] = [
  '....HHHHHH....',
  '...HhhHHhhH...',
  '..HhhHHHHhhH..',
  '..HHHHHHHHHH..',
  '.RHhhHHHHhhHR.',
  '..HhhHHHHhhH..',
  '..dHHHHHHHHd..',
  '..dHHhhhhHHd..',
  '..SWdHHHHdWS..',
  '...WWdHHdWWSS.',
  '..SWWWWWWWWS..',
  '...WWWWWWWW...',
  '...WWwwwwWW...',
  '....PPPPPP....',
  '...PPP..PPP...',
  '..PPP....PP...',
  '..KK.....PP...',
  '.........KKK..',
  '..............',
  '..............',
];

const CAROL_BACK_JUMP: string[] = [
  '....HHHHHH....',
  '...HhhHHhhH...',
  '..HhhHHHHhhH..',
  '..HHHHHHHHHH..',
  '.RHhhHHHHhhHR.',
  '..HhhHHHHhhH..',
  '.SSdHHHHHHdSS.',
  '..SWdHHHHdWS..',
  '...WWdHHdWW...',
  '...WWWWWWWW...',
  '...WWwwwwWW...',
  '....PPPPPP....',
  '...PPP..PPP...',
  '..KKK....KKK..',
  '..............',
  '..............',
  '..............',
  '..............',
  '..............',
  '..............',
];

const CAROL_BACK_DUCK: string[] = [
  '....HHHHHH....',
  '...HhhHHhhH...',
  '..HhhHHHHhhH..',
  '.RHhhHHHHhhHR.',
  '..dHHHHHHHHd..',
  '..SWdHHHHdWS..',
  '..SWWWWWWWWS..',
  '...PPPPPPPP...',
  '..PPP....PPP..',
  '..KKK....KKK..',
  '..............',
  '..............',
  '..............',
];

export function drawCarolBackSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  pose: 'run1' | 'run2' | 'jump' | 'duck',
  hasSneakers = false
) {
  const grid =
    pose === 'run1'
      ? CAROL_BACK_RUN_1
      : pose === 'run2'
        ? CAROL_BACK_RUN_2
        : pose === 'jump'
          ? CAROL_BACK_JUMP
          : CAROL_BACK_DUCK;
  const overrides = hasSneakers ? { K: '#ff5d8f' } : undefined;
  drawPixelGrid(ctx, grid, x, y, scale, overrides);
}

// Larger 20x20 portrait for HUD / speech bubble (100% symmetrical red glasses!)
export function drawCarolPortrait(ctx: CanvasRenderingContext2D, mood: CarolMood, size = 80) {
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = false;

  // Pixel background tile
  const bgMap: Record<CarolMood, string> = {
    neutral: '#262047',
    happy: '#1d4044',
    stressed: '#3d1f3a',
    gelato: '#4a1f42',
    coffee: '#3c271b',
    panic: '#4c1424',
  };
  ctx.fillStyle = bgMap[mood];
  ctx.fillRect(0, 0, size, size);

  // Subtle skyline stripes in background
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(4, 14, 14, size - 14);
  ctx.fillRect(size - 20, 8, 16, size - 8);

  const px = Math.floor(size / 20);
  const offsetX = Math.floor((size - 20 * px) / 2);
  const offsetY = Math.floor((size - 20 * px) / 2);

  const portrait: string[] = [
    '.....HHHHHHHHHH.....',
    '....HhhHHHHHHhhH....',
    '...HhhHHHHHHHHhhH...',
    '..HhhHHSSSSSSHHhhH..',
    '..HHHSSSSSSSSSSHHH..',
    '..HHRRRRRSSRRRRRHH..',
    '..HHRLELRRRRLELRHH..',
    '..HHRLLLRSSRLLLRHH..',
    '..HHRRRRRSSRRRRRHH..',
    '..HHHSSSSSSSSSSHHH..',
    '..dHHSSSMMMMSSSHHd..',
    '..dHHHSSSSSSSSHHHd..',
    '...dHHHSSssSSHHHd...',
    '...dHHWWBBBBWWHHd...',
    '...dHWWWWWBBWWWHd...',
    '....WWWWWWBBWWWW....',
    '....WWwWWWBBWWwW....',
    '....WWWWWWWWWWWW....',
    '.....PPPPPPPPPP.....',
    '.....PPPpPPpPPP.....',
  ];

  // Mood adjustments to mouth / extras
  const adjusted = portrait.map((r) => r);
  if (mood === 'panic' || mood === 'stressed') {
    adjusted[10] = '..dHHSSSEEEESSSHHd..';
  } else if (mood === 'happy' || mood === 'gelato' || mood === 'coffee') {
    adjusted[10] = '..dHHSSMWWWWMSHHHd..';
  }

  drawPixelGrid(ctx, adjusted, offsetX, offsetY, px);

  // Extra pixel props for moods!
  if (mood === 'gelato') {
    const gx = offsetX + 14 * px;
    const gy = offsetY + 12 * px;
    ctx.fillStyle = '#ff85b3'; // pink scoop
    ctx.fillRect(gx, gy, 3 * px, 2 * px);
    ctx.fillStyle = '#8cd98e'; // pistachio scoop
    ctx.fillRect(gx + px, gy - px, 3 * px, 2 * px);
    ctx.fillStyle = '#d49a6a'; // cone
    ctx.fillRect(gx + px, gy + 2 * px, 2 * px, 3 * px);
    ctx.fillRect(gx + 1.5 * px, gy + 5 * px, px, px);
  } else if (mood === 'coffee') {
    const cx = offsetX + 14 * px;
    const cy = offsetY + 13 * px;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx + px, cy - 2 * px, px, px);
    ctx.fillRect(cx + 3 * px, cy - 3 * px, px, px);
    ctx.fillStyle = '#f5f0e6';
    ctx.fillRect(cx, cy, 4 * px, 4 * px);
    ctx.fillStyle = '#6b3e26';
    ctx.fillRect(cx, cy + px, 4 * px, 2 * px);
    ctx.fillStyle = '#e0c3a5';
    ctx.fillRect(cx - px, cy, 6 * px, px);
  } else if (mood === 'stressed' || mood === 'panic') {
    ctx.fillStyle = '#4cc9f0';
    ctx.fillRect(offsetX + 16 * px, offsetY + 4 * px, px, 3 * px);
    ctx.fillRect(offsetX + 15 * px, offsetY + 6 * px, 3 * px, 2 * px);
  }
}

// --- SP OBSTACLES & PROPS ---

export function drawFloodPuddle(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, tick: number) {
  ctx.fillStyle = '#1e5b8c';
  ctx.fillRect(x, y + 4, w, h - 4);
  ctx.fillStyle = '#3c99dc';
  ctx.fillRect(x + 4, y + 2, w - 8, h - 6);
  const waveOffset = Math.floor(tick / 8) % 8;
  ctx.fillStyle = '#9be7ff';
  ctx.fillRect(x + 6 + waveOffset, y + 3, 10, 2);
  ctx.fillRect(x + w - 22 - waveOffset, y + 6, 8, 2);
}

export function drawSabespCone(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y + 22, 24, 6);
  ctx.fillStyle = '#ff6b1a';
  ctx.fillRect(x + 3, y + 16, 18, 6);
  ctx.fillRect(x + 6, y + 8, 12, 8);
  ctx.fillRect(x + 9, y + 2, 6, 6);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(x + 6, y + 11, 12, 4);
}

export function drawScooterFariaLimer(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#111';
  ctx.fillRect(x + 2, y + 38, 8, 8);
  ctx.fillRect(x + 24, y + 38, 8, 8);
  ctx.fillStyle = '#06d6a0';
  ctx.fillRect(x + 4, y + 36, 26, 4);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x + 6, y + 14, 4, 24);
  ctx.fillRect(x + 4, y + 14, 8, 3);
  ctx.fillStyle = '#f1c27d';
  ctx.fillRect(x + 14, y + 2, 10, 10);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x + 13, y + 12, 12, 14);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(x + 9, y + 14, 5, 4);
  ctx.fillStyle = '#334155';
  ctx.fillRect(x + 15, y + 26, 8, 10);
}

export function drawThiefBike(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x + 2, y + 26, 12, 12);
  ctx.fillRect(x + 32, y + 26, 12, 12);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(x + 8, y + 18, 30, 10);
  ctx.fillStyle = '#1e1b4b';
  ctx.fillRect(x + 16, y + 2, 12, 10);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x + 15, y + 5, 5, 4);
  ctx.fillStyle = '#334155';
  ctx.fillRect(x + 18, y + 12, 12, 10);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(x + 20, y - 10, 4, 7);
  ctx.fillRect(x + 20, y - 1, 4, 3);
}

export function drawPigeon(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number) {
  const flap = Math.floor(tick / 6) % 2 === 0;
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x + 4, y + 6, 16, 8);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(x, y + 3, 7, 7);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(x - 4, y + 6, 4, 3);
  ctx.fillStyle = '#cbd5e1';
  if (flap) {
    ctx.fillRect(x + 8, y - 3, 9, 9);
  } else {
    ctx.fillRect(x + 8, y + 10, 9, 7);
  }
}

export function drawSpBus(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(x, y, 106, 52);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(x, y + 14, 106, 24);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(x, y + 38, 106, 12);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x + 8, y + 16, 18, 14);
  ctx.fillRect(x + 32, y + 16, 18, 14);
  ctx.fillRect(x + 56, y + 16, 18, 14);
  ctx.fillRect(x + 80, y + 16, 20, 14);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(x + 68, y + 4, 32, 6);
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(x + 14, y + 46, 16, 12);
  ctx.fillRect(x + 74, y + 46, 16, 12);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x + 18, y + 50, 8, 4);
  ctx.fillRect(x + 78, y + 50, 8, 4);
}

export function drawCoffeePickup(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(x + 2, y + 4, 14, 16);
  ctx.fillStyle = '#8d5524';
  ctx.fillRect(x + 2, y + 8, 14, 7);
  ctx.fillStyle = '#d4a373';
  ctx.fillRect(x, y + 2, 18, 4);
}

export function drawCoinPickup(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number) {
  const pulse = Math.floor(tick / 10) % 2 === 0;
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(x + (pulse ? 2 : 4), y + 2, pulse ? 14 : 10, 16);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x + (pulse ? 5 : 6), y + 5, pulse ? 8 : 6, 10);
}
