// One-off: render every hairstyle as SVG + PNG under samples/hairstyles/
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const bd = require('../birddraw.js');

const styles = ['fan', 'plume', 'punk', '1feather', '2feather', 'nape', 'dreads'];
const out = path.join(__dirname, '..', 'samples', 'hairstyles');
fs.mkdirSync(out, {recursive: true});

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf){
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data){
  let len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  let td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  let crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function toPng(ink, w, h){
  let raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++){
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++){
      let t = 1 - Math.min(1, ink[y * w + x]);
      let o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = Math.round(255 * t);
      raw[o + 1] = Math.round(250 * t);
      raw[o + 2] = Math.round(240 * t);
    }
  }
  let ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

function flavoured(style){
  let a = bd.default_params();
  a.hair = 1;
  a.hairstyle = style;
  a.hair_len = style == 'nape' ? 1.0 : style == 'dreads' ? 1.5 : 0.9;
  a.body_length = 180;
  a.body_plump = 0.62;
  a.posture = 0.55;
  a.head_ratio = 0.7;
  a.neck = 0.28;
  a.beak_len = 0.7;
  a.beak_depth = 0.7;
  a.beak_a = -0.4;
  a.eye_ratio = 0.2;
  a.facing = 0;
  a.head_shape = 'round';
  a.tail_shape = 'rounded';
  a.wing_style = 'plain';
  a.body_pattern = 'none';
  a.plumage_detail = 0.7;
  a.feather_point = 1;
  a.barb_density = 0.2;
  a.n_primaries = 8;
  a.n_secondaries = 6;
  a.n_tertials = 3;
  a.n_gcov = 7;
  a.n_mcov = 5;
  a.n_rect = 5;
  a.kipp = 0.28;
  a.wing_ratio = 0.72;
  a.tail_ratio = 0.55;
  a.tarsus_ratio = 0.16;
  a.perch_ratio = 0.08;
  a.belly = 0.5;
  if (style == '2feather'){ a.face_disc = 1; a.eye_ratio = 0.24; }
  if (style == 'punk'){ a.head_shape = 'blocky'; a.beak_len = 0.9; }
  if (style == 'nape'){ a.head_shape = 'sleek'; a.neck = 0.35; a.beak_len = 1.1; a.beak_depth = 0.35; }
  if (style == '1feather' || style == 'dreads') a.head_shape = 'domed';
  if (style == 'plume' || style == 'fan'){ a.head_shape = 'peaked'; a.hair_len = 0.95; }
  return a;
}

let cells = [], paths = [], labels = [];
for (let i = 0; i < styles.length; i++){
  let style = styles[i];
  bd.seed_name('hair-demo');
  let arg = flavoured(style);
  let drawing = bd.cleanup(bd.reframe(bd.bird(arg), 20, style + '.'));
  fs.writeFileSync(path.join(out, style + '.svg'), bd.draw_svg(drawing));
  let scale = 1.5;
  let r = bd.raster(drawing, bd.FRAME_W, bd.FRAME_H, scale);
  fs.writeFileSync(path.join(out, style + '.png'), toPng(r.ink, r.w, r.h));
  console.log(style.padEnd(8), drawing.length, 'lines');
  cells.push(`<figure><img src="${style}.png"><figcaption><b>${style}</b></figcaption></figure>`);
  let ox = (i % 3) * bd.FRAME_W, oy = Math.floor(i / 3) * bd.FRAME_H;
  paths.push(`<g transform="translate(${ox},${oy})"><path d="${drawing.map(l => 'M' + l.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')).join('')}"/></g>`);
  labels.push(`<text x="${ox + 8}" y="${oy + 18}" font-size="14" font-family="sans-serif">${style}</text>`);
}

let SW = 3 * bd.FRAME_W, SH = 2 * bd.FRAME_H;
fs.writeFileSync(path.join(out, 'sheet.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}">` +
  `<rect width="${SW}" height="${SH}" fill="white"/>` +
  `<g fill="none" stroke="black" stroke-width="0.6" stroke-linecap="round" stroke-linejoin="round">${paths.join('')}</g>` +
  `<g fill="#333">${labels.join('')}</g></svg>`);

fs.writeFileSync(path.join(out, 'index.html'), `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>hairstyles</title>
<style>
body{font-family:sans-serif;background:#eee;margin:20px}
main{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
figure{margin:0;background:#fff;padding:8px}
img{width:100%;display:block}
figcaption{text-align:center;margin-top:6px}
</style></head><body>
<h1>Hairstyles</h1>
<main>${cells.join('\n')}</main>
</body></html>
`);

// contact-sheet PNG (3x2)
{
  let scale = 1;
  let tiles = styles.map(style => {
    bd.seed_name('hair-demo');
    let drawing = bd.cleanup(bd.reframe(bd.bird(flavoured(style)), 20, style + '.'));
    return bd.raster(drawing, bd.FRAME_W, bd.FRAME_H, scale);
  });
  let tw = tiles[0].w, th = tiles[0].h, cols = 3, rows = 2;
  let ink = new Float32Array(tw * cols * th * rows);
  for (let k = 0; k < tiles.length; k++){
    let ox = (k % cols) * tw, oy = Math.floor(k / cols) * th;
    let src = tiles[k].ink;
    for (let y = 0; y < th; y++)
      for (let x = 0; x < tw; x++)
        ink[(oy + y) * tw * cols + ox + x] = src[y * tw + x];
  }
  fs.writeFileSync(path.join(out, 'sheet.png'), toPng(ink, tw * cols, th * rows));
}
console.log('wrote', out);
