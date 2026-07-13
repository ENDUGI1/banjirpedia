// Generates the social/OG image + favicon PNGs from inline SVG using sharp.
// Run: node scripts/make-assets.mjs   (outputs into public/)
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

// --- Favicon mark (matches public/favicon.svg) ---
const faviconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="6" fill="#070d12"/>
  <path d="M6 21c3 0 3-2.4 6-2.4S15 21 18 21s3-2.4 6-2.4" fill="none" stroke="#4aa8c0" stroke-width="2" stroke-linecap="round"/>
  <path d="M6 25c3 0 3-2.4 6-2.4S15 25 18 25s3-2.4 6-2.4" fill="none" stroke="#9c8a66" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
  <circle cx="16" cy="10" r="2.4" fill="#e8a33d"/>
</svg>`;

// --- Open Graph 1200x630 ---
// Graphic-forward so it reads even if system fonts fall back: a stylized
// Karang Mumus with hazard bands, recency-coloured flood dots, a timeline strip.
const histo = Array.from({ length: 44 }, (_, i) => {
  const h = 6 + Math.round(38 * Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.23)));
  return `<rect x="${70 + i * 14}" y="${560 - h}" width="8" height="${h}" rx="1.5" fill="#4aa8c0" opacity="0.55"/>`;
}).join("");

const ogSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="72%" cy="34%" r="60%">
      <stop offset="0%" stop-color="#12303c"/>
      <stop offset="100%" stop-color="#070d12"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#glow)"/>

  <!-- hazard bands + river on the right -->
  <g transform="translate(720,40)" fill="none" stroke="#4aa8c0" stroke-linecap="round" stroke-linejoin="round">
    <path d="M300 30 C 250 140, 210 200, 170 300 S 150 420, 210 470" stroke-width="86" opacity="0.10"/>
    <path d="M300 30 C 250 140, 210 200, 170 300 S 150 420, 210 470" stroke-width="46" opacity="0.16"/>
    <path d="M40 470 C 140 450, 230 470, 300 470" stroke-width="52" opacity="0.12"/>
    <path d="M300 30 C 250 140, 210 200, 170 300 S 150 420, 210 470" stroke-width="3" opacity="0.5"/>
  </g>
  <!-- flood dots -->
  <g transform="translate(720,40)">
    <circle cx="285" cy="70" r="10" fill="#4aa8c0"/>
    <circle cx="230" cy="180" r="12" fill="#e8a33d"/>
    <circle cx="196" cy="300" r="14" fill="#e4572e"/>
    <circle cx="175" cy="380" r="11" fill="#e8a33d"/>
    <circle cx="205" cy="455" r="13" fill="#e4572e"/>
    <circle cx="120" cy="462" r="9" fill="#4aa8c0"/>
  </g>

  <!-- timeline histogram strip -->
  <g>${histo}</g>
  <line x1="70" y1="562" x2="690" y2="562" stroke="#1c2b36" stroke-width="1.5"/>

  <!-- wordmark + copy -->
  <text x="70" y="150" font-family="Archivo, Arial, sans-serif" font-size="82" font-weight="800" letter-spacing="1" fill="#e6edf0">BANJIRPEDIA</text>
  <text x="72" y="210" font-family="Arial, sans-serif" font-size="30" fill="#9c8a66">Peta banjir Samarinda — historis, zona rawan, hujan kini</text>
  <g font-family="IBM Plex Mono, monospace" font-size="20" fill="#8ea0aa">
    <text x="72" y="300">di mana biasanya banjir · seberapa rawan lokasimu · hujan di hulu?</text>
  </g>
  <text x="70" y="600" font-family="IBM Plex Mono, monospace" font-size="19" fill="#9c8a66">drezantara.com · East Kalimantan flood intelligence</text>
</svg>`;

async function main() {
  await sharp(Buffer.from(faviconSvg)).resize(32, 32).png().toFile(join(PUBLIC, "favicon-32.png"));
  await sharp(Buffer.from(faviconSvg)).resize(180, 180).png().toFile(join(PUBLIC, "apple-touch-icon.png"));
  await sharp(Buffer.from(faviconSvg)).resize(512, 512).png().toFile(join(PUBLIC, "icon-512.png"));
  await sharp(Buffer.from(ogSvg)).png().toFile(join(PUBLIC, "og.png"));
  console.log("Assets written: favicon-32.png, apple-touch-icon.png, icon-512.png, og.png");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
