import { jsPDF } from 'jspdf';
import type { CertificateTheme, SignatureStyle, TrainingCertificateData } from '../types';

export const CERT_WIDTH = 2480; // True A4 Landscape @ ~212-300 DPI crisp print scale
export const CERT_HEIGHT = 1754; // Exact 1.414 A4 ratio (297 x 210 mm)

export interface SignatureStyleOption {
  id: SignatureStyle;
  label: string;
  fontFamily: string;
  cssFont: string;
  canvasFont: (sizePx: number) => string;
  baseSize: number;
  tiltRad: number;
  yOffset: number;
  flourish: boolean;
}

export const SIGNATURE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Alex+Brush&family=Caveat:wght@600&family=Great+Vibes&family=Pinyon+Script&family=Sacramento&display=swap';

export const SIGNATURE_STYLE_OPTIONS: SignatureStyleOption[] = [
  {
    id: 'great_vibes',
    label: 'Executive Flow',
    fontFamily: '"Great Vibes", Georgia, serif',
    cssFont: '"Great Vibes", cursive',
    canvasFont: (sizePx) => `400 ${sizePx}px "Great Vibes", Georgia, serif`,
    baseSize: 94,
    tiltRad: -0.025,
    yOffset: -44,
    flourish: true,
  },
  {
    id: 'alex_brush',
    label: 'Fountain Pen',
    fontFamily: '"Alex Brush", Georgia, serif',
    cssFont: '"Alex Brush", cursive',
    canvasFont: (sizePx) => `400 ${sizePx}px "Alex Brush", Georgia, serif`,
    baseSize: 88,
    tiltRad: -0.035,
    yOffset: -40,
    flourish: true,
  },
  {
    id: 'pinyon',
    label: 'Royal Script',
    fontFamily: '"Pinyon Script", Georgia, serif',
    cssFont: '"Pinyon Script", cursive',
    canvasFont: (sizePx) => `400 ${sizePx}px "Pinyon Script", Georgia, serif`,
    baseSize: 90,
    tiltRad: 0,
    yOffset: -44,
    flourish: true,
  },
  {
    id: 'sacramento',
    label: 'Fine Nib',
    fontFamily: '"Sacramento", Georgia, serif',
    cssFont: '"Sacramento", cursive',
    canvasFont: (sizePx) => `400 ${sizePx}px "Sacramento", Georgia, serif`,
    baseSize: 84,
    tiltRad: -0.02,
    yOffset: -38,
    flourish: false,
  },
  {
    id: 'caveat',
    label: 'Bold Marker',
    fontFamily: '"Caveat", Georgia, serif',
    cssFont: '"Caveat", cursive',
    canvasFont: (sizePx) => `600 ${sizePx}px "Caveat", Georgia, serif`,
    baseSize: 82,
    tiltRad: -0.03,
    yOffset: -42,
    flourish: false,
  },
];

export function getSignatureStyleOption(style?: SignatureStyle): SignatureStyleOption {
  return (
    SIGNATURE_STYLE_OPTIONS.find((opt) => opt.id === style) || SIGNATURE_STYLE_OPTIONS[0]
  );
}

export function injectSignatureFonts(): void {
  if (typeof document === 'undefined') return;
  const id = 'learnify-certificate-signature-fonts';
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = SIGNATURE_FONTS_HREF;
  document.head.appendChild(link);
}

async function ensureSignatureFontLoaded(option: SignatureStyleOption): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    injectSignatureFonts();
    await document.fonts.load(option.canvasFont(option.baseSize));
    await document.fonts.ready;
  } catch {
    // fallback cleanly to Georgia serif if offline
  }
}

interface ThemePalette {
  bg: string;
  bgGradientEnd: string;
  innerSurface: string;
  borderOuter: string;
  borderInner: string;
  accent: string;
  accentSoft: string;
  heading: string;
  body: string;
  muted: string;
  sealOuter: string;
  sealInner: string;
  sealText: string;
  ruleColor: string;
  signatureColor: string;
  ribbonColor: string;
  logoPlate: boolean;
}

const THEME_PALETTES: Record<CertificateTheme, ThemePalette> = {
  classic: {
    bg: '#FCFBF8',
    bgGradientEnd: '#F4F1EA',
    innerSurface: '#FFFFFF',
    borderOuter: '#152E4D',
    borderInner: '#C69B45',
    accent: '#EA6D24',
    accentSoft: 'rgba(234, 109, 36, 0.10)',
    heading: '#152E4D',
    body: '#2C3E55',
    muted: '#64748B',
    sealOuter: '#C69B45',
    sealInner: '#152E4D',
    sealText: '#F8E6B5',
    ruleColor: '#D6CCB6',
    signatureColor: '#152E4D',
    ribbonColor: '#152E4D',
    logoPlate: false,
  },
  navy_gold: {
    bg: '#0E223A',
    bgGradientEnd: '#152E4D',
    innerSurface: '#122944',
    borderOuter: '#D4AF5A',
    borderInner: '#9C7B32',
    accent: '#E2BD6B',
    accentSoft: 'rgba(226, 189, 107, 0.14)',
    heading: '#FFFFFF',
    body: '#E2E8F0',
    muted: '#9FB0C4',
    sealOuter: '#D4AF5A',
    sealInner: '#0E223A',
    sealText: '#F5DF9F',
    ruleColor: 'rgba(212, 175, 90, 0.42)',
    signatureColor: '#F5DF9F',
    ribbonColor: '#EA6D24',
    logoPlate: true,
  },
  modern: {
    bg: '#FFFFFF',
    bgGradientEnd: '#F8FAFC',
    innerSurface: '#FFFFFF',
    borderOuter: '#152E4D',
    borderInner: '#EA6D24',
    accent: '#EA6D24',
    accentSoft: 'rgba(234, 109, 36, 0.08)',
    heading: '#152E4D',
    body: '#334155',
    muted: '#64748B',
    sealOuter: '#152E4D',
    sealInner: '#EA6D24',
    sealText: '#FFFFFF',
    ruleColor: '#CBD5E1',
    signatureColor: '#152E4D',
    ribbonColor: '#EA6D24',
    logoPlate: false,
  },
};

export function generateCertificateId(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `LRN-${year}-${suffix}`;
}

export function formatCertificateDate(isoDate: string): string {
  if (!isoDate) {
    return new Date().toLocaleDateString('en-US', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  }
  const parts = isoDate.split('-').map(Number);
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    return dt.toLocaleDateString('en-US', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  }
  const fallback = new Date(isoDate);
  if (Number.isNaN(fallback.getTime())) return isoDate;
  return fallback.toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getLogoImage(): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!cachedLogoPromise) {
    cachedLogoPromise = (async () => {
      const candidates = ['/logo-opt.png', '/logo300.png', '/logo.webp', '/logo-mobile.webp'];
      for (const src of candidates) {
        const img = await loadImage(src);
        if (img && img.naturalWidth > 0) return img;
      }
      return null;
    })();
  }
  return cachedLogoPromise;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const next = `${current} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const remaining = words.slice(i).join(' ');
        current = remaining;
        break;
      }
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCornerOrnament(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scaleX: number,
  scaleY: number,
  color: string,
  accent: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleX, scaleY);

  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 118);
  ctx.lineTo(0, 0);
  ctx.lineTo(118, 0);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(20, 96);
  ctx.lineTo(20, 20);
  ctx.lineTo(96, 20);
  ctx.stroke();

  // Accent diamond
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(20, 20);
  ctx.lineTo(36, 20);
  ctx.lineTo(20, 36);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(46, 46, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  palette: ThemePalette
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Subtle ribbon tails behind medallion
  ctx.fillStyle = palette.ribbonColor;
  ctx.beginPath();
  ctx.moveTo(-48, 70);
  ctx.lineTo(-14, 70);
  ctx.lineTo(-34, 188);
  ctx.lineTo(-56, 166);
  ctx.lineTo(-82, 182);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(48, 70);
  ctx.lineTo(14, 70);
  ctx.lineTo(34, 188);
  ctx.lineTo(56, 166);
  ctx.lineTo(82, 182);
  ctx.closePath();
  ctx.fill();

  // Starburst outer scalloped seal
  const spikes = 32;
  const outerR = 118;
  const innerR = 104;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = palette.sealOuter;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Inner metallic ring
  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, Math.PI * 2);
  ctx.fillStyle = palette.sealInner;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, Math.PI * 2);
  ctx.strokeStyle = palette.sealOuter;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Micro stars top & bottom
  ctx.fillStyle = palette.sealText;
  ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ ★ ★', 0, -44);

  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('VERIFIED', 0, -8);

  ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('LEARNIFY', 0, 18);

  ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SOLUTIONS', 0, 40);

  ctx.restore();
}

function drawSubtleGeometricPattern(
  ctx: CanvasRenderingContext2D,
  palette: ThemePalette,
  theme: CertificateTheme
) {
  ctx.save();
  ctx.globalAlpha = theme === 'navy_gold' ? 0.06 : 0.045;
  ctx.strokeStyle = theme === 'navy_gold' ? '#E2BD6B' : '#152E4D';
  ctx.lineWidth = 1.5;

  // Delicate architectural concentric arcs in background behind seal & top corners
  for (let i = 1; i <= 6; i += 1) {
    ctx.beginPath();
    ctx.arc(CERT_WIDTH - 140, 140, i * 95, Math.PI * 0.45, Math.PI * 1.1);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(140, CERT_HEIGHT - 140, i * 95, -Math.PI * 0.55, Math.PI * 0.1);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle horizontal ribbon bands for Modern theme
  if (theme === 'modern') {
    ctx.save();
    ctx.fillStyle = '#152E4D';
    ctx.fillRect(0, 0, CERT_WIDTH, 28);
    ctx.fillStyle = '#EA6D24';
    ctx.fillRect(0, 28, CERT_WIDTH, 10);
    ctx.fillStyle = '#152E4D';
    ctx.fillRect(0, CERT_HEIGHT - 28, CERT_WIDTH, 28);
    ctx.restore();
  }
  if (theme === 'classic') {
    ctx.save();
    ctx.fillStyle = palette.borderOuter;
    ctx.fillRect(0, 0, CERT_WIDTH, 18);
    ctx.fillRect(0, CERT_HEIGHT - 18, CERT_WIDTH, 18);
    ctx.fillStyle = palette.borderInner;
    ctx.fillRect(0, 18, CERT_WIDTH, 6);
    ctx.fillRect(0, CERT_HEIGHT - 24, CERT_WIDTH, 6);
    ctx.restore();
  }
}

export async function renderCertificateToCanvas(
  canvas: HTMLCanvasElement,
  data: TrainingCertificateData
): Promise<void> {
  const sigStyle = getSignatureStyleOption(data.signatoryStyle);
  await ensureSignatureFontLoaded(sigStyle);

  canvas.width = CERT_WIDTH;
  canvas.height = CERT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palette = THEME_PALETTES[data.theme] || THEME_PALETTES.classic;

  // 1. Background canvas gradient
  const grad = ctx.createLinearGradient(0, 0, CERT_WIDTH, CERT_HEIGHT);
  grad.addColorStop(0, palette.bg);
  grad.addColorStop(1, palette.bgGradientEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CERT_WIDTH, CERT_HEIGHT);

  drawSubtleGeometricPattern(ctx, palette, data.theme);

  // 2. Outer & inner double frame borders
  const outerPad = data.theme === 'modern' ? 86 : 68;
  ctx.strokeStyle = palette.borderOuter;
  ctx.lineWidth = data.theme === 'navy_gold' ? 8 : 6;
  ctx.strokeRect(outerPad, outerPad, CERT_WIDTH - outerPad * 2, CERT_HEIGHT - outerPad * 2);

  const innerPad = outerPad + 22;
  ctx.strokeStyle = palette.borderInner;
  ctx.lineWidth = 3;
  ctx.strokeRect(innerPad, innerPad, CERT_WIDTH - innerPad * 2, CERT_HEIGHT - innerPad * 2);

  // 3. Corner ornaments
  if (data.theme !== 'modern') {
    const cPad = outerPad + 36;
    drawCornerOrnament(ctx, cPad, cPad, 1, 1, palette.borderInner, palette.accent);
    drawCornerOrnament(ctx, CERT_WIDTH - cPad, cPad, -1, 1, palette.borderInner, palette.accent);
    drawCornerOrnament(ctx, cPad, CERT_HEIGHT - cPad, 1, -1, palette.borderInner, palette.accent);
    drawCornerOrnament(
      ctx,
      CERT_WIDTH - cPad,
      CERT_HEIGHT - cPad,
      -1,
      -1,
      palette.borderInner,
      palette.accent
    );
  }

  // 4. Learnify Logo at top center
  const logoImg = await getLogoImage();
  const logoCenterY = 250;
  if (logoImg && logoImg.naturalWidth > 0) {
    const targetH = 96;
    const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
    const targetW = Math.min(targetH * ratio, 540);
    const actualH = targetW / ratio;
    const drawX = (CERT_WIDTH - targetW) / 2;
    const drawY = logoCenterY - actualH / 2;

    if (palette.logoPlate) {
      drawRoundedRect(ctx, drawX - 34, drawY - 22, targetW + 68, actualH + 44, 18);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }
    ctx.drawImage(logoImg, drawX, drawY, targetW, actualH);
  } else {
    ctx.fillStyle = palette.heading;
    ctx.font = '800 58px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LEARNIFY SOLUTIONS', CERT_WIDTH / 2, logoCenterY);
  }

  // 5. Subtitle kicker + Main certificate heading
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = palette.accent;
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('GLOBAL IT & CLOUD CERTIFICATION ACADEMY', CERT_WIDTH / 2, 360);

  // Ornamental hairline divider with diamond
  ctx.strokeStyle = palette.ruleColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(CERT_WIDTH / 2 - 420, 412);
  ctx.lineTo(CERT_WIDTH / 2 - 28, 412);
  ctx.moveTo(CERT_WIDTH / 2 + 28, 412);
  ctx.lineTo(CERT_WIDTH / 2 + 420, 412);
  ctx.stroke();

  ctx.fillStyle = palette.borderInner;
  ctx.beginPath();
  ctx.moveTo(CERT_WIDTH / 2, 400);
  ctx.lineTo(CERT_WIDTH / 2 + 12, 412);
  ctx.lineTo(CERT_WIDTH / 2, 424);
  ctx.lineTo(CERT_WIDTH / 2 - 12, 412);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.heading;
  ctx.font = '700 94px Georgia, "Times New Roman", serif';
  ctx.fillText('Certificate of Completion', CERT_WIDTH / 2, 505);

  ctx.fillStyle = palette.muted;
  ctx.font = '600 29px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('THIS IS TO PROUDLY CERTIFY THAT', CERT_WIDTH / 2, 608);

  // 6. Candidate Full Name (auto-fit font size so long names never overflow)
  const displayName = (data.candidateName || 'Candidate Full Name').trim();
  let nameSize = 114;
  ctx.font = `italic 700 ${nameSize}px Georgia, "Times New Roman", serif`;
  while (ctx.measureText(displayName).width > 1860 && nameSize > 56) {
    nameSize -= 4;
    ctx.font = `italic 700 ${nameSize}px Georgia, "Times New Roman", serif`;
  }
  ctx.fillStyle = palette.heading;
  ctx.fillText(displayName, CERT_WIDTH / 2, 735);

  // Name underline accent
  const nameLineHalf = Math.min(Math.max(ctx.measureText(displayName).width * 0.54, 340), 780);
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(CERT_WIDTH / 2 - nameLineHalf, 808);
  ctx.lineTo(CERT_WIDTH / 2 + nameLineHalf, 808);
  ctx.stroke();

  // Optional organization line
  if (data.organization && data.organization.trim()) {
    ctx.fillStyle = palette.muted;
    ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(data.organization.trim(), CERT_WIDTH / 2, 856);
  }

  // 7. Completion statement & Course Title
  ctx.fillStyle = palette.body;
  ctx.font = '400 32px "Plus Jakarta Sans", system-ui, sans-serif';
  const stmtY = data.organization && data.organization.trim() ? 926 : 892;
  ctx.fillText('has successfully completed the instructor-led training program in', CERT_WIDTH / 2, stmtY);

  const courseText = (data.courseName || 'Enterprise Cloud & IT Certification Program').trim();
  let courseSize = 62;
  ctx.font = `700 ${courseSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  let courseLines = wrapText(ctx, courseText, 1820, 2);
  while (
    (courseLines.length > 2 || courseLines.some((l) => ctx.measureText(l).width > 1820)) &&
    courseSize > 38
  ) {
    courseSize -= 3;
    ctx.font = `700 ${courseSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    courseLines = wrapText(ctx, courseText, 1820, 2);
  }

  const courseStartY = stmtY + 86;
  ctx.fillStyle = palette.accent;
  courseLines.forEach((line, idx) => {
    ctx.fillText(line, CERT_WIDTH / 2, courseStartY + idx * (courseSize + 18));
  });

  // Achievement / Duration / Mode metadata line (clean unboxed typographic separators)
  const metaParts: string[] = [];
  if (data.achievementNote && data.achievementNote.trim()) {
    metaParts.push(data.achievementNote.trim());
  }
  if (data.duration && data.duration.trim()) {
    metaParts.push(`Duration: ${data.duration.trim()}`);
  }
  if (data.deliveryMode) {
    metaParts.push(data.deliveryMode);
  }
  if (data.trainerName && data.trainerName.trim()) {
    metaParts.push(`Instructor: ${data.trainerName.trim()}`);
  }

  const metaY = courseStartY + (courseLines.length - 1) * (courseSize + 18) + 78;
  ctx.fillStyle = palette.body;
  ctx.font = '600 27px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(metaParts.join('   •   '), CERT_WIDTH / 2, metaY);

  // 8. Footer Signatures & Official Seal (3 balanced zones)
  const footerY = 1408;
  const leftX = 480;
  const rightX = CERT_WIDTH - 480;

  // Left: Completion Date + Certificate ID
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.heading;
  ctx.font = '700 32px Georgia, serif';
  ctx.fillText(formatCertificateDate(data.completionDate), leftX, footerY - 34);

  ctx.strokeStyle = palette.ruleColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(leftX - 230, footerY);
  ctx.lineTo(leftX + 230, footerY);
  ctx.stroke();

  ctx.fillStyle = palette.muted;
  ctx.font = '700 21px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('DATE OF COMPLETION', leftX, footerY + 34);

  // Center: Verified Learnify Seal
  drawSeal(ctx, CERT_WIDTH / 2, footerY - 22, palette);

  // Right: Selected handwritten signature style + subtle pen flourish + Authorized Signatory
  const sigText = (data.signatoryName || 'Academic Director').trim();
  ctx.save();
  ctx.translate(rightX, footerY + sigStyle.yOffset);
  if (sigStyle.tiltRad) ctx.rotate(sigStyle.tiltRad);

  let sigSize = sigStyle.baseSize;
  ctx.font = sigStyle.canvasFont(sigSize);
  while (ctx.measureText(sigText).width > 430 && sigSize > 44) {
    sigSize -= 3;
    ctx.font = sigStyle.canvasFont(sigSize);
  }
  const sigWidth = ctx.measureText(sigText).width;
  ctx.fillStyle = palette.signatureColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sigText, 0, 0);

  if (sigStyle.flourish) {
    const fHalf = Math.min(Math.max(sigWidth * 0.42, 72), 180);
    ctx.strokeStyle = palette.signatureColor;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-fHalf * 0.85, 28);
    ctx.bezierCurveTo(-fHalf * 0.2, 34, fHalf * 0.45, 16, fHalf * 1.05, 26);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = palette.ruleColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(rightX - 230, footerY);
  ctx.lineTo(rightX + 230, footerY);
  ctx.stroke();

  ctx.fillStyle = palette.muted;
  ctx.font = '700 21px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText((data.signatoryTitle || 'AUTHORIZED SIGNATORY').toUpperCase(), rightX, footerY + 34);

  // 9. Bottom Verification Strip
  const stripY = CERT_HEIGHT - outerPad - 62;
  ctx.fillStyle = palette.muted;
  ctx.font = '600 21px "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`Certificate ID: ${data.certificateId}`, innerPad + 64, stripY);

  ctx.textAlign = 'right';
  ctx.font = '600 21px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Issued by Learnify Solutions  ·  www.learnify-solutions.com', CERT_WIDTH - innerPad - 64, stripY);
}

function buildFileSlug(data: TrainingCertificateData): string {
  const safeName = (data.candidateName || 'Candidate')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  const safeCourse = (data.courseName || 'Training')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return `Learnify_Certificate_${safeName || 'Learner'}_${safeCourse || 'Course'}`;
}

export function downloadCertificatePng(
  canvas: HTMLCanvasElement,
  data: TrainingCertificateData
): void {
  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${buildFileSlug(data)}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function downloadCertificatePdf(
  canvas: HTMLCanvasElement,
  data: TrainingCertificateData
): void {
  const imgData = canvas.toDataURL('image/jpeg', 0.96);
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
  pdf.save(`${buildFileSlug(data)}.pdf`);
}
