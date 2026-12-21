// Generates PNG icons (two palettes), appfilter.xml and drawable.xml.
// Usage: node gen.js   (run inside tools/ after `npm install`)
const fs = require('fs');
const path = require('path');
const si = require('simple-icons');
const mdi = require('@mdi/js');
const { Resvg } = require('@resvg/resvg-js');

const ROOT = path.resolve(__dirname, '..');
const apps = JSON.parse(fs.readFileSync(path.join(__dirname, 'apps.json'), 'utf8'));

// One corner radius for every tile: 28% of the side.
const SIZE = 256, RADIUS = Math.round(SIZE * 0.28);
const GLYPH_BOX = 0.54; // glyph occupies 54% of the tile, margin never clips

const PALETTES = {
  lavender: { top: '#F3F1FB', bottom: '#DEDBF1', glyph: '#5C5B9C', rim: '#FFFFFF' },
  rose:     { top: '#FCEEEC', bottom: '#F2D6D6', glyph: '#B85A6C', rim: '#FFFFFF' },
};

function glyphPath(src) {
  const [kind, key] = src.split(':');
  const lib = kind === 'si' ? si : mdi;
  const v = lib[key];
  if (!v) throw new Error('Unknown glyph ' + src);
  return kind === 'si' ? v.path : v;
}

function tileSvg(p, glyph) {
  const s = (SIZE * GLYPH_BOX) / 24, t = SIZE / 2 - 12 * s;
  const g = glyph
    ? `<g transform="translate(${t} ${t}) scale(${s})"><path d="${glyph}" fill="${p.glyph}"/></g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.top}"/><stop offset="1" stop-color="${p.bottom}"/></linearGradient></defs>
<rect width="${SIZE}" height="${SIZE}" rx="${RADIUS}" fill="url(#g)"/>
<rect x="1.5" y="1.5" width="${SIZE - 3}" height="${SIZE - 3}" rx="${RADIUS - 1.5}" fill="none" stroke="${p.rim}" stroke-opacity="0.6" stroke-width="3"/>
${g}</svg>`;
}
const maskSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><rect width="${SIZE}" height="${SIZE}" rx="${RADIUS}" fill="#FFFFFF"/></svg>`;
const uponSvg = (p) => `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><rect x="1.5" y="1.5" width="${SIZE - 3}" height="${SIZE - 3}" rx="${RADIUS - 1.5}" fill="none" stroke="${p.rim}" stroke-opacity="0.6" stroke-width="3"/></svg>`;

const png = (svg, size = SIZE) =>
  new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();

for (const [flavor, p] of Object.entries(PALETTES)) {
  const dir = path.join(ROOT, 'app/src', flavor, 'res/drawable-nodpi');
  fs.mkdirSync(dir, { recursive: true });
  for (const a of apps) fs.writeFileSync(path.join(dir, `czr_${a.name}.png`), png(tileSvg(p, glyphPath(a.src))));
  fs.writeFileSync(path.join(dir, 'czr_iconback.png'), png(tileSvg(p, null)));
  fs.writeFileSync(path.join(dir, 'czr_iconmask.png'), png(maskSvg));
  fs.writeFileSync(path.join(dir, 'czr_iconupon.png'), png(uponSvg(p)));
  // Adaptive launcher icon foreground (432px, glyph inside the 66% safe zone).
  const fg = `<svg xmlns="http://www.w3.org/2000/svg" width="432" height="432" viewBox="0 0 432 432"><g transform="translate(${216 - 12 * 9} ${216 - 12 * 9}) scale(9)"><path d="${glyphPath('mdi:mdiApps')}" fill="${p.glyph}"/></g></svg>`;
  fs.writeFileSync(path.join(dir, 'ic_launcher_foreground.png'), png(fg, 432));
  fs.mkdirSync(path.join(ROOT, 'app/src', flavor, 'res/values'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'app/src', flavor, 'res/values/colors.xml'),
`<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="czr_tile">${p.top}</color>
    <color name="czr_glyph">${p.glyph}</color>
</resources>
`);
}

// appfilter.xml (ADW/Nova/Lawnchair format) — shared by both flavors.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
let af = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <!-- Fallback for apps without a dedicated icon: launcher draws the original
         icon scaled onto the rounded tile, clipped by the mask. -->
    <iconback img1="czr_iconback" />
    <iconmask img1="czr_iconmask" />
    <iconupon img1="czr_iconupon" />
    <scale factor="0.62" />

`;
for (const a of apps) for (const c of a.components)
  af += `    <item component="ComponentInfo{${esc(c)}}" drawable="czr_${a.name}" />\n`;
af += '</resources>\n';
const xmlDir = path.join(ROOT, 'app/src/main/res/xml');
fs.mkdirSync(xmlDir, { recursive: true });
fs.writeFileSync(path.join(xmlDir, 'appfilter.xml'), af);

let dr = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <version>1</version>
    <category title="All" />
`;
for (const a of apps) dr += `    <item drawable="czr_${a.name}" />\n`;
dr += '</resources>\n';
fs.writeFileSync(path.join(xmlDir, 'drawable.xml'), dr);
console.log(`apps: ${apps.length}, components: ${apps.reduce((n, a) => n + a.components.length, 0)}`);
