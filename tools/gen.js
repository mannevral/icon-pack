// Generates the ČEZAR icon pack assets and both ADW + themed-icon mappings.
// Run: npm ci --prefix tools && node tools/gen.js
const fs = require('fs');
const path = require('path');
const si = require('simple-icons');
const mdi = require('@mdi/js');
const { Resvg } = require('@resvg/resvg-js');

const ROOT = path.resolve(__dirname, '..');
const apps = JSON.parse(fs.readFileSync(path.join(__dirname, 'apps.json'), 'utf8'));
const SIZE = 256;
const RADIUS = Math.round(SIZE * 0.28);
const GLYPH_BOX = 0.66;       // larger artwork than the previous 0.54
const FALLBACK_SCALE = 0.72;  // ADW fallback original artwork inside our rounded tile

// One neutral full-colour style; themed-icon assets are separate monochrome masks.
// The launcher/system supplies the user's actual accent colour.
const STYLE = { top: '#F1F0F6', bottom: '#E1DFEA', glyph: '#393846', rim: '#FFFFFF' };
const NIGHT_STYLE = { top: '#292832', bottom: '#191820', glyph: '#F4F2FA', rim: '#FFFFFF' };

function glyphPath(src) {
  const [kind, key] = src.split(':');
  if (kind === 'custom' && key === 'umschool') return null;
  const lib = kind === 'si' ? si : mdi;
  const value = lib[key];
  if (!value) throw new Error('Unknown glyph: ' + src);
  return kind === 'si' ? value.path : value;
}

function glyphMarkup(src, color) {
  const [kind, key] = src.split(':');
  if (kind === 'text') {
    const value = key.replace(/[^A-Z0-9+]/g, '').slice(0, 2) || '?';
    const fontSize = value.length > 1 ? 88 : 116;
    return `<text x="${SIZE/2}" y="${SIZE*0.68}" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="-5" fill="${color}">${value}</text>`;
  }
  if (src === 'custom:umschool') {
    // Original ČEZAR redraw: a compact U monogram with a graduation cap.
    const scale = SIZE * GLYPH_BOX / 24;
    const offset = SIZE / 2 - 12 * scale;
    return `<g transform="translate(${offset} ${offset}) scale(${scale})" fill="none" stroke="${color}" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">
      <path d="M6.2 10.5v4.1c0 3.2 2.4 5.2 5.8 5.2s5.8-2 5.8-5.2v-4.1"/>
      <path d="M2.8 7.4 12 3l9.2 4.4L12 11.8 2.8 7.4Z" fill="${color}" stroke="none"/>
      <path d="M19.2 9.2v4.1"/>
    </g>`;
  }
  const pathData = glyphPath(src);
  const scale = SIZE * GLYPH_BOX / 24;
  const offset = SIZE / 2 - 12 * scale;
  return `<g transform="translate(${offset} ${offset}) scale(${scale})"><path d="${pathData}" fill="${color}"/></g>`;
}

function tileSvg(src, style) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
  <defs><linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${style.top}"/><stop offset="1" stop-color="${style.bottom}"/></linearGradient></defs>
  <rect width="${SIZE}" height="${SIZE}" rx="${RADIUS}" fill="url(#tile)"/>
  <rect x="1.5" y="1.5" width="${SIZE-3}" height="${SIZE-3}" rx="${RADIUS-1.5}" fill="none" stroke="${style.rim}" stroke-opacity=".62" stroke-width="3"/>
  ${glyphMarkup(src, style.glyph)}
  </svg>`;
}

function monoSvg(src) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${glyphMarkup(src, '#000000')}</svg>`;
}


function xmlEscape(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

// Native Android VectorDrawable: resolution-independent paths tintable by the launcher.
function vectorDrawable(src, color = '#000000') {
  const [kind, key] = src.split(':');
  const groupOpen = '<group android:translateX="4.08" android:translateY="4.08" android:scaleX="0.66" android:scaleY="0.66">';
  let paths = '';
  if (kind === 'text') {
    // VectorDrawable has no text primitive; use a vector letter glyph for monogram sources.
    const letter = key.replace(/[^A-Z0-9]/g, '').slice(0, 1) || 'A';
    const letters = { A: mdi.mdiAlphaA, B: mdi.mdiAlphaB, C: mdi.mdiAlphaC, D: mdi.mdiAlphaD, E: mdi.mdiAlphaE, F: mdi.mdiAlphaF, G: mdi.mdiAlphaG, H: mdi.mdiAlphaH, I: mdi.mdiAlphaI, J: mdi.mdiAlphaJ, K: mdi.mdiAlphaK, L: mdi.mdiAlphaL, M: mdi.mdiAlphaM, N: mdi.mdiAlphaN, O: mdi.mdiAlphaO, P: mdi.mdiAlphaP, Q: mdi.mdiAlphaQ, R: mdi.mdiAlphaR, S: mdi.mdiAlphaS, T: mdi.mdiAlphaT, U: mdi.mdiAlphaU, V: mdi.mdiAlphaV, W: mdi.mdiAlphaW, X: mdi.mdiAlphaX, Y: mdi.mdiAlphaY, Z: mdi.mdiAlphaZ };
    paths = '<path android:fillColor="' + color + '" android:pathData="' + xmlEscape(letters[letter] || mdi.mdiAlphabetical) + '"/>';
  } else if (src === 'custom:umschool') {
    paths = '<path android:fillColor="@android:color/transparent" android:strokeColor="' + color + '" android:strokeWidth="2.15" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="M6.2,10.5v4.1c0,3.2 2.4,5.2 5.8,5.2s5.8,-2 5.8,-5.2v-4.1"/><path android:fillColor="' + color + '" android:pathData="M2.8,7.4L12,3l9.2,4.4L12,11.8z"/><path android:fillColor="@android:color/transparent" android:strokeColor="' + color + '" android:strokeWidth="2.15" android:strokeLineCap="round" android:pathData="M19.2,9.2v4.1"/>';
  } else {
    paths = '<path android:fillColor="' + color + '" android:pathData="' + xmlEscape(glyphPath(src)) + '"/>';
  }
  return '<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">' + groupOpen + paths + '</group></vector>\n';
}
function writeVector(dir, name, src, color = '#000000') {
  fs.writeFileSync(path.join(dir, name + '.xml'), vectorDrawable(src, color));
}

function png(svg, size = SIZE) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
}
function writePng(dir, name, svg) {
  fs.writeFileSync(path.join(dir, name + '.png'), png(svg));
}

const drawableDir = path.join(ROOT, 'app/src/main/res/drawable-nodpi');
const nightDrawableDir = path.join(ROOT, 'app/src/main/res/drawable-night-nodpi');
const vectorDir = path.join(ROOT, 'app/src/main/res/drawable');
fs.mkdirSync(drawableDir, { recursive: true });
fs.mkdirSync(nightDrawableDir, { recursive: true });
fs.mkdirSync(vectorDir, { recursive: true });

// App launcher icon resources (the pack's own app icon, not an app mapping).
writePng(drawableDir, 'ic_launcher_foreground', `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${glyphMarkup('mdi:mdiApps', STYLE.glyph)}</svg>`);
writePng(nightDrawableDir, 'ic_launcher_foreground', `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${glyphMarkup('mdi:mdiApps', NIGHT_STYLE.glyph)}</svg>`);
writeVector(vectorDir, 'ic_launcher_monochrome', 'mdi:mdiApps');
const valuesDir = path.join(ROOT, 'app/src/main/res/values');
fs.mkdirSync(valuesDir, { recursive: true });
fs.writeFileSync(path.join(valuesDir, 'colors.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="czr_tile">${STYLE.top}</color></resources>\n`);
const nightValuesDir = path.join(ROOT, 'app/src/main/res/values-night');
fs.mkdirSync(nightValuesDir, { recursive: true });
fs.writeFileSync(path.join(nightValuesDir, 'colors.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="czr_tile">${NIGHT_STYLE.top}</color></resources>\n`);
const mipmapDir = path.join(ROOT, 'app/src/main/res/mipmap-anydpi-v26');
fs.mkdirSync(mipmapDir, { recursive: true });
fs.writeFileSync(path.join(mipmapDir, 'ic_launcher.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/czr_tile"/><foreground android:drawable="@drawable/ic_launcher_foreground"/><monochrome android:drawable="@drawable/ic_launcher_monochrome"/></adaptive-icon>\n`);
for (const app of apps) {
  writePng(drawableDir, 'czr_' + app.name, tileSvg(app.src, STYLE));
  writePng(nightDrawableDir, 'czr_' + app.name, tileSvg(app.src, NIGHT_STYLE));
  writeVector(vectorDir, 'czr_' + app.name + '_mono', app.src);
}

// Three understated fallback tiles. ADW-compatible launchers can rotate these
// behind unsupported originals; OxygenOS/ColorOS can use their native auto-theme fallback.
for (const [i, colors] of [
  ['1', ['#F1F0F6', '#E1DFEA']],
  ['2', ['#ECEBF2', '#DCD9E7']],
  ['3', ['#F4F2F7', '#E6E2EC']]
]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient></defs>
    <rect width="${SIZE}" height="${SIZE}" rx="${RADIUS}" fill="url(#g)"/>
    <rect x="1.5" y="1.5" width="${SIZE-3}" height="${SIZE-3}" rx="${RADIUS-1.5}" fill="none" stroke="#FFFFFF" stroke-opacity=".62" stroke-width="3"/>
  </svg>`;
  writePng(drawableDir, 'czr_iconback_' + i, svg);
  const nightSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#292832"/><stop offset="1" stop-color="#191820"/></linearGradient></defs><rect width="${SIZE}" height="${SIZE}" rx="${RADIUS}" fill="url(#g)"/><rect x="1.5" y="1.5" width="${SIZE-3}" height="${SIZE-3}" rx="${RADIUS-1.5}" fill="none" stroke="#FFFFFF" stroke-opacity=".16" stroke-width="3"/></svg>`;
  writePng(nightDrawableDir, 'czr_iconback_' + i, nightSvg);
}
writePng(drawableDir, 'czr_iconmask', `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><rect width="${SIZE}" height="${SIZE}" rx="${RADIUS}" fill="#FFFFFF"/></svg>`);
writePng(drawableDir, 'czr_iconupon', `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><rect x="1.5" y="1.5" width="${SIZE-3}" height="${SIZE-3}" rx="${RADIUS-1.5}" fill="none" stroke="#FFFFFF" stroke-opacity=".62" stroke-width="3"/></svg>`);
writePng(nightDrawableDir, 'czr_iconmask', `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><rect width="${SIZE}" height="${SIZE}" rx="${RADIUS}" fill="#FFFFFF"/></svg>`);
writePng(nightDrawableDir, 'czr_iconupon', `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><rect x="1.5" y="1.5" width="${SIZE-3}" height="${SIZE-3}" rx="${RADIUS-1.5}" fill="none" stroke="#FFFFFF" stroke-opacity=".16" stroke-width="3"/></svg>`);

// Standard ADW/Nova mappings for apps with a known launcher component.
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
let appfilter = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <iconback img1="czr_iconback_1" img2="czr_iconback_2" img3="czr_iconback_3"/>
  <iconmask img1="czr_iconmask"/>
  <iconupon img1="czr_iconupon"/>
  <scale factor="${FALLBACK_SCALE}"/>
`;
for (const app of apps) {
  for (const component of (app.components || [])) {
    appfilter += `  <item component="ComponentInfo{${esc(component)}}" drawable="czr_${app.name}"/>
`;
  }
}
appfilter += '</resources>\n';

// Themed icon mapping: monochrome alpha masks are tinted by a compatible launcher
// using the user's wallpaper/system palette. Package mapping also covers aliases.
const packages = new Map();
for (const app of apps) {
  const inferred = (app.components || []).map(c => c.split('/')[0]);
  for (const pkg of [...(app.packages || []), ...inferred]) {
    if (pkg && !packages.has(pkg)) packages.set(pkg, app.name);
  }
}
let themed = `<?xml version="1.0" encoding="utf-8"?>
<icons>
`;
for (const [pkg, name] of packages) themed += `  <icon package="${esc(pkg)}" drawable="@drawable/czr_${name}_mono"/>
`;
themed += '</icons>\n';

const xmlDir = path.join(ROOT, 'app/src/main/res/xml');
fs.mkdirSync(xmlDir, { recursive: true });
fs.writeFileSync(path.join(xmlDir, 'appfilter.xml'), appfilter);
fs.writeFileSync(path.join(xmlDir, 'grayscale_icon_map.xml'), themed);

let drawable = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <version>2</version>
  <category title="ČEZAR"/>
`;
for (const app of apps) drawable += `  <item drawable="czr_${app.name}"/>
`;
drawable += '</resources>\n';
fs.writeFileSync(path.join(xmlDir, 'drawable.xml'), drawable);
const componentCount = apps.reduce((n,a)=>n+(a.components||[]).length,0);
const uniqueArtwork = new Set(apps.map(a=>a.src)).size;
if (apps.some(a => !a.src || !a.name)) throw new Error('Every app entry must have a name and an artwork source.');
console.log(`Generated ${apps.length} icon assets (${uniqueArtwork} distinct artwork sources), ${packages.size} themed package mappings, and ${componentCount} exact ADW component mappings.`);
