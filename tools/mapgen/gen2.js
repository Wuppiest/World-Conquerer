const { chromium } = require('playwright');
const topojson = require('topojson-client');
const fs = require('fs');
const W = 1200, H = 464, TOP = 83.4, DEG = 0.3, SS = 4;
const countries = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-50m.json'));
const fc = topojson.feature(countries, countries.objects.countries);
const feats = fc.features.filter(f => f.geometry);
const names = feats.map(f => f.properties.name);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const ids = await page.evaluate(({ geoms, W, H, TOP, DEG, SS }) => {
    function proj(lon, lat, s) { return [((lon + 180) / DEG) * s, ((TOP - lat) / DEG) * s]; }
    const c = document.createElement('canvas'); c.width = W * SS; c.height = H * SS;
    const ctx = c.getContext('2d');
    geoms.forEach((geom, k) => {
      const id = k + 1; ctx.fillStyle = `rgb(${id},${id},${id})`;
      const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
      for (const poly of polys) for (const off of [-360, 0, 360]) {
        ctx.beginPath();
        for (const ring of poly) {
          let prev = null, shift = 0;
          ring.forEach((p, i) => {
            if (prev !== null) { const dl = p[0] - prev; if (dl > 180) shift -= 360; else if (dl < -180) shift += 360; }
            prev = p[0];
            const [x, y] = proj(p[0] + shift + off, p[1], SS); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          });
          ctx.closePath();
        }
        ctx.fill('evenodd');
      }
    });
    const d = ctx.getImageData(0, 0, W * SS, H * SS).data;
    const out = new Array(W * H).fill(0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const cnt = {};
      for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
        const o = (((y * SS + j) * W * SS) + x * SS + i) * 4;
        if (d[o + 3] === 255 && d[o] === d[o+1] && d[o] === d[o+2]) cnt[d[o]] = (cnt[d[o]] || 0) + 1;
      }
      let best = 0, bc = 0; for (const k in cnt) if (cnt[k] > bc) { bc = cnt[k]; best = +k; }
      out[y * W + x] = best;
    }
    return out;
  }, { geoms: feats.map(f => f.geometry), W, H, TOP, DEG, SS });
  await browser.close();
  const out = []; const push = n => { while (n >= 128) { out.push((n & 127) | 128); n >>= 7; } out.push(n); };
  let cur = ids[0], run = 0;
  for (const v of ids) { if (v === cur) run++; else { out.push(cur); push(run); cur = v; run = 1; } }
  out.push(cur); push(run);
  const b64 = Buffer.from(out).toString('base64');
  console.log('features', feats.length, 'regions b64', b64.length);
  fs.appendFileSync('mapdata.js', `const MAP_REGIONS="${b64}";\nconst MAP_REGION_NAMES=${JSON.stringify(names)};\n`);
})();
