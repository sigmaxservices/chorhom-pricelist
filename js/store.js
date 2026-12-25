// ข้อมูลร้าน + ที่เก็บฉบับร่างในเครื่อง (IndexedDB) + ตัวสร้าง ZIP
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const PER_PAGE = 9, MAX_PHOTOS = 4;
const COLORS = ['#a9d0f7', '#ffdf94', '#c5e3a1', '#f9bfce', '#cfc4f2', '#a5e2dc', '#fcc7a4', '#e6d3b0'];

let data = null;      // แคตตาล็อกที่กำลังแสดง
let admin = false;    // โหมดร้าน
let editing = false;  // กำลังแก้ (false = ดูแบบลูกค้า)
const urls = {};      // local:<id> → object URL

const db = {
  mem: new Map(), h: null,
  async open() {
    try {
      this.h = await new Promise((ok, no) => {
        const r = indexedDB.open('chorhom', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
      });
    } catch { this.h = null; }
  },
  run(mode, fn) {
    return new Promise((ok, no) => {
      const t = this.h.transaction('kv', mode), r = fn(t.objectStore('kv'));
      t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error);
    });
  },
  get(k) { return this.h ? this.run('readonly', s => s.get(k)) : Promise.resolve(this.mem.get(k)); },
  set(k, v) { return this.h ? this.run('readwrite', s => s.put(v, k)) : Promise.resolve(this.mem.set(k, v)); },
  del(k) { return this.h ? this.run('readwrite', s => s.delete(k)) : Promise.resolve(this.mem.delete(k)); },
};

const EMPTY = { published: false, shop: { name: 'ช่อหอม บางแสน', coverTitle: 'Pricelist' }, tabs: [{ id: 't1', name: 'ช่อดอกไม้', color: 0, pages: [[]] }] };

async function fetchCatalog() {
  try {
    const r = await fetch('data/catalog.json', { cache: 'no-cache' });
    if (!r.ok) throw 0;
    return await r.json();
  } catch { return structuredClone(EMPTY); }
}

function photosIn(cat) {
  const a = cat.tabs.flatMap(t => t.pages.flat().filter(Boolean).flatMap(i => i.photos));
  if (cat.shop.qr) a.push(cat.shop.qr);
  return a;
}

async function loadData() {
  const pub = await fetchCatalog();
  admin = location.hash === '#admin' || !pub.published;
  editing = admin;
  data = pub;
  if (!admin) return;
  await db.open();
  const draft = await db.get('catalog');
  if (draft) data = draft;
  for (const ref of photosIn(data)) if (ref.startsWith('local:')) {
    const b = await db.get(ref);
    if (b) urls[ref] = URL.createObjectURL(b);
  }
}
const saveData = () => db.set('catalog', data);
const src = ref => ref?.startsWith('local:') ? urls[ref] || '' : ref || '';
const cover = it => src(it.photos[it.cover] || it.photos[0]);

async function addPhoto(blob) {
  const ref = 'local:' + uid();
  await db.set(ref, blob);
  urls[ref] = URL.createObjectURL(blob);
  return ref;
}

// ย่อรูปก่อนเก็บ เพื่อให้เว็บโหลดเร็ว
async function shrink(file, max = 1200) {
  const u = URL.createObjectURL(file), im = new Image();
  try {
    im.src = u; await im.decode();
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .84));
    if (!b) throw 0;
    return b;
  } catch { throw new Error('เปิดรูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG'); }
  finally { URL.revokeObjectURL(u); }
}

function findItem(id) {
  for (const t of data.tabs) for (const p of t.pages) for (const i of p) if (i?.id === id) return i;
}
const hasPrice = it => typeof it.price === 'number';
const baht = n => '฿' + n.toLocaleString('th-TH', { maximumFractionDigits: 2 });
const priceText = it => hasPrice(it) ? baht(it.price) : 'สอบถามราคา';

// ZIP แบบไม่บีบอัด (รูป JPG บีบมาแล้ว)
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n; });
function makeZip(files) {
  const te = new TextEncoder(), out = [], dir = []; let at = 0, dirLen = 0;
  for (const [name, body] of files) {
    const n = te.encode(name); let c = ~0;
    for (const b of body) c = CRC[(c ^ b) & 255] ^ c >>> 8;
    c = ~c >>> 0;
    const head = (sig, central) => {
      const v = new DataView(new ArrayBuffer(central ? 46 : 30)); let o = 0;
      const u2 = x => { v.setUint16(o, x, true); o += 2; }, u4 = x => { v.setUint32(o, x, true); o += 4; };
      u4(sig); if (central) u2(20); u2(20); u2(0x800); u2(0); u2(0); u2(0x21); u4(c); u4(body.length); u4(body.length); u2(n.length); u2(0);
      if (central) { u2(0); u2(0); u2(0); u4(0); u4(at); }
      return new Uint8Array(v.buffer);
    };
    dir.push(head(0x02014b50, true), n); dirLen += 46 + n.length;
    out.push(head(0x04034b50, false), n, body); at += 30 + n.length + body.length;
  }
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, dirLen, true); e.setUint32(16, at, true);
  return new Blob([...out, ...dir, e.buffer], { type: 'application/zip' });
}

let toastT;
function toast(m) {
  const t = $('toast'); t.textContent = m;
  // ให้ข้อความลอยเหนือหน้าต่างที่เปิดอยู่
  (document.querySelector('dialog[open]') || document.body).append(t);
  requestAnimationFrame(() => t.classList.add('on'));
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
}
async function copyText(s) {
  try { await navigator.clipboard.writeText(s); return true; } catch { return false; }
}
// ปุ่มลบ: ต้องแตะซ้ำเพื่อยืนยัน
function armed(btn, label = 'แตะอีกครั้งเพื่อลบ') {
  if (btn.dataset.armed) return true;
  const old = btn.textContent; btn.dataset.armed = 1; btn.textContent = label;
  setTimeout(() => { delete btn.dataset.armed; btn.textContent = old; }, 3000);
  return false;
}
