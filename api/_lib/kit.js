// What a built app may use that a locked sandbox cannot do alone: keep its data, and save a PDF.
// Added to a page on its way out, never stored with it and never shown to a model.
// On Flint the page around the app does the keeping and saving (built-app.js). In the iPhone, Mac and Android
// projects (shells/) the app does. A page downloaded on its own does it itself.
const OPEN = '<script data-flint-kit>';
const SOURCE = String.raw`
(() => {
  const inside = parent !== window;
  const apple = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.flint, android = window.FlintDevice;
  window.keep = data => {
    if (inside) return parent.postMessage({ flint: 'keep', data: JSON.parse(JSON.stringify(data)) }, '*');
    if (apple) return void apple.postMessage({ type: 'keep', json: JSON.stringify(data) });
    if (android) return android.keep(JSON.stringify(data));
    try { localStorage.setItem('kept:' + document.title, JSON.stringify(data)); } catch {}
  };
  window.kept = () => new Promise(done => {
    if (apple) return apple.postMessage({ type: 'kept' }).then(s => done(s ? JSON.parse(s) : null), () => done(null));
    if (android) return done(JSON.parse(android.kept() || 'null'));
    if (!inside) { try { return done(JSON.parse(localStorage.getItem('kept:' + document.title))); } catch { return done(null); } }
    addEventListener('message', e => { if (e.source === parent && e.data && e.data.flint === 'kept') done(e.data.data ?? null); });
    parent.postMessage({ flint: 'kept?' }, '*');
    // Long, on purpose: giving up early starts the app empty, and it would then save that over the real data.
    setTimeout(() => done(null), 30000);
  });

  // savePDF({ title, lines: [text], sections: [{ heading, lines: [text], photos: [{ src, caption }] }] })
  window.savePDF = async doc => {
    const W = 612, H = 792, M = 48, ink = document.createElement('canvas').getContext('2d');
    const pages = [[]], images = [];
    let y = H - M;
    const latin = s => String(s ?? '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/[^\n\x20-\x7e\xa0-\xff]/g, '?');
    const room = need => { if (y - need < M) { pages.push([]); y = H - M; } };
    const text = (value, size, bold) => {
      ink.font = (bold ? 'bold ' : '') + size + 'px Helvetica, Arial, sans-serif';
      const fits = s => ink.measureText(s).width <= W - 2 * M;
      const put = s => {
        room(size * 1.4); y -= size * 1.4;
        pages.at(-1).push('BT /' + (bold ? 'B' : 'F') + ' ' + size + ' Tf ' + M + ' ' + y.toFixed(1) + ' Td (' + s.replace(/[\\()]/g, '\\$&') + ') Tj ET');
      };
      for (const line of latin(value).split('\n')) {
        let row = '';
        for (let word of line.split(' ')) {
          if (row && !fits(row + ' ' + word)) { put(row); row = ''; }
          while (!fits(word)) { let n = word.length; while (n > 1 && !fits(word.slice(0, n))) n--; put(word.slice(0, n)); word = word.slice(n); }
          row = row ? row + ' ' + word : word;
        }
        put(row);
      }
    };
    const photo = async p => {
      const img = new Image(); img.src = p.src;
      try { await img.decode(); } catch { return text('(photo could not be read) ' + (p.caption || ''), 10); }
      const c = document.createElement('canvas'), k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const fit = Math.min((W - 2 * M) / c.width, 270 / c.height), w = c.width * fit, h = c.height * fit;
      room(h + 40); y -= h + 8;
      images.push({ w: c.width, h: c.height, jpeg: atob(c.toDataURL('image/jpeg', .82).split(',')[1]) });
      pages.at(-1).push('q ' + w.toFixed(1) + ' 0 0 ' + h.toFixed(1) + ' ' + M + ' ' + y.toFixed(1) + ' cm /I' + images.length + ' Do Q');
      if (p.caption) text(p.caption, 10);
      y -= 8;
    };
    text(doc.title || document.title || 'Report', 20, true); y -= 4;
    for (const l of doc.lines || []) text(l, 11);
    for (const s of doc.sections || []) {
      y -= 12; room(60);
      if (s.heading) text(s.heading, 14, true);
      for (const l of s.lines || []) text(l, 11);
      for (const p of s.photos || []) await photo(p);
    }
    const objects = [], add = o => objects.push(o), stream = (d, s) => '<<' + d + '/Length ' + s.length + '>>\nstream\n' + s + '\nendstream';
    const font = n => '<</Type/Font/Subtype/Type1/BaseFont/' + n + '/Encoding/WinAnsiEncoding>>';
    add('<</Type/Catalog/Pages 2 0 R>>'); add(''); add(font('Helvetica')); add(font('Helvetica-Bold'));
    const drawn = images.map((i, n) => '/I' + (n + 1) + ' ' + add(stream('/Type/XObject/Subtype/Image/Width ' + i.w + '/Height ' + i.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode', i.jpeg)) + ' 0 R').join(' ');
    const kids = pages.map(p => {
      const body = add(stream('', p.join('\n')));
      return add('<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + W + ' ' + H + ']/Contents ' + body + ' 0 R/Resources<</Font<</F 3 0 R/B 4 0 R>>/XObject<<' + drawn + '>>>>>>') + ' 0 R';
    });
    objects[1] = '<</Type/Pages/Count ' + kids.length + '/Kids[' + kids.join(' ') + ']>>';
    let out = '%PDF-1.4\n'; const at = [];
    objects.forEach((o, n) => { at.push(out.length); out += (n + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    const xref = out.length;
    out += 'xref\n0 ' + (at.length + 1) + '\n0000000000 65535 f \n' + at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('') +
      'trailer\n<</Size ' + (at.length + 1) + '/Root 1 0 R>>\nstartxref\n' + xref + '\n%%EOF';
    const bytes = Uint8Array.from(out, c => c.charCodeAt(0));
    const name = latin(doc.title || 'report').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'report';
    if (inside) return parent.postMessage({ flint: 'pdf', name, bytes }, '*');
    if (apple) return void await apple.postMessage({ type: 'pdf', name, base64: btoa(out) });
    if (android) return android.pdf(name, btoa(out));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })); a.download = name + '.pdf'; a.click();
  };
})();
`;
const KIT = OPEN + SOURCE + '</script>';
// A stranger's words wrote the page and it may hold someone's photos: no network, wherever it runs
// (the preview, /try, a download, the iPhone, Mac and Android projects).
const GUARD = '<meta data-flint-guard http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; form-action \'none\'">';

const withKit = html => {
  // Only a doctype at the very start counts: one written inside a script later must not move the guard there.
  const head = /^\s*<!doctype[^>]*>/i.exec(html);
  const at = head ? head[0].length : 0;
  const kit = /\b(savePDF|keep|kept)\s*\(/.test(html) ? KIT : '';
  return html.slice(0, at) + GUARD + kit + html.slice(at);
};
const withoutKit = html => html.split(KIT).join('').replace(/<script data-flint-kit>[\s\S]*?<\/script>|<meta data-flint-guard[^>]*>/g, '');

module.exports = { withKit, withoutKit };
