/* ============================================================
   Menzil Cemaati — sesli oda (WebRTC, Firebase ile sinyalleşme)
   app.js'ten SONRA yüklenir. Üye paneline "Sesli oda" kutusu ekler.
   Ses doğrudan tarayıcılar arasında akar (mesh); küçük gruplar içindir.
   ============================================================ */
(function () {
  const ICE = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ].concat(get('mc_turn', [])) // gerekirse localStorage.mc_turn içine TURN sunucusu eklenebilir
  };
  const DEF = 'Genel sesli odaya katıl, üyelerle konuş. Mikrofon izni gerekir.';

  const st = document.createElement('style');
  st.textContent = `
.vlist{list-style:none;display:flex;flex-direction:column;gap:8px;margin-top:16px}
.vlist li{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 14px;border:1px solid var(--line);border-radius:13px;font-size:.9rem;font-weight:300}
.vlist li.me{border-color:var(--accent)}
.vlist b{font-weight:500}
.vlist small{color:var(--muted);font-size:.74rem}`;
  document.head.append(st);

  const box = document.createElement('section');
  box.className = 'glass box';
  box.id = 'voiceBox';
  box.style.marginTop = '18px';
  box.innerHTML = `
    <h3>Sesli oda</h3>
    <p class="hint" id="vSub" style="color:var(--muted);font-size:.86rem;line-height:1.7;font-weight:300">${DEF}</p>
    <div class="zrow">
      <button class="btn green" id="vJoin">Odaya katıl</button>
      <button class="btn" id="vMute" style="display:none">Mikrofonu kapat</button>
      <button class="btn ghost" id="vLeave" style="display:none">Ayrıl</button>
    </div>
    <ul class="vlist" id="vList"></ul>`;
  document.getElementById('panel').append(box);
  const q = s => box.querySelector(s);
  const $join = q('#vJoin'), $mute = q('#vMute'), $leave = q('#vLeave'), $list = q('#vList'), $sub = q('#vSub');

  let joined = false, local = null, myUid = null, myName = '', myJ = 0, off = 0;
  let room = {}, actIds = [], peers = {}, early = {}, seen = new Set();
  let muted = false, busy = false, n = 0, lastTok = null;

  const sv = { '.sv': 'timestamp' };

  /* ---------- Sinyalleşme ---------- */
  const post = (to, k, payload) =>
    dbq('voice/sig/' + to + '/' + myUid, { method: 'POST', body: JSON.stringify({ k, p: payload, d: Date.now() }) });
  // Aynı eşe giden mesajlar sırayla gider (teklif, ardından adaylar)
  const send = (p, id, k, obj) => { p.out = p.out.then(() => post(id, k, JSON.stringify(obj))).catch(() => {}); };

  function closePeer(id) {
    const p = peers[id]; if (!p) return;
    delete peers[id];
    try { p.pc.onconnectionstatechange = null; p.pc.close(); } catch {}
    p.a.srcObject = null; p.a.remove();
  }
  function mkPeer(id) {
    closePeer(id);
    const pc = new RTCPeerConnection(ICE), a = new Audio();
    a.autoplay = true; a.playsInline = true; a.style.display = 'none'; document.body.append(a);
    const p = peers[id] = { pc, a, q: [], t0: Date.now(), pj: null, out: Promise.resolve() };
    local.getTracks().forEach(t => pc.addTrack(t, local));
    pc.onicecandidate = e => { if (e.candidate) send(p, id, 'ice', e.candidate); };
    pc.ontrack = e => { a.srcObject = e.streams[0]; a.play().catch(() => {}); };
    pc.onconnectionstatechange = render;
    return p;
  }
  async function flush(p) {
    while (p.q.length) { try { await p.pc.addIceCandidate(p.q.shift()); } catch {} }
  }
  async function connect(id, j) {
    const p = mkPeer(id); p.pj = j;
    try {
      const o = await p.pc.createOffer();
      send(p, id, 'offer', o);
      await p.pc.setLocalDescription(o);
    } catch { closePeer(id); }
  }
  async function handle(from, m) {
    let obj; try { obj = JSON.parse(m.p); } catch { return; }
    if (m.k === 'offer') {
      const p = mkPeer(from);
      (early[from] || []).forEach(c => p.q.push(c)); delete early[from];
      await p.pc.setRemoteDescription(obj);
      await flush(p);
      const an = await p.pc.createAnswer();
      send(p, from, 'answer', an);
      await p.pc.setLocalDescription(an);
    } else if (m.k === 'answer') {
      const p = peers[from];
      if (p && p.pc.signalingState === 'have-local-offer') { await p.pc.setRemoteDescription(obj); await flush(p); }
    } else if (m.k === 'ice') {
      const p = peers[from];
      if (p && p.pc.remoteDescription) { try { await p.pc.addIceCandidate(obj); } catch {} }
      else if (p) p.q.push(obj);
      else { const l = early[from] = early[from] || []; if (l.length < 50) l.push(obj); }
    }
  }
  async function pollSig() {
    if (busy || !joined) return; busy = true;
    try {
      const all = await dbq('voice/sig/' + myUid);
      if (all) {
        for (const from of Object.keys(all)) {
          for (const id of Object.keys(all[from]).sort()) {
            if (seen.has(id)) continue; seen.add(id);
            const m = all[from][id];
            dbq('voice/sig/' + myUid + '/' + from + '/' + id, { method: 'DELETE' }).catch(() => {});
            if (!joined || Date.now() - (m.d || 0) > 300000) continue;
            try { await handle(from, m); } catch {}
          }
        }
      }
    } catch {}
    busy = false;
  }

  /* ---------- Odadaki kişiler ---------- */
  const initiator = (id, e) => myJ > e.j || (myJ === e.j && myUid > id);
  async function pollRoom() {
    if (!joined) return;
    let r; try { r = (await dbq('voice/room')) || {}; } catch { return; }
    const now = Date.now() + off, act = [];
    for (const id of Object.keys(r)) {
      const e = r[id];
      if (id === myUid || !e || typeof e.t !== 'number' || typeof e.j !== 'number') continue;
      if (now - e.t > 30000) continue; // 30 sn sinyal yoksa odadan düşmüş say
      act.push(id);
    }
    room = r; actIds = act;
    for (const id of act) {
      const e = r[id]; let p = peers[id];
      if (p && p.pj != null && p.pj !== e.j) { closePeer(id); p = null; } // yeniden katılmış
      if (p && p.pj == null) p.pj = e.j;
      const s = p && p.pc.connectionState;
      if (p && (s === 'failed' || s === 'closed' || (s !== 'connected' && Date.now() - p.t0 > 25000))) { closePeer(id); p = null; }
      if (!p && initiator(id, e)) connect(id, e.j);
    }
    Object.keys(peers).forEach(id => { if (!act.includes(id)) closePeer(id); });
    render();
  }
  async function heartbeat() {
    try {
      lastTok = await token();
      await dbq('voice/room/' + myUid, { method: 'PATCH', body: JSON.stringify({ t: sv }) });
    } catch {}
  }

  /* ---------- Katıl / ayrıl ---------- */
  async function join() {
    const u = user();
    if (!u || !u.fb || !u.uid) return toast('Sesli oda için çıkış yapıp tekrar giriş yapman gerekiyor');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast('Mikrofon için sitenin https üzerinden açılması gerekir');
    $join.disabled = true;
    try {
      local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch { $join.disabled = false; return toast('Mikrofon izni verilmedi'); }
    myUid = u.uid; myName = u.name || 'Üye';
    let step = 'oturum';
    try {
      lastTok = await token();
      step = 'gelen kutusu (voice/sig)';
      await dbq('voice/sig/' + myUid, { method: 'DELETE' });
      step = 'oda kaydı (voice/room)';
      let e = await dbq('voice/room/' + myUid, { method: 'PUT', body: JSON.stringify({ n: myName, t: sv, j: sv }) });
      if (!e || typeof e.j !== 'number' || typeof e.t !== 'number') e = await dbq('voice/room/' + myUid);
      myJ = e.j; off = e.t - Date.now();
    } catch (x) {
      local.getTracks().forEach(t => t.stop()); local = null; $join.disabled = false;
      return toast('Sesli odaya girilemedi · ' + step + ' · ' + ((x && x.message) || x) + ' · Kuralları yayınladın mı?');
    }
    joined = true; muted = false; n = 0; seen = new Set(); early = {}; room = {}; actIds = [];
    $join.disabled = false;
    $mute.textContent = 'Mikrofonu kapat';
    render(); pollRoom();
  }
  async function leave() {
    if (!joined) return; joined = false;
    Object.keys(peers).forEach(closePeer);
    if (local) local.getTracks().forEach(t => t.stop());
    local = null; actIds = []; room = {};
    render();
    try { await dbq('voice/room/' + myUid, { method: 'DELETE' }); } catch {}
    try { await dbq('voice/sig/' + myUid, { method: 'DELETE' }); } catch {}
  }
  $join.onclick = join;
  $leave.onclick = leave;
  $mute.onclick = () => {
    if (!local) return;
    muted = !muted;
    local.getAudioTracks().forEach(t => { t.enabled = !muted; });
    $mute.textContent = muted ? 'Mikrofonu aç' : 'Mikrofonu kapat';
    render();
  };
  addEventListener('pagehide', () => {
    if (joined && lastTok) {
      try { fetch(dbBase() + '/voice/room/' + myUid + '.json?auth=' + encodeURIComponent(lastTok), { method: 'DELETE', keepalive: true }); } catch {}
    }
  });

  /* ---------- Görünüm ---------- */
  function add(title, sub, mine) {
    const li = document.createElement('li'); if (mine) li.className = 'me';
    const b = document.createElement('b'), s = document.createElement('small');
    b.textContent = title; s.textContent = sub; li.append(b, s); $list.append(li);
  }
  function render() {
    $join.style.display = joined ? 'none' : '';
    $mute.style.display = $leave.style.display = joined ? '' : 'none';
    $list.innerHTML = '';
    if (!joined) { $sub.textContent = DEF; return; }
    const ids = actIds.slice().sort((a, b) => ((room[a] || {}).n || '').localeCompare((room[b] || {}).n || '', 'tr'));
    $sub.textContent = 'Odadasın · ' + (ids.length + 1) + ' kişi';
    add(myName + ' (sen)', muted ? 'mikrofon kapalı' : 'mikrofon açık', true);
    ids.forEach(id => {
      const p = peers[id];
      add((room[id] || {}).n || 'Üye', p && p.pc.connectionState === 'connected' ? 'bağlı' : 'bağlanıyor…');
    });
    if (!ids.length) {
      const e = document.createElement('div'); e.className = 'empty';
      e.textContent = 'Şu an odada yalnızca sen varsın. Biri katılınca otomatik bağlanır.';
      $list.append(e);
    }
  }

  setInterval(() => {
    if (!joined) return;
    const u = user();
    if (!u || u.uid !== myUid) { leave(); return; } // çıkış yapıldı
    n++;
    pollSig();
    if (n % 3 === 0) pollRoom();
    if (n % 8 === 0) heartbeat();
  }, 1200);

  render();
})();
