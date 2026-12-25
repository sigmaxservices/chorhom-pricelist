// สมุดพลิกหน้า: idx -1 = ปก, 0 = วิธีสั่ง, 1.. = หน้าสินค้า
let pages = [], idx = -1, wide = false, busy = false, queued = null;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const FLOWERS = ['f-lotus', 'f-blossom', 'f-daisy', 'f-leaf'];
const flower = n => `<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#${FLOWERS[n % 4]}"/></svg>`;

function buildPages() {
  pages = [{ intro: true }];
  data.tabs.forEach((t, ti) => t.pages.forEach((_, pi) => pages.push({ ti, pi })));
}

function sleeve(it, i, ti, pi) {
  const at = `data-at="${ti},${pi},${i}"`;
  if (!it) return `<div class="it none" style="--i:${i}">${editing
    ? `<button class="ph add" data-act="edit" ${at}>${flower(i + ti)}<span>เพิ่มรูป</span></button>`
    : `<div class="ph">${flower(i + ti)}</div>`}<div class="nm">&nbsp;</div><div class="pr">${editing ? '฿ –' : ''}</div></div>`;
  const u = cover(it), n = it.photos.length;
  return `<div class="it" style="--i:${i}"><button class="ph" data-act="${editing ? 'edit' : 'view'}" ${at} data-id="${esc(it.id)}" aria-label="${editing ? 'แก้ไข' : 'ดูรูป'} ${esc(it.name || 'สินค้า')}">
    ${u ? `<img src="${esc(u)}" alt="" draggable="false">` : flower(i)}${it.out ? '<span class="o">หมดชั่วคราว</span>' : n > 1 ? `<span class="n">${n} รูป</span>` : ''}</button>
    <div class="nm">${esc(it.name) || '&nbsp;'}</div>
    <div class="pr"><span>${hasPrice(it) ? baht(it.price) : 'สอบถาม'}</span>${editing || it.out ? '' : `<button class="plus" data-act="add" data-id="${esc(it.id)}" aria-label="ใส่ตะกร้า ${esc(it.name)}"><svg><use href="#i-cart"/></svg></button>`}</div></div>`;
}

function pageHTML(i) {
  if (i === -1) return `<button class="cover" data-act="open" aria-label="เปิดสมุดราคา"><img src="assets/logo.webp" alt="ช่อหอม บางแสน" draggable="false"><span class="t">${esc(data.shop.coverTitle)}</span><span class="h">แตะเพื่อเปิดสมุด</span></button><div class="clasp"></div>`;
  const p = pages[i];
  if (!p) return `<div class="page"></div>`;
  if (p.intro) return `<div class="page"><div class="intro"><h2>สั่งดอกไม้<br>กับช่อหอม</h2><ol>
    <li>${flower(2)}<div><b>เลือกแบบที่ชอบ</b>แตะรูปเพื่อดูเพิ่ม แล้วใส่ตะกร้า</div></li>
    <li>${flower(1)}<div><b>กรอกข้อมูลและแนบสลิป</b>บอกวันรับและข้อความบนการ์ด</div></li>
    <li>${flower(3)}<div><b>ส่งเข้าแชท Facebook</b>ร้านยืนยันออเดอร์ให้ในแชท</div></li></ol>
    <svg class="big b"><use href="#f-leaf"/></svg><svg class="big"><use href="#f-blossom"/></svg></div></div>`;
  const t = data.tabs[p.ti], items = t.pages[p.pi];
  return `<div class="page"><div class="pg"><h2>${flower(p.ti)}<span>${esc(t.name)}</span></h2><div class="grid">${
    Array.from({ length: PER_PAGE }, (_, k) => sleeve(items[k], k, p.ti, p.pi)).join('')}</div><div class="pn">${i}</div></div></div>`;
}

const leftOf = i => wide && i >= 0 ? i : null;
const rightOf = i => i < 0 ? -1 : wide ? i + 1 : i;
const norm = i => { i = Math.max(-1, Math.min(pages.length - 1, i)); return wide && i > 0 ? i - i % 2 : i; };

function setSide(el, i, still) {
  el.classList.toggle('on', i !== null);
  el.classList.toggle('still', !!still);
  el.innerHTML = i === null ? '' : pageHTML(i);
}
function chrome() {
  const right = rightOf(idx), cur = pages[right] || pages[idx], ti = idx < 0 ? -1 : cur?.ti ?? -1;
  $('tabs').innerHTML = data.tabs.map((t, i) => `<button data-act="tab" data-i="${i}" class="${i === ti ? 'on' : ''}" ${i === ti ? 'aria-current="true"' : ''} style="--c:${COLORS[t.color % COLORS.length]}"><span>${esc(t.name)}</span></button>`).join('');
  $('prev').disabled = idx < 0;
  $('next').disabled = idx >= 0 && idx + (wide ? 2 : 1) >= pages.length;
  const last = pages.length - 1;
  $('pageNo').textContent = idx < 0 ? 'หน้าปก' : !wide && idx === 0 ? 'วิธีสั่งซื้อ'
    : wide && idx > 0 && idx < last ? `หน้า ${idx}–${idx + 1} จาก ${last}` : `หน้า ${Math.max(1, idx)} จาก ${last}`;
}
function draw(still = true) {
  buildPages(); idx = norm(idx);
  $('book').classList.toggle('closed', idx < 0);
  setSide($('L'), leftOf(idx), still); setSide($('R'), rightOf(idx), still); chrome();
}
function layout() {
  const W = innerWidth, H = $('stage').clientHeight;
  wide = W >= 1000 && W > H * 1.25;
  const ph = Math.max(380, Math.min(H - 22, wide ? 900 : 940));
  const pw = wide ? Math.min((W - 130) / 2, ph * .8) : Math.min(W - 52, ph * .74);
  document.documentElement.classList.toggle('wide', wide);
  document.documentElement.style.setProperty('--ph', ph + 'px');
  document.documentElement.style.setProperty('--pw', pw + 'px');
}

async function go(t) {
  t = norm(t);
  if (busy) { queued = t; return; }
  if (t === idx) return;
  const from = idx, fwd = t > from, book = $('book'), L = $('L'), R = $('R');
  if (calm.matches) { idx = t; draw(); return; }
  busy = true;
  try {
    if (from < 0) { R.classList.add('unlock'); await new Promise(r => setTimeout(r, 300)); }
    const leaf = document.createElement('div'); leaf.className = 'leaf';
    leaf.innerHTML = `<div class="face front">${pageHTML(rightOf(fwd ? from : t))}<div class="shade"></div></div><div class="face back">${wide ? pageHTML(fwd ? t : from) : '<div class="page"></div>'}<div class="shade"></div></div>`;
    if (from < 0 || t < 0) leaf.classList.add('unlock');
    leaf.style.transform = `rotateY(${fwd ? 0 : -180}deg)`;
    book.append(leaf);
    if (fwd) setSide(R, rightOf(t)); else setSide(L, leftOf(t), true);
    if (from < 0) R.classList.remove('unlock');
    idx = t; book.classList.toggle('closed', t < 0); chrome();
    const o = { duration: from < 0 || t < 0 ? 1050 : 820, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' };
    const a = ['rotateY(0deg)', 'rotateY(-90deg) skewY(-2deg)', 'rotateY(-180deg)'];
    leaf.querySelectorAll('.shade').forEach(s => s.animate({ opacity: [0, .3, 0] }, o));
    if (!wide) leaf.animate({ opacity: fwd ? [1, 1, 0] : [0, 1, 1] }, o);
    await leaf.animate({ transform: fwd ? a : a.reverse() }, o).finished;
    if (fwd) setSide(L, leftOf(t), true); else setSide(R, rightOf(t), true);
    leaf.remove();
  } finally {
    busy = false;
    if (queued !== null) { const q = queued; queued = null; go(q); }
  }
}
const step = d => go(idx < 0 && d > 0 ? (wide ? 0 : 1) : idx + d * (wide && idx + d >= 0 ? 2 : 1));
const goTab = i => go(pages.findIndex(p => p.ti === i));

function initBook() {
  layout(); draw(false);
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(async () => {
    while (busy) await new Promise(r => setTimeout(r, 100));
    layout(); draw();
  }, 120); });
  let sx = 0, sy = 0; const st = $('stage');
  st.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  st.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  }, { passive: true });
  addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1);
  });
  $('petals').innerHTML = Array.from({ length: 13 }, (_, i) => {
    const s = 18 + i * 7 % 22, d = 13 + i * 5 % 12;
    return `<svg width="${s}" height="${s}" style="left:${(i * 37 + 5) % 100}%;--dx:${(i % 2 ? -1 : 1) * (40 + i * 13 % 90)}px;--rot:${(i % 2 ? -1 : 1) * 400}deg;animation-duration:${d}s;animation-delay:-${i * 2.3}s"><use href="#${FLOWERS[i % 5 % 4]}"/></svg>`;
  }).join('');
}
