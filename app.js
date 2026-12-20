/* ============================================================
   Menzil Cemaati — uygulama mantığı
   ============================================================ */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { toast('Tarayıcı kayıt yapamıyor (gizli sekme olabilir)'); return false; } };

const req = (url, opt = {}, ms = 10000) => {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  return fetch(url, { ...opt, signal: c.signal }).finally(() => clearTimeout(t));
};
let tt;
function toast(m) {
  const t = $('#toast'); t.textContent = m; t.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2900);
}

/* ---------- Firebase ayarı (tarayıcıda saklanır) ---------- */
const DEFAULT_FB = {
  key: 'AIzaSyDWukvb2OQ316Dcb51qzXm2EDnvR2EcZG8',
  db: 'https://menzilwepsitesimesaj-default-rtdb.europe-west1.firebasedatabase.app'
};
let FB = get('mc_fb', DEFAULT_FB);
if (!FB || !FB.key || !FB.db) FB = { ...DEFAULT_FB };
const dbBase = () => String(FB.db).replace(/\/$/, '');
const fbOn = () => !!(FB.key && FB.db && /^https?:\/\//.test(FB.db));

/* ---------- Dosya yükleme ayarı (Cloudinary, isteğe bağlı) ---------- */
const DEFAULT_CLD = { cloud: 'x0urgs5g', preset: 'menzil_unsigned' };   // ← Cloudinary bulut adı ve unsigned yükleme ön ayarı buraya
let CLD = get('mc_cld', null) || {};

/* ---------- Yerel durum ---------- */
const newZ = () => ({ total: 0, days: {}, target: 100 });
let users = get('mc_users', {}), sess = get('mc_session', null), guest = get('mc_guest', { z: newZ() });
Object.values(users).forEach(u => { u.z = u.z || newZ(); u.notes = u.notes || []; });
guest.z = guest.z || newZ();
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
const user = () => (sess && users[sess]) || null;
const D = () => user() || guest;
const save = () => user() ? put('mc_users', users) : put('mc_guest', guest);
const dk = (o = 0) => { const d = new Date(); d.setDate(d.getDate() - o); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const today = () => D().z.days[dk()] || 0;
const first = n => (n || '').trim().split(/\s+/)[0] || 'kardeş';
const initial = n => (first(n).charAt(0) || '✦').toLocaleUpperCase('tr-TR');

/* ---------- Zikir ---------- */
function streak() {
  const z = D().z, s = today() > 0 ? 0 : 1; let i = s;
  while ((z.days[dk(i)] || 0) > 0) i++;
  return i - s;
}
function renderZ() {
  const z = D().z, t = today(), tg = z.target || 100, pct = Math.min(t / tg, 1);
  $('#counterDisplay').textContent = t;
  $('#counterTarget').textContent = 'Hedef: ' + tg;
  $('#ringBar').style.strokeDashoffset = 691 * (1 - pct);
  let wk = 0; const vals = [];
  for (let i = 6; i >= 0; i--) { const v = z.days[dk(i)] || 0; wk += v; vals.push([i, v]); }
  const set = { today: t, total: z.total || 0, streak: streak(), week: wk, target: tg };
  $$('[data-z]').forEach(e => e.textContent = set[e.dataset.z]);
  $('#pBar').style.width = (pct * 100) + '%';
  $('#pPct').textContent = '%' + Math.round(pct * 100);
  const mx = Math.max(tg, ...vals.map(v => v[1])), dn = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  $('#chart').innerHTML = vals.map(([i, v]) => {
    const d = new Date(); d.setDate(d.getDate() - i);
    return `<div title="${v} zikir"><i style="height:${v / mx * 100}%"></i>${dn[d.getDay()]}</div>`;
  }).join('');
}
function act(a) {
  const z = D().z, k = dk();
  if (a === 'add') {
    z.days[k] = today() + 1; z.total = (z.total || 0) + 1;
    if (navigator.vibrate) navigator.vibrate(15);
    const d = $('#counterDisplay'); d.classList.add('pop');
    setTimeout(() => d.classList.remove('pop'), 160);
    if (z.days[k] === z.target) toast('Hedefe ulaştın, Allah kabul etsin 🤲');
  }
  if (a === 'target') z.target = (z.target || 100) + 100;
  if (a === 'reset') { z.total = Math.max(0, (z.total || 0) - today()); z.days[k] = 0; }
  save(); renderZ();
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (a) act(a.dataset.act);
  const o = e.target.closest('[data-open]'); if (o) openAuth(o.dataset.open);
});

/* ---------- Notlar ---------- */
function renderNotes() {
  const u = user(); if (!u) return;
  const ul = $('#notes'); ul.innerHTML = '';
  if (!u.notes.length) {
    ul.innerHTML = '<li class="empty" style="border:none">Henüz not yok. İlk notunu yukarıdan ekle.</li>';
    return;
  }
  u.notes.forEach(n => {
    const li = document.createElement('li'), d = document.createElement('div'), b = document.createElement('button');
    d.textContent = n.t;
    const s = document.createElement('small');
    s.textContent = new Date(n.d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
    d.append(s);
    b.textContent = '×'; b.setAttribute('aria-label', 'Notu sil');
    b.onclick = () => { u.notes = u.notes.filter(x => x.id !== n.id); save(); renderNotes(); };
    li.append(d, b); ul.append(li);
  });
}
$('#nForm').addEventListener('submit', e => {
  e.preventDefault(); const v = $('#nIn').value.trim(); if (!v || !user()) return;
  user().notes.unshift({ id: Date.now(), t: v, d: Date.now() });
  $('#nIn').value = ''; save(); renderNotes();
});

/* ---------- Hesap güvenliği ---------- */
async function hash(p, s) {
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s + p));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  } catch { return btoa(unescape(encodeURIComponent(s + p))); }
}
const salt = () => Array.from(crypto.getRandomValues ? crypto.getRandomValues(new Uint8Array(12)) : [1, 2, 3], x => x.toString(16)).join('');
async function fbAuth(kind, email, pass) {
  const r = await req('https://identitytoolkit.googleapis.com/v1/accounts:' + kind + '?key=' + FB.key, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: pass, returnSecureToken: true })
  });
  const j = await r.json();
  if (!r.ok) throw new Error((j.error && j.error.message) || 'HATA');
  return j;
}
const fbMsg = e => ({
  EMAIL_EXISTS: 'Bu e-posta zaten kayıtlı. Giriş yapmayı dene.',
  INVALID_EMAIL: 'Geçerli bir e-posta adresi gir.',
  WEAK_PASSWORD: 'Şifre en az 6 karakter olmalı.',
  INVALID_LOGIN_CREDENTIALS: 'E-posta veya şifre hatalı.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Çok fazla deneme oldu. Biraz sonra tekrar dene.',
  USER_DISABLED: 'Bu hesap yönetici tarafından devre dışı bırakıldı.',
  NETWORK_ERROR: 'Sunucuya ulaşılamadı. Bağlantını kontrol et.'
})[String(e.message || e)] || String(e.message || e);
const setFb = (u, j) => { u.uid = j.localId; u.fb = { id: j.idToken, refresh: j.refreshToken, exp: Date.now() + (+j.expiresIn) * 1000 }; };
async function token() {
  const u = user(); if (!u || !u.fb) throw new Error('Firebase oturumu yok');
  if (Date.now() < u.fb.exp - 60000) return u.fb.id;
  const r = await req('https://securetoken.googleapis.com/v1/token?key=' + FB.key, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(u.fb.refresh)
  });
  const j = await r.json(); if (!r.ok) throw new Error('Oturum yenilenemedi');
  u.fb = { id: j.id_token, refresh: j.refresh_token, exp: Date.now() + (+j.expires_in) * 1000 }; save();
  return u.fb.id;
}

$('#fReg').addEventListener('submit', async e => {
  e.preventDefault();
  const em = $('#rEmail').value.trim().toLowerCase(), pw = $('#rPass').value, err = $('#rErr');
  err.textContent = '';
  if (users[em]) { err.textContent = 'Bu e-postayla bu cihazda zaten hesap var. Giriş yapmayı dene.'; return; }
  let j = null;
  if (fbOn()) {
    try { j = await fbAuth('signUp', em, pw); }
    catch (x) {
      if (String(x.message).startsWith('EMAIL_EXISTS')) {
        try { j = await fbAuth('signInWithPassword', em, pw); }
        catch { err.textContent = 'Bu e-posta zaten kayıtlı. Giriş yapmayı dene.'; return; }
      } else {
        err.textContent = 'Sunucuya kayıt yapılamadı (' + fbMsg(x) + '). Yine de yerel hesap oluşturulacak.';
      }
    }
  }
  const s = salt();
  const u = users[em] = {
    name: $('#rName').value.trim(), email: em, city: $('#rCity').value.trim(), phone: $('#rTel').value.trim(),
    salt: s, hash: await hash(pw, s), created: Date.now(), z: guest.z, notes: []
  };
  if (j) setFb(u, j);
  guest = { z: newZ() }; put('mc_guest', guest); put('mc_users', users);
  sess = em; put('mc_session', sess); loadRead(); closeAuth(); e.target.reset();
  if (u.city) put('mc_city', u.city);
  goPanel(); toast('Hesabın hazır, hoş geldin ' + first(u.name));
});

$('#fLogin').addEventListener('submit', async e => {
  e.preventDefault();
  const em = $('#lEmail').value.trim().toLowerCase(), pw = $('#lPass').value, err = $('#lErr');
  err.textContent = '';
  let u = users[em];
  if (u) {
    if (u.hash !== await hash(pw, u.salt)) { err.textContent = 'E-posta veya şifre hatalı.'; return; }
    if (fbOn() && (!u.fb || Date.now() > u.fb.exp - 60000)) {
      try { setFb(u, await fbAuth('signInWithPassword', em, pw)); put('mc_users', users); } catch {}
    }
  } else if (fbOn()) {
    let j;
    try { j = await fbAuth('signInWithPassword', em, pw); }
    catch (x) { err.textContent = fbMsg(x); return; }
    let p = {};
    try { p = await (await req(dbBase() + '/users/' + j.localId + '.json?auth=' + encodeURIComponent(j.idToken))).json() || {}; } catch {}
    const s = salt();
    u = users[em] = { name: p.name || em.split('@')[0], email: em, city: p.city || '', phone: '', salt: s, hash: await hash(pw, s), created: Date.now(), z: newZ(), notes: [] };
    setFb(u, j); put('mc_users', users);
  } else { err.textContent = 'E-posta veya şifre hatalı.'; return; }
  sess = em; put('mc_session', sess); loadRead(); closeAuth(); e.target.reset();
  goPanel(); toast('Hoş geldin ' + first(u.name));
});

let room = null, inited = null, members = {}, lastSig = null, tickN = 0, readMap = {}, msgCache = {};
function resetMsg() { room = null; inited = null; lastSig = null; members = {}; msgCache = {}; readMap = {}; }
function loadRead() { readMap = get('mc_read_' + (user() ? user().email : 'guest'), {}); }
function saveRead() { put('mc_read_' + (user() ? user().email : 'guest'), readMap); }
function logout() {
  sess = null; resetMsg(); put('mc_session', null);
  try { history.pushState(null, '', location.pathname); } catch {}
  route(); refreshUI(); toast('Çıkış yapıldı');
}
$('#logout').onclick = logout;
$('#delAcc').onclick = async () => {
  if (!confirm('Hesabın ve tüm kayıtların silinecek. Emin misin?')) return;
  const u = user();
  try {
    if (fbOn() && u.fb) {
      const t = await token();
      await req(dbBase() + '/users/' + u.uid + '.json?auth=' + encodeURIComponent(t), { method: 'DELETE' });
      await req('https://identitytoolkit.googleapis.com/v1/accounts:delete?key=' + FB.key, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: t })
      });
    }
  } catch {}
  delete users[sess]; put('mc_users', users); logout();
};
$('#goHome').onclick = () => { try { history.pushState(null, '', location.pathname); } catch {} route(); window.scrollTo(0, 0); };

/* ---------- Arayüz ---------- */
function setConn(cls, text) {
  $('#connBtn').className = 'conn' + (cls ? ' ' + cls : '');
  $('#connText').textContent = text;
}
function refreshUI() {
  const u = user();
  $('#authBtn').textContent = u ? '👤 ' + first(u.name) : 'Giriş / Kayıt';
  $('#heroCta').textContent = u ? 'Panelime git' : 'Üye ol';
  const w = $('#welcome'); // eski sürümden kalan eleman varsa
  if (w) { w.classList.toggle('on', !!u); if (u) w.textContent = 'Tekrar hoş geldin, ' + first(u.name); }
  $('#gnote').style.display = u ? 'none' : '';
  $('#bandOut').style.display = u ? 'none' : '';
  if (u) {
    $('#pHello').textContent = 'Selâmün aleyküm, ' + first(u.name);
    $('#pSub').textContent = 'Üyelik: ' + new Date(u.created).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) + ' tarihinden beri';
    const rows = [['Ad soyad', u.name], ['E-posta', u.email], ['Şehir', u.city || '—'], ['Telefon', u.phone || '—']];
    const dl = $('#prof'); dl.innerHTML = '';
    rows.forEach(([k, v]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; dl.append(a, b); });
    renderNotes();
  }
  renderZ();
  if (!u) setConn('', 'Giriş gerekli');
  else if (!fbOn()) setConn('bad', 'Bağlantı ayarı gerekli');
  else if (inited === u.email) setConn('ok', 'Bağlı · mesajlar açık');
  else setConn('', 'Bağlanıyor…');
  msgTick();
}

/* ---------- Modallar ---------- */
function tab(r) {
  $('#fLogin').style.display = r ? 'none' : '';
  $('#fReg').style.display = r ? '' : 'none';
  $('#tReg').classList.toggle('on', r); $('#tLogin').classList.toggle('on', !r);
  $('#lErr').textContent = $('#rErr').textContent = '';
}
function openAuth(m) { tab(m === 'register'); $('#authOv').classList.add('on'); setTimeout(() => $(m === 'register' ? '#rName' : '#lEmail').focus(), 50); }
function closeAuth() { $('#authOv').classList.remove('on'); }
$('#tLogin').onclick = () => tab(false); $('#tReg').onclick = () => tab(true);
$('#closeOv').onclick = closeAuth;
$('#authOv').addEventListener('click', e => { if (e.target.id === 'authOv') closeAuth(); });
$$('[data-pw]').forEach(b => b.onclick = () => {
  const i = $('#' + b.dataset.pw), show = i.type === 'password';
  i.type = show ? 'text' : 'password'; b.textContent = show ? 'GİZLE' : 'GÖSTER';
});
$('#authBtn').onclick = () => user() ? goPanel() : openAuth('login');
$('#heroCta').onclick = () => user() ? goPanel() : openAuth('register');
$('#logo').onclick = () => { location.hash = ''; scrollTo({ top: 0, behavior: 'smooth' }); };
$('#logo').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#logo').click(); } });

function openSettings() {
  $('#setKey').value = FB.key || ''; $('#setDb').value = FB.db || ''; $('#setCld').value = cld().cloud; $('#setPre').value = cld().preset;
  $('#setResult').innerHTML = 'Bağlantıyı test ettiğinde sonuç burada görünür.';
  $('#setOv').classList.add('on');
}
function closeSettings() { $('#setOv').classList.remove('on'); }
$('#settingsBtn').onclick = openSettings;
$('#connBtn').onclick = openSettings;
$('#msgSetupBtn').onclick = openSettings;
$('#closeSet').onclick = closeSettings;
$('#setOv').addEventListener('click', e => { if (e.target.id === 'setOv') closeSettings(); });
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  closeAuth(); closeSettings(); $('#nav').classList.remove('open');
});
$('#setReset').onclick = () => { $('#setKey').value = DEFAULT_FB.key; $('#setDb').value = DEFAULT_FB.db; $('#setCld').value = DEFAULT_CLD.cloud; $('#setPre').value = DEFAULT_CLD.preset; };
$('#setTest').onclick = async () => {
  const key = $('#setKey').value.trim(), db = $('#setDb').value.trim().replace(/\/$/, ''), box = $('#setResult');
  if (!key || !db) { box.innerHTML = '<b class="bad-txt">Eksik bilgi</b>İki alanı da doldur.'; return; }
  box.textContent = 'Test ediliyor…';
  let auth = '<b class="bad-txt">✕ Anahtar doğrulanamadı</b>Web API anahtarını kontrol et.';
  let base = '<b class="bad-txt">✕ Veritabanı bulunamadı</b>' + db;
  try {
    const r = await req('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + key, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test_' + Date.now() + '@example.com', password: 'Test12345', returnSecureToken: true })
    });
    const j = await r.json();
    const m = j && j.error && j.error.message;
    if (m && m !== 'INVALID_API_KEY' && m !== 'INVALID_ARGUMENT') auth = '<b class="ok-txt">✓ Web API anahtarı geçerli</b>Google hesap servisine ulaşıldı.';
  } catch {}
  try {
    const r = await req(db + '/.json');
    const txt = await r.text();
    if (r.status === 401) base = '<b class="ok-txt">✓ Veritabanı bağlı ve kurallar kilitli</b>İyi görünüyor.';
    else if (r.ok) base = '<b class="bad-txt">⚠ Veritabanı açık</b>Kuralları yayınlamayı unutma (database.rules.json).';
    else if (r.status === 404) base = '<b class="bad-txt">✕ Veritabanı bulunamadı</b>Firebase konsolunda Realtime Database oluşturulmuş mu?';
    else base = '<b class="bad-txt">✕ Yanıt alınamadı</b>HTTP ' + r.status + ' · ' + txt.slice(0, 90);
  } catch { base = '<b class="bad-txt">✕ Veritabanına ulaşılamadı</b>Adresi ve tarayıcı bağlantısını kontrol et.'; }
  let rules = '<b>Giriş yaptıktan sonra mesaj kuralları da kontrol edilir.</b>';
  const u = user();
  if (u && u.fb && u.uid) {
    try {
      const t = await token();
      const r = await req(dbBase() + '/users/' + u.uid + '.json?auth=' + encodeURIComponent(t), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lastSeen: Date.now() })
      });
      rules = r.ok
        ? '<b class="ok-txt">✓ Mesaj kuralları yayınlanmış</b>Genel sohbet ve özel mesajlar yazılabilir.'
        : '<b class="bad-txt">⚠ Mesaj kuralları yayınlanmamış</b>Firebase Kurallar sekmesine database.rules.json içeriğini yapıştırıp Yayınla.';
    } catch {
      rules = '<b class="bad-txt">⚠ Kurallar kontrol edilemedi</b>Önce giriş yapıp tekrar dene.';
    }
  }
  box.innerHTML = auth + '<br>' + base + '<br>' + rules;
};
$('#setSave').onclick = () => {
  FB = { key: $('#setKey').value.trim(), db: $('#setDb').value.trim().replace(/\/$/, '') };
  put('mc_fb', FB); CLD = { cloud: $('#setCld').value.trim(), preset: $('#setPre').value.trim() }; put('mc_cld', CLD); resetMsg(); closeSettings(); refreshUI();
  toast(fbOn() ? 'Bağlantı kaydedildi' : 'Bağlantı bilgileri eksik');
};

/* ---------- Yönlendirme ---------- */
function goPanel() {
  document.body.dataset.view = 'panel';
  try { history.pushState(null, '', '#panel'); } catch { location.hash = 'panel'; }
  refreshUI(); window.scrollTo(0, 0); onScroll();
}
function route() {
  const p = location.hash === '#panel';
  if (p && !user()) { try { history.replaceState(null, '', location.pathname); } catch {} openAuth('login'); return route(); }
  document.body.dataset.view = p ? 'panel' : 'home';
  if (p) scrollTo({ top: 0 });
  else {
    const id = location.hash.slice(1);
    if (id) requestAnimationFrame(() => { const el = document.getElementById(id); el && el.scrollIntoView(); });
  }
  onScroll();
}
addEventListener('hashchange', route); addEventListener('popstate', route);

/* ---------- Menü, tema ---------- */
const nav = $('#nav');
$('#menuBtn').onclick = () => { const o = nav.classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', String(o)); };
nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => nav.classList.remove('open')));
const themeBtn = $('#themeBtn');
if (get('theme', 'dark') === 'light') { document.body.classList.add('light'); themeBtn.textContent = '☀'; }
themeBtn.onclick = () => {
  document.body.classList.toggle('light');
  const l = document.body.classList.contains('light');
  themeBtn.textContent = l ? '☀' : '☾'; put('theme', l ? 'light' : 'dark');
};

/* ---------- Namaz vakitleri ---------- */
const VK = [['Fajr', 'İmsak'], ['Sunrise', 'Güneş'], ['Dhuhr', 'Öğle'], ['Asr', 'İkindi'], ['Maghrib', 'Akşam'], ['Isha', 'Yatsı']];
let vkState = null;
function toMin(s) { const [h, m] = String(s).split(':'); return (+h) * 60 + (+m); }
function fmtMin(n) { return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); }
function updateCountdown() {
  if (!vkState) return;
  const now = new Date(), m = now.getHours() * 60 + now.getMinutes();
  const [k, name] = VK[vkState.nx];
  const diff = (toMin(vkState.t[k]) - m + 1440) % 1440;
  $('#vkCount').textContent = diff > 0 ? fmtMin(diff) : '';
}
async function loadTimes(city) {
  const box = $('#times'), msg = $('#vkMsg'); msg.textContent = 'Vakitler yükleniyor…';
  try {
    const key = 'mc_vk_' + city.toLowerCase() + dk();
    let t = get(key, null);
    if (!t) {
      const r = await req('https://api.aladhan.com/v1/timingsByCity?city=' + encodeURIComponent(city) + '&country=Turkey&method=13');
      const j = await r.json(); if (!j.data || !j.data.timings) throw 0;
      t = j.data.timings; put(key, t);
    }
    const m = new Date().getHours() * 60 + new Date().getMinutes();
    let nx = VK.findIndex(([k]) => toMin(t[k]) > m); if (nx < 0) nx = 0;
    vkState = { t, nx, city };
    box.innerHTML = VK.map(([k, n], i) => `<div class="time ${i === nx ? 'next' : ''}"><span>${n}</span><b>${String(t[k]).slice(0, 5)}</b><i>${i === nx ? 'SIRADAKİ' : ''}</i></div>`).join('');
    msg.textContent = 'Sıradaki: ' + VK[nx][1] + ' · Diyanet';
    updateCountdown();
  } catch {
    box.innerHTML = ''; vkState = null;
    msg.textContent = 'Vakitler yüklenemedi. Şehir adını veya bağlantını kontrol et.';
    $('#vkCount').textContent = '';
  }
}
const cityIn = $('#cityIn'); cityIn.value = get('mc_city', null) || 'Ankara';
cityIn.addEventListener('change', () => { const c = cityIn.value.trim(); if (c) { put('mc_city', c); loadTimes(c); } });
cityIn.addEventListener('keydown', e => { if (e.key === 'Enter') cityIn.blur(); });
setInterval(updateCountdown, 30000);

/* ---------- Günün sözü ---------- */
const Q = [
  ['Kolaylaştırın, zorlaştırmayın.', 'Hadis-i şerif · Buhârî'],
  ['İnsanların en hayırlısı, insanlara en çok faydası dokunandır.', 'Hadis-i şerif'],
  ['Güler yüzle kardeşine bakman bir sadakadır.', 'Hadis-i şerif · Tirmizî'],
  ['Temizlik imanın yarısıdır.', 'Hadis-i şerif · Müslim'],
  ['Dua ibadetin özüdür.', 'Hadis-i şerif · Tirmizî'],
  ['Her güzel söz sadakadır.', 'Hadis-i şerif · Buhârî']
];
const qi = Math.floor(Date.now() / 864e5) % Q.length;
$('#qText').textContent = '“' + Q[qi][0] + '”'; $('#qSrc').textContent = Q[qi][1];

/* ---------- Kaydırma ---------- */
const toTop = $('#toTop'), prog = $('#progress'), links = [...nav.querySelectorAll('a')], secs = links.map(a => document.querySelector(a.getAttribute('href')));
function onScroll() {
  const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
  prog.style.width = (h > 0 ? y / h * 100 : 0) + '%';
  toTop.classList.toggle('show', y > 400);
  if (document.body.dataset.view === 'panel') { links.forEach(a => a.classList.remove('active')); return; }
  let cur = -1;
  secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * .4) cur = i; });
  links.forEach((a, i) => a.classList.toggle('active', i === cur));
}
addEventListener('scroll', onScroll, { passive: true });
toTop.onclick = () => scrollTo({ top: 0, behavior: 'smooth' });

/* ---------- Toz parçacıkları ---------- */
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = $('#dust'), x = c.getContext('2d'); let W, H, P = [];
  function size() { W = c.width = innerWidth; H = c.height = innerHeight; }
  size(); addEventListener('resize', size);
  const N = innerWidth < 760 ? 18 : 34;
  for (let i = 0; i < N; i++) P.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + .4, v: Math.random() * .35 + .12, d: Math.random() * 6.28, a: Math.random() * .35 + .12 });
  (function loop() {
    x.clearRect(0, 0, W, H);
    for (const p of P) {
      p.y -= p.v; p.d += .01; p.x += Math.sin(p.d) * .3;
      if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
      x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283);
      x.fillStyle = 'rgba(217,174,99,' + p.a + ')'; x.shadowColor = '#d9ae63'; x.shadowBlur = 8; x.fill();
    }
    requestAnimationFrame(loop);
  })();
})();

/* ============================================================
   Mesajlaşma — Firebase Realtime Database
   ============================================================ */
const dbq = async (p, o, q) => {
  const t = await token();
  const r = await req(dbBase() + '/' + p + '.json?auth=' + encodeURIComponent(t) + (q || ''), o);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
};
const me = () => user() && user().uid;
const dmPath = id => { const a = me(), b = id; return 'dm/' + (a < b ? a : b) + '/' + (a < b ? b : a); };
function msgOff(text) {
  $('#mg').style.display = 'none'; $('#msgOff').style.display = 'block';
  if (text) $('#msgOffText').textContent = text;
}
async function msgInit() {
  const u = user(); if (!u || inited === u.email) return;
  if (!fbOn()) return msgOff('Bağlantı ayarlarından Web API anahtarı ve Realtime Database adresini girin.');
  if (!u.fb) return msgOff('Mesajlaşma için çıkış yapıp tekrar giriş yapman gerekiyor.');
  if (!u.uid) return msgOff('Hesabın sunucuya bağlı değil. Çıkış yapıp tekrar giriş yap.');
  $('#mg').style.display = ''; $('#msgOff').style.display = 'none';
  setConn('', 'Bağlanıyor…');
  try {
    await dbq('users/' + u.uid, { method: 'PATCH', body: JSON.stringify({ name: u.name, city: u.city || '' }) });
    inited = u.email;
    await loadMembers();
    openRoom('general', 'Genel sohbet', 'Tüm üyeler ✦', true);
    setConn('ok', 'Bağlı · mesajlar açık');
    presenceTick(); pollInbox();
  } catch {
    msgOff('Mesajlara izin verilmiyor. Firebase konsolunda Realtime Database → Kurallar sekmesine database.rules.json dosyasının içeriğini yapıştırıp Yayınla, sonra sayfayı yenile.');
    setConn('bad', 'Bağlantı hatası');
  }
}
function online(m) {
  if (!m || typeof m.lastSeen !== 'number') return false;
  if (!m.lastSeen) return false;
  return Date.now() - m.lastSeen < 180000;
}
async function loadMembers() {
  members = await dbq('users') || {};
  renderRooms();
}
function roomInfo(id) {
  if (id === 'general') return { name: 'Genel sohbet', sub: 'Tüm üyeler ✦', gen: true };
  const m = members[id] || {};
  return { name: m.name || 'Üye', sub: (m.city || '') + (online(m) ? ' · çevrimiçi' : ''), gen: false };
}
function lastOf(r) { const a = msgCache[r]; return a && a.length ? a[a.length - 1] : null; }
function unreadOf(r) {
  const seen = readMap[r] || '', a = msgCache[r] || [];
  return a.filter(m => m.k > seen && m.f !== me()).length;
}
function prettyTime(ms) {
  if (!ms) return '';
  const d = new Date(ms), now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}
function renderRooms() {
  const ul = $('#rooms'); if (!ul) return;
  const q = $('#roomSearch').value.trim().toLocaleLowerCase('tr');
  ul.innerHTML = '';
  const add = (id, info, peer) => {
    if (q && !(info.name + ' ' + (info.sub || '')).toLocaleLowerCase('tr').includes(q)) return;
    const last = lastOf(id), un = unreadOf(id);
    const b = document.createElement('button');
    b.className = 'room' + (id === room ? ' on' : '');
    b.dataset.r = id;
    const av = document.createElement('div'); av.className = 'av';
    av.textContent = info.gen ? '✦' : initial(info.name);
    if (!info.gen && online(members[peer])) { const dt = document.createElement('i'); dt.className = 'dot'; av.append(dt); }
    const meta = document.createElement('div'); meta.className = 'meta';
    const nm = document.createElement('b'); nm.textContent = info.name;
    const pv = document.createElement('small');
    pv.textContent = last ? ((last.f === me() ? 'Sen: ' : '') + (last.t || '')) : info.sub;
    meta.append(nm, pv);
    const side = document.createElement('div'); side.className = 'side';
    if (last && last.d) { const tm = document.createElement('time'); tm.textContent = prettyTime(last.d); side.append(tm); }
    if (un) { const u = document.createElement('span'); u.className = 'unread'; u.textContent = un > 9 ? '9+' : un; side.append(u); }
    b.append(av, meta, side);
    b.onclick = () => {
      if (info.gen) openRoom(id, info.name, info.sub);
      else {
        const m = members[peer] || {};
        openRoom(id, m.name || 'Üye', (m.city || '') + (online(m) ? ' · çevrimiçi' : ''));
      }
    };
    ul.append(b);
  };
  add('general', roomInfo('general'));
  Object.keys(members).filter(id => id !== me()).sort((a, b) => {
    const oa = online(members[a]) ? 1 : 0, ob = online(members[b]) ? 1 : 0;
    return ob - oa || (members[a].name || '').localeCompare((members[b].name || ''), 'tr');
  }).forEach(id => add(dmPath(id), roomInfo(id), id));
  if (!ul.children.length) ul.innerHTML = '<div class="empty" style="padding:20px 8px">Eşleşen sohbet yok.</div>';
}
$('#roomSearch').addEventListener('input', renderRooms);

function markSeen(r, keys) {
  readMap[r] = keys[keys.length - 1] || readMap[r] || ''; saveRead();
}
function openRoom(id, title, sub, skipFocus) {
  room = id; lastSig = null; clearAttach();
  $('#chatTitle').textContent = title; $('#chatSub').textContent = sub || '';
  $('#chatAv').textContent = id === 'general' ? '✦' : initial(title);
  $('#chatBody').innerHTML = '<div class="empty">Mesajlar yükleniyor…</div>';
  $('#msgBox').classList.add('chat-open');
  $('#mIn').focus();
  renderRooms(); loadMsgs();
}
$('#chatBack').onclick = () => $('#msgBox').classList.remove('chat-open');

function dayLabel(ms) {
  const d = new Date(ms), n = new Date();
  if (d.toDateString() === n.toDateString()) return 'BUGÜN';
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'DÜN';
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }).toLocaleUpperCase('tr');
}
async function loadMsgs() {
  if (!room || !inited) return;
  const r = room;
  try {
    const d = await dbq(r, null, '&orderBy=%22$key%22&limitToLast=80');
    if (r !== room) return;
    const keys = Object.keys(d || {}).sort(), sig = keys.join('|');
    if (lastSig !== null && sig === lastSig) return;
    lastSig = sig;
    msgCache[r] = keys.map(k => ({ k, ...d[k] }));
    const body = $('#chatBody');
    const near = body.scrollHeight - body.scrollTop - body.clientHeight < 100;
    body.innerHTML = '';
    if (!keys.length) body.innerHTML = '<div class="empty" style="margin:auto">Henüz mesaj yok.<br>İlk mesajı sen yaz. ✦</div>';
    let lastDay = '';
    keys.forEach(k => {
      const m = d[k], mine = m.f === me();
      const dstr = new Date(m.d || 0).toDateString();
      if (dstr !== lastDay) {
        lastDay = dstr;
        const sep = document.createElement('div'); sep.className = 'day-sep';
        sep.textContent = dayLabel(m.d || 0); body.append(sep);
      }
      const row = document.createElement('div'); row.className = 'row' + (mine ? ' mine' : '');
      if (!mine) {
        const av = document.createElement('div'); av.className = 'av av-sm';
        av.textContent = initial((members[m.f] || {}).name || 'Üye'); row.append(av);
      }
      const bub = document.createElement('div'); bub.className = 'bub' + (mine ? ' me' : '');
      fillBubble(bub, m, () => { if (near) body.scrollTop = body.scrollHeight; });
      const sm = document.createElement('small');
      const nm = mine ? 'Sen' : ((members[m.f] || {}).name || 'Üye');
      sm.textContent = nm + ' · ' + new Date(m.d || 0).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      bub.append(sm); row.append(bub); body.append(row);
    });
    if (near) body.scrollTop = body.scrollHeight;
    if (r === room && !document.hidden) markSeen(r, keys);
    renderRooms();
  } catch {
    if ($('#chatBody').innerHTML.includes('yükleniyor')) $('#chatBody').innerHTML = '<div class="empty" style="margin:auto">Mesajlar alınamadı.</div>';
  }
}
/* ============================================================
   Fotoğraf / video / dosya ekleme
   - Cloudinary ayarlıysa: foto + video + dosya Cloudinary'ye yüklenir, mesajda sadece bağlantı tutulur
   - Ayarlı değilse: sadece fotoğraf, küçültülüp Firebase'de files/<id> altında saklanır
   ============================================================ */
const LIMIT_MB = { i: 10, v: 50, f: 10 };
const FILE_EXT = /\.(pdf|docx?|xlsx?|pptx?|txt|zip|rar|7z|mp3|m4a|ogg|wav)$/i;
const cld = () => ({ cloud: (CLD.cloud || DEFAULT_CLD.cloud || '').trim(), preset: (CLD.preset || DEFAULT_CLD.preset || '').trim() });
const cldOn = () => { const c = cld(); return !!(c.cloud && c.preset); };
const kindOf = f => (f.type || '').startsWith('image/') ? 'i' : (f.type || '').startsWith('video/') ? 'v' : 'f';
const okUrl = u => typeof u === 'string' && /^https:\/\/res\.cloudinary\.com\//.test(u);
const fileCache = new Map();
let pending = null;

function setUp(p, text) {
  const b = $('#upBar'); b.hidden = p == null;
  if (p != null) { $('#upFill').style.width = p + '%'; $('#upText').textContent = text || ''; }
}
function clearAttach() {
  if (pending && pending.url) URL.revokeObjectURL(pending.url);
  pending = null; $('#attach').hidden = true; $('#attThumb').innerHTML = ''; $('#fIn').value = '';
}
function pickFile(f) {
  if (!f) return;
  if (!room || !inited) return toast('Önce bir sohbet seç');
  const k = kindOf(f);
  if (k === 'f' && !FILE_EXT.test(f.name)) return toast('Bu dosya türü desteklenmiyor');
  if (f.size > LIMIT_MB[k] * 1048576) return toast('Dosya en fazla ' + LIMIT_MB[k] + ' MB olabilir');
  if (k !== 'i' && !cldOn()) return toast('Video ve dosya göndermek için Cloudinary ayarı gerekiyor (⚙ Bağlantı ayarları)');
  clearAttach();
  pending = { file: f, kind: k };
  $('#attName').textContent = f.name;
  $('#attInfo').textContent = (f.size / 1048576).toFixed(1) + ' MB · ' + (k === 'i' ? 'fotoğraf' : k === 'v' ? 'video' : 'dosya');
  const th = $('#attThumb');
  if (k === 'i' || k === 'v') {
    const el = document.createElement(k === 'i' ? 'img' : 'video');
    el.src = pending.url = URL.createObjectURL(f); el.muted = true; th.append(el);
  } else th.textContent = '📎';
  $('#attach').hidden = false; $('#mIn').focus();
}
$('#attBtn').onclick = () => $('#fIn').click();
$('#fIn').addEventListener('change', e => pickFile(e.target.files[0]));
$('#attClear').onclick = clearAttach;
$('#mIn').addEventListener('paste', e => {
  const it = [...((e.clipboardData && e.clipboardData.items) || [])].find(i => i.kind === 'file');
  if (it) { e.preventDefault(); pickFile(it.getAsFile()); }
});
(function () {
  const mr = document.querySelector('.mr');
  ['dragenter', 'dragover'].forEach(ev => mr.addEventListener(ev, e => e.preventDefault()));
  mr.addEventListener('drop', e => { e.preventDefault(); pickFile(e.dataTransfer && e.dataTransfer.files[0]); });
})();

async function shrinkImage(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error('Bu fotoğraf okunamadı'); }
  let max = 1280, q = .75;
  for (let i = 0; i < 6; i++) {
    const sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * sc)); c.height = Math.max(1, Math.round(bmp.height * sc));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', q);
    if (url.length <= 420000) return url;
    max = Math.round(max * .8); q = Math.max(.5, q - .06);
  }
  throw new Error('Fotoğraf çok büyük');
}
function cldUpload(file, onProg) {
  const c = cld();
  return new Promise((res, rej) => {
    const fd = new FormData(); fd.append('file', file); fd.append('upload_preset', c.preset);
    const x = new XMLHttpRequest();
    x.open('POST', 'https://api.cloudinary.com/v1_1/' + encodeURIComponent(c.cloud) + '/auto/upload');
    x.timeout = 240000;
    x.upload.onprogress = e => { if (e.lengthComputable) onProg(Math.round(e.loaded / e.total * 100)); };
    x.onload = () => {
      let j = {}; try { j = JSON.parse(x.responseText); } catch {}
      if (x.status >= 200 && x.status < 300 && j.secure_url) res(j.secure_url);
      else rej(new Error((j.error && j.error.message) || ('HTTP ' + x.status)));
    };
    x.onerror = () => rej(new Error('Ağ hatası'));
    x.ontimeout = () => rej(new Error('Yükleme zaman aşımına uğradı'));
    x.send(fd);
  });
}
async function dbPut(p, body) {
  const t = await token();
  const r = await req(dbBase() + '/' + p + '.json?auth=' + encodeURIComponent(t), { method: 'PUT', body: JSON.stringify(body) }, 60000);
  if (!r.ok) throw new Error('HTTP ' + r.status);
}
async function uploadAttach({ file, kind }) {
  if (cldOn()) {
    setUp(0, 'Yükleniyor…');
    let url = await cldUpload(file, p => setUp(p, 'Yükleniyor %' + p));
    if (kind === 'v') url = url.replace(/\.[a-z0-9]+$/i, '.mp4');
    return { y: kind, u: url, n: file.name.slice(0, 100) };
  }
  setUp(35, 'Fotoğraf hazırlanıyor…');
  const data = await shrinkImage(file);
  setUp(70, 'Yükleniyor…');
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  await dbPut('files/' + id, { o: me(), s: data, d: Date.now() });
  fileCache.set(id, data);
  return { y: 'i', u: 'fb:' + id, n: file.name.slice(0, 100) };
}
const autoLabel = m => m.y === 'i' ? '📷 Fotoğraf' : m.y === 'v' ? '🎬 Video' : '📎 ' + (m.n || 'Dosya');

function lightbox(src) {
  const o = document.createElement('div'); o.className = 'lightbox';
  const i = document.createElement('img'); i.src = src; o.append(i);
  const k = ev => { if (ev.key === 'Escape') close(); };
  const close = () => { o.remove(); removeEventListener('keydown', k); };
  o.onclick = close; addEventListener('keydown', k); document.body.append(o);
}
function fillBubble(bub, m, onMedia) {
  const hasMedia = m.y && typeof m.u === 'string' && (m.u.startsWith('fb:') ? m.y === 'i' : okUrl(m.u));
  if (!hasMedia) { bub.textContent = m.t || ''; return; }
  const wrap = document.createElement('div'); wrap.className = 'media';
  if (m.y === 'i') {
    const img = document.createElement('img'); img.alt = m.n || 'Fotoğraf'; img.loading = 'lazy'; img.onload = onMedia;
    if (m.u.startsWith('fb:')) {
      const id = m.u.slice(3), show = d => { img.src = d; img.onclick = () => lightbox(d); };
      if (fileCache.has(id)) show(fileCache.get(id));
      else dbq('files/' + id).then(f => {
        if (f && typeof f.s === 'string') { fileCache.set(id, f.s); show(f.s); }
        else img.alt = 'Fotoğraf silinmiş';
      }).catch(() => { img.alt = 'Fotoğraf yüklenemedi'; });
    } else {
      img.src = m.u.replace('/upload/', '/upload/f_auto,q_auto,w_900,c_limit/');
      img.onclick = () => lightbox(m.u.replace('/upload/', '/upload/f_auto,q_auto/'));
    }
    wrap.append(img);
  } else if (m.y === 'v') {
    const v = document.createElement('video'); v.controls = true; v.preload = 'metadata'; v.playsInline = true;
    v.src = m.u; v.onloadedmetadata = onMedia; wrap.append(v);
  } else {
    const a = document.createElement('a'); a.className = 'file'; a.href = m.u; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = '📎 ' + (m.n || 'Dosya'); wrap.append(a);
  }
  bub.append(wrap);
  if (m.t && m.t !== autoLabel(m)) { const s = document.createElement('span'); s.textContent = m.t; bub.append(s); }
}

$('#chatForm').addEventListener('submit', async e => {
  e.preventDefault();
  const input = $('#mIn'), btn = $('#mSend'), cap = input.value.trim();
  if (!room || !inited || (!cap && !pending)) return;
  btn.disabled = true;
  try {
    let media = null;
    if (pending) media = await uploadAttach(pending);
    const body = { f: me(), t: cap || (media ? autoLabel(media) : ''), d: Date.now() };
    if (media) Object.assign(body, media);
    input.value = ''; setUp(null);
    await dbq(room, { method: 'POST', body: JSON.stringify(body) });
    clearAttach(); lastSig = null; await loadMsgs();
  } catch (err) {
    setUp(null);
    const m = String(err.message || err);
    toast(media_err(m));
  }
  btn.disabled = false;
});
function media_err(m) {
  if (/HTTP 40[13]/.test(m)) return 'Gönderilemedi: Firebase kurallarını güncelleyip yayınlaman gerekiyor';
  return 'Gönderilemedi: ' + m;
}

async function pollInbox() {
  if (!inited || !me()) return;
  try {
    const dm = await dbq('dm/' + me()) || {};
    Object.entries(dm).forEach(([peer, thread]) => {
      const r = dmPath(peer), keys = Object.keys(thread || {}).sort();
      if (r === room && !document.hidden) return;
      msgCache[r] = keys.slice(-40).map(k => ({ k, ...thread[k] }));
    });
    if (room !== 'general' || document.hidden) {
      const g = await dbq('general', null, '&orderBy=%22$key%22&limitToLast=40') || {};
      msgCache.general = Object.keys(g).sort().map(k => ({ k, ...g[k] }));
    }
    renderRooms();
  } catch {}
}
function presenceTick() {
  if (!inited || !me() || document.hidden) return;
  dbq('users/' + me(), { method: 'PATCH', body: JSON.stringify({ lastSeen: Date.now() }) }).catch(() => {});
}
function msgTick() {
  if (document.body.dataset.view !== 'panel' || !user() || document.hidden) return;
  if (inited !== user().email) { msgInit(); return; }
  loadMsgs();
  if (++tickN % 5 === 0) { loadMembers().catch(() => {}); pollInbox(); presenceTick(); }
}
setInterval(msgTick, 4000);

/* ---------- Başlat ---------- */
if (sess && !users[sess]) { sess = null; put('mc_session', null); }
loadRead(); refreshUI(); route(); loadTimes(cityIn.value.trim() || 'Ankara');

/* ============================================================
   Sesli oda — hem sohbet ekranından (🎙) hem "Sesli oda" kartından
   Gerekli: index.html'de voice.js, app.js'ten ÖNCE yüklenmeli.
   ============================================================ */
(function () {
  const card = { join: $('#voiceJoin'), mute: $('#voiceMute'), users: $('#voiceUsers'), sub: $('#voiceSub'), audio: $('#voiceAudio') };
  const chat = { btn: $('#chatVoice'), bar: $('#voiceBar'), text: $('#voiceBarText'), mute: $('#voiceBarMute'), leave: $('#voiceBarLeave') };
  if (!card.join || !chat.btn) return;
  if (!window.MCVoice) {
    console.warn('voice.js yüklenmedi');
    card.join.onclick = chat.btn.onclick = () => toast('Sesli oda dosyası (voice.js) yüklenemedi, sayfayı Ctrl+F5 ile yenile');
    return;
  }

  const SUB = card.sub.textContent;
  const stateTr = { connected: 'bağlı', connecting: 'bağlanıyor…', new: 'bağlanıyor…', checking: 'bağlanıyor…', failed: 'hata', disconnected: 'koptu', closed: 'kapandı', 'bekleniyor': 'bekleniyor…' };
  let muted = false, busy = false, list = [];

  const voice = MCVoice.create({
    base: dbBase,
    getToken: token,
    getUid: me,
    getName: () => user() && user().name,
    container: card.audio,
    onStatus: toast,
    onPeers: l => { list = l; render(); }
  });

  function render() {
    const on = voice.isJoined();
    card.users.innerHTML = '';
    if (on) list.forEach(p => {
      const li = document.createElement('li'), dot = document.createElement('i'), nm = document.createElement('b'), st = document.createElement('small');
      nm.textContent = p.name;
      st.textContent = p.me ? 'sen' : (stateTr[p.state] || p.state);
      if (p.me || p.state === 'connected') li.className = 'ok';
      li.append(dot, nm, st); card.users.append(li);
    });
    card.join.textContent = busy ? 'Bağlanıyor…' : on ? 'Odadan ayrıl' : 'Odaya katıl';
    card.join.classList.toggle('live', on);
    card.join.disabled = busy;
    card.mute.hidden = !on;
    card.mute.textContent = muted ? 'Mikrofonu aç' : 'Mikrofonu kapat';
    card.sub.textContent = on ? 'Sesli odadasın. Yankıyı önlemek için kulaklık kullanman iyi olur.' : SUB;

    chat.btn.classList.toggle('on', on);
    chat.btn.setAttribute('aria-pressed', String(on));
    chat.btn.title = on ? 'Sesli odadan ayrıl' : 'Sesli odaya katıl';
    chat.bar.hidden = !on;
    const n = list.length;
    chat.text.textContent = (muted ? '🔇 Mikrofonun kapalı' : '🎙 Sesli odadasın') + ' · ' + n + ' kişi';
    chat.mute.textContent = muted ? 'Sesi aç' : 'Sustur';
  }

  async function toggle() {
    if (busy) return;
    if (voice.isJoined()) { await voice.leave(); muted = false; render(); return; }
    const u = user();
    if (!u) { openAuth('login'); return; }
    if (!fbOn() || !u.fb || !u.uid) { toast('Sesli oda için çıkış yapıp tekrar giriş yapman gerekiyor'); return; }
    busy = true; render();
    try { await voice.join(); } finally { busy = false; render(); }
  }
  function toggleMute() { muted = !muted; voice.setMuted(muted); render(); }

  card.join.onclick = toggle;
  chat.btn.onclick = toggle;
  card.mute.onclick = toggleMute;
  chat.mute.onclick = toggleMute;
  chat.leave.onclick = toggle;

  // Çıkış yapıldıysa odadan da ayrıl
  setInterval(() => { if (voice.isJoined() && !user()) voice.leave().then(() => { muted = false; render(); }); }, 2000);
  render();
})();
