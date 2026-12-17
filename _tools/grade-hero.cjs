// Rebuild with Node.js and sharp. Run from the site root:
// node _tools/grade-hero.cjs /path/to/library_hero_2x.jpg [destination.webp]
// Source: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/251570/library_hero_2x.jpg
const sharp = require('sharp');
const [, , source, output = 'assets/risen-blood-night.webp'] = process.argv;
if (!source) throw new Error('Укажите путь к library_hero_2x.jpg из Steam.');

function curve(stops) {
  return Array.from({ length: 256 }, (_, value) => {
    const next = stops.findIndex(([x]) => x >= value);
    if (!next) return stops[0].slice(1);
    const a = stops[next-1], b = stops[next];
    return [1,2,3].map(i => a[i] + (b[i]-a[i]) * (value-a[0]) / (b[0]-a[0]));
  });
}

// Map source luminance to the red exterior and the golden light from the cabin.
const forest = curve([
  [0, 6, 5, 6], [25, 18, 8, 8], [50, 36, 12, 10], [90, 60, 16, 13],
  [144, 94, 15, 14], [196, 153, 15, 16], [225, 202, 25, 23], [255, 247, 58, 46]
]);
const cabin = curve([
  [0, 6, 5, 6], [25, 26, 12, 9], [55, 57, 25, 16], [90, 102, 43, 19],
  [140, 174, 76, 26], [185, 223, 113, 39], [223, 255, 178, 84], [255, 255, 232, 162]
]);
function smooth(v) {
  v = Math.min(1, Math.max(0, v));
  return v*v*(3-2*v);
}

async function grade() {
  const img = sharp(source);
  const { width, height } = await img.metadata();
  if (width !== 3840 || height !== 1240) throw new Error('Ожидается панорама Steam 3840 × 1240.');
  const { data, info } = await img.resize(2172, 724, { fit: 'cover' })
    .removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  const soft = await sharp(data,{raw:info}).greyscale().blur(6).raw().toBuffer();
  for (let y = 0; y < info.height; y++) {
    const v = (y + 0.5) / info.height;
    for (let x = 0; x < info.width; x++) {
      const u = (x + 0.5) / info.width, i = (y * info.width + x) * 3;
      const r = data[i], g = data[i+1], b = data[i+2];
      const lum = .25*r + .65*g + .10*b;
      const detail = Math.max(-12, Math.min(25, (lum-soft[i/3])*.29));
      const light = Math.max(0, Math.min(255, Math.round(lum + detail)));
      // Use the original cool/warm separation to keep the fog behind the trees red.
      const cool = smooth((g-r-3)/26);
      const glow = Math.exp(-(((u-.48)/.18)**2 + ((v-.73)/.55)**2));
      const amber = (1-.99*cool)*Math.min(1,.18 + 1.15*glow*smooth((v-.22)/.37) + .24*smooth((r-b-2)/22));
      const rim = Math.max(0, detail) * (1-smooth((lum-45)/105));
      const edge = (.34 + .66*smooth(Math.min(u,1-u)/.25)) *
                   (.41 + .59*smooth(v/.3)) * (1-.65*smooth((v-.88)/.12));
      for (let k=0; k<3; k++) {
        const tone = forest[light][k]*(1-amber) + cabin[light][k]*amber + rim*[1.45,.52,.33][k];
        data[i+k] = Math.round((1-edge)*[8,8,9][k] + tone*edge);
      }
    }
  }
  await sharp(data,{raw:info}).sharpen({sigma:1, m1:.25, m2:1.05}).webp({quality:94,effort:6,smartSubsample:true}).toFile(output);
}
grade().catch(err => { console.error(err); process.exitCode = 1; });
