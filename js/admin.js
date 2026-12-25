// โหมดร้าน: เพิ่มสินค้า จัดการแท็บ ตั้งค่า ส่งออก
let at = null, ed = null; // ตำแหน่ง และรูปที่กำลังแก้ {photos:[{ref?,blob?,url}],cover}

async function commit(msg) {
  try { await saveData(); if (msg) toast(msg); } catch { toast('บันทึกไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม'); }
  draw();
}

/* สินค้า */
function openEditor(s) {
  const [ti, pi, i] = s.split(',').map(Number); at = { ti, pi, i };
  const it = data.tabs[ti].pages[pi][i];
  ed = { photos: (it?.photos || []).map(ref => ({ ref, url: src(ref) })), cover: it?.cover || 0 };
  $('edHead').textContent = `${data.tabs[ti].name} ช่องที่ ${i + 1}`;
  $('edName').value = it?.name || ''; $('edPrice').value = it?.price ?? ''; $('edDetail').value = it?.detail || '';
  $('edOut').checked = !!it?.out; $('edDel').hidden = !it; $('edErr').textContent = '';
  drawSlots(); $('editor').showModal();
}
function drawSlots() {
  $('edSlots').innerHTML = Array.from({ length: MAX_PHOTOS }, (_, k) => {
    const p = ed.photos[k];
    return p ? `<div class="${k === ed.cover ? 'cov' : ''}"><div class="box"><img src="${esc(p.url)}" alt="รูปที่ ${k + 1}"><button type="button" class="rm" data-rm="${k}" aria-label="ลบรูปที่ ${k + 1}">×</button></div><button type="button" class="pick" data-cov="${k}">${k === ed.cover ? 'รูปปก' : 'ใช้เป็นปก'}</button></div>`
      : `<div><button type="button" class="box" data-new aria-label="เพิ่มรูป">+</button></div>`;
  }).join('');
}
async function addFiles(files) {
  $('edErr').textContent = '';
  const room = MAX_PHOTOS - ed.photos.length, mine = ed;
  if (files.length > room) $('edErr').textContent = `ใส่ได้สูงสุด ${MAX_PHOTOS} รูป รูปที่เกินไม่ได้ถูกเพิ่ม`;
  $('edSave').disabled = true;
  for (const f of files.slice(0, room)) {
    try { const blob = await shrink(f); mine.photos.push({ blob, url: URL.createObjectURL(blob) }); }
    catch (e) { $('edErr').textContent = e.message; }
  }
  $('edSave').disabled = false;
  if (mine === ed) drawSlots();
}
async function saveItem(e) {
  e.preventDefault();
  if (!ed.photos.length) { $('edErr').textContent = 'เพิ่มรูปอย่างน้อย 1 รูปก่อนบันทึก'; return; }
  const p = $('edPrice').value.trim(), price = p === '' ? null : Number(p);
  if (!$('edPrice').validity.valid || price < 0) { $('edErr').textContent = 'ราคาต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป'; return; }
  $('edSave').disabled = true;
  try {
    for (const x of ed.photos) x.ref ||= await addPhoto(x.blob);
    const pg = data.tabs[at.ti].pages[at.pi], old = pg[at.i];
    for (let k = 0; k < at.i; k++) pg[k] ??= null;
    pg[at.i] = { id: old?.id || uid(), name: $('edName').value.trim(), price, detail: $('edDetail').value.trim(), out: $('edOut').checked, cover: ed.cover, photos: ed.photos.map(x => x.ref) };
    $('editor').close(); await commit('บันทึกแล้ว');
  } catch { $('edErr').textContent = 'บันทึกรูปไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม'; }
  finally { $('edSave').disabled = false; }
}

/* แท็บ */
function drawTabs() {
  $('tabList').innerHTML = data.tabs.map((t, i) => `<li><button class="sw" data-o="color" data-i="${i}" style="background:${COLORS[t.color % COLORS.length]}" aria-label="เปลี่ยนสี"></button>
    <input value="${esc(t.name)}" data-i="${i}" id="tab-${esc(t.id)}" maxlength="24" aria-label="ชื่อแท็บ">
    <div class="ops"><button data-o="up" data-i="${i}" aria-label="เลื่อนขึ้น" ${i ? '' : 'disabled'}>↑</button><button data-o="less" data-i="${i}" aria-label="ลดหน้า">−</button><span>${t.pages.length} หน้า</span><button data-o="more" data-i="${i}" aria-label="เพิ่มหน้า">+</button><button class="danger" data-o="del" data-i="${i}">ลบแท็บ</button></div></li>`).join('');
}
async function tabOp(b) {
  const i = +b.dataset.i, T = data.tabs, t = T[i];
  switch (b.dataset.o) {
    case 'color': t.color = (t.color + 1) % COLORS.length; break;
    case 'up': [T[i - 1], T[i]] = [t, T[i - 1]]; break;
    case 'more': t.pages.push([]); break;
    case 'less':
      if (t.pages.length < 2) return toast('แต่ละแท็บต้องมีอย่างน้อย 1 หน้า');
      if (t.pages.at(-1).some(Boolean)) return toast('หน้าสุดท้ายยังมีสินค้า ลบสินค้าก่อน');
      t.pages.pop(); break;
    case 'del':
      if (T.length < 2) return toast('ต้องมีอย่างน้อย 1 แท็บ');
      if (!armed(b)) return;
      T.splice(i, 1);
  }
  drawTabs(); await commit();
}

/* ตั้งค่า */
let qrNew = null;
function openShop() {
  const s = data.shop; qrNew = null; $('shErr').textContent = '';
  $('shCover').value = s.coverTitle || ''; $('shPage').value = s.page || ''; $('shBank').value = s.bank || ''; $('shAcc').value = s.accountNo || '';
  $('shAccName').value = s.accountName || ''; $('shEnd').value = s.endpoint || ''; $('shQr').value = '';
  $('shQrImg').hidden = !s.qr; if (s.qr) $('shQrImg').src = src(s.qr);
  $('shopdlg').showModal();
}
function pageName(v) {
  v = v.trim(); if (!v) return '';
  const id = v.match(/profile\.php\?.*?id=(\d+)/); if (id) return id[1];
  v = v.replace(/^https?:\/\//, '').replace(/^(www\.|m\.|web\.)?(facebook\.com|fb\.com|m\.me)\//, '').replace(/^@/, '').split(/[/?#]/)[0];
  return /^[\w.\-]+$/.test(v) && !/^(share|people|p|www\.facebook\.com|facebook\.com)$/.test(v) ? v : null;
}
async function saveShop(e) {
  e.preventDefault();
  const page = pageName($('shPage').value), end = $('shEnd').value.trim();
  if (page === null) { $('shErr').textContent = 'ใช้ชื่อผู้ใช้ของเพจ (ตัวอังกฤษหลัง facebook.com/) ลิงก์แบบ share ใช้ไม่ได้'; return; }
  if (end && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(end)) { $('shErr').textContent = 'ลิงก์ Apps Script ต้องขึ้นต้นด้วย https://script.google.com และลงท้ายด้วย /exec'; return; }
  try {
    const qr = qrNew ? await addPhoto(qrNew) : data.shop.qr;
    Object.assign(data.shop, { coverTitle: $('shCover').value.trim() || 'Pricelist', page, endpoint: end, bank: $('shBank').value.trim(), accountNo: $('shAcc').value.trim(), accountName: $('shAccName').value.trim(), qr });
    $('shopdlg').close(); await commit('บันทึกการตั้งค่าแล้ว');
  } catch { $('shErr').textContent = 'บันทึกไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม'; }
}

/* ส่งออก → แตก ZIP แล้วอัปโหลดทับใน GitHub */
async function exportSite() {
  const out = structuredClone(data), files = [], done = new Set();
  out.published = true;
  const conv = async ref => {
    if (!ref?.startsWith('local:')) return ref || '';
    const path = `images/${ref.slice(6)}.jpg`;
    if (!done.has(ref)) {
      const b = await db.get(ref); if (!b) throw new Error('หารูปบางรูปไม่พบ ให้เปิดสินค้านั้นแล้วใส่รูปใหม่');
      done.add(ref); files.push([path, new Uint8Array(await b.arrayBuffer())]);
    }
    return path;
  };
  try {
    out.shop.qr = await conv(out.shop.qr);
    for (const t of out.tabs) for (const p of t.pages) for (const it of p) if (it) for (const k of it.photos.keys()) it.photos[k] = await conv(it.photos[k]);
    files.unshift(['data/catalog.json', new TextEncoder().encode(JSON.stringify(out, null, 2))]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(makeZip(files)); a.download = 'chorhom-update.zip'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast('ได้ไฟล์ chorhom-update.zip แล้ว แตกไฟล์แล้วอัปโหลดขึ้น GitHub');
  } catch (e) { toast(e.message || 'ส่งออกไม่สำเร็จ'); }
}

function initAdmin() {
  if (!admin) return;
  $('adminbar').hidden = false;
  $('edSlots').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('new' in b.dataset) return $('edFile').click();
    if (b.dataset.cov) ed.cover = +b.dataset.cov;
    if (b.dataset.rm) { const k = +b.dataset.rm; ed.photos.splice(k, 1); if (k < ed.cover) ed.cover--; else if (k === ed.cover) ed.cover = 0; }
    drawSlots();
  };
  $('edFile').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addFiles(f); };
  $('edForm').onsubmit = saveItem;
  $('edDel').onclick = async e => { if (!armed(e.target)) return; data.tabs[at.ti].pages[at.pi][at.i] = null; $('editor').close(); await commit('ลบสินค้าแล้ว'); };
  $('tabList').onclick = e => { const b = e.target.closest('[data-o]'); if (b) tabOp(b); };
  $('tabList').onchange = e => { const t = data.tabs[e.target.dataset.i]; t.name = e.target.value.trim() || t.name; e.target.value = t.name; commit(); };
  $('tabAdd').onclick = async () => { data.tabs.push({ id: uid(), name: 'แท็บใหม่', color: data.tabs.length % COLORS.length, pages: [[]] }); drawTabs(); await commit(); $('tabList').querySelector('li:last-child input').select(); };
  $('shForm').onsubmit = saveShop;
  $('shQr').onchange = async e => { try { qrNew = await shrink(e.target.files[0], 1000); $('shQrImg').src = URL.createObjectURL(qrNew); $('shQrImg').hidden = false; } catch (x) { $('shErr').textContent = x.message; } };
  $('shReset').onclick = async e => { if (!armed(e.target, 'แตะอีกครั้ง ข้อมูลที่ยังไม่ส่งออกจะหายไป')) return; await db.del('catalog'); location.reload(); };
}
