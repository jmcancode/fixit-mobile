#!/usr/bin/env node
/**
 * App icons and logo files from the traced XTM outlines
 * (src/components/brand/logoPaths.ts), so the icon, the in-app logo and the
 * splash are the same shapes.
 *
 *   npm run icons                  ink background (the one in use)
 *   npm run icons -- --style=steel steel gradient background
 *   npm run icons -- --style=level ink with a steel line under the letters
 *
 * Writes:
 *   ios/FixIt/Images.xcassets/AppIcon.appiconset   1024 light, dark, tinted
 *   android/app/src/main/res/mipmap-anydpi-v26      adaptive icon (API 26+)
 *   android/app/src/main/res/drawable               vector foreground, monochrome
 *   android/app/src/main/res/mipmap-*dpi            PNGs for API 24 and 25
 *   android/app/src/main/res/values/colors.xml      ic_launcher_background
 *   assets/brand                                    store icons, logo SVGs
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

// This file lives in <project>/scripts.
const ROOT = path.resolve(path.dirname(process.argv[1]), '..');
const at = (...p) => path.join(ROOT, ...p);
const style = (
  process.argv.find((a) => a.startsWith('--style=')) ?? '--style=ink'
).split('=')[1];
if (!['ink', 'steel', 'level'].includes(style)) {
  throw new Error(`Unknown --style=${style}. Use ink, steel or level.`);
}

// ---- Brand values (src/theme) -------------------------------------------
const INK = '#0e1115';
const STEEL_TOP = '#3e5d8a';
const STEEL_BOTTOM = '#2b4060';
const STEEL_LIGHT = '#5f84bd';
const LETTERS = '#eeefee'; // the logo's white

// ---- Geometry ------------------------------------------------------------
const src = fs.readFileSync(at('src/components/brand/logoPaths.ts'), 'utf8');
const PATHS = ['X', 'T', 'M'].map(
  (k) => src.match(new RegExp(`${k}: '([^']+)'`))[1],
);
const box = src.match(
  /LETTER_BOX = \{x: ([\d.]+), y: ([\d.]+), width: ([\d.]+), height: ([\d.]+)\}/,
);
const [BX, BY, BW, BH] = box.slice(1).map(Number);

/** The mark `width` wide, centred on (cx, cy). The torn feet read light, so
 *  it sits a hair above centre. */
function place(width, cx, cy, size) {
  const s = width / BW;
  const tx = cx - width / 2 - BX * s;
  const ty = cy - (BH * s) / 2 - BY * s - size * 0.012;
  return {s, tx, ty, h: BH * s, top: cy - (BH * s) / 2 - size * 0.012};
}

function svgIcon(size, {background = true, letters = LETTERS, line} = {}) {
  const level = style === 'level';
  const width = size * (level ? 0.6 : 0.64);
  const p = place(width, size / 2, size * (level ? 0.47 : 0.5), size);
  const parts = [];
  if (background) {
    if (style === 'steel') {
      parts.push(
        `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${STEEL_TOP}"/><stop offset="1" stop-color="${STEEL_BOTTOM}"/></linearGradient></defs>`,
        `<rect width="${size}" height="${size}" fill="url(#g)"/>`,
      );
    } else {
      parts.push(`<rect width="${size}" height="${size}" fill="${INK}"/>`);
    }
  }
  parts.push(
    `<g transform="translate(${p.tx} ${p.ty}) scale(${
      p.s
    })" fill="${letters}">${PATHS.map((d) => `<path d="${d}"/>`).join('')}</g>`,
  );
  if (level) {
    const barH = size * 0.028;
    parts.push(
      `<rect x="${(size - width) / 2}" y="${
        p.top + p.h + size * 0.06
      }" width="${width}" height="${barH}" rx="${barH / 2}" fill="${
        line ?? STEEL_LIGHT
      }"/>`,
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${parts.join(
    '',
  )}</svg>`;
}

function masked(svg, size, shape) {
  const mask =
    shape === 'circle'
      ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/>`
      : `<rect width="${size}" height="${size}" rx="${size * 0.18}"/>`;
  return svg
    .replace(
      '<rect width',
      `<clipPath id="m">${mask}</clipPath><g clip-path="url(#m)"><rect width`,
    )
    .replace('</svg>', '</g></svg>');
}

const write = (rel, data) => {
  fs.mkdirSync(path.dirname(at(rel)), {recursive: true});
  fs.writeFileSync(at(rel), data);
  console.log('  ', rel);
};
const png = (svg, size, {opaque = false} = {}) => {
  let img = sharp(Buffer.from(svg)).resize(size, size);
  if (opaque) img = img.flatten({background: INK}).removeAlpha();
  return img.png({compressionLevel: 9}).toBuffer();
};

console.log(`XTM icons, ${style} style`);

// ---- iOS ------------------------------------------------------------------
// One 1024 image per appearance; Xcode makes every size from it. App Store
// icons can't have transparency, so the light one is flattened. Dark lets iOS
// draw its own dark backdrop; tinted is white on black for iOS to recolor.
const IOS = 'ios/FixIt/Images.xcassets/AppIcon.appiconset';
write(`${IOS}/AppIcon.png`, await png(svgIcon(1024), 1024, {opaque: true}));
write(
  `${IOS}/AppIcon-dark.png`,
  await png(svgIcon(1024, {background: false}), 1024),
);
write(
  `${IOS}/AppIcon-tinted.png`,
  await sharp(
    Buffer.from(
      svgIcon(1024, {background: false, letters: '#fff', line: '#fff'}),
    ),
  )
    .flatten({background: '#000'})
    .grayscale()
    .png()
    .toBuffer(),
);
const appearance = (value) => [{appearance: 'luminosity', value}];
write(
  `${IOS}/Contents.json`,
  JSON.stringify(
    {
      images: [
        {
          filename: 'AppIcon.png',
          idiom: 'universal',
          platform: 'ios',
          size: '1024x1024',
        },
        {
          appearances: appearance('dark'),
          filename: 'AppIcon-dark.png',
          idiom: 'universal',
          platform: 'ios',
          size: '1024x1024',
        },
        {
          appearances: appearance('tinted'),
          filename: 'AppIcon-tinted.png',
          idiom: 'universal',
          platform: 'ios',
          size: '1024x1024',
        },
      ],
      info: {author: 'xcode', version: 1},
    },
    null,
    2,
  ) + '\n',
);

// ---- Android adaptive icon (API 26+) --------------------------------------
// 108 dp layers; launchers show the middle 72 dp and may cut it to a circle
// of 66 dp. The letters take 64% of the visible 72 dp, like the iOS icon,
// which keeps them well inside the circle.
const RES = 'android/app/src/main/res';
const fg = place(
  72 * (style === 'level' ? 0.6 : 0.64),
  54,
  54 + (style === 'level' ? -2.2 : 0),
  72,
);
const vectorGroup = (fill) =>
  `  <group android:translateX="${fg.tx.toFixed(
    3,
  )}" android:translateY="${fg.ty.toFixed(3)}" android:scaleX="${fg.s.toFixed(
    6,
  )}" android:scaleY="${fg.s.toFixed(6)}">\n` +
  PATHS.map(
    (d) => `    <path android:fillColor="${fill}" android:pathData="${d}" />`,
  ).join('\n') +
  '\n  </group>' +
  (style === 'level'
    ? `\n  <path android:fillColor="${
        fill === '#FFFFFF' ? fill : STEEL_LIGHT
      }" android:pathData="M${(54 - 72 * 0.3).toFixed(2)},${(
        fg.top +
        fg.h +
        72 * 0.06
      ).toFixed(2)} h${(72 * 0.6).toFixed(2)} v${(72 * 0.028).toFixed(2)} h-${(
        72 * 0.6
      ).toFixed(2)} Z" />`
    : '');
const vector = (fill) =>
  `<?xml version="1.0" encoding="utf-8"?>\n<!-- Generated by scripts/make-icons.mjs from the traced XTM outlines. -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android"\n  android:width="108dp" android:height="108dp"\n  android:viewportWidth="108" android:viewportHeight="108">\n${vectorGroup(
    fill,
  )}\n</vector>\n`;
write(`${RES}/drawable/ic_launcher_foreground.xml`, vector(LETTERS));
// Android 13 themed icons: the launcher recolors this single-color layer.
write(`${RES}/drawable/ic_launcher_monochrome.xml`, vector('#FFFFFF'));
write(
  `${RES}/drawable/ic_launcher_background.xml`,
  style === 'steel'
    ? `<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android">\n  <gradient android:angle="270" android:startColor="${STEEL_TOP}" android:endColor="${STEEL_BOTTOM}" />\n</shape>\n`
    : `<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android">\n  <solid android:color="@color/ic_launcher_background" />\n</shape>\n`,
);
const adaptive = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n  <background android:drawable="@drawable/ic_launcher_background" />\n  <foreground android:drawable="@drawable/ic_launcher_foreground" />\n  <monochrome android:drawable="@drawable/ic_launcher_monochrome" />\n</adaptive-icon>\n`;
write(`${RES}/mipmap-anydpi-v26/ic_launcher.xml`, adaptive);
write(`${RES}/mipmap-anydpi-v26/ic_launcher_round.xml`, adaptive);

// colors.xml also holds bootsplash_background; add or update our color only.
const colorsPath = at(`${RES}/values/colors.xml`);
let colors = fs.existsSync(colorsPath)
  ? fs.readFileSync(colorsPath, 'utf8')
  : '<resources>\n</resources>\n';
const line = `    <color name="ic_launcher_background">${INK}</color>`;
colors = /name="ic_launcher_background"/.test(colors)
  ? colors.replace(
      / {4}<color name="ic_launcher_background">[^<]*<\/color>/,
      line,
    )
  : colors.replace('</resources>', `${line}\n</resources>`);
write(`${RES}/values/colors.xml`, colors);

// ---- Android 7 (API 24, 25): plain PNG launcher icons ---------------------
const DENSITIES = {mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192};
for (const [d, px] of Object.entries(DENSITIES)) {
  write(
    `${RES}/mipmap-${d}/ic_launcher.png`,
    await png(masked(svgIcon(px), px, 'square'), px),
  );
  write(
    `${RES}/mipmap-${d}/ic_launcher_round.png`,
    await png(masked(svgIcon(px), px, 'circle'), px),
  );
}

// ---- Store icons and logo files -------------------------------------------
write(
  'assets/brand/app-store-1024.png',
  await png(svgIcon(1024), 1024, {opaque: true}),
);
write(
  'assets/brand/play-store-512.png',
  await png(svgIcon(512), 512, {opaque: true}),
);
write('assets/brand/app-icon.svg', svgIcon(1024) + '\n');
const logoSvg = (fill) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BX} ${BY} ${BW} ${BH}">${PATHS.map(
    (d) => `<path fill="${fill}" d="${d}"/>`,
  ).join('')}</svg>\n`;
write('assets/brand/xtm-logo-white.svg', logoSvg('#ffffff'));
write('assets/brand/xtm-logo-ink.svg', logoSvg(INK));
console.log('Done. Rebuild the app to see the new icon.');
