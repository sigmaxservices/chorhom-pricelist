const acts = {
  open: () => step(1), cover: () => go(-1), prev: () => step(-1), next: () => step(1),
  tab: b => goTab(+b.dataset.i), cart: openCart,
  view: b => openViewer(b.dataset.id), add: b => addToCart(b.dataset.id, 1, b),
  edit: b => openEditor(b.dataset.at),
  tabsdlg: () => { drawTabs(); $('tabsdlg').showModal(); }, shopdlg: openShop, export: exportSite,
  preview: b => { editing = !editing; b.textContent = editing ? 'ดูแบบลูกค้า' : 'กลับไปแก้ไข'; loadCart(); draw(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (b) return acts[b.dataset.act](b);
  if (e.target.closest('[data-close]')) return e.target.closest('dialog').close();
  if (e.target.matches('dialog[data-light]')) { // แตะพื้นหลังเพื่อปิด
    const r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
  }
});
addEventListener('hashchange', () => location.reload());
(async () => {
  await loadData();
  initAdmin(); initBook(); initShop();
})();
