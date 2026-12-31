/* extras.js — temalar, sadece admin panelinde gerçek RGB aydınlatma, RGB rütbe, konuşma halkası */
(function () {
  // ad: [açık mı, zemin, yüzey, düz, vurgu, yumuşak vurgu, yeşil]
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
@property --h{syntax:'<number>';inherits:true;initial-value:0}
@keyframes rgbh{to{--h:360}}

/* SADECE ADMİN PANELİNDE AKTİF GERÇEK RGB AYDINLATMA */
body[data-view="admin"]{
  --bg:#06070a;
  --surface:rgba(14,16,24,.82);
  --surface-2:rgba(20,22,34,.86);
  --solid:#0c0e16;
  --accent:hsl(var(--h) 100% 62%);
  --accent-soft:hsl(calc(var(--h) + 70) 100% 78%);
  --line:hsl(var(--h) 95% 58% / .32);
  --line-2:hsl(calc(var(--h) + 70) 95% 60% / .6);
  --green:hsl(calc(var(--h) + 140) 95% 58%);
  animation:rgbh 4s linear infinite;
}

body[data-view="admin"] .orb-a{background:hsl(var(--h) 100% 55%);opacity:.3;filter:blur(100px)}
body[data-view="admin"] .orb-b{background:hsl(calc(var(--h) + 160) 100% 55%);opacity:.3;filter:blur(100px)}

body[data-view="admin"] .progress{
  background:linear-gradient(90deg, hsl(var(--h) 100% 60%), hsl(calc(var(--h) + 90) 100% 60%), hsl(calc(var(--h) + 180) 100% 60%));
  box-shadow:0 0 12px hsl(var(--h) 100% 60%), 0 0 24px hsl(calc(var(--h) + 90) 100% 50%);
}

/* Ekran kenarlarında dönen RGB ambiyans çerçevesi */
body[data-view="admin"]::after{
  content:'';position:fixed;inset:0;pointer-events:none;z-index:9998;
  box-shadow:
    inset 0 0 20px 2px hsl(var(--h) 100% 55% / .6),
    inset 0 0 70px 8px hsl(calc(var(--h) + 120) 100% 50% / .25);
}

/* Admin paneli kartları, butonlar, listeler ve inputlar */
body[data-view="admin"] :is(.glass, .box, .btn, .icon-btn, #thSel, input, .av, header, .stat, .alist li, .alist select, .rkadd input[type=text], .rkadd input[type=color], .modal){
  border-color:hsl(var(--h) 100% 60% / .7)!important;
  box-shadow:
    0 0 8px hsl(var(--h) 100% 55% / .28),
    0 0 22px hsl(calc(var(--h) + 80) 100% 50% / .18),
    inset 0 0 12px hsl(var(--h) 100% 60% / .08);
  transition:transform .25s ease, box-shadow .25s ease, border-color .25s ease;
}

body[data-view="admin"] :is(.btn, .icon-btn, .stat, .alist li):hover{
  border-color:hsl(calc(var(--h) + 40) 100% 72%)!important;
  box-shadow:
    0 0 14px hsl(var(--h) 100% 60% / .7),
    0 0 34px hsl(calc(var(--h) + 90) 100% 55% / .48),
    inset 0 0 16px hsl(calc(var(--h) + 40) 100% 70% / .18);
}

/* Admin başlık ve sayılar */
body[data-view="admin"] :is(h1, h2, h3, .stat b, .logo b){
  color:hsl(var(--h) 100% 78%);
  text-shadow:
    0 0 10px hsl(var(--h) 100% 55% / .75),
    0 0 28px hsl(calc(var(--h) + 70) 100% 50% / .5);
}

/* Banlı üyeler kırmızı uyarı çerçevesini korusun */
body[data-view="admin"] .alist li.ban{
  border-color:rgba(255,75,75,.85)!important;
  box-shadow:0 0 12px rgba(255,60,60,.4)!important;
}

body[data-view="admin"] :is(.btn.primary, .btn.green){
  background:linear-gradient(135deg, hsl(var(--h) 92% 48%), hsl(calc(var(--h) + 80) 92% 42%))!important;
  color:#fff!important;
  text-shadow:0 1px 3px rgba(0,0,0,.65);
  border-color:hsl(calc(var(--h) + 40) 100% 75%)!important;
}

/* Konuşma halkası */
.av.speaking{
  box-shadow:0 0 0 3px #23c55e, 0 0 14px #23c55e, 0 0 24px rgba(35,197,94,.6)!important;
}

/* Akıcı RGB Rütbe Etiketi */
.rk.rgb{
  color:#fff!important;
  border-color:rgba(255,255,255,.45)!important;
  background:linear-gradient(90deg, #ff2e63, #ff9a00, #23c55e, #00d2ff, #7a5cff, #ff2e63)!important;
  background-size:300% 100%!important;
  text-shadow:0 1px 3px rgba(0,0,0,.85);
  box-shadow:0 0 10px rgba(255,46,99,.55), 0 0 18px rgba(0,210,255,.45);
  animation:rgbm 2.2s linear infinite;
}
@keyframes rgbm{
  0%{background-position:0% 50%}
  100%{background-position:300% 50%}
}

#thSel{
  background:var(--solid);
  color:var(--text);
  border:1px solid var(--line-2);
  border-radius:10px;
  padding:6px;
  max-width:130px;
}
`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);

  const read = () => { try { return localStorage.getItem('mcTheme'); } catch { return null; } };
  const btn = document.getElementById('themeBtn');
  let cur = read() || (document.body.classList.contains('light') ? 'Aydınlık' : 'Klasik');
  if (!T[cur]) cur = 'Klasik';
  const sel = document.createElement('select'); sel.id = 'thSel'; sel.title = 'Tema seç'; sel.setAttribute('aria-label', 'Tema seç');
  names.forEach(n => sel.add(new Option(n, n)));
  btn.replaceWith(sel);

  function apply() {
    if (!T[cur]) cur = 'Klasik';
    sel.value = cur;
    document.body.classList.toggle('light', !!T[cur][0]);
    document.body.dataset.th = id(cur);
  }
  sel.onchange = () => { cur = sel.value; try { localStorage.setItem('mcTheme', cur); } catch {} apply(); };
  apply();
})();