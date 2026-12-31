/* extras.js — temalar, RGB rütbe, konuşma halkası */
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
    'Fıstık Yeşili': [1,'#f1f5e8','#ffffff','#fcfdf8','#5a7a1f','#3d560f','#2e7d4f'],
    'RGB (admin)': [0]
  };
  const RGB = 'RGB (admin)', names = Object.keys(T), id = n => 't' + names.indexOf(n);
  let css = '';
  names.forEach(n => {
    const [, bg, sf, so, a, as, g] = T[n];
    if (bg) css += `body[data-th=${id(n)}]{--bg:${bg};--surface:${sf}d0;--surface-2:${sf}b8;--solid:${so};--accent:${a};--accent-soft:${as};--green:${g};--line:${a}29;--line-2:${a}59;--out:linear-gradient(135deg,${g}cc,${g}77)}`;
  });
  css += `@property --h{syntax:'<number>';inherits:true;initial-value:0}
@keyframes rgbh{to{--h:360}}
body[data-th=${id(RGB)}]{--accent:hsl(var(--h) 90% 66%);--accent-soft:hsl(var(--h) 90% 82%);--line:hsl(var(--h) 90% 60%/.22);--line-2:hsl(var(--h) 90% 60%/.5);--green:#3ecf7a;animation:rgbh 3s linear infinite}
body[data-th=${id(RGB)}] :is(.box,.btn,.icon-btn,#thSel,input,.av,header){border-color:hsl(var(--h) 100% 60%)!important;box-shadow:0 0 6px hsl(var(--h) 100% 55%),0 0 18px hsl(var(--h) 100% 50%/.7)}
body[data-th=${id(RGB)}] :is(h1,h2,h3){color:hsl(var(--h) 100% 75%);text-shadow:0 0 8px hsl(var(--h) 100% 55%),0 0 24px hsl(var(--h) 100% 50%)}
body[data-th=${id(RGB)}]::after{content:'';position:fixed;inset:0;pointer-events:none;z-index:9998;box-shadow:inset 0 0 14px 3px hsl(var(--h) 100% 55%),inset 0 0 60px hsl(calc(var(--h) + 120) 100% 50%/.55)}
.av.speaking{box-shadow:0 0 0 3px #23c55e,0 0 12px #23c55e!important}
.rk.rgb{box-shadow:0 0 8px #f0f,0 0 16px #0ff;color:#fff!important;border-color:transparent!important;background:linear-gradient(90deg,#f33,#fa0,#3c3,#0bd,#56f,#d3c,#f33)!important;background-size:200% 100%!important;text-shadow:0 1px 2px #000;animation:rgbm 1.5s linear infinite,rgbg 2s linear infinite}
@keyframes rgbg{to{filter:hue-rotate(360deg)}}
@keyframes rgbm{to{background-position:200% 0}}
.av.speaking{box-shadow:0 0 0 3px #23c55e,0 0 12px #23c55e}
#thSel{background:var(--solid);color:var(--text);border:1px solid var(--line-2);border-radius:10px;padding:6px;max-width:130px}`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);

  const read = () => { try { return localStorage.getItem('mcTheme'); } catch { return null; } };
  const admin = () => typeof isAdm !== 'undefined' && isAdm;
  const btn = document.getElementById('themeBtn');
  let cur = read() || (document.body.classList.contains('light') ? 'Aydınlık' : 'Klasik');
  if (!T[cur]) cur = 'Klasik';
  const sel = document.createElement('select'); sel.id = 'thSel'; sel.title = 'Tema seç'; sel.setAttribute('aria-label', 'Tema seç');
  btn.replaceWith(sel);
  let was;
  function apply() {
    const adm = admin(), use = cur === RGB && !adm ? 'Klasik' : cur;
    if (was !== adm) {
      was = adm; sel.innerHTML = '';
      names.filter(n => n !== RGB || adm).forEach(n => sel.add(new Option(n, n)));
    }
    sel.value = use;
    document.body.classList.toggle('light', !!T[use][0]);
    document.body.dataset.th = id(use);
  }
  sel.onchange = () => { cur = sel.value; try { localStorage.setItem('mcTheme', cur); } catch {} apply(); };
  apply();
  setInterval(() => { if (was !== admin()) apply(); }, 1000);
})();
