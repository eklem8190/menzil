/* ============================================================
   Menzil Cemaati — yönetim paneli
   app.js'ten SONRA yüklenir. Giriş: site adresinin sonuna #yonetim
   Üç şart aranır: (1) giriş yapılmış olmak, (2) bu cihazda cihaz işareti,
   (3) Firebase'de admins/<uid> = true. Asıl kilit (3) ve veritabanı kurallarıdır.
   ============================================================ */
(function () {
  const HASH = '#yonetim', DEV = 'mc_admin_dev';

  const st = document.createElement('style');
  st.textContent = `
#admin{display:none;position:relative;z-index:2;max-width:1180px;margin:0 auto;padding:42px 24px 90px}
body[data-view=admin] #admin{display:block}
body[data-view=admin] .pub,body[data-view=admin] #panel{display:none!important}
.alist{list-style:none;display:flex;flex-direction:column;gap:8px;max-height:460px;overflow:auto;margin-top:14px}
.alist li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:11px 14px;border:1px solid var(--line);border-radius:13px;font-size:.88rem;font-weight:300}
.alist li>div{min-width:0;flex:1}
.alist li b{display:block;font-weight:500;overflow-wrap:anywhere}
.alist li small{display:block;color:var(--muted);font-size:.72rem;margin-top:3px;overflow-wrap:anywhere}
.alist li.ban b{color:#e59b7e;text-decoration:line-through}
.alist li .btn{flex:none}
@media(max-width:1000px){#admin .pgrid{grid-template-columns:1fr}}`;
  document.head.append(st);

  const sec = document.createElement('main');
  sec.id = 'admin';
  sec.innerHTML = `
  <div class="phead">
    <div><h2>Yönetim</h2><p>Yalnızca yönetici hesabı ve kayıtlı cihaz</p></div>
    <button class="btn ghost sm" id="aHome">← Siteye dön</button>
  </div>
  <div class="stats">
    <div class="glass stat"><b id="aSMem">0</b><span>Üye</span></div>
    <div class="glass stat"><b id="aSOn">0</b><span>Çevrimiçi</span></div>
    <div class="glass stat"><b id="aSMsg">0</b><span>Genel sohbet mesajı</span></div>
    <div class="glass stat"><b id="aSBan">0</b><span>Engelli</span></div>
  </div>
  <div class="pgrid">
    <div class="glass box"><h3>Üyeler</h3><ul class="alist" id="aUsers"></ul></div>
    <div class="glass box">
      <h3>Genel sohbet</h3>
      <div class="zrow"><button class="btn sm" id="aRefresh">Yenile</button><button class="btn ghost sm" id="aClear">Sohbeti temizle</button></div>
      <ul class="alist" id="aMsgs"></ul>
    </div>
  </div>`;
  document.body.insertBefore(sec, document.querySelector('footer'));

  const q = s => sec.querySelector(s);
  const A = {
    users: q('#aUsers'), msgs: q('#aMsgs'),
    sMem: q('#aSMem'), sOn: q('#aSOn'), sMsg: q('#aSMsg'), sBan: q('#aSBan')
  };

  function row(list, title, sub, btnText, onClick, cls) {
    const li = document.createElement('li'); if (cls) li.className = cls;
    const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small');
    b.textContent = title; s.textContent = sub; d.append(b, s);
    li.append(d);
    if (btnText) {
      const btn = document.createElement('button');
      btn.className = 'btn ghost sm'; btn.textContent = btnText;
      btn.onclick = async () => {
        btn.disabled = true;
        try { await onClick(); await load(); }
        catch { toast('İşlem yapılamadı. Kuralları ve yönetici kaydını kontrol et.'); btn.disabled = false; }
      };
      li.append(btn);
    }
    list.append(li);
  }

  async function load() {
    let U, B, G;
    try {
      [U, B, G] = (await Promise.all([
        dbq('users'), dbq('banned'),
        dbq('general', null, '&orderBy=%22$key%22&limitToLast=100')
      ])).map(x => x || {});
    } catch { toast('Yönetim verisi alınamadı'); return; }

    const ids = Object.keys(U).sort((a, b) => (U[a].name || '').localeCompare(U[b].name || '', 'tr'));
    A.sMem.textContent = ids.length;
    A.sOn.textContent = ids.filter(i => online(U[i])).length;
    A.sBan.textContent = Object.keys(B).length;

    A.users.innerHTML = '';
    if (!ids.length) A.users.innerHTML = '<div class="empty">Henüz üye yok.</div>';
    ids.forEach(id => {
      const m = U[id], banned = !!B[id], self = id === me();
      const sub = [m.city, online(m) ? 'çevrimiçi' : '', banned ? 'engelli' : '', self ? 'sen' : ''].filter(Boolean).join(' · ') || '—';
      row(A.users, m.name || 'Üye', sub,
        self ? '' : (banned ? 'Engeli kaldır' : 'Engelle'),
        () => dbq('banned/' + id, banned ? { method: 'DELETE' } : { method: 'PUT', body: 'true' }),
        banned ? 'ban' : '');
    });

    const keys = Object.keys(G).sort().reverse();
    A.sMsg.textContent = keys.length;
    A.msgs.innerHTML = '';
    if (!keys.length) A.msgs.innerHTML = '<div class="empty">Mesaj yok.</div>';
    keys.forEach(k => {
      const m = G[k];
      const who = (U[m.f] || {}).name || 'Üye';
      row(A.msgs, m.t || '', who + ' · ' + new Date(m.d || 0).toLocaleString('tr-TR'),
        'Sil', () => dbq('general/' + k, { method: 'DELETE' }));
    });
  }

  async function open() {
    if (location.hash !== HASH) return;
    const u = user();
    if (!u) return; // app.js giriş penceresini zaten açtı
    const deny = () => { try { history.replaceState(null, '', location.pathname); } catch {} };
    if (localStorage.getItem(DEV) !== '1' || !u.fb || !u.uid) return deny();
    try { if (await dbq('admins/' + u.uid) !== true) return deny(); }
    catch { return deny(); }
    document.body.dataset.view = 'admin';
    scrollTo(0, 0);
    load();
  }

  q('#aHome').onclick = () => { try { history.pushState(null, '', location.pathname); } catch {} route(); scrollTo(0, 0); };
  q('#aRefresh').onclick = load;
  q('#aClear').onclick = async () => {
    if (!confirm('Genel sohbetteki tüm mesajlar silinecek. Emin misin?')) return;
    try { await dbq('general', { method: 'DELETE' }); toast('Genel sohbet temizlendi'); load(); }
    catch { toast('Temizlenemedi'); }
  };

  addEventListener('hashchange', open);
  open();
})();
