/* extras.js — temalar, konuşma halkası, İlahiler Playlist (ilahi1-5.mp4), mikrofon kapalı rozeti ve yeni ses efektleri */
(function () {
  // ---- TEMALAR (RGB kaldırıldı) ----
  const T = {
    'Klasik': [0], 'Aydınlık': [1],
    'Gece Mavisi': [0,'#0a1020','#152038','#131d33','#6ea8fe','#c4dcff','#3fb7a0'],
    'Bordo': [0,'#170a0d','#2c141a','#251116','#e08a7a','#f6c9bf','#6fae72'],
    'Mor Gece': [0,'#100c1b','#211936','#1c152e','#b497ff','#ddd0ff','#56b89a'],
    'Zümrüt': [0,'#04140f','#0b2a20','#092319','#4fd6a0','#b9f3da','#35c27f'],
    'Okyanus': [0,'#04141a','#0a2a34','#08222b','#3cc8d8','#b5eef5','#3fc39a'],
    'Kehribar': [0,'#15100a','#2a2013','#231b10','#f0a93b','#ffdca0','#8aad5a'],
    'Tam Siyah': [0,'#000000','#0e0e0e','#0c0c0c','#e8e8e8','#ffffff','#3ecf7a'],
    'Gül': [1,'#fbf0f1','#ffffff','#fffafb','#b44d68','#8a2f48','#2f7d5f'],
    'Gökyüzü': [1,'#eef4fb','#ffffff','#fafcff','#2a67b0','#17467f','#1f7f66'],
    'Lavanta': [1,'#f3f0fa','#ffffff','#fcfbff','#6b4fb3','#48308a','#2a7d66'],
    'Fıstık Yeşili': [1,'#f1f5e8','#ffffff','#fcfdf8','#5a7a1f','#3d560f','#2e7d4f']
  };
  const names = Object.keys(T), id = n => 't' + names.indexOf(n);
  let css = '';
  names.forEach(n => {
    const [, bg, sf, so, a, as, g] = T[n];
    if (bg) css += `body[data-th=${id(n)}]{--bg:${bg};--surface:${sf}d0;--surface-2:${sf}b8;--solid:${so};--accent:${a};--accent-soft:${as};--green:${g};--line:${a}29;--line-2:${a}59;--out:linear-gradient(135deg,${g}cc,${g}77)}`;
  });

  css += `
.av{position:relative}
.av.speaking{box-shadow:0 0 0 3px #23c55e,0 0 12px #23c55e!important}
.av.is-muted::after{
  content:'🔇';
  position:absolute;right:-3px;bottom:-3px;
  width:18px;height:18px;border-radius:50%;
  background:#e5484d;color:#fff;font-size:9px;
  display:grid;place-items:center;
  border:2px solid var(--solid,#111);
  box-shadow:0 2px 6px rgba(0,0,0,.35);
  pointer-events:none;
}
.mic-off-badge{
  display:inline-grid;place-items:center;
  width:18px;height:18px;border-radius:50%;
  background:#e5484d;color:#fff;font-size:10px;line-height:1;
  margin-left:5px;vertical-align:middle;
  box-shadow:0 0 0 2px var(--solid,#111);
  flex:none;
}
#thSel{background:var(--solid);color:var(--text);border:1px solid var(--line-2);border-radius:10px;padding:6px;max-width:130px}

/* ---- İLAHİLER PLAYLİST ---- */
.ilahi-card{margin-top:18px;padding:24px 26px}
.ilahi-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;flex-wrap:wrap}
.ilahi-head h3{font-family:'Amiri',serif;font-size:1.55rem;margin:0}
.ilahi-head small{color:var(--muted);font-size:.78rem}
.ilahi-now{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid var(--line);margin-bottom:14px}
body.light .ilahi-now{background:rgba(24,35,30,.04)}
.ilahi-disc{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,var(--accent),var(--green));color:#121007;font-size:1.2rem;flex:none;box-shadow:0 4px 16px rgba(0,0,0,.2)}
.ilahi-disc.spin{animation:ilSpin 6s linear infinite}
@keyframes ilSpin{to{transform:rotate(360deg)}}
.ilahi-meta{flex:1;min-width:0}
.ilahi-meta b{display:block;font-weight:600;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ilahi-meta span{display:block;color:var(--muted);font-size:.76rem;margin-top:2px}
.ilahi-seek-wrap{display:flex;align-items:center;gap:10px;margin-bottom:14px;font-size:.74rem;color:var(--muted);font-variant-numeric:tabular-nums}
.ilahi-seek-wrap input[type=range],.ilahi-vol input[type=range]{flex:1;accent-color:var(--accent);cursor:pointer;height:5px}
.ilahi-controls{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:16px}
.ilahi-btns{display:flex;align-items:center;gap:8px}
.ilahi-btns .icon-btn{width:40px;height:40px;font-size:1rem}
.ilahi-btns .play-btn{width:46px;height:46px;border-radius:50%;border:0;background:linear-gradient(135deg,var(--accent),#b9853a);color:#1b1407;font-size:1.15rem;display:grid;place-items:center;box-shadow:0 6px 20px rgba(0,0,0,.22);transition:transform .2s}
.ilahi-btns .play-btn:hover{transform:scale(1.06)}
.ilahi-vol{display:flex;align-items:center;gap:8px;min-width:150px;flex:1;max-width:220px}
.ilahi-list{list-style:none;display:flex;flex-direction:column;gap:6px;max-height:240px;overflow:auto;padding-right:2px}
.ilahi-list li{display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:12px;border:1px solid var(--line);cursor:pointer;transition:.2s;font-size:.88rem}
.ilahi-list li:hover{background:rgba(217,174,99,.07);border-color:var(--line-2)}
.ilahi-list li.active{background:rgba(217,174,99,.14);border-color:var(--accent);color:var(--text)}
.ilahi-list li .num{width:22px;color:var(--muted);font-size:.76rem;text-align:center;flex:none}
.ilahi-list li.active .num{color:var(--accent);font-weight:700}
.ilahi-list li .title{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ilahi-list li .dur{color:var(--muted);font-size:.74rem;flex:none}
.ilahi-err{font-size:.76rem;color:#e59b7e;margin-top:6px;min-height:1em}
@media(max-width:560px){.ilahi-controls{justify-content:center}.ilahi-vol{max-width:100%;width:100%}}
`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);

  // ---- TEMA SEÇİCİ ----
  const read = () => { try { return localStorage.getItem('mcTheme'); } catch { return null; } };
  const btn = document.getElementById('themeBtn');
  let cur = read() || (document.body.classList.contains('light') ? 'Aydınlık' : 'Klasik');
  if (!T[cur]) cur = 'Klasik';
  const sel = document.createElement('select'); sel.id = 'thSel'; sel.title = 'Tema seç'; sel.setAttribute('aria-label', 'Tema seç');
  names.forEach(n => sel.add(new Option(n, n)));
  if (btn) btn.replaceWith(sel);

  function apply() {
    if (!T[cur]) cur = 'Klasik';
    sel.value = cur;
    document.body.classList.toggle('light', !!T[cur][0]);
    document.body.dataset.th = id(cur);
  }
  sel.onchange = () => { cur = sel.value; try { localStorage.setItem('mcTheme', cur); } catch {} apply(); };
  apply();

  // ---- YENİ BİLDİRİM VE MİKROFON SES EFEKTLERİ ----
  let actx = null;
  function getCtx() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) actx = new AC();
    }
    if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
    return actx;
  }

  function tone(freq, endFreq, dur, type = 'sine', vol = 0.09, delay = 0) {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      o.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g); g.connect(c.destination);
    o.start(now); o.stop(now + dur + 0.02);
  }

  window.playSfx = {
    micOff: () => {
      tone(520, 420, 0.09, 'triangle', 0.09, 0);
      tone(370, 260, 0.13, 'sine', 0.09, 0.08);
    },
    micOn: () => {
      tone(340, 460, 0.09, 'triangle', 0.09, 0);
      tone(520, 680, 0.13, 'sine', 0.09, 0.08);
    },
    notify: () => {
      tone(587.33, 587.33, 0.11, 'sine', 0.075, 0);
      tone(880, 880, 0.18, 'sine', 0.07, 0.09);
    },
    join: () => {
      tone(440, 554.37, 0.1, 'sine', 0.08, 0);
      tone(659.25, 880, 0.16, 'sine', 0.07, 0.08);
    },
    leave: () => {
      tone(493.88, 392, 0.12, 'sine', 0.08, 0);
      tone(329.63, 261.63, 0.16, 'sine', 0.07, 0.09);
    }
  };

  let localMuted = false;
  document.addEventListener('click', e => {
    const b = e.target.closest('button, [role="button"]');
    if (!b) return;
    const label = (b.id + ' ' + (b.title || '') + ' ' + (b.getAttribute('aria-label') || '') + ' ' + (b.textContent || '')).toLowerCase();
    if (/(mute|mikrofon|mic)/i.test(label) && !/ilahi|ilmute/i.test(label)) {
      localMuted = !localMuted;
      if (localMuted) window.playSfx.micOff();
      else window.playSfx.micOn();
    }
  }, true);

  setInterval(() => {
    document.querySelectorAll('.av').forEach(av => {
      const box = av.closest('li, .member, .user, .v-user, .voice-user, .peer') || av.parentElement;
      if (!box) return;
      const muted = box.classList.contains('muted') ||
                    box.dataset.muted === 'true' ||
                    box.dataset.muted === '1' ||
                    av.dataset.muted === 'true' ||
                    !!box.querySelector('.muted, [data-muted="true"]');
      av.classList.toggle('is-muted', muted);
    });
  }, 500);

  // ---- İLAHİLER PLAYLİST (GitHub ilahiler/ klasöründeki 5 dosya) ----
  const PLAYLIST = [
    { title: 'Menzilin Sultanı', artist: 'Grup Fakih', src: 'ilahiler/ilahi1.mp4', dur: '—' },
    { title: 'Koy Bizide Cennetine', artist: 'Abdurrahman Önül', src: 'ilahiler/ilahi2.mp4', dur: '—' },
    { title: 'İlahi 3', artist: 'İlahiler', src: 'ilahiler/ilahi3.mp4', dur: '—' },
    { title: 'İlahi 4', artist: 'İlahiler', src: 'ilahiler/ilahi4.mp4', dur: '—' },
    { title: 'İlahi 5', artist: 'İlahiler', src: 'ilahiler/ilahi5.mp4', dur: '—' }
  ];

  const panel = document.getElementById('panel');
  if (!panel || !PLAYLIST.length) return;

  const card = document.createElement('section');
  card.className = 'glass box ilahi-card';
  card.id = 'ilahiBox';
  card.setAttribute('aria-label', 'İlahiler oynatıcısı');
  card.innerHTML = `
    <div class="ilahi-head">
      <div><h3>İlahiler</h3><small>Panelde gezinirken kesintisiz dinle</small></div>
      <small id="ilCount">${PLAYLIST.length} parça</small>
    </div>
    <div class="ilahi-now">
      <div class="ilahi-disc" id="ilDisc" aria-hidden="true">♪</div>
      <div class="ilahi-meta"><b id="ilTitle">Bir ilahi seç</b><span id="ilArtist">Hazır</span></div>
    </div>
    <div class="ilahi-seek-wrap">
      <span id="ilCur">0:00</span>
      <input type="range" id="ilSeek" min="0" max="100" value="0" aria-label="Süre çubuğu">
      <span id="ilDur">0:00</span>
    </div>
    <div class="ilahi-controls">
      <div class="ilahi-btns">
        <button class="icon-btn" type="button" id="ilPrev" title="Önceki" aria-label="Önceki">⏮</button>
        <button class="play-btn" type="button" id="ilPlay" title="Oynat / Durdur" aria-label="Oynat">▶</button>
        <button class="icon-btn" type="button" id="ilNext" title="Sonraki" aria-label="Sonraki">⏭</button>
      </div>
      <div class="ilahi-vol">
        <button class="icon-btn" type="button" id="ilMute" title="Sesi kapat / aç" aria-label="Sesi kapat">🔊</button>
        <input type="range" id="ilVol" min="0" max="1" step="0.02" value="0.7" aria-label="Ses düzeyi">
      </div>
    </div>
    <ul class="ilahi-list" id="ilList"></ul>
    <div class="ilahi-err" id="ilErr" aria-live="polite"></div>
  `;

  const anchor = document.getElementById('voiceBox');
  if (anchor) panel.insertBefore(card, anchor);
  else panel.append(card);

  const q = s => card.querySelector(s);
  const audio = new Audio();
  audio.preload = 'metadata';

  const savedVol = (() => { try { const v = parseFloat(localStorage.getItem('mcIlVol')); return isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.7; } catch { return 0.7; } })();
  audio.volume = savedVol;
  q('#ilVol').value = savedVol;

  let idx = 0, lastVol = savedVol || 0.7, seeking = false;

  const fmt = s => {
    if (!isFinite(s) || s < 0) return '0:00';
    const m = Math.floor(s / 60), r = Math.floor(s % 60);
    return m + ':' + String(r).padStart(2, '0');
  };

  function renderList() {
    const ul = q('#ilList'); ul.innerHTML = '';
    PLAYLIST.forEach((p, i) => {
      const li = document.createElement('li');
      if (i === idx) li.className = 'active';
      li.innerHTML = `<span class="num">${i === idx && !audio.paused ? '▶' : (i + 1)}</span><span class="title"></span><span class="dur">${p.dur || ''}</span>`;
      li.querySelector('.title').textContent = p.title + (p.artist ? ' — ' + p.artist : '');
      li.onclick = () => { load(i, true); };
      ul.append(li);
    });
  }

  function syncBtn() {
    const playing = !audio.paused;
    q('#ilPlay').textContent = playing ? '⏸' : '▶';
    q('#ilPlay').setAttribute('aria-label', playing ? 'Durdur' : 'Oynat');
    q('#ilDisc').classList.toggle('spin', playing);
    renderList();
  }

  function syncMute() {
    const m = audio.muted || audio.volume === 0;
    q('#ilMute').textContent = m ? '🔇' : audio.volume < 0.45 ? '🔉' : '🔊';
    q('#ilMute').setAttribute('aria-label', m ? 'Sesi aç' : 'Sesi kapat');
  }

  function load(i, autoPlay) {
    idx = (i + PLAYLIST.length) % PLAYLIST.length;
    const item = PLAYLIST[idx];
    q('#ilErr').textContent = '';
    q('#ilTitle').textContent = item.title;
    q('#ilArtist').textContent = item.artist || 'İlahiler';
    q('#ilSeek').value = 0; q('#ilCur').textContent = '0:00'; q('#ilDur').textContent = '0:00';
    audio.src = encodeURI(item.src);
    renderList();
    if (autoPlay) audio.play().catch(() => { q('#ilErr').textContent = 'Ses dosyası bulunamadı: ' + item.src; });
  }

  q('#ilPlay').onclick = () => {
    if (!audio.src) load(idx, true);
    else if (audio.paused) audio.play().catch(() => { q('#ilErr').textContent = 'Ses dosyası bulunamadı: ' + PLAYLIST[idx].src; });
    else audio.pause();
  };
  q('#ilPrev').onclick = () => load(idx - 1, true);
  q('#ilNext').onclick = () => load(idx + 1, true);

  q('#ilMute').onclick = () => {
    if (audio.muted || audio.volume === 0) {
      audio.muted = false;
      audio.volume = lastVol > 0 ? lastVol : 0.7;
      q('#ilVol').value = audio.volume;
    } else {
      lastVol = audio.volume;
      audio.muted = true;
    }
    syncMute();
  };

  q('#ilVol').addEventListener('input', e => {
    const v = parseFloat(e.target.value);
    audio.volume = v;
    audio.muted = v === 0;
    if (v > 0) lastVol = v;
    try { localStorage.setItem('mcIlVol', String(v)); } catch {}
    syncMute();
  });

  q('#ilSeek').addEventListener('input', e => {
    seeking = true;
    if (isFinite(audio.duration)) q('#ilCur').textContent = fmt((e.target.value / 100) * audio.duration);
  });
  q('#ilSeek').addEventListener('change', e => {
    if (isFinite(audio.duration)) audio.currentTime = (e.target.value / 100) * audio.duration;
    seeking = false;
  });

  audio.addEventListener('play', syncBtn);
  audio.addEventListener('pause', syncBtn);
  audio.addEventListener('ended', () => load(idx + 1, true));
  audio.addEventListener('loadedmetadata', () => {
    q('#ilDur').textContent = fmt(audio.duration);
    PLAYLIST[idx].dur = fmt(audio.duration);
    renderList();
  });
  audio.addEventListener('timeupdate', () => {
    if (seeking || !isFinite(audio.duration) || !audio.duration) return;
    q('#ilCur').textContent = fmt(audio.currentTime);
    q('#ilSeek').value = (audio.currentTime / audio.duration) * 100;
  });
  audio.addEventListener('error', () => {
    if (audio.src) q('#ilErr').textContent = 'Ses dosyası yüklenemedi: ' + PLAYLIST[idx].src;
    syncBtn();
  });

  load(0, false);
  syncMute();
})();