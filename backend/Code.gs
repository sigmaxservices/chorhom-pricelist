/**
 * ระบบรับออเดอร์ + สลิปอัตโนมัติ (Google Apps Script)
 * เก็บสลิปใน Drive ของร้าน (ส่วนตัว) + ลงตาราง Google Sheet + ส่งอีเมลพร้อมสลิปให้ร้าน
 * วิธีติดตั้งอยู่ใน README.md
 */
const FOLDER = 'ช่อหอม - สลิป';
const MAX_SLIP = 6 * 1024 * 1024;

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const o = JSON.parse(e.postData.contents);
    const id = String(o.id || '');
    if (!/^CH\d{6}-[A-Z0-9]{1,6}$/.test(id) || !o.name || !o.phone || !Array.isArray(o.items) || !o.items.length || o.items.length > 200) throw new Error('bad order');

    lock.waitLock(20000);
    const sheet = getSheet_();
    if (sheet.createTextFinder(id).matchEntireCell(true).findNext()) return reply_({ ok: false, error: 'duplicate' });

    let slipUrl = '', blob = null;
    if (o.slip) {
      if (o.slip.length > MAX_SLIP * 1.4) throw new Error('slip too large');
      const bytes = Utilities.base64Decode(o.slip);
      if ((bytes[0] & 255) !== 0xFF || (bytes[1] & 255) !== 0xD8) throw new Error('not a jpeg');
      blob = Utilities.newBlob(bytes, 'image/jpeg', id + '.jpg');
      slipUrl = getFolder_().createFile(blob).getUrl();
    }
    const items = o.items.map(i => `${i.name} x ${i.qty}` + (i.price === null ? ' (สอบถามราคา)' : ` = ${i.price * i.qty}`)).join('\n');
    const row = [new Date(), id, o.name, o.phone, items, o.totalText, o.how, o.address, o.date, o.time, o.card, o.note, slipUrl];
    sheet.appendRow(row.map(safe_));

    // อีเมลล้มเหลวได้ แต่ออเดอร์บันทึกแล้ว
    try {
      MailApp.sendEmail({
        to: Session.getEffectiveUser().getEmail(),
        subject: `ออเดอร์ใหม่ ${id} ยอด ${String(o.totalText).slice(0, 60)}`,
        body: `${items}\n\nยอดรวม ${o.totalText}\nชื่อ ${o.name}\nโทร ${o.phone}\nวันรับ ${o.date} ${o.time}\n${o.how} ${o.address}\nการ์ด: ${o.card}\nหมายเหตุ: ${o.note}\n\nสลิป: ${slipUrl || 'ไม่ได้แนบ'}\nตรวจยอดเงินเข้าบัญชีจริงก่อนจัดดอกไม้ทุกครั้ง`,
        attachments: blob ? [blob] : [],
      });
    } catch (err) { console.error(err); }
    return reply_({ ok: true, slipUrl });
  } catch (err) {
    console.error(err);
    return reply_({ ok: false });
  } finally { lock.releaseLock(); }
}

// รันฟังก์ชันนี้ 1 ครั้งตอนติดตั้ง เพื่ออนุญาตสิทธิ์
function setup() { getSheet_(); getFolder_(); MailApp.getRemainingDailyQuota(); }

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName('ออเดอร์');
  if (!s) { s = ss.insertSheet('ออเดอร์'); s.appendRow(['เวลา', 'เลขออเดอร์', 'ชื่อ', 'โทร', 'รายการ', 'ยอด', 'วิธีรับ', 'ที่อยู่', 'วันรับ', 'เวลารับ', 'การ์ด', 'หมายเหตุ', 'สลิป']); s.setFrozenRows(1); }
  return s;
}
function getFolder_() { const f = DriveApp.getFoldersByName(FOLDER); return f.hasNext() ? f.next() : DriveApp.createFolder(FOLDER); }
// กันสูตรแฝงและเบอร์โทรเลข 0 หาย
function safe_(v) { return v instanceof Date ? v : /^([=+\-@]|0\d)/.test(String(v ?? '')) ? "'" + v : String(v ?? '').slice(0, 5000); }
function reply_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
