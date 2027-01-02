// The Flint side of a built app. The app runs in a locked frame and can ask for three things:
// keep its data, get it back, save a PDF. Anything else it says is ignored.
window.BuiltApp = (() => {
  const LIMIT = 60 * 1024 * 1024;
  const open = new Promise((done, fail) => {
    const r = indexedDB.open('flint-apps', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('data');
    r.onsuccess = () => done(r.result);
    r.onerror = () => fail(r.error);
  });
  open.catch(() => {});
  const store = async (mode, use) => {
    const db = await open;
    return new Promise((done, fail) => {
      const t = db.transaction('data', mode), q = use(t.objectStore('data'));
      t.oncomplete = () => done(q.result);
      t.onerror = t.onabort = () => fail(t.error);
    });
  };

  const read = key => key ? store('readonly', s => s.get(key)).catch(() => null) : null;
  const saved = async ({ share, root }) => await read(share && 'v:' + share) ?? await read(root);

  // When you change an app, your data goes with you to the new version. It happens only in your browser.
  async function carry(from, to) {
    const data = await saved(from);
    if (data != null) await store('readwrite', s => s.put(data, 'v:' + to));
  }

  // Data is kept per version (share) and per app (root). A new version starts from the app's latest data;
  // one that garbles it cannot touch the older version's copy, so Undo gets everything back.
  // The page picks both keys, never the app.
  // onPDF gets a ready download link. Only a real PDF gets one, since a stranger's words wrote the app.
  function connect(frame, { share, root }, onPDF, onError) {
    const hear = async e => {
      if (!frame.isConnected) return removeEventListener('message', hear);
      if (e.source !== frame.contentWindow || !e.data) return;
      const { flint, data, bytes, name } = e.data;
      if (flint === 'kept?') {
        frame.contentWindow?.postMessage({ flint: 'kept', data: await saved({ share, root }) ?? null }, '*');
      } else if (flint === 'keep' && share && root) {
        try {
          if (JSON.stringify(data).length > LIMIT) throw new Error('too big');
          await store('readwrite', s => { s.put(data, 'v:' + share); return s.put(data, root); });
        } catch { onError('This app ran out of room, so the last change was not saved.'); }
      } else if (flint === 'pdf' && bytes instanceof Uint8Array && bytes.length < LIMIT &&
                 String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        a.download = (String(name).replace(/[^a-z0-9-]/gi, '').slice(0, 60) || 'report') + '.pdf';
        a.textContent = 'Save the PDF';
        onPDF(a);
      }
    };
    addEventListener('message', hear);
  }
  return { connect, carry };
})();
