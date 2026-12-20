/* voice.js — Menzil Cemaati sesli oda (WebRTC + Firebase Realtime Database REST)
   Klasik <script src="voice.js"></script> ile yüklenir, window.MCVoice oluşturur.
   Veritabanı yolları (kurallarınla uyumlu):
     voice/room/$uid                {n, t, j}
     voice/sig/$to/$from/$id        {k, p, d}    k: "o" offer, "a" answer
*/
(function () {
  const ICE = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
    // Bağlanamayan kullanıcılar olursa buraya TURN ekle:
    // , { urls: 'turn:SUNUCU:3478', username: 'KULLANICI', credential: 'SIFRE' }
  ];
  const STALE_MS = 45000;      // t değeri bu kadar süre değişmezse kişi odadan düşmüş sayılır
  const HEARTBEAT_MS = 15000;
  const ROOM_POLL_MS = 3000;
  const INBOX_POLL_MS = 1000;
  const CONNECT_TIMEOUT_MS = 25000;

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function create(opt) {
    const {
      base,            // () => 'https://....firebasedatabase.app'
      getToken,        // async () => idToken
      getUid,          // () => uid
      getName,         // () => görünen ad
      container = document.body,
      onStatus = () => {},
      onPeers = () => {}
    } = opt;
    const RP = String(opt.roomPath || 'voice/room').replace(/\/$/, '');

    let me = null, local = null, joined = false, joining = false, session = 0, listenOnly = false;
    let lastTok = '', hb = null, lastErrMsg = '', lastErrAt = 0;
    const peers = new Map();      // uid -> {uid,name,j,pc,audio,created}
    const roomNow = new Map();    // uid -> {n,t,j}  (canlı olanlar)
    const seen = new Map();       // uid -> {t,j,at}
    const retryAt = new Map();    // uid -> zaman
    const processed = new Set();

    /* ---------- REST ---------- */
    async function api(path, method, body) {
      const t = await getToken(); lastTok = t;
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 10000);
      try {
        const r = await fetch(base().replace(/\/$/, '') + '/' + path + '.json?auth=' + encodeURIComponent(t), {
          method: method || 'GET',
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: ctl.signal
        });
        if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
        return await r.json();
      } finally { clearTimeout(to); }
    }
    function explain(e) {
      if (e && (e.status === 401 || e.status === 403))
        return 'İzin reddedildi (HTTP ' + e.status + '). Kurallar yayınlı mı, banlı değil misin, tekrar giriş yapmayı dene.';
      if (e && e.name === 'AbortError') return 'Sunucu yanıt vermedi';
      return String((e && e.message) || e);
    }
    function fail(where, e) {
      console.error('[voice]', where, e);
      const msg = where + ': ' + explain(e), now = Date.now();
      if (msg !== lastErrMsg || now - lastErrAt > 15000) { onStatus(msg); lastErrMsg = msg; lastErrAt = now; }
    }

    /* ---------- yardımcılar ---------- */
    const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    // Sonradan katılan, öncekileri arar (aynı anda offer çakışması olmaz)
    const shouldInitiate = (uid, j) => me.j !== j ? me.j > j : me.uid > uid;

    function emit() {
      const list = [];
      if (me) list.push({ uid: me.uid, name: me.name, state: 'bağlı', me: true });
      roomNow.forEach((v, uid) => {
        const p = peers.get(uid);
        list.push({ uid, name: (p && p.name) || v.n || 'Üye', state: p ? p.pc.connectionState : 'bekleniyor', me: false });
      });
      onPeers(list);
    }

    function waitIce(pc, ms) {
      return new Promise(res => {
        if (pc.iceGatheringState === 'complete') return res();
        let t;
        const done = () => { pc.removeEventListener('icegatheringstatechange', chk); clearTimeout(t); res(); };
        const chk = () => { if (pc.iceGatheringState === 'complete') done(); };
        pc.addEventListener('icegatheringstatechange', chk);
        t = setTimeout(done, ms || 3500);
      });
    }

    const send = (to, k, d) => api('voice/sig/' + to + '/' + me.uid + '/' + newId(), 'PUT',
      { k, p: JSON.stringify({ type: d.type, sdp: d.sdp }), d: Date.now() });

    /* ---------- bağlantılar ---------- */
    function makePeer(uid, name, j) {
      closePeer(uid);
      const pc = new RTCPeerConnection({ iceServers: ICE });
      const audio = document.createElement('audio');
      audio.autoplay = true; audio.playsInline = true; audio.dataset.uid = uid;
      container.appendChild(audio);
      const p = { uid, name: name || 'Üye', j, pc, audio, created: Date.now() };
      local.getTracks().forEach(t => pc.addTrack(t, local));
      pc.ontrack = e => { audio.srcObject = e.streams[0]; audio.play().catch(() => {}); };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' && peers.get(uid) === p) {
          onStatus(p.name + ' ile bağlantı kurulamadı (TURN gerekebilir)');
          closePeer(uid); retryAt.set(uid, Date.now() + 5000);
        }
        emit();
      };
      peers.set(uid, p);
      return p;
    }
    function closePeer(uid) {
      const p = peers.get(uid); if (!p) return;
      peers.delete(uid);
      try { p.pc.close(); } catch {}
      p.audio.srcObject = null; p.audio.remove();
    }
    async function call(uid, v) {
      const p = makePeer(uid, v.n, v.j);
      if (!local.getTracks().length) p.pc.addTransceiver('audio', { direction: 'recvonly' });
      try {
        const offer = await p.pc.createOffer({ offerToReceiveAudio: true });
        await p.pc.setLocalDescription(offer);
        await waitIce(p.pc);
        if (peers.get(uid) !== p) return;
        await send(uid, 'o', p.pc.localDescription);
      } catch (e) {
        if (peers.get(uid) === p) closePeer(uid);
        retryAt.set(uid, Date.now() + 5000);
        if (joined) fail('Arama başlatılamadı', e);
      }
    }
    async function handle(from, m) {
      let data; try { data = JSON.parse(m.p); } catch { return; }
      if (m.k === 'o') {
        const info = roomNow.get(from) || {};
        const p = makePeer(from, info.n, info.j);
        await p.pc.setRemoteDescription(data);
        const ans = await p.pc.createAnswer();
        await p.pc.setLocalDescription(ans);
        await waitIce(p.pc);
        if (peers.get(from) !== p) return;
        await send(from, 'a', p.pc.localDescription);
      } else if (m.k === 'a') {
        const p = peers.get(from);
        if (!p || p.pc.signalingState !== 'have-local-offer') return;
        await p.pc.setRemoteDescription(data);
      }
    }

    /* ---------- döngüler ---------- */
    async function pollInbox() {
      const box = await api('voice/sig/' + me.uid) || {};
      const msgs = [];
      for (const [from, ids] of Object.entries(box)) {
        for (const [id, m] of Object.entries(ids || {})) {
          const key = from + '/' + id;
          if (!m || processed.has(key)) continue;
          msgs.push({ from, id, key, m });
        }
      }
      msgs.sort((a, b) => (a.m.d || 0) - (b.m.d || 0));
      for (const x of msgs) {
        processed.add(x.key);
        api('voice/sig/' + me.uid + '/' + x.from + '/' + x.id, 'DELETE').catch(() => {});
        try { await handle(x.from, x.m); } catch (e) { console.warn('[voice] sinyal', e); }
      }
      if (processed.size > 500) processed.clear();
    }

    async function pollRoom() {
      const room = await api(RP) || {}, now = Date.now();
      roomNow.clear();
      for (const [uid, v] of Object.entries(room)) {
        if (uid === me.uid || !v || typeof v !== 'object' || typeof v.t !== 'number') continue;
        const s = seen.get(uid);
        if (!s || s.t !== v.t || s.j !== v.j) {
          if (!s && Math.abs(now - v.t) > 5 * 60 * 1000) continue;   // eski hayalet kayıt
          seen.set(uid, { t: v.t, j: v.j, at: now });
          roomNow.set(uid, v);
        } else if (now - s.at < STALE_MS) roomNow.set(uid, v);
      }
      // ayrılanları ve takılı kalanları kapat
      for (const [uid, p] of [...peers]) {
        const v = roomNow.get(uid);
        if (!v) { closePeer(uid); continue; }
        if (p.j === undefined) p.j = v.j;
        if (p.j !== v.j) { closePeer(uid); continue; }
        if (p.name === 'Üye' && v.n) p.name = v.n;
        if (p.pc.connectionState !== 'connected' && now - p.created > CONNECT_TIMEOUT_MS) {
          closePeer(uid); retryAt.set(uid, now + 3000);
        }
      }
      // yeni gelenler: ben sonra katıldıysam ben ararım
      for (const [uid, v] of roomNow) {
        if (peers.has(uid) || (retryAt.get(uid) || 0) > now) continue;
        if (shouldInitiate(uid, v.j)) call(uid, v);
      }
      emit();
    }

    function loop(fn, ms, sid, label) {
      (async () => {
        while (joined && sid === session) {
          try { await fn(); } catch (e) { if (sid === session) fail(label, e); }
          await sleep(ms);
        }
      })();
    }

    /* ---------- dışa açık ---------- */
    async function join() {
      if (joined || joining) return;
      const uid = getUid();
      if (!uid) { onStatus('Önce giriş yapmalısın'); return; }
      joining = true;
      try {
        onStatus('Mikrofon izni isteniyor…');
        local = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false
        });
      } catch {
        // Mikrofon yok / izin yok: boş akışla, yalnızca dinleme modunda katıl
        local = new MediaStream();
        listenOnly = true;
      }
      me = { uid, name: String(getName() || 'Üye').slice(0, 80) || 'Üye', j: Date.now() };
      joined = true; const sid = ++session;
      try {
        await api('voice/sig/' + uid, 'DELETE');                                  // eski sinyalleri sil
        await api(RP + '/' + uid, 'PUT', { n: me.name, t: Date.now(), j: me.j });
      } catch (e) {
        fail('Sesli odaya girilemedi', e); joining = false; await leave(); return;
      }
      joining = false;
      hb = setInterval(() => api(RP + '/' + uid, 'PATCH', { t: Date.now() }).catch(() => {}), HEARTBEAT_MS);
      loop(pollInbox, INBOX_POLL_MS, sid, 'Gelen kutusu (voice/sig)');
      loop(pollRoom, ROOM_POLL_MS, sid, 'Oda listesi (voice/room)');
      onStatus(listenOnly ? 'Mikrofon bulunamadı veya izin verilmedi: sesli odaya yalnızca dinleyici olarak katıldın' : 'Sesli odaya katıldın');
      emit();
    }

    async function leave() {
      const uid = me && me.uid;
      joined = false; session++;
      clearInterval(hb); hb = null;
      [...peers.keys()].forEach(closePeer);
      roomNow.clear(); seen.clear(); retryAt.clear(); processed.clear();
      if (local) { local.getTracks().forEach(t => t.stop()); local = null; }
      if (uid) {
        await api(RP + '/' + uid, 'DELETE').catch(() => {});
        await api('voice/sig/' + uid, 'DELETE').catch(() => {});
      }
      me = null; listenOnly = false; emit();
    }

    // Sekme kapanırken odadan çık (REST'te onDisconnect yok)
    addEventListener('pagehide', () => {
      if (!joined || !me || !lastTok) return;
      try {
        fetch(base().replace(/\/$/, '') + '/' + RP + '/' + me.uid + '.json?auth=' + encodeURIComponent(lastTok),
          { method: 'DELETE', keepalive: true });
      } catch {}
    });

    const setMuted = m => { if (local) local.getAudioTracks().forEach(t => { t.enabled = !m; }); };
    return { join, leave, setMuted, isJoined: () => joined, isListenOnly: () => listenOnly };
  }

  window.MCVoice = { create };
})();
