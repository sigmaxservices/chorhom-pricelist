// ฝั่งลูกค้า: ดูรูป ตะกร้า สั่งซื้อ
let cart = {};
const CART = 'chorhom-cart';
function loadCart() {
  try { cart = JSON.parse(localStorage.getItem(CART)) || {}; } catch { cart = {}; }
  for (const id in cart) { const it = findItem(id); if (!it || it.out || !(cart[id] > 0)) delete cart[id]; }
  cartCount();
}
function saveCart() { try { localStorage.setItem(CART, JSON.stringify(cart)); } catch {} cartCount(); }
function cartCount() {
  const n = Object.values(cart).reduce((a, b) => a + b, 0);
  $('cartN').hidden = !n; $('cartN').textContent = n;
}
const lines = () => Object.entries(cart).map(([id, q]) => ({ it: findItem(id), q })).filter(l => l.it && !l.it.out);
const total = () => lines().reduce((s, l) => s + (hasPrice(l.it) ? l.it.price * l.q : 0), 0);
const needQuote = () => lines().some(l => !hasPrice(l.it));

function addToCart(id, q, from) {
  const have = cart[id] || 0; cart[id] = Math.min(99, have + q); saveCart();
  toast('ใส่ตะกร้าแล้ว');
  const b = $('cartBtn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  if (calm.matches || !from) return;
  const a = from.getBoundingClientRect(), z = b.getBoundingClientRect();
  for (let i = 0; i < 5; i++) {
    const f = document.createElement('div'); f.className = 'fly'; f.innerHTML = flower(i);
    f.style.left = a.x + a.width / 2 - 22 + 'px'; f.style.top = a.y - 12 + 'px';
    document.body.append(f);
    const x = z.x + z.width / 2 - a.x - a.width / 2, y = z.y - a.y + 12;
    f.animate({ transform: ['scale(.3)', `translate(${(i - 2) * 34}px,${-46 - i % 2 * 26}px) scale(1) rotate(${i * 50}deg)`, `translate(${x}px,${y}px) scale(.3) rotate(360deg)`], opacity: [1, 1, .4] },
      { duration: 750 + i * 60, easing: 'ease-in-out' }).finished.then(() => f.remove());
  }
}

/* ดูรูป */
let vItem, vQ = 1;
function openViewer(id) {
  const it = vItem = findItem(id); if (!it) return;
  vQ = 1; $('vQty').textContent = 1;
  const c = it.photos[it.cover] ? it.cover : 0, order = [c, ...it.photos.keys()].filter((x, i, a) => a.indexOf(x) === i && it.photos[x]);
  $('vTrack').innerHTML = order.map((k, i) => `<img src="${esc(src(it.photos[k]))}" alt="${esc(it.name)} รูปที่ ${i + 1}">`).join('');
  $('vThumbs').innerHTML = order.length > 1 ? order.map((k, i) => `<button data-t="${i}" class="${i ? '' : 'on'}" aria-label="รูปที่ ${i + 1}"><img src="${esc(src(it.photos[k]))}" alt=""></button>`).join('') : '';
  $('vName').textContent = it.name || 'ช่อดอกไม้'; $('vPrice').textContent = priceText(it);
  $('vDetail').textContent = it.detail || ''; $('vBuy').hidden = !!it.out;
  if (it.out) $('vDetail').textContent += '\nสินค้าหมดชั่วคราว';
  $('viewer').showModal(); $('vTrack').scrollLeft = 0;
}
const showPhoto = i => $('vTrack').scrollTo({ left: i * $('vTrack').clientWidth, behavior: calm.matches ? 'auto' : 'smooth' });

/* ตะกร้า */
function showStep(n) {
  for (const s of ['stepCart', 'stepForm', 'stepDone']) $(s).hidden = s !== n;
  $('cart').scrollTop = 0;
}
function drawCart() {
  const ls = lines();
  $('cartList').innerHTML = ls.length ? ls.map(({ it, q }) => `<li>${cover(it) ? `<img class="pic" src="${esc(cover(it))}" alt="">` : '<div class="pic"></div>'}<div><b>${esc(it.name || 'ช่อดอกไม้')}</b><div class="ln"><span>${priceText(it)}</span><div class="qty"><button data-c="${esc(it.id)}" data-d="-1" aria-label="ลดจำนวน">−</button><output>${q}</output><button data-c="${esc(it.id)}" data-d="1" aria-label="เพิ่มจำนวน">+</button></div></div></div></li>`).join('')
    : `<li class="void">${flower(1)}ยังไม่มีดอกไม้ในตะกร้า<br>แตะปุ่มตะกร้าใต้รูปที่ชอบได้เลย</li>`;
  $('cartFoot').hidden = !ls.length;
  $('cartSum').textContent = sumText();
}
const sumText = () => needQuote() ? (total() ? baht(total()) + ' + รอร้านแจ้งราคา' : 'รอร้านแจ้งราคา') : baht(total());
function openCart() { drawCart(); showStep('stepCart'); $('cart').showModal(); }

let slip = null, slipUrl, sentSlip = null; // sentSlip = สลิปของออเดอร์ที่เพิ่งยืนยัน
const payReady = () => !!(data.shop.accountNo || data.shop.qr);
function openForm() {
  const s = data.shop, d = new Date();
  $('oDate').min = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  $('payAmt').textContent = sumText();
  $('payInfo').innerHTML = needQuote() ? '<p>มีสินค้าที่ต้องสอบถามราคา ส่งออเดอร์ให้ร้านแจ้งยอดก่อนได้ ยังไม่ต้องโอน</p>'
    : payReady() ? `${s.qr ? `<img src="${esc(src(s.qr))}" alt="QR รับเงินของร้าน">` : ''}${s.accountNo ? `<div class="acc"><span>${esc(s.bank)}<br><b>${esc(s.accountNo)}</b><br>${esc(s.accountName)}</span><button type="button" class="link" id="copyAcc">คัดลอกเลข</button></div>` : ''}`
    : '<p>ร้านจะแจ้งบัญชีรับโอนให้ในแชท</p>';
  showStep('stepForm');
}
async function pickSlip(f) {
  if (!f) return;
  try {
    slip = await shrink(f, 1600); URL.revokeObjectURL(slipUrl); slipUrl = URL.createObjectURL(slip);
    $('slipImg').src = slipUrl; $('slipImg').hidden = false; $('slipTxt').textContent = 'แตะเพื่อเปลี่ยนสลิป'; $('oErr').textContent = '';
  } catch (e) { $('oErr').textContent = e.message; }
}
const toBase64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b); });

function invalid() {
  const bad = (id, m) => { $(id).focus(); return m; };
  if (!$('oName').value.trim()) return bad('oName', 'กรุณาใส่ชื่อผู้สั่ง');
  if ($('oPhone').value.replace(/\D/g, '').length < 9) return bad('oPhone', 'กรุณาใส่เบอร์โทรให้ครบ');
  if ($('oShip').checked && !$('oAddr').value.trim()) return bad('oAddr', 'กรุณาใส่ที่อยู่จัดส่ง');
  if (!$('oDate').value) return bad('oDate', 'กรุณาเลือกวันที่รับดอกไม้');
  if ($('oDate').value < $('oDate').min) return bad('oDate', 'วันที่รับต้องไม่ใช่วันที่ผ่านมาแล้ว');
  if (!slip && payReady() && !needQuote()) return bad('oSlip', 'กรุณาแนบสลิปโอนเงิน');
}
function orderText(o) {
  return [`สั่งดอกไม้ ออเดอร์ ${o.id}`, ...o.items.map(i => `• ${i.name} × ${i.qty} = ${i.price === null ? 'สอบถามราคา' : baht(i.price * i.qty)}`), `ยอดรวม ${o.totalText}`, '',
    `ชื่อ: ${o.name}`, `โทร: ${o.phone}`, `วันรับ: ${o.date} ${o.time}`.trim(), `วิธีรับ: ${o.how}${o.address ? ' ' + o.address : ''}`,
    o.card && `ข้อความการ์ด: ${o.card}`, o.note && `หมายเหตุ: ${o.note}`].filter(x => x !== false && x !== '' || x === '').filter((x, i) => x || i === o.items.length + 2).join('\n');
}
// Meta จำกัดข้อความในลิงก์ m.me ไว้ 2,083 ตัวอักษรหลังเข้ารหัส (ไทย 1 ตัว = 9) จึงตัดให้พอดี
function chatLink(full, brief) {
  const base = 'https://m.me/' + encodeURIComponent(data.shop.page) + '?text=';
  const pick = [full, brief].find(t => encodeURIComponent(t).length <= 2000);
  return base + encodeURIComponent(pick || '');
}
let lastText = '';
async function submitOrder(e) {
  e.preventDefault();
  const m = invalid(); $('oErr').textContent = m || ''; if (m) return;
  const v = id => $(id).value.trim(), d = new Date();
  const o = {
    id: 'CH' + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + Math.random().toString(36).slice(2, 7).toUpperCase(),
    items: lines().map(({ it, q }) => ({ name: it.name || 'ช่อดอกไม้', qty: q, price: hasPrice(it) ? it.price : null })),
    total: total(), totalText: sumText(), name: v('oName'), phone: v('oPhone'), how: $('oShip').checked ? 'จัดส่ง' : 'รับเองที่ร้าน',
    address: $('oShip').checked ? v('oAddr') : '', date: v('oDate'), time: v('oTime'), card: v('oCard'), note: v('oNote'),
  };
  const b = $('oGo'); b.disabled = true; b.textContent = 'กำลังส่งออเดอร์…';
  let sent = false, tried = false, link = '';
  if (data.shop.endpoint) {
    tried = true;
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 45000);
    try {
      // text/plain เพื่อให้ Apps Script รับข้ามโดเมนได้
      const r = await fetch(data.shop.endpoint, { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...o, slip: slip ? await toBase64(slip) : '' }) });
      const j = await r.json(); sent = j.ok === true; link = sent && /^https:\/\//.test(j.slipUrl) ? j.slipUrl : '';
    } catch {} finally { clearTimeout(t); }
  }
  b.disabled = false; b.textContent = 'ยืนยันสั่งซื้อ';

  const tail = link ? `\nสลิป (ร้านเปิดดูได้): ${link}` : '';
  lastText = orderText(o) + tail;
  const handSlip = slip && !link;
  $('dText').textContent = lastText;
  $('dHead').textContent = sent ? 'ส่งออเดอร์ให้ร้านแล้ว' : 'เหลืออีกขั้นเดียว';
  const hasPage = !!data.shop.page;
  $('dMsg').textContent = (tried && !sent ? 'ยังยืนยันไม่ได้ว่าร้านได้รับออเดอร์อัตโนมัติ ' : '') + (sent
    ? `ร้านได้รับออเดอร์${link ? 'และสลิป' : ''}แล้ว${hasPage ? ' เปิดแชทแล้วกดส่งข้อความเพื่อคุยกับร้านต่อ' : ''}`
    : hasPage ? `เปิดแชทแล้วกดส่งข้อความ${handSlip ? ' จากนั้นแนบสลิปในแชท' : ''} ถ้าช่องพิมพ์ว่าง ให้กดวางได้เลย`
    : 'ร้านยังไม่ได้ใส่ชื่อเพจ Facebook ให้คัดลอกรายละเอียดแล้วส่งให้ร้านเอง');
  $('dChat').hidden = !hasPage;
  if (hasPage) $('dChat').href = chatLink(lastText, `สั่งดอกไม้ ออเดอร์ ${o.id}\nยอดรวม ${o.totalText}\nวันรับ ${o.date} ${o.time}${tail}`);
  $('dShare').hidden = !(handSlip && navigator.canShare?.({ files: [slipFile(slip)] }));
  if (sent) { cart = {}; saveCart(); }
  // ออเดอร์ถัดไปต้องแนบสลิปใหม่เสมอ
  sentSlip = slip; slip = null; $('oSlip').value = ''; $('slipImg').hidden = true; $('slipTxt').textContent = 'แตะเพื่อแนบสลิปโอนเงิน';
  showStep('stepDone'); $('dHead').focus();
}
const slipFile = b => new File([b], 'slip.jpg', { type: 'image/jpeg' });

function initShop() {
  loadCart();
  $('vThumbs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) showPhoto(+b.dataset.t); };
  $('vTrack').onscroll = () => { const n = Math.round($('vTrack').scrollLeft / $('vTrack').clientWidth); [...$('vThumbs').children].forEach((b, i) => b.classList.toggle('on', i === n)); };
  $('viewer').onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); showPhoto(Math.round($('vTrack').scrollLeft / $('vTrack').clientWidth) + d); } };
  $('vBuy').onclick = e => { const q = e.target.closest('[data-q]'); if (q) $('vQty').textContent = vQ = Math.max(1, Math.min(99, vQ + +q.dataset.q)); };
  $('vAdd').onclick = () => { $('viewer').close(); addToCart(vItem.id, vQ, $('stage')); };
  $('cartList').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; const id = b.dataset.c; cart[id] = Math.min(99, (cart[id] || 0) + +b.dataset.d); if (cart[id] < 1) delete cart[id]; saveCart(); drawCart(); };
  $('toForm').onclick = openForm; $('backCart').onclick = () => { drawCart(); showStep('stepCart'); };
  $('stepForm').onsubmit = submitOrder;
  $('oPick').onchange = $('oShip').onchange = () => $('addrL').hidden = !$('oShip').checked;
  $('oSlip').onchange = e => pickSlip(e.target.files[0]);
  $('payInfo').onclick = async e => { if (e.target.id === 'copyAcc') toast(await copyText(data.shop.accountNo) ? 'คัดลอกเลขบัญชีแล้ว' : 'คัดลอกไม่ได้ กรุณากดค้างที่เลขบัญชี'); };
  $('dCopy').onclick = async () => toast(await copyText(lastText) ? 'คัดลอกแล้ว' : 'คัดลอกไม่ได้ กรุณากดค้างที่ข้อความด้านล่าง');
  $('dChat').onclick = () => { copyText(lastText); };
  $('dShare').onclick = () => navigator.share({ files: [slipFile(sentSlip)] }).catch(() => {});
}
