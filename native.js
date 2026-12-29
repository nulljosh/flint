// Turns a built app into a download: the page alone, or a project that runs it as a real app.
// The projects are in shells/, checked by building them. Nothing is compiled on the server.
window.NativeApp = (() => {
  const text = new TextEncoder();
  const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
  const crc = b => { let c = ~0; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };

  // A zip with nothing squeezed: the files are small.
  function zip(files) {
    const parts = [], list = []; let at = 0;
    const put = (to, ...b) => b.forEach(x => { to.push(x); if (to === parts) at += x.length; });
    const ints = (...pairs) => { const v = new DataView(new ArrayBuffer(pairs.reduce((n, p) => n + p[0], 0))); let o = 0; for (const [n, x] of pairs) { n === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += n; } return new Uint8Array(v.buffer); };
    for (const [path, body] of Object.entries(files)) {
      const name = text.encode(path), data = typeof body === 'string' ? text.encode(body) : body, start = at;
      // 0x0800 marks the names as UTF-8. 0x5C21 is 1 January 2026.
      const facts = [[2, 20], [2, 0x0800], [2, 0], [2, 0], [2, 0x5C21], [4, crc(data)], [4, data.length], [4, data.length], [2, name.length], [2, 0]];
      put(parts, ints([4, 0x04034b50], ...facts), name, data);
      put(list, ints([4, 0x02014b50], [2, 20], ...facts, [2, 0], [2, 0], [2, 0], [4, 0], [4, start]), name);
    }
    const size = list.reduce((n, b) => n + b.length, 0), count = Object.keys(files).length;
    return new Blob([...parts, ...list, ints([4, 0x06054b50], [2, 0], [2, 0], [2, count], [2, count], [4, size], [4, at], [2, 0])], { type: 'application/zip' });
  }

  // The first letter of the app on Flint yellow. No see-through pixels, or Apple turns it down.
  async function icon(name, size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d', { alpha: false });
    g.fillStyle = '#F2C94C'; g.fillRect(0, 0, size, size);
    g.fillStyle = '#111111'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `700 ${size * .6}px -apple-system, "Segoe UI", Roboto, sans-serif`;
    const letter = [...name][0].toUpperCase(), m = g.measureText(letter);
    g.fillText(letter, size / 2, size / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    return new Uint8Array(await (await new Promise(done => c.toBlob(done, 'image/png'))).arrayBuffer());
  }

  async function pack(kind, html, title) {
    // Letters, numbers, spaces and hyphens only: the name goes into Xcode and Android settings files.
    const plain = s => String(s || '').replace(/[^\p{L}\p{N} -]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 30).trim();
    const own = new DOMParser().parseFromString(html, 'text/html').title;
    const name = plain(own) || plain(title) || 'My App';
    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^\d+/, '') || 'app';
    const file = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'app';
    if (kind === 'web') return { file: new Blob([html], { type: 'text/html' }), name: file + '.html' };

    const res = await fetch('/shells.json');
    if (!res.ok) throw new Error('The project did not download. Try again.');
    const folder = file + '-' + kind + '/', files = {};
    for (const [path, body] of Object.entries(await res.json())) {
      if (!path.startsWith(kind + '/')) continue;
      files[folder + path.slice(kind.length + 1)] = path.endsWith('/app.html') ? html : body.replaceAll('__NAME__', name).replaceAll('__SLUG__', slug);
    }
    if (kind === 'apple') {
      for (const size of [16, 32, 64, 128, 256, 512, 1024]) files[`${folder}App/Assets.xcassets/AppIcon.appiconset/icon-${size}.png`] = await icon(name, size);
    } else files[folder + 'app/src/main/res/drawable/icon.png'] = await icon(name, 512);
    return { file: zip(files), name: file + '-' + kind + '.zip' };
  }
  return { pack };
})();
