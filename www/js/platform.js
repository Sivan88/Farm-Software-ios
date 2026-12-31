/* What depends on where the app runs: iPhone Home Screen, App Store build, or the try-it page. */
(function (F) {
  'use strict';
  const cap = () => globalThis.Capacitor;
  const P = F.platform = {
    demo: !!globalThis.FARM_DEMO,
    get native() { return !!(cap() && cap().isNativePlatform && cap().isNativePlatform()); },
    get installed() {
      return P.native || navigator.standalone === true ||
        !!(globalThis.matchMedia && matchMedia('(display-mode: standalone)').matches);
    }
  };
  const call = (plugin, method, args) => cap().nativePromise(plugin, method, args || {});

  /* Returns 'saved' or 'cancelled'; throws when it could not hand the file over. */
  P.saveFile = async (name, text, mime) => {
    if (P.native) {
      const f = await call('Filesystem', 'writeFile', { path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
      try { await call('Share', 'share', { title: name, files: [f.uri] }); return 'saved'; }
      catch (e) { if (/cancel/i.test(e && e.message || '')) return 'cancelled'; throw e; }
    }
    if (P.demo) {
      const d = globalThis.claude && await claude.use('downloads');
      if (!d) throw new Error('Files can be saved in the installed app, not on this page.');
      try { await d.save({ filename: name, data: text }); return 'saved'; }
      catch (e) { if (e && e.code === 'declined') return 'cancelled'; throw new Error('Files can be saved in the installed app, not on this page.'); }
    }
    const file = new File([text], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return 'saved'; }
      catch (e) { if (e.name === 'AbortError') return 'cancelled'; if (e.name !== 'NotAllowedError') throw e; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return 'saved';
  };

  /* Sends text to WhatsApp, Messages and so on through the phone's Share sheet, or copies it. */
  P.shareText = async text => {
    try {
      if (P.native) { await call('Share', 'share', { text }); return 'shared'; }
      if (!P.demo && navigator.share) { await navigator.share({ text }); return 'shared'; }
    } catch (e) { if (e.name === 'AbortError' || /cancel/i.test(e.message || '')) return 'cancelled'; }
    try { await navigator.clipboard.writeText(text); return 'copied'; } catch { return 'failed'; }
  };

  /* Alerts at a set time only exist in the App Store build. A web app cannot set them by itself. */
  const noteId = id => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) || 1; };
  P.syncAlerts = async tasks => {
    if (!P.native) return;
    try {
      const old = await call('LocalNotifications', 'getPending');
      if (old.notifications && old.notifications.length)
        await call('LocalNotifications', 'cancel', { notifications: old.notifications.map(n => ({ id: n.id })) });
      const next = tasks.filter(t => !t.doneOn && t.time)
        .map(t => ({ t, at: new Date(`${t.due}T${t.time}:00`) })).filter(x => x.at > new Date())
        .sort((a, b) => a.at - b.at).slice(0, 60); /* iPhone keeps at most 64 waiting alerts */
      if (next.length) await call('LocalNotifications', 'schedule', {
        notifications: next.map(({ t, at }) => ({ id: noteId(t.id), title: t.title, body: t.note || 'Farm work is due', schedule: { at } /* must stay a Date: the iPhone side reads it as one */ }))
      });
    } catch (e) { console.warn('Alerts were not set', e); }
  };
  P.keepStorage = async () => { try { return !!(navigator.storage && navigator.storage.persist && await navigator.storage.persist()); } catch { return false; } };
})(globalThis.Farm = globalThis.Farm || {});
