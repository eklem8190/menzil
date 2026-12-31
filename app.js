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
  NETWORK_ERROR: 'Sunucuya ulaşılamadı. Bağlantını kontrol et.',
  TOKEN_EXPIRED: 'Oturum süresi doldu, tekrar giriş yap.',
  USER_NOT_FOUND: 'Bu hesap bulunamadı.'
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

/* ---------- E-posta doğrulama (Firebase) ---------- */
let ver = null, verCd = null, verPoll = null, verBusy = false, verBlocked = null, verPrompted = null;
async function fbLookup(idToken) {
  const r = await req('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FB.key, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken })
  });
  const j = await r.json();
  if (!r.ok) throw new Error((j.error && j.error.message) || 'HATA');
  return (j.users && j.users[0]) || null;
}
async function fbRefresh(refresh) {
  const r = await req('https://securetoken.googleapis.com/v1/token?key=' + FB.key, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(refresh)
  });
  const j = await r.json();
  if (!r.ok) throw new Error((j.error && j.error.message) || 'Oturum yenilenemedi');
  return { localId: j.user_id, idToken: j.id_token, refreshToken: j.refresh_token, expiresIn: j.expires_in };
}
async function fbSendVerify(idToken) {
  const r = await req('https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=' + FB.key, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestType: 'VERIFY_EMAIL', idToken })
  });
  const j = await r.json();
  if (!r.ok) throw new Error((j.error && j.error.message) || 'HATA');
}
const verMsg = (t, ok) => { const b = $('#verMsg'); b.textContent = t || ''; b.className = 'err' + (ok ? ' ok-txt' : ''); };
function verCooldown(n) {
  clearInterval(verCd); const b = $('#verResend');
  const tick = () => {
    if (n <= 0) { b.disabled = false; b.textContent = 'Maili tekrar gönder'; clearInterval(verCd); return; }
    b.disabled = true; b.textContent = 'Tekrar gönder (' + n + ')'; n--;
  };
  tick(); verCd = setInterval(tick, 1000);
}
function openVerify(o, note) {
  closeAuth(); ver = o;
  $('#verEmail').textContent = o.em;
  verMsg(note || 'Doğrulama maili gönderildi.', !note);
  $('#verOv').classList.add('on'); verCooldown(60);
  clearInterval(verPoll); verPoll = setInterval(() => checkVer(true), 5000);
}
function closeVerify() {
  $('#verOv').classList.remove('on'); clearInterval(verCd); clearInterval(verPoll); ver = null; verBusy = false;
}
async function checkVer(silent) {
  if (!ver || verBusy) return;
  verBusy = true; const o = ver, btn = $('#verCheck');
  if (!silent) btn.disabled = true;
  try {
    const j2 = await fbRefresh(o.j.refreshToken); o.j = j2;
    const info = await fbLookup(j2.idToken);
    if (info && info.emailVerified === true) { verBusy = false; await o.done(j2); return; }
    if (!silent) verMsg('Henüz doğrulanmamış görünüyor. Mailindeki bağlantıya tıkladıktan sonra tekrar dene.');
  } catch (x) { if (!silent) verMsg(fbMsg(x)); }
  verBusy = false; btn.disabled = false;
}
$('#verCheck').onclick = () => checkVer(false);
$('#verResend').onclick = async () => {
  if (!ver) return;
  try {
    const j2 = await fbRefresh(ver.j.refreshToken); ver.j = j2;
    await fbSendVerify(j2.idToken); verMsg('Mail yeniden gönderildi.', true); verCooldown(60);
  } catch (x) { verMsg(fbMsg(x)); }
};
$('#verCancel').onclick = closeVerify;
/* Oturumu açık ama doğrulanmamış eski üyeler için */
async function verifyGate(u) {
  if (!u.fb) return false;
  try {
    const j2 = await fbRefresh(u.fb.refresh), info = await fbLookup(j2.idToken);
    setFb(u, j2); save();
    if (info && info.emailVerified === true) return false;
    verBlocked = u.email;
    if (verPrompted !== u.email) {
      verPrompted = u.email; let note = '';
      try { await fbSendVerify(j2.idToken); } catch (x) { note = fbMsg(x); }
      openVerify({
        em: u.email, j: j2,
        done: async j3 => { setFb(u, j3); save(); closeVerify(); verBlocked = null; verPrompted = null; toast('E-postan doğrulandı'); msgInit(); }
      }, note);
    }
    msgOff('Mesajlaşmak için e-postanı doğrulaman gerekiyor. Mailindeki bağlantıya tıkla, sonra sayfayı yenile.');
    setConn('bad', 'E-posta doğrulanmadı');
    return true;
  } catch { return false; }
}
async function enterAccount(em, pw, j, prof) {
  let u = users[em];
  if (!u) {
    let p = prof;
    if (!p) {
      p = {};
      if (j) try { p = await (await req(dbBase() + '/users/' + j.localId + '.json?auth=' + encodeURIComponent(j.idToken))).json() || {}; } catch {}
    }
    const s = salt();
    u = users[em] = {
      name: p.name || em.split('@')[0], email: em, city: p.city || '', phone: p.phone || '',
      salt: s, hash: await hash(pw, s), created: Date.now(), z: prof ? guest.z : newZ(), notes: [], loc: p.loc || null
    };
    if (prof) { guest = { z: newZ() }; put('mc_guest', guest); }
  }
  if (j) setFb(u, j);
  put('mc_users', users);
  sess = em; put('mc_session', sess); loadRead(); closeAuth(); closeVerify();
  $('#fReg').reset(); $('#fLogin').reset();
  if (u.loc) put('mc_loc', u.loc);
  goPanel(); toast((prof ? 'Hesabın hazır, hoş geldin ' : 'Hoş geldin ') + first(u.name));
  applyLoc(); ensureLoc();
}

$('#fReg').addEventListener('submit', async e => {
  e.preventDefault();
  const em = $('#rEmail').value.trim().toLowerCase(), pw = $('#rPass').value, err = $('#rErr'), btn = e.target.querySelector('button[type=submit]');
  err.textContent = '';
  if (users[em]) { err.textContent = 'Bu e-postayla bu cihazda zaten hesap var. Giriş yapmayı dene.'; return; }
  const cityTxt = $('#rCity').value.trim();
  if (!cityTxt) { err.textContent = 'Şehir seçmek zorunlu. Ezan vakitleri ve kıble şehrine göre hesaplanır.'; return; }
  btn.disabled = true; err.textContent = 'Şehir doğrulanıyor…';
  let loc = null;
  try { loc = await resolveCity(cityTxt); } catch { err.textContent = 'Şehir doğrulanamadı. Bağlantını kontrol edip tekrar dene.'; btn.disabled = false; return; }
  if (!loc) { err.textContent = 'Bu şehri bulamadım. Adı kontrol et; yurt dışı için ülkeyi de yaz (Frankfurt, Almanya).'; btn.disabled = false; return; }
  err.textContent = '';
  const prof = { name: $('#rName').value.trim(), city: loc.label, phone: $('#rTel').value.trim(), loc };
  if (!fbOn()) { btn.disabled = false; return enterAccount(em, pw, null, prof); }
  try {
    let j;
    try { j = await fbAuth('signUp', em, pw); }
    catch (x) {
      if (String(x.message).startsWith('EMAIL_EXISTS')) {
        try { j = await fbAuth('signInWithPassword', em, pw); }
        catch { err.textContent = 'Bu e-posta zaten kayıtlı. Giriş yapmayı dene.'; return; }
      } else { err.textContent = fbMsg(x); return; }
    }
    const info = await fbLookup(j.idToken);
    if (!(info && info.emailVerified === true)) {
      let note = ''; try { await fbSendVerify(j.idToken); } catch (x) { note = fbMsg(x); }
      openVerify({ em, j, done: j2 => enterAccount(em, pw, j2, prof) }, note);
      return;
    }
    await enterAccount(em, pw, j, prof);
  } catch (x) { err.textContent = fbMsg(x); }
  finally { btn.disabled = false; }
});

$('#fLogin').addEventListener('submit', async e => {
  e.preventDefault();
  const em = $('#lEmail').value.trim().toLowerCase(), pw = $('#lPass').value, err = $('#lErr'), btn = e.target.querySelector('button[type=submit]');
  err.textContent = '';
  const u = users[em];
  if (u && u.hash !== await hash(pw, u.salt)) { err.textContent = 'E-posta veya şifre hatalı.'; return; }
  if (!fbOn()) {
    if (!u) { err.textContent = 'E-posta veya şifre hatalı.'; return; }
    return enterAccount(em, pw, null);
  }
  btn.disabled = true;
  try {
    let j;
    try { j = await fbAuth('signInWithPassword', em, pw); }
    catch (x) {
      if (!u || String(x.message).startsWith('USER_DISABLED')) { err.textContent = fbMsg(x); return; }
      return enterAccount(em, pw, null);   // yalnızca bu cihazdaki eski hesap
    }
    const info = await fbLookup(j.idToken);
    if (!(info && info.emailVerified === true)) {
      let note = ''; try { await fbSendVerify(j.idToken); } catch (x) { note = fbMsg(x); }
      openVerify({ em, j, done: j2 => enterAccount(em, pw, j2) }, note);
      return;
    }
    await enterAccount(em, pw, j);
  } catch (x) { err.textContent = fbMsg(x); }
  finally { btn.disabled = false; }
});

let room = null, inited = null, members = {}, lastSig = null, tickN = 0, readMap = {}, msgCache = {};
function resetMsg() { verBlocked = null; verPrompted = null; room = null; inited = null; lastSig = null; members = {}; msgCache = {}; readMap = {}; roomList = {}; isAdm = false; }
function loadRead() { readMap = get('mc_read_' + (user() ? user().email : 'guest'), {}); }
function saveRead() { put('mc_read_' + (user() ? user().email : 'guest'), readMap); }
function logout() {
  try { endCall(); } catch {}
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
    renderNotes(); updateMyAv();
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
  fillSettings();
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

/* ---------- Konum (şehir), namaz vakitleri ---------- */
const VK = [['Fajr', 'İmsak'], ['Sunrise', 'Güneş'], ['Dhuhr', 'Öğle'], ['Asr', 'İkindi'], ['Maghrib', 'Akşam'], ['Isha', 'Yatsı']];
let vkState = null, lastVk = 0;
const DEFAULT_LOC = { label: 'Ankara, Türkiye', name: 'Ankara', lat: 39.9199, lon: 32.8543, tz: 'Europe/Istanbul', cc: 'TR' };
const normTr = s => String(s || '').toLocaleLowerCase('tr').trim();
const curLoc = () => (user() && user().loc) || get('mc_loc', null) || DEFAULT_LOC;
const cityIn = $('#cityIn');
function toMin(s) { const [h, m] = String(s).split(':'); return (+h) * 60 + (+m); }
function fmtMin(n) { return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); }
/* Şehrin kendi saat diliminde şimdiki dakika ve tarih (başka şehre bakınca da doğru sayım için) */
function nowIn(tz) {
  const pad = n => String(n).padStart(2, '0');
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    const g = t => +p.find(x => x.type === t).value;
    return { min: (g('hour') % 24) * 60 + g('minute'), date: g('year') + '-' + pad(g('month')) + '-' + pad(g('day')), dmy: pad(g('day')) + '-' + pad(g('month')) + '-' + g('year') };
  } catch {
    const d = new Date();
    return { min: d.getHours() * 60 + d.getMinutes(), date: dk(), dmy: pad(d.getDate()) + '-' + pad(d.getMonth() + 1) + '-' + d.getFullYear() };
  }
}
/* Şehir adını koordinata çevirir (Open-Meteo, anahtar gerekmez). Bulunamazsa null, ağ hatasında fırlatır. */
async function resolveCity(txt) {
  const parts = String(txt).split(',').map(s => s.trim()).filter(Boolean);
  if (!parts.length) return null;
  const key = 'mc_geo_' + normTr(parts.join(','));
  const hit = get(key, null); if (hit) return hit;
  const r = await req('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(parts[0]) + '&count=10&language=tr&format=json');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  let list = j.results || [];
  if (parts[1]) { const w = normTr(parts[1]); list = list.filter(x => [x.country, x.admin1, x.country_code].some(v => normTr(v).includes(w))); }
  const x = list[0]; if (!x) return null;
  const loc = { label: [x.name, x.country].filter(Boolean).join(', ').slice(0, 60), name: x.name, lat: x.latitude, lon: x.longitude, tz: x.timezone || '', cc: x.country_code || '' };
  put(key, loc); return loc;
}
function updateCountdown() {
  if (!vkState) return;
  const m = nowIn(vkState.loc.tz).min, [k] = VK[vkState.nx];
  const diff = (toMin(vkState.t[k]) - m + 1440) % 1440;
  $('#vkCount').textContent = diff > 0 ? fmtMin(diff) : '';
}
async function loadTimes(loc) {
  loc = loc || curLoc(); lastVk = Date.now();
  const box = $('#times'), msg = $('#vkMsg'); msg.textContent = 'Vakitler yükleniyor…';
  const n = nowIn(loc.tz);
  try {
    const key = 'mc_vk2_' + loc.lat.toFixed(2) + '_' + loc.lon.toFixed(2) + '_' + n.date;
    let t = get(key, null);
    if (!t) {
      const r = await req('https://api.aladhan.com/v1/timings/' + n.dmy + '?latitude=' + loc.lat + '&longitude=' + loc.lon + '&method=13' + (loc.tz ? '&timezonestring=' + encodeURIComponent(loc.tz) : ''));
      const j = await r.json(); if (!j.data || !j.data.timings) throw 0;
      t = j.data.timings; put(key, t);
      try { Object.keys(localStorage).filter(k => k.startsWith('mc_vk') && !k.endsWith(n.date)).forEach(k => localStorage.removeItem(k)); } catch {}
    }
    let nx = VK.findIndex(([k]) => toMin(t[k]) > n.min); if (nx < 0) nx = 0;
    vkState = { t, nx, loc, date: n.date };
    box.innerHTML = VK.map(([k, nm], i) => `<div class="time ${i === nx ? 'next' : ''}"><span>${nm}</span><b>${String(t[k]).slice(0, 5)}</b><i>${i === nx ? 'SIRADAKİ' : ''}</i></div>`).join('');
    msg.textContent = 'Sıradaki: ' + VK[nx][1] + ' · Diyanet';
    updateCountdown(); ezTick();
  } catch {
    box.innerHTML = ''; vkState = null;
    msg.textContent = 'Vakitler yüklenemedi. Bağlantını kontrol et.';
    $('#vkCount').textContent = '';
  }
}
function applyLoc() { qb.loc = null; cityIn.value = curLoc().label; loadTimes(curLoc()); renderQibla(); }
function setLoc(loc) {
  put('mc_loc', loc);
  const u = user();
  if (u) {
    u.loc = loc; u.city = loc.label; save();
    if (u.uid && inited === u.email) dbq('users/' + u.uid, { method: 'PATCH', body: JSON.stringify({ city: loc.label }) }).catch(() => {});
    refreshUI();
  }
  applyLoc();
}
cityIn.addEventListener('change', async () => {
  const c = cityIn.value.trim(), msg = $('#vkMsg');
  if (!c || normTr(c) === normTr(curLoc().label)) { cityIn.value = curLoc().label; return; }
  msg.textContent = 'Şehir aranıyor…';
  let loc = null;
  try { loc = await resolveCity(c); } catch { msg.textContent = 'Şehir aranamadı. Bağlantını kontrol et.'; cityIn.value = curLoc().label; return; }
  if (!loc) { msg.textContent = 'Şehir bulunamadı. Yurt dışı için ülkeyi de yaz (Frankfurt, Almanya).'; cityIn.value = curLoc().label; return; }
  setLoc(loc);
});
cityIn.addEventListener('keydown', e => { if (e.key === 'Enter') cityIn.blur(); });
setInterval(updateCountdown, 30000);

/* Şehir seçimi zorunlu: eski üyelerde veya çözülemeyen şehirde kapı açılır */
async function ensureLoc() {
  const u = user(); if (!u || u.loc) return;
  if (u.city) {
    try { const l = await resolveCity(u.city); if (l) { setLoc(l); return; } } catch {}
  }
  $('#cgIn').value = u.city || ''; $('#cgErr').textContent = ''; $('#cityOv').classList.add('on');
  setTimeout(() => $('#cgIn').focus(), 50);
}
$('#cgSave').onclick = async () => {
  const v = $('#cgIn').value.trim(), err = $('#cgErr'), btn = $('#cgSave');
  if (!v) { err.textContent = 'Şehir yazman gerekiyor.'; return; }
  btn.disabled = true; err.textContent = 'Şehir doğrulanıyor…';
  try {
    const loc = await resolveCity(v);
    if (!loc) { err.textContent = 'Bu şehri bulamadım. Adı kontrol et; yurt dışı için ülkeyi de yaz.'; return; }
    err.textContent = ''; $('#cityOv').classList.remove('on'); setLoc(loc); toast('Şehir kaydedildi: ' + loc.label);
  } catch { err.textContent = 'Doğrulanamadı. Bağlantını kontrol edip tekrar dene.'; }
  finally { btn.disabled = false; }
};
$('#cgIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('#cgSave').click(); });
$('#cgOut').onclick = () => { $('#cityOv').classList.remove('on'); logout(); };

/* ---------- Kıble pusulası ---------- */
const KAABA = { lat: 21.422487, lon: 39.826206 };
const DIRS8 = ['Kuzey', 'Kuzeydoğu', 'Doğu', 'Güneydoğu', 'Güney', 'Güneybatı', 'Batı', 'Kuzeybatı'];
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
function qiblaBearing(lat, lon) {
  const p1 = rad(lat), p2 = rad(KAABA.lat), dl = rad(KAABA.lon - lon);
  return (deg(Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl))) + 360) % 360;
}
function distKm(lat, lon) {
  const a = Math.sin(rad(KAABA.lat - lat) / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(KAABA.lat)) * Math.sin(rad(KAABA.lon - lon) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
const qb = { loc: null, h: null, on: false, got: false, aligned: false };
(function () {
  let h = '<circle cx="120" cy="120" r="110" class="qb-ring"/><circle cx="120" cy="120" r="80" class="qb-ring2"/>';
  for (let a = 0; a < 360; a += 10) h += `<line x1="120" y1="12" x2="120" y2="${a % 30 ? 20 : 26}" transform="rotate(${a} 120 120)" class="qb-tick"/>`;
  [['K', 0], ['D', 90], ['G', 180], ['B', 270]].forEach(([t, a]) => { h += `<text x="120" y="48" text-anchor="middle" transform="rotate(${a} 120 120)" class="qb-c${a ? '' : ' n'}">${t}</text>`; });
  h += '<g id="qbMark"><line x1="120" y1="120" x2="120" y2="78" class="qb-line"/><rect x="107" y="58" width="26" height="26" rx="4" class="qb-kaaba"/><path d="M107 67h26" class="qb-band"/></g><circle cx="120" cy="120" r="4" class="qb-dot"/>';
  $('#qbRose').innerHTML = h;
})();
function qbPaint() {
  const l = qb.loc || curLoc(), b = qiblaBearing(l.lat, l.lon), h = qb.h == null ? 0 : qb.h;
  $('#qbRose').setAttribute('transform', 'rotate(' + (-h).toFixed(1) + ' 120 120)');
  $('#qbMark').setAttribute('transform', 'rotate(' + b.toFixed(1) + ' 120 120)');
  const ok = qb.on && qb.h != null && Math.abs(((b - h + 540) % 360) - 180) <= 4;
  $('#qibla').classList.toggle('ok', ok);
  if (ok && !qb.aligned && navigator.vibrate) navigator.vibrate(30);
  qb.aligned = ok;
}
function renderQibla() {
  const l = qb.loc || curLoc(), b = qiblaBearing(l.lat, l.lon);
  $('#qbDeg').textContent = Math.round(b) + '°';
  $('#qbDir').textContent = ' ' + DIRS8[Math.round(b / 45) % 8] + ' yönü';
  $('#qbLoc').textContent = l.label + ' · Kâbe\'ye ' + Math.round(distKm(l.lat, l.lon)).toLocaleString('tr-TR') + ' km';
  if (!qb.on) $('#qbMsg').textContent = 'Kuzeyden saat yönünde ' + Math.round(b) + '°. Canlı pusula için başlat düğmesine bas ve telefonu yere paralel tut.';
  qbPaint();
}
function onOri(e) {
  let h = null;
  if (typeof e.webkitCompassHeading === 'number' && !isNaN(e.webkitCompassHeading)) h = e.webkitCompassHeading;
  else if (typeof e.alpha === 'number' && (e.absolute === true || e.type === 'deviceorientationabsolute')) h = (360 - e.alpha) % 360;
  if (h == null) return;
  qb.got = true;
  if (qb.h == null) qb.h = h; else qb.h = (qb.h + (((h - qb.h + 540) % 360) - 180) * 0.3 + 360) % 360;
  qbPaint();
}
function qbStop() {
  removeEventListener('deviceorientationabsolute', onOri, true); removeEventListener('deviceorientation', onOri, true);
  qb.on = false; qb.h = null; qb.aligned = false; $('#qbStart').textContent = 'Pusulayı başlat'; renderQibla();
}
async function qbStart() {
  if (qb.on) return qbStop();
  const msg = t => { $('#qbMsg').textContent = t; }, DO = window.DeviceOrientationEvent;
  if (!DO) return msg('Bu tarayıcıda pusula sensörü yok. Yönü, yukarıdaki dereceyle gerçek bir pusulaya göre bulabilirsin.');
  if (typeof DO.requestPermission === 'function') {
    try { if (await DO.requestPermission() !== 'granted') return msg('Pusula izni verilmedi. Safari ayarlarından hareket ve yön erişimine izin ver.'); }
    catch { return msg('Pusula izni alınamadı. Sayfa https üzerinden açılmış olmalı.'); }
  }
  qb.on = true; qb.got = false; qb.h = null;
  addEventListener('deviceorientationabsolute', onOri, true); addEventListener('deviceorientation', onOri, true);
  $('#qbStart').textContent = 'Pusulayı durdur';
  msg('Telefonu yere paralel tut, yavaşça çevir. Kâbe simgesi üst noktaya gelince kıbleye dönüksün.');
  setTimeout(() => { if (qb.on && !qb.got) { qbStop(); msg('Bu cihazda pusula sensörü bulunamadı (bilgisayarlarda genelde yoktur). Kıble yönü: kuzeyden saat yönünde ' + Math.round(qiblaBearing((qb.loc || curLoc()).lat, (qb.loc || curLoc()).lon)) + '°.'); } }, 3000);
}
$('#qbStart').onclick = qbStart;
$('#qbGeo').onclick = () => {
  if (!navigator.geolocation) return toast('Bu tarayıcı konumu desteklemiyor');
  navigator.geolocation.getCurrentPosition(p => { qb.loc = { label: 'Bulunduğum konum', lat: p.coords.latitude, lon: p.coords.longitude }; renderQibla(); toast('Kıble bulunduğun konuma göre hesaplandı'); }, () => toast('Konum izni verilmedi'), { enableHighAccuracy: true, timeout: 10000 });
};
document.addEventListener('visibilitychange', () => { if (document.hidden && qb.on) qbStop(); });

/* ---------- Ezan bildirimi ---------- */
const EZ_V = [['Fajr', 'İmsak'], ['Dhuhr', 'Öğle'], ['Asr', 'İkindi'], ['Maghrib', 'Akşam'], ['Isha', 'Yatsı']];
let EZ = { on: false, off: 0, snd: true, ...get('mc_ezan', {}) };
EZ.v = { Fajr: 1, Dhuhr: 1, Asr: 1, Maghrib: 1, Isha: 1, ...(EZ.v || {}) };
const saveEz = () => put('mc_ezan', EZ);
let ezAudio = null;
async function ezPermission() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'default') { try { await Notification.requestPermission(); } catch {} }
  return Notification.permission;
}
function ezState() {
  const p = !('Notification' in window) ? 'unsupported' : Notification.permission, el = $('#ezState');
  el.textContent = p === 'granted' ? 'Bildirim izni var. Ezan vakti site açıkken (arka sekmede de) bildirim gelir.'
    : p === 'denied' ? 'Tarayıcı bildirimi engelli. Adres çubuğundaki site ayarlarından izin ver; o zamana kadar sadece ekranda uyarı ve ses olur.'
    : p === 'unsupported' ? 'Bu tarayıcı sistem bildirimi desteklemiyor; ekranda uyarı ve ses olur.'
    : 'Açınca tarayıcı bildirim izni isteyecek.';
}
function ezFill() {
  $('#ezOn').checked = !!EZ.on; $('#ezOff').value = String(EZ.off || 0); $('#ezSnd').checked = EZ.snd !== false;
  const box = $('#ezV'); box.innerHTML = '';
  EZ_V.forEach(([k, tr]) => {
    const l = document.createElement('label'), c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!EZ.v[k];
    c.onchange = () => { EZ.v[k] = c.checked ? 1 : 0; saveEz(); };
    l.append(c, ' ' + tr); box.append(l);
  });
  ezState();
}
$('#ezOn').onchange = async e => { EZ.on = e.target.checked; saveEz(); if (EZ.on) await ezPermission(); ezState(); };
$('#ezOff').onchange = e => { EZ.off = +e.target.value; saveEz(); };
$('#ezSnd').onchange = e => { EZ.snd = e.target.checked; saveEz(); };
function ezStopAudio() { if (ezAudio) { try { ezAudio.pause(); } catch {} ezAudio = null; } $('#ezStop').hidden = true; }
$('#ezStop').onclick = ezStopAudio;
/* ezan.mp3 dosyası varsa onu çalar, yoksa çan sesi çalar */
function ezSound(adhan) {
  if (EZ.snd === false) return;
  const fall = () => playTone('chime', Math.max(SND.vol, 60));
  if (!adhan) return fall();
  try {
    ezStopAudio();
    const a = new Audio('ezan.mp3'); a.volume = Math.min(1, SND.vol / 100); ezAudio = a; a.onended = ezStopAudio;
    a.play().then(() => { if (ezAudio === a) $('#ezStop').hidden = false; }).catch(() => { ezAudio = null; fall(); });
  } catch { fall(); }
}
async function ezNotify(title, body, tag) {
  toast(title + ' · ' + body);
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg && reg.showNotification) { await reg.showNotification(title, { body, tag, renotify: true, vibrate: [200, 100, 200] }); return; }
  } catch {}
  try { new Notification(title, { body, tag }); } catch {}
}
function ezFire(title, body, tag, adhan) { ezNotify(title, body, tag); ezSound(adhan); }
$('#ezTest').onclick = async () => { await ezPermission(); ezState(); ezFire('Test bildirimi', 'Ezan bildirimleri böyle görünecek.', 'ez-test', false); };
function ezTick() {
  if (!vkState) { if (Date.now() - lastVk > 60000) loadTimes(); return; }
  const n = nowIn(vkState.loc.tz);
  if (n.date !== vkState.date) { loadTimes(vkState.loc); return; }
  if (!EZ.on) return;
  const fired = get('mc_ezan_fired', {}), off = +EZ.off || 0, place = vkState.loc.name || vkState.loc.label;
  let dirty = false;
  Object.keys(fired).forEach(k => { if (!k.startsWith(n.date)) { delete fired[k]; dirty = true; } });
  EZ_V.forEach(([k, tr]) => {
    if (!EZ.v[k] || !vkState.t[k]) return;
    const late = n.min - (toMin(vkState.t[k]) - off), id = n.date + '_' + k + '_' + off;
    if (late < 0 || late > 3 || fired[id]) return;
    fired[id] = 1; dirty = true;
    const hm = String(vkState.t[k]).slice(0, 5);
    if (off) ezFire(tr + ' vaktine ' + off + ' dk kaldı', place + ' · ' + hm, 'ez-' + k, false);
    else ezFire(tr + ' ezanı vakti', place + ' için ' + tr + ' vakti girdi · ' + hm, 'ez-' + k, true);
  });
  if (dirty) put('mc_ezan_fired', fired);
}
setInterval(ezTick, 15000);
function registerSW() { if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {}); }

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
let ranks = {}, rankDefs = {}, roomList = {}, isAdm = false;
function badgeFor(uid) {
  const f = document.createDocumentFragment(), g = ranks[uid] || {}, d = rankDefs[g.r];
  if (g.g === 'e' || g.g === 'k') {
    const s = document.createElement('span'); s.className = 'gen ' + g.g;
    s.textContent = g.g === 'e' ? '♂' : '♀'; s.title = g.g === 'e' ? 'Erkek' : 'Kadın'; f.append(s);
  }
  if (d && d.n) {
    const s = document.createElement('span'); s.className = 'rk';
    const c = /^#[0-9a-f]{6}$/i.test(d.c || '') ? d.c : '#c9a45c';
    s.style.color = c; s.style.background = c + '26'; if (c === '#000001') s.classList.add('rgb'); s.textContent = d.n; f.append(s);
  }
  return f;
}
function seenText(m) {
  if (online(m)) return 'çevrimiçi';
  if (!m || typeof m.lastSeen !== 'number' || !m.lastSeen) return 'çevrimdışı';
  const d = new Date(m.lastSeen), now = new Date(), y = new Date(); y.setDate(y.getDate() - 1);
  const hm = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const day = d.toDateString() === now.toDateString() ? 'bugün ' + hm
    : d.toDateString() === y.toDateString() ? 'dün ' + hm
    : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ' ' + hm;
  return 'çevrimdışı · son görülme ' + day;
}
const dmPath = id => { const a = me(), b = id; return 'dm/' + (a < b ? a : b) + '/' + (a < b ? b : a); };
function msgOff(text) {
  $('#mg').style.display = 'none'; $('#msgOff').style.display = 'block';
  if (text) $('#msgOffText').textContent = text;
}
async function msgInit() {
  const u = user(); if (!u || inited === u.email) return;
  if (verBlocked === u.email) return;
  if (!fbOn()) return msgOff('Bağlantı ayarlarından Web API anahtarı ve Realtime Database adresini girin.');
  if (!u.fb) return msgOff('Mesajlaşma için çıkış yapıp tekrar giriş yapman gerekiyor.');
  if (!u.uid) return msgOff('Hesabın sunucuya bağlı değil. Çıkış yapıp tekrar giriş yap.');
  $('#mg').style.display = ''; $('#msgOff').style.display = 'none';
  setConn('', 'Bağlanıyor…');
  try {
    await dbq('users/' + u.uid, { method: 'PATCH', body: JSON.stringify({ name: u.name, city: u.city || '' }) });
    inited = u.email;
    await loadMembers();
    dbq('admins/' + u.uid).then(v => { isAdm = v === true; updateRoomDel(); }).catch(() => {});
    openRoom('general', 'Genel sohbet', 'Tüm üyeler ✦', true);
    setConn('ok', 'Bağlı · mesajlar açık');
    presenceTick(); pollInbox();
  } catch {
    if (await verifyGate(u)) return;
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
  try { [ranks, rankDefs] = (await Promise.all([dbq('ranks'), dbq('rankdefs')])).map(x => x || {}); }
  catch { ranks = {}; rankDefs = {}; }
  try { roomList = await dbq('rooms') || {}; } catch { roomList = {}; }
  if (room && room.startsWith('roomMsgs/') && !roomList[room.slice(9)]) { toast('Bu oda silinmiş'); openRoom('general', 'Genel sohbet', 'Tüm üyeler ✦', true); }
  if (room && room !== 'general') { const pr = peerOf(room); if (pr && members[pr]) $('#chatSub').textContent = roomInfo(pr).sub; }
  renderRooms();
  syncPhotos().catch(() => {});
}
function roomInfo(id) {
  if (id === 'general') return { name: 'Genel sohbet', sub: 'Tüm üyeler ✦', gen: true };
  if (id.startsWith('roomMsgs/')) { const rm = roomList[id.slice(9)] || {}; return { name: rm.n || 'Oda', sub: 'Oda · ' + ((members[rm.o] || {}).name || 'Üye') + ' açtı', gen: true, ic: '#' }; }
  const m = members[id] || {};
  return { name: m.name || 'Üye', sub: [m.city, seenText(m)].filter(Boolean).join(' · '), gen: false };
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
    if (info.gen) av.textContent = info.ic || '✦'; else paintAv(av, peer, info.name);
    if (!info.gen) { const dt = document.createElement('i'); dt.className = 'dot' + (online(members[peer]) ? '' : ' off'); av.append(dt); }
    const meta = document.createElement('div'); meta.className = 'meta';
    const nm = document.createElement('b'); nm.textContent = info.name;
    if (!info.gen) nm.append(badgeFor(peer));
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
        openRoom(id, m.name || 'Üye', roomInfo(peer).sub);
      }
    };
    ul.append(b);
  };
  add('general', roomInfo('general'));
  Object.keys(roomList).filter(id => roomList[id] && roomList[id].n).sort((a, b) => roomList[a].n.localeCompare(roomList[b].n, 'tr'))
    .forEach(id => add('roomMsgs/' + id, roomInfo('roomMsgs/' + id)));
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
  typingClear(); typShown = false; showTyping([]);
  room = id; lastSig = null; clearAttach();
  $('#chatTitle').textContent = title; $('#chatSub').textContent = sub || '';
  if (id !== 'general' && peerOf(id)) $('#chatTitle').append(badgeFor(peerOf(id)));
  repaintChatAv(id, title); $('#chatCall').hidden = !peerOf(id); renderCall(); updateRoomDel();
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
    noteNew(r, msgCache[r]);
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
        paintAv(av, m.f, (members[m.f] || {}).name || 'Üye'); row.append(av);
      }
      const bub = document.createElement('div'); bub.className = 'bub' + (mine ? ' mine' : '');
      fillBubble(bub, m, () => { if (near) body.scrollTop = body.scrollHeight; });
      if (mine) bub.append(delBtn(r, k, m));
      const sm = document.createElement('small');
      const nm = mine ? 'Sen' : ((members[m.f] || {}).name || 'Üye');
      sm.textContent = nm;
      sm.append(badgeFor(m.f), ' · ' + new Date(m.d || 0).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }));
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
    if (room !== 'general' && peerOf(room)) dbPut('inbox/' + peerOf(room) + '/' + me(), Date.now()).catch(() => {});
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
    const peers = new Set();
    try { Object.keys(await dbq('inbox/' + me()) || {}).forEach(p => peers.add(p)); } catch {}
    try { Object.keys(await dbq('dm/' + me(), null, '&shallow=true') || {}).forEach(p => peers.add(p)); } catch {}
    await Promise.all([...peers].map(async peer => {
      const r = dmPath(peer);
      if (r === room && !document.hidden) return;
      try {
        const t = await dbq(r, null, '&orderBy=%22$key%22&limitToLast=20') || {};
        msgCache[r] = Object.keys(t).sort().map(k => ({ k, ...t[k] }));
        noteNew(r, msgCache[r]);
      } catch {}
    }));
    if (room !== 'general' || document.hidden) {
      const g = await dbq('general', null, '&orderBy=%22$key%22&limitToLast=40') || {};
      msgCache.general = Object.keys(g).sort().map(k => ({ k, ...g[k] }));
      noteNew('general', msgCache.general);
    }
    await Promise.all(Object.keys(roomList).slice(0, 15).map(async id => {
      const r = 'roomMsgs/' + id; if (r === room && !document.hidden) return;
      try {
        const t = await dbq(r, null, '&orderBy=%22$key%22&limitToLast=20') || {};
        msgCache[r] = Object.keys(t).sort().map(k => ({ k, ...t[k] }));
        noteNew(r, msgCache[r]);
      } catch {}
    }));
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

/* ============================================================
   v6 — profil fotoğrafı, bildirim sesi, mesaj silme yardımcıları, 1'e 1 sesli arama
   ============================================================ */
const peerOf = r => (r && r.startsWith('dm/')) ? r.split('/').slice(1).find(x => x !== me()) : null;

/* ---------- Profil fotoğrafı ---------- */
const photoCache = {}, photoVer = {};
try { const s = JSON.parse(localStorage.getItem('mc_ph') || '{}'); Object.keys(s).forEach(k => { if (s[k] && s[k].s) { photoCache[k] = s[k].s; photoVer[k] = s[k].v; } }); } catch {}
function savePhotoCache() {
  try { const o = {}; Object.keys(photoCache).forEach(k => { o[k] = { v: photoVer[k], s: photoCache[k] }; }); localStorage.setItem('mc_ph', JSON.stringify(o)); } catch {}
}
function paintAv(el, uid, name) {
  el.dataset.uid = uid || '';
  const src = uid && photoCache[uid];
  el.textContent = '';
  if (src) { const i = document.createElement('img'); i.src = src; i.alt = ''; el.append(i); el.classList.add('has-img'); }
  else { el.textContent = initial(name); el.classList.remove('has-img'); }
}
function repaintChatAv(id, title) {
  const el = $('#chatAv'); if (!el) return;
  if (!peerOf(id)) { el.classList.remove('has-img'); el.textContent = id === 'general' ? '✦' : '#'; }
  else paintAv(el, peerOf(id), title);
}
function updateMyAv() {
  const u = user(); if (!u) return;
  ['#myAv', '#setAv'].forEach(s => { const el = $(s); if (el) paintAv(el, u.uid, u.name); });
}
async function syncPhotos() {
  let changed = false;
  const jobs = Object.keys(members).map(async uid => {
    const pv = (members[uid] || {}).pv || 0;
    if (!pv) { if (photoCache[uid]) { delete photoCache[uid]; delete photoVer[uid]; changed = true; } return; }
    if (photoVer[uid] === pv && photoCache[uid]) return;
    try {
      const s = await dbq('photos/' + uid);
      if (typeof s === 'string' && s.startsWith('data:image/')) { photoCache[uid] = s; photoVer[uid] = pv; changed = true; }
    } catch {}
  });
  await Promise.all(jobs);
  if (changed) { savePhotoCache(); photosChanged(); }
}
function photosChanged() {
  renderRooms(); updateMyAv();
  if (room) { repaintChatAv(room, $('#chatTitle').textContent); lastSig = null; loadMsgs(); }
}
async function shrinkSquare(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error('Bu fotoğraf okunamadı'); }
  const side = Math.min(bmp.width, bmp.height), sx = (bmp.width - side) / 2, sy = (bmp.height - side) / 2;
  let size = 192, q = .82;
  for (let i = 0; i < 6; i++) {
    const c = document.createElement('canvas'); c.width = c.height = Math.round(size);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bmp, sx, sy, side, side, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', q);
    if (url.length <= 44000) return url;
    size *= .85; q = Math.max(.5, q - .08);
  }
  throw new Error('Fotoğraf çok büyük');
}
async function setPhoto(file) {
  if (!file) return;
  if (!user() || !inited || !me()) return toast('Önce mesajlaşmaya bağlanman gerekiyor');
  if (!(file.type || '').startsWith('image/')) return toast('Lütfen bir fotoğraf seç');
  try {
    const data = await shrinkSquare(file), pv = Date.now();
    await dbPut('photos/' + me(), data);
    await dbq('users/' + me(), { method: 'PATCH', body: JSON.stringify({ pv }) });
    photoCache[me()] = data; photoVer[me()] = pv;
    if (members[me()]) members[me()].pv = pv;
    savePhotoCache(); photosChanged(); toast('Profil fotoğrafın güncellendi');
  } catch (e) {
    toast(/HTTP 40[13]/.test(String(e.message)) ? 'Kaydedilemedi: Firebase kurallarını güncelleyip yayınlaman gerekiyor' : 'Kaydedilemedi: ' + (e.message || e));
  }
}
async function removePhoto() {
  if (!user() || !inited || !me()) return;
  try {
    await dbq('photos/' + me(), { method: 'DELETE' });
    await dbq('users/' + me(), { method: 'PATCH', body: JSON.stringify({ pv: 0 }) });
    delete photoCache[me()]; delete photoVer[me()];
    if (members[me()]) members[me()].pv = 0;
    savePhotoCache(); photosChanged(); toast('Profil fotoğrafı kaldırıldı');
  } catch { toast('Kaldırılamadı'); }
}
$('#ppPick').onclick = () => $('#pIn').click();
$('#pIn').addEventListener('change', e => { setPhoto(e.target.files[0]); e.target.value = ''; });
$('#ppDel').onclick = removePhoto;
$('#myAv').onclick = openSettings;

/* ---------- Bildirim sesi ---------- */
let SND = { on: true, tone: 'ding', vol: 70, ...get('mc_snd', {}) };
let actx = null;
function audioCtx() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => audioCtx(), { once: true }));
const TONES = { ding: [[880, 0, .18], [1320, .12, .32]], pop: [[520, 0, .07], [780, .06, .12]], chime: [[659, 0, .25], [784, .15, .25], [988, .3, .45]] };
function playTone(name, vol) {
  const c = audioCtx(); if (!c) return;
  const now = c.currentTime;
  (TONES[name] || TONES.ding).forEach(([f, t, d]) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, now + t);
    g.gain.exponentialRampToValueAtTime(Math.max(.002, vol / 100 * .5), now + t + .02);
    g.gain.exponentialRampToValueAtTime(.0001, now + t + d);
    o.connect(g); g.connect(c.destination); o.start(now + t); o.stop(now + t + d + .05);
  });
}
const ping = () => { if (SND.on) playTone(SND.tone, SND.vol); };
const heard = {};
function noteNew(r, list) {
  if (!list || !list.length) { if (heard[r] === undefined) heard[r] = ''; return; }
  const last = list[list.length - 1].k, prev = heard[r];
  heard[r] = last;
  if (prev === undefined) return;
  if (list.some(m => m.k > prev && m.f !== me())) ping();
}
function fillSettings() {
  const u = user(), on = !!(u && u.uid && inited);
  $('#setProfile').hidden = !on;
  if (on) updateMyAv();
  $('#sndOn').checked = !!SND.on; $('#sndTone').value = SND.tone; $('#sndVol').value = SND.vol;
  ezFill();
}
const saveSnd = () => put('mc_snd', SND);
$('#sndOn').onchange = e => { SND.on = e.target.checked; saveSnd(); };
$('#sndTone').onchange = e => { SND.tone = e.target.value; saveSnd(); playTone(SND.tone, SND.vol); };
$('#sndVol').oninput = e => { SND.vol = +e.target.value; saveSnd(); };
$('#sndVol').onchange = () => playTone(SND.tone, SND.vol);
$('#sndTest').onclick = () => playTone(SND.tone, SND.vol);

/* ---------- Mesaj silme ---------- */
function delBtn(r, k, m) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'del'; b.textContent = '🗑'; b.title = 'Mesajı sil'; b.setAttribute('aria-label', 'Mesajı sil');
  b.onclick = async () => {
    if (!confirm('Bu mesaj herkesten silinecek. Emin misin?')) return;
    b.disabled = true;
    try {
      await dbq(r + '/' + k, { method: 'DELETE' });
      if (typeof m.u === 'string' && m.u.startsWith('fb:')) dbq('files/' + m.u.slice(3), { method: 'DELETE' }).catch(() => {});
      if (room === r) { lastSig = null; await loadMsgs(); }
      toast('Mesaj silindi');
    } catch { b.disabled = false; toast('Silinemedi. Firebase kurallarını güncelleyip yayınla.'); }
  };
  return b;
}

/* ---------- 1'e 1 sesli arama ---------- */
let callVoice = null, callPeer = null, callName = '', callSeen = false, callMuted = false, callTimer = null, callStarting = false, callList = [];
let incomingFrom = null, ringIv = null;
window.mcCallActive = () => !!callVoice;

function renderCall() {
  const on = !!callVoice, bar = $('#callBar'); if (!bar) return;
  bar.hidden = !on;
  const btn = $('#chatCall');
  btn.classList.toggle('on', on && callPeer === peerOf(room));
  btn.title = on ? 'Görüşmeyi bitir' : 'Sesli ara';
  if (on) {
    const others = callList.filter(p => !p.me), ok = others.some(p => p.state === 'connected');
    $('#callBarText').textContent = '📞 ' + callName + (ok ? ' ile görüşüyorsun' : others.length ? ' · bağlanıyor…' : ' aranıyor…') + (callMuted ? ' · mikrofon kapalı' : '');
    $('#callBarMute').textContent = callMuted ? 'Sesi aç' : 'Sustur';
  }
}
function onCallPeers(l) {
  callList = l;
  if (l.some(p => !p.me)) callSeen = true;
  else if (callSeen) { toast('Görüşme sona erdi'); endCall(); return; }
  renderCall();
}
async function startCall(peer, name, answering) {
  if (callVoice || callStarting) return;
  if (!window.MCVoice) return toast('Sesli oda dosyası yüklenemedi, sayfayı Ctrl+F5 ile yenile');
  if (window.mcVoiceJoined && window.mcVoiceJoined()) return toast('Önce genel sesli odadan ayrıl');
  const u = user(); if (!u || !inited || !me()) return toast('Önce mesajlaşmaya bağlanman gerekiyor');
  callStarting = true; callPeer = peer; callName = name || 'Üye'; callSeen = false; callMuted = false; callList = [];
  const pair = [me(), peer].sort().join('_');
  const v = MCVoice.create({
    base: dbBase, getToken: token, getUid: me, getName: () => user() && user().name,
    container: $('#callAudio'), roomPath: 'voice/calls/' + pair,
    onStatus: msg => { if (!/katıldın/.test(msg)) toast(msg); },
    onPeers: l => { if (v === callVoice) onCallPeers(l); }
  });
  callVoice = v; renderCall();
  await v.join();
  callStarting = false;
  if (!v.isJoined()) { if (callVoice === v) { callVoice = null; callPeer = null; renderCall(); } return; }
  if (callVoice !== v) { v.leave(); return; }
  if (!answering) {
    try { await dbPut('ring/' + peer + '/' + me(), { n: u.name, t: Date.now() }); }
    catch { toast('Arama başlatılamadı. Firebase kurallarını güncelleyip yayınla.'); endCall(); return; }
  }
  clearTimeout(callTimer);
  callTimer = setTimeout(() => { if (callVoice === v && !callSeen) { toast(answering ? 'Arayan kişi bağlantıyı kapattı' : 'Cevap vermedi'); endCall(); } }, answering ? 30000 : 45000);
}
async function endCall() {
  const v = callVoice, p = callPeer;
  if (!v && !p) return;
  callVoice = null; callPeer = null; callSeen = false; callMuted = false; callList = []; callStarting = false;
  clearTimeout(callTimer);
  renderCall();
  if (p && me()) dbq('ring/' + p + '/' + me(), { method: 'DELETE' }).catch(() => {});
  if (v) await v.leave().catch(() => {});
}
$('#chatCall').onclick = () => {
  if (callVoice) return endCall();
  const peer = peerOf(room); if (!peer) return;
  startCall(peer, (members[peer] || {}).name, false);
};
$('#callBarMute').onclick = () => { callMuted = !callMuted; if (callVoice) callVoice.setMuted(callMuted); renderCall(); };
$('#callBarEnd').onclick = endCall;

function hideIncoming() {
  incomingFrom = null; clearInterval(ringIv); ringIv = null; $('#incoming').hidden = true;
}
function showIncoming(from, name) {
  incomingFrom = from; $('#inName').textContent = name || 'Üye'; $('#incoming').hidden = false;
  const ring = () => playTone('chime', Math.max(SND.vol, 60));
  ring(); clearInterval(ringIv); ringIv = setInterval(ring, 3200);
}
async function pollRing() {
  if (!inited || !me() || document.hidden) return;
  try {
    const r = await dbq('ring/' + me()) || {}, now = Date.now();
    const live = Object.entries(r).filter(([, v]) => v && typeof v.t === 'number' && now - v.t < 60000).sort((a, b) => b[1].t - a[1].t)[0];
    if (!live || callVoice || (window.mcVoiceJoined && window.mcVoiceJoined())) { if (incomingFrom) hideIncoming(); return; }
    if (incomingFrom !== live[0]) showIncoming(live[0], live[1].n || (members[live[0]] || {}).name);
  } catch {}
}
setInterval(pollRing, 2500);
$('#inDecline').onclick = () => {
  const f = incomingFrom; hideIncoming();
  if (f && me()) dbq('ring/' + me() + '/' + f, { method: 'DELETE' }).catch(() => {});
};
$('#inAccept').onclick = () => {
  const f = incomingFrom; if (!f) return;
  const name = $('#inName').textContent; hideIncoming();
  dbq('ring/' + me() + '/' + f, { method: 'DELETE' }).catch(() => {});
  openRoom(dmPath(f), name, ((members[f] || {}).city || ''), true);
  startCall(f, name, true);
};

/* ============================================================
   v8 — oda açma, "yazıyor…" göstergesi
   ============================================================ */
function updateRoomDel() {
  const id = room && room.startsWith('roomMsgs/') ? room.slice(9) : null;
  $('#roomDel').hidden = !(id && roomList[id] && (roomList[id].o === me() || isAdm));
}
$('#roomNew').onclick = () => { const f = $('#roomNewForm'); f.hidden = !f.hidden; if (!f.hidden) $('#roomNewName').focus(); };
$('#roomNewForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!inited || !me()) return toast('Önce mesajlaşmaya bağlanman gerekiyor');
  const n = $('#roomNewName').value.trim().replace(/\s+/g, ' ');
  if (n.length < 2) return toast('Oda adı en az 2 harf olmalı');
  const all = Object.values(roomList).filter(Boolean);
  if (all.some(x => normTr(x.n) === normTr(n))) return toast('Bu isimde bir oda zaten var');
  if (all.filter(x => x.o === me()).length >= 3) return toast('En fazla 3 oda açabilirsin. Birini silip tekrar dene.');
  const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), rec = { n, o: me(), d: Date.now() };
  try {
    await dbPut('rooms/' + id, rec); roomList[id] = rec;
    $('#roomNewName').value = ''; $('#roomNewForm').hidden = true;
    openRoom('roomMsgs/' + id, n, roomInfo('roomMsgs/' + id).sub); toast('Oda açıldı');
  } catch (err) { toast(/HTTP 40[13]/.test(String(err.message)) ? 'Oda açılamadı: Firebase kurallarını güncelleyip yayınla' : 'Oda açılamadı: ' + err.message); }
});
$('#roomDel').onclick = async () => {
  const id = room && room.startsWith('roomMsgs/') ? room.slice(9) : null; if (!id) return;
  if (!confirm('"' + ((roomList[id] || {}).n || 'Oda') + '" odası ve içindeki tüm mesajlar herkesten silinecek. Emin misin?')) return;
  try {
    await dbq('roomMsgs/' + id, { method: 'DELETE' }); await dbq('rooms/' + id, { method: 'DELETE' });
    delete roomList[id]; delete msgCache['roomMsgs/' + id];
    openRoom('general', 'Genel sohbet', 'Tüm üyeler ✦', true); toast('Oda silindi');
  } catch { toast('Oda silinemedi. Firebase kurallarını güncelleyip yayınla.'); }
};

/* "yazıyor…": typing/<oda>/<uid> altına sunucu saati yazılır; değer değiştiği sürece kişi yazıyor sayılır */
const typKey = r => !r ? null : r === 'general' ? 'general' : r.startsWith('roomMsgs/') ? 'r_' + r.slice(9) : r.startsWith('dm/') ? 'dm_' + r.slice(3).replace('/', '_') : null;
let typAt = 0, typOn = false, typShown = false;
const typSeen = {};
function typingPing() {
  const k = typKey(room); if (!k || !inited || !me()) return;
  const n = Date.now(); if (n - typAt < 2500) return;
  typAt = n; typOn = true;
  dbq('typing/' + k + '/' + me(), { method: 'PUT', body: JSON.stringify({ '.sv': 'timestamp' }) }).catch(() => {});
}
function typingClear() {
  if (!typOn) return; typOn = false; typAt = 0;
  const k = typKey(room); if (!k || !me()) return;
  dbq('typing/' + k + '/' + me(), { method: 'DELETE' }).catch(() => {});
}
function showTyping(names) {
  const el = $('#typing'); if (!el) return;
  el.hidden = !names.length;
  if (names.length) $('#typingText').textContent = names.length === 1 ? names[0] + ' yazıyor…' : names.length === 2 ? names[0] + ' ve ' + names[1] + ' yazıyor…' : names.length + ' kişi yazıyor…';
  if (typShown && !names.length && inited) loadMsgs();   // yazan kişi bitirdiyse mesajı hemen getir
  typShown = names.length > 0;
}
async function typingPoll() {
  if (!room || !inited || !me() || document.hidden || document.body.dataset.view !== 'panel') return;
  const k = typKey(room), r = room; if (!k) return;
  try {
    const d = await dbq('typing/' + k) || {};
    if (r !== room) return;
    const now = Date.now(), names = [];
    Object.keys(d).forEach(uid => {
      if (uid === me() || typeof d[uid] !== 'number') return;
      const id = k + '/' + uid, s = typSeen[id];
      if (!s) typSeen[id] = { v: d[uid], at: now - 10000 };   // ilk görüşte eski kayıt sayılır
      else if (s.v !== d[uid]) { s.v = d[uid]; s.at = now; }
      if (now - typSeen[id].at < 6000) names.push(first((members[uid] || {}).name));
    });
    showTyping(names);
  } catch {}
}
setInterval(typingPoll, 2000);
$('#mIn').addEventListener('input', () => { if ($('#mIn').value.trim()) typingPing(); else typingClear(); });
$('#chatForm').addEventListener('submit', () => typingClear());

/* ---------- Başlat ---------- */
if (sess && !users[sess]) { sess = null; put('mc_session', null); }
loadRead(); refreshUI(); route(); applyLoc(); ensureLoc(); registerSW();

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

  /* ----- ekran paylaşımı arayüzü ----- */
  const canShare = !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
  const mkShare = cls => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.hidden = true; b.textContent = '🖥 Ekranı paylaş'; return b; };
  card.share = mkShare('btn'); card.mute.after(card.share);
  chat.share = mkShare('btn ghost sm'); chat.leave.before(chat.share);

  const sst = document.createElement('style');
  sst.textContent = `
#screenWin{position:fixed;right:16px;bottom:16px;z-index:9999;width:min(560px,calc(100vw - 32px));display:flex;flex-direction:column;gap:10px;max-height:calc(100vh - 32px);overflow:auto}
#screenWin[hidden]{display:none}
.sw-tile{background:rgba(10,18,14,.94);border:1px solid var(--line-2,rgba(255,255,255,.2));border-radius:14px;overflow:hidden;box-shadow:0 14px 40px rgba(0,0,0,.5)}
.sw-head{display:flex;align-items:center;gap:8px;padding:8px 12px;font-size:.8rem;color:var(--text,#fff)}
.sw-head span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sw-head button{background:transparent;border:1px solid var(--line,rgba(255,255,255,.2));color:inherit;border-radius:8px;width:28px;height:28px;cursor:pointer}
.sw-tile video{display:block;width:100%;max-height:60vh;background:#000;object-fit:contain}`;
  document.head.append(sst);
  const win = document.createElement('div'); win.id = 'screenWin'; win.hidden = true; document.body.append(win);
  const tiles = new Map();
  function handleScreen(uid, name, stream) {
    let t = tiles.get(uid);
    if (!stream) { if (t) { t.el.remove(); tiles.delete(uid); } win.hidden = !tiles.size; return; }
    if (!t) {
      const el = document.createElement('div'); el.className = 'sw-tile';
      const head = document.createElement('div'); head.className = 'sw-head';
      const title = document.createElement('span');
      const fs = document.createElement('button'); fs.type = 'button'; fs.textContent = '⛶'; fs.title = 'Tam ekran';
      const cl = document.createElement('button'); cl.type = 'button'; cl.textContent = '✕'; cl.title = 'Kapat';
      const video = document.createElement('video'); video.autoplay = true; video.muted = true; video.playsInline = true;
      fs.onclick = () => { const f = video.requestFullscreen || video.webkitRequestFullscreen; if (f) f.call(video); };
      cl.onclick = () => { el.remove(); tiles.delete(uid); win.hidden = !tiles.size; };
      head.append(title, fs, cl); el.append(head, video); win.append(el);
      t = { el, title, video }; tiles.set(uid, t);
    }
    t.title.textContent = (name || 'Üye') + ' ekranını paylaşıyor';
    if (t.video.srcObject !== stream) t.video.srcObject = stream;
    t.video.play().catch(() => {});
    win.hidden = false;
  }
  async function toggleShare() {
    if (voice.isSharing()) { await voice.stopShare(); render(); return; }
    try { await voice.startShare(); }
    catch (e) { if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') toast((e && e.message) || 'Ekran paylaşımı başlatılamadı'); }
    render();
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
    onPeers: l => { list = l; render(); },
    onScreen: (uid, name, stream) => handleScreen(uid, name, stream),
    onShare: () => render()
  });
  window.mcVoiceJoined = () => voice.isJoined();

  function render() {
    const on = voice.isJoined();
    card.users.innerHTML = '';
    if (on) list.forEach(p => {
      const li = document.createElement('li'), dot = document.createElement('div'), nm = document.createElement('b'), st = document.createElement('small');
      nm.textContent = p.name;
      dot.className = 'av av-sm'; paintAv(dot, p.uid, p.name);
      st.textContent = p.me ? 'sen' : (stateTr[p.state] || p.state);
      if (p.me || p.state === 'connected') li.className = 'ok';
      li.append(dot, nm, st); card.users.append(li);
    });
    card.join.textContent = busy ? 'Bağlanıyor…' : on ? 'Odadan ayrıl' : 'Odaya katıl';
    card.join.classList.toggle('live', on);
    card.join.disabled = busy;
    card.mute.hidden = !on;
    card.share.hidden = chat.share.hidden = !(on && canShare);
    const sh = voice.isSharing();
    card.share.textContent = sh ? '⏹ Paylaşımı durdur' : '🖥 Ekranı paylaş';
    chat.share.textContent = sh ? '⏹ Durdur' : '🖥 Paylaş';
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
    if (window.mcCallActive && window.mcCallActive()) { toast('Önce sesli görüşmeyi bitir'); return; }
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
  card.share.onclick = toggleShare;
  chat.share.onclick = toggleShare;

  // Çıkış yapıldıysa odadan da ayrıl
  setInterval(() => { if (voice.isJoined() && !user()) voice.leave().then(() => { muted = false; render(); }); }, 2000);
  render();
})();
