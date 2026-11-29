// 1200×630 score image in the NumanX link-preview style: yellow stage, white card,
// Archivo 900 score, NumanX mark and site address. Drawn on a canvas, returned as PNG.

export interface ScoreCardData {
  score: number;
  isNewBest: boolean;
  modeLabel: string;
  gridSize: number;
  linesCleared: number;
  maxCombo: number;
}

// Colours come from the NumanX tokens in index.css (a canvas cannot read CSS variables directly).
const token = (name: string, fallback: string) => {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  } catch {
    return fallback;
  }
};
let INK = '#111111', MUTED = '#5c5c5c', YELLOW = '#ffc414', WHITE = '#ffffff', STAGE_FROM = '#ffd447', STAGE_TO = '#ffbf00';
const loadTokens = () => {
  INK = token('--color-ink', INK);
  MUTED = token('--color-ink-muted', MUTED);
  YELLOW = token('--color-accent', YELLOW);
  WHITE = token('--color-surface', WHITE);
  STAGE_FROM = token('--color-stage-from', STAGE_FROM);
  STAGE_TO = token('--color-stage-to', STAGE_TO);
};
const withAlpha = (hex: string, a: number) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

export async function renderScoreCard(d: ScoreCardData): Promise<Blob> {
  // Make sure the self-hosted fonts are ready before drawing text.
  try {
    await Promise.all([
      document.fonts.load('900 180px Archivo'),
      document.fonts.load('800 44px Archivo'),
      document.fonts.load('600 30px Inter'),
      document.fonts.load('400 30px Inter'),
    ]);
  } catch {
    /* fall back to system fonts */
  }

  loadTokens();
  const W = 1200, H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not available');

  // Yellow stage: two-stop gradient at 150° plus an ink dot grid
  const g = ctx.createLinearGradient(0, 0, W * 0.5, H);
  g.addColorStop(0, STAGE_FROM);
  g.addColorStop(1, STAGE_TO);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = withAlpha(INK, 0.13);
  for (let y = 9; y < H; y += 18) {
    for (let x = 9; x < W; x += 18) {
      ctx.beginPath();
      ctx.arc(x, y, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // White card with the float shadow
  const cx = 60, cy = 60, cw = W - 120, ch = H - 120;
  ctx.save();
  ctx.shadowColor = withAlpha(INK, 0.22);
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  roundRect(ctx, cx, cy, cw, ch, 32);
  ctx.fillStyle = WHITE;
  ctx.fill();
  ctx.restore();

  const px = cx + 56;

  // NumanX mark (ink tile, yellow N) + product name
  roundRect(ctx, px, cy + 48, 56, 56, 14);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.fillStyle = YELLOW;
  ctx.font = '900 34px Archivo, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', px + 28, cy + 78);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = '800 40px Archivo, system-ui, sans-serif';
  ctx.fillText('Block Forge', px + 76, cy + 90);

  // New best chip
  if (d.isNewBest) {
    ctx.font = '800 30px Archivo, system-ui, sans-serif';
    const label = 'New best';
    const tw = ctx.measureText(label).width;
    const bx = cx + cw - 56 - tw - 40, by = cy + 50;
    roundRect(ctx, bx, by, tw + 40, 52, 14);
    ctx.fillStyle = YELLOW;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillText(label, bx + 20, by + 37);
  }

  // Score
  ctx.fillStyle = MUTED;
  ctx.font = '600 30px Inter, system-ui, sans-serif';
  ctx.fillText('Score', px, cy + 184);
  ctx.fillStyle = INK;
  let size = 190;
  const scoreText = d.score.toLocaleString();
  do {
    ctx.font = `900 ${size}px Archivo, system-ui, sans-serif`;
    size -= 10;
  } while (ctx.measureText(scoreText).width > cw - 112 && size > 80);
  ctx.fillText(scoreText, px - 6, cy + 344);

  // Details line
  ctx.fillStyle = INK;
  ctx.font = '400 30px Inter, system-ui, sans-serif';
  const parts = [`${d.modeLabel}`, `${d.gridSize}×${d.gridSize}`, `${d.linesCleared} ${d.linesCleared === 1 ? 'line' : 'lines'}`];
  if (d.maxCombo > 1) parts.push(`combo ×${d.maxCombo}`);
  ctx.fillText(parts.join('  ·  '), px, cy + 420);

  // Site address
  ctx.fillStyle = MUTED;
  ctx.font = '600 26px Inter, system-ui, sans-serif';
  ctx.fillText('numanxstudio.com', px, cy + ch - 44);

  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not create image'))), 'image/png')
  );
}
