/* =====================================================================
   ui-common.js — ส่วนประกอบหน้าจอที่ใช้ร่วมกันทุกหน้า
   • requireRole()   : ตรวจสิทธิ์ ถ้าไม่ได้ Login / ไม่มีสิทธิ์ → กลับหน้า Login
   • renderHeader()  : แถบเมนูกลาง เปลี่ยนปุ่มอัตโนมัติตามบทบาท
   • showToast(), confirmDialog(), openPdfPreview()
   • ตัวช่วยจัดรูปแบบ: escapeHtml, fmtMoney, fmtInt, fmtDateTH
   • ป้ายสถานะ: workflowBadge(), regionDecisionBadge()
   ===================================================================== */

/* ---------- ตัวช่วยจัดรูปแบบ ---------- */
function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function fmtMoney(num) {
  const v = parseFloat(num) || 0;
  return v.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtInt(num) {
  return (parseInt(num, 10) || 0).toLocaleString('th-TH');
}
function fmtMillion(num) {
  return ((parseFloat(num) || 0) / 1e6).toFixed(2);
}
function fmtDateTH(iso, withTime = false) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d)) return String(iso);
  const opt = { year: 'numeric', month: 'short', day: 'numeric' };
  if (withTime) Object.assign(opt, { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('th-TH', opt);
}
function formatFileSize(bytes) {
  const kb = (bytes || 0) / 1024;
  return kb >= 1024 ? (kb / 1024).toFixed(2) + ' MB' : Math.round(kb) + ' KB';
}
/** แปลงค่าเป็นอาร์กิวเมนต์ JS ที่ฝังใน onclick="..." ได้อย่างปลอดภัย */
function jsArg(value) {
  return escapeHtml(JSON.stringify(value));
}
function qs(name) {
  return new URLSearchParams(location.search).get(name);
}

/* ---------- สิทธิ์การเข้าถึง ---------- */
/**
 * เรียกบรรทัดแรกของทุกหน้า (ยกเว้น index.html)
 * @param {string[]} allowedRoles เช่น ['fund'] หรือ ['region','exec']
 * @returns session หรือ null (กรณีถูก redirect)
 */
function requireRole(allowedRoles) {
  const s = Session.get();
  if (!s || !ROLES[s.role]) {
    location.replace('index.html');
    return null;
  }
  if (allowedRoles && !allowedRoles.includes(s.role)) {
    location.replace(ROLES[s.role].home);
    return null;
  }
  return s;
}

function logout() {
  Session.clear();
  location.href = 'index.html';
}

/* ---------- ป้ายสถานะ ---------- */
const TONE_CLASSES = {
  amber: 'bg-amber-50 text-amber-800 border-amber-300',
  orange: 'bg-orange-50 text-[#F36F21] border-orange-300',
  blue: 'bg-blue-50 text-[#1967D2] border-blue-300',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-300',
  rose: 'bg-rose-50 text-rose-700 border-rose-300',
  slate: 'bg-slate-100 text-slate-600 border-slate-300'
};

/** สถานะงาน — ใช้ได้ทุกบทบาท (ไม่เปิดเผยผลพิจารณาของเขต) */
function workflowBadge(status, short = false) {
  const st = WORKFLOW_STATUS[status] || { label: status || '-', short: status || '-', tone: 'slate', icon: 'fa-circle' };
  return `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold whitespace-nowrap ${TONE_CLASSES[st.tone]}">
    <i class="fa-solid ${st.icon} text-[10px]"></i>${escapeHtml(short ? st.short : st.label)}</span>`;
}

/** ผลพิจารณาของเขต — ใช้เฉพาะ audit.html / dashboard.html เท่านั้น */
function regionDecisionBadge(decision) {
  const d = REGION_DECISIONS[decision] || REGION_DECISIONS.PENDING;
  return `<span class="inline-flex items-center gap-1 px-3 py-1 rounded-full border text-xs font-bold whitespace-nowrap ${TONE_CLASSES[d.tone]}">${d.icon} ${escapeHtml(d.label)}</span>`;
}

/* ---------- ชื่อระบบตามบทบาท ---------- */
/** เจ้าหน้าที่เขตและผู้บริหาร เห็นชื่อ "ระบบกลั่นกรอง…" ส่วนหน่วยงาน/กองทุนเห็น "ระบบยื่นข้อเสนอ…" */
const REVIEW_ROLES = ['region', 'exec'];
function isReviewRole(s) {
  return !!(s && REVIEW_ROLES.includes(s.role));
}
function appNameForSession(s) {
  return (isReviewRole(s) && APP.nameRegion) ? APP.nameRegion : APP.name;
}

/* ---------- แถบหัวเว็บ + เมนูตามบทบาท ---------- */
/**
 * @param {string} activeHref ชื่อไฟล์หน้าปัจจุบัน เช่น 'fund.html'
 */
function renderHeader(activeHref) {
  const mount = document.getElementById('appHeader');
  if (!mount) return;
  const s = Session.get();
  const role = s ? ROLES[s.role] : null;
  const fund = s && s.fundId ? getFundById(s.fundId) : null;

  const navHtml = role ? role.nav.map(n => {
    const active = n.href === activeHref;
    return `<a href="${n.href}" class="px-4 py-1.5 rounded-full transition flex items-center gap-2 ${active ? 'bg-white text-[#0B3873] font-bold shadow-sm' : 'text-white hover:bg-white/15'}">
      <i class="fa-solid ${n.icon} ${active ? 'text-[#1967D2]' : 'text-[#38BDF8]'}"></i><span>${escapeHtml(n.label)}</span></a>`;
  }).join('') : '';

  const userLine = role ? `
    <div class="flex items-center gap-2 text-xs">
      <span class="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center"><i class="fa-solid ${role.icon} text-[#F59E0B]"></i></span>
      <div class="leading-tight">
        <div class="font-bold">${escapeHtml(role.label)}${s.orgName ? ' • ' + escapeHtml(s.orgName) : ''}</div>
        ${fund ? `<div class="text-[11px] text-sky-100">${escapeHtml(fund.name)}</div>` : ''}
      </div>
      <button type="button" onclick="logout()" class="ml-1 px-3 py-1 rounded-full bg-white/10 hover:bg-white/25 border border-white/20 transition cursor-pointer" title="ออกจากระบบ">
        <i class="fa-solid fa-right-from-bracket mr-1"></i>ออกจากระบบ
      </button>
    </div>` : '';

  mount.innerHTML = `
  <header class="relative bg-gradient-to-r from-[#0B3873] via-[#1967D2] to-[#0B3873] text-white shadow-md no-print sticky top-0 z-40">
    <div class="absolute inset-0 bg-[radial-gradient(circle_at_62%_35%,rgba(56,189,248,0.22),transparent_55%)] pointer-events-none"></div>
    <div class="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-3">
      <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
        <div class="space-y-1 flex-1">
          <h1 class="text-lg sm:text-xl lg:text-[26px] font-extrabold tracking-tight leading-snug drop-shadow-sm">${escapeHtml(appNameForSession(s))}</h1>
          <p class="text-xs sm:text-sm text-sky-100/95 font-medium">${escapeHtml(APP.office)}${isReviewRole(s) ? '' : ` • แผนงานประจำปีงบประมาณ พ.ศ. ${APP.fiscalYear}`}</p>
        </div>
        <div class="bg-white px-4 py-2 rounded-2xl shadow-lg border border-blue-100 flex items-center gap-3 shrink-0">
          <img src="${APP.logos.erc}" alt="โลโก้สำนักงาน กกพ." class="h-7 sm:h-8 w-auto object-contain" referrerpolicy="no-referrer" onerror="this.style.display='none'">
          <div class="h-9 w-px bg-slate-200"></div>
          <div class="text-left leading-tight font-prompt">
            <div class="text-[12px] font-bold text-[#0B3873]">สำนักงานคณะกรรมการ</div>
            <div class="text-[12px] font-bold text-[#1967D2]">กำกับกิจการพลังงาน</div>
            <div class="text-[10px] font-bold text-[#F36F21] mt-0.5">กองทุนพัฒนาไฟฟ้า</div>
          </div>
        </div>
      </div>
      <div class="mt-3 pt-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
        <nav class="flex flex-wrap items-center gap-1.5 text-xs sm:text-[13px] font-prompt">${navHtml}</nav>
        ${userLine}
      </div>
    </div>
    <div class="h-1.5 w-full bg-gradient-to-r from-[#38BDF8] via-[#F59E0B] to-[#F36F21]"></div>
  </header>`;
}

function renderFooter() {
  const mount = document.getElementById('appFooter');
  if (!mount) return;
  mount.innerHTML = `
    <footer class="no-print mt-8 py-4 text-center text-[11px] text-slate-500 border-t border-blue-100 bg-white/60">
      ${escapeHtml(APP.office)} • ${escapeHtml(appNameForSession(Session.get()))}
    </footer>`;
}

/* ---------- Toast ---------- */
let _toastTimer = null;
function showToast(message, type = 'info') {
  let box = document.getElementById('toastBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toastBox';
    box.className = 'fixed bottom-6 right-5 z-[70] bg-[#0B3873] text-white px-4 py-3 rounded-2xl shadow-xl border border-[#38BDF8] flex items-center gap-3 text-xs sm:text-sm transform translate-y-24 opacity-0 transition-all duration-300 pointer-events-none no-print max-w-md';
    box.innerHTML = '<i id="toastIcon" class="fa-solid fa-circle-check text-[#F59E0B] text-base"></i><span id="toastText"></span>';
    document.body.appendChild(box);
  }
  document.getElementById('toastText').textContent = message;
  document.getElementById('toastIcon').className = type === 'error'
    ? 'fa-solid fa-triangle-exclamation text-rose-300 text-base'
    : 'fa-solid fa-circle-check text-[#F59E0B] text-base';
  box.classList.remove('translate-y-24', 'opacity-0');
  box.classList.add('translate-y-0', 'opacity-100');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => {
    box.classList.add('translate-y-24', 'opacity-0');
    box.classList.remove('translate-y-0', 'opacity-100');
  }, 3800);
}

/* ---------- กล่องยืนยัน (แทน window.confirm) ---------- */
/**
 * @returns Promise<{ok:boolean, note:string}>
 * options.withNote = true → มีช่องกรอกข้อความ (options.noteRequired บังคับกรอก)
 */
function confirmDialog({ title, message, okText = 'ยืนยัน', cancelText = 'ยกเลิก', tone = 'blue', withNote = false, noteLabel = 'หมายเหตุ', noteRequired = false, notePlaceholder = '' }) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'fixed inset-0 z-[60] bg-[#0B3873]/60 backdrop-blur-sm flex items-center justify-center p-4 no-print';
    const btnTone = tone === 'orange' ? 'bg-[#F36F21] hover:bg-[#d95d15]' : tone === 'rose' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#1967D2] hover:bg-[#0B3873]';
    wrap.innerHTML = `
      <div class="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-blue-100 space-y-4">
        <h3 class="text-lg font-bold text-[#0B3873]">${escapeHtml(title)}</h3>
        <div class="text-sm text-slate-600 leading-relaxed">${message}</div>
        ${withNote ? `<div>
          <label class="block text-xs font-bold text-[#0B3873] mb-1">${escapeHtml(noteLabel)}${noteRequired ? ' <span class="text-rose-600">*</span>' : ''}</label>
          <textarea data-note rows="3" class="erc-input" placeholder="${escapeHtml(notePlaceholder)}"></textarea>
          <p data-err class="hidden text-[11px] text-rose-600 mt-1">กรุณากรอกข้อความ</p>
        </div>` : ''}
        <div class="flex justify-end gap-2 pt-2">
          <button data-cancel class="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold cursor-pointer">${escapeHtml(cancelText)}</button>
          <button data-ok class="px-5 py-2 rounded-full ${btnTone} text-white text-sm font-bold cursor-pointer">${escapeHtml(okText)}</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    const close = (ok) => {
      const note = withNote ? wrap.querySelector('[data-note]').value.trim() : '';
      if (ok && withNote && noteRequired && !note) { wrap.querySelector('[data-err]').classList.remove('hidden'); return; }
      wrap.remove();
      resolve({ ok, note });
    };
    wrap.querySelector('[data-ok]').onclick = () => close(true);
    wrap.querySelector('[data-cancel]').onclick = () => close(false);
    wrap.addEventListener('click', e => { if (e.target === wrap) close(false); });
  });
}

/* ---------- หน้าต่างดูตัวอย่าง PDF (ใช้ร่วมกันทุกหน้า) ---------- */
let _pdfPreviewUrl = null;
function _ensurePdfModal() {
  if (document.getElementById('pdfPreviewModal')) return;
  const el = document.createElement('div');
  el.id = 'pdfPreviewModal';
  el.className = 'fixed inset-0 z-[55] hidden items-center justify-center bg-slate-900/75 p-3 sm:p-6 no-print';
  el.innerHTML = `
    <div class="bg-white w-full max-w-5xl h-[88vh] rounded-2xl shadow-2xl border border-blue-200 flex flex-col overflow-hidden">
      <div class="px-4 py-3 bg-[#0F2B5B] text-white flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-8 h-8 rounded-lg bg-rose-500/20 border border-rose-400/30 flex items-center justify-center shrink-0"><i class="fa-solid fa-file-pdf text-rose-400"></i></div>
          <div class="min-w-0">
            <h4 id="pdfModalDocTitle" class="text-xs sm:text-sm font-bold truncate">ตัวอย่างเอกสาร PDF</h4>
            <p id="pdfModalFileMeta" class="text-[11px] text-blue-200 truncate"></p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <a id="pdfModalExternalLink" href="#" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5"><i class="fa-solid fa-up-right-from-square text-[11px]"></i><span class="hidden sm:inline">เปิดแท็บใหม่</span></a>
          <button type="button" onclick="closePdfPreview()" class="w-8 h-8 rounded-xl bg-rose-500 hover:bg-rose-600 flex items-center justify-center cursor-pointer" title="ปิด (Esc)"><i class="fa-solid fa-xmark"></i></button>
        </div>
      </div>
      <div class="flex-1 bg-slate-200"><iframe id="pdfPreviewIframe" class="w-full h-full border-0" title="PDF Preview"></iframe></div>
    </div>`;
  el.addEventListener('click', e => { if (e.target === el) closePdfPreview(); });
  document.body.appendChild(el);
}

/**
 * เปิดดู PDF — ส่ง url (blob:/http:) ตรง ๆ หรือส่ง fileKey เพื่ออ่านจาก FileStore
 */



async function openPdfPreview({ title = 'ตัวอย่างเอกสาร PDF', meta = '', url = null, fileKey = null }) {
  _ensurePdfModal();
  let finalUrl = url;
  if (!finalUrl && fileKey) {
    finalUrl = await FileStore.objectUrl(fileKey);
    if (_pdfPreviewUrl) URL.revokeObjectURL(_pdfPreviewUrl);
    _pdfPreviewUrl = finalUrl;
  }
  if (!finalUrl) { showToast('ไม่พบไฟล์สำหรับแสดงตัวอย่าง', 'error'); return; }
  document.getElementById('pdfModalDocTitle').textContent = title;
  document.getElementById('pdfModalFileMeta').textContent = meta;
  document.getElementById('pdfPreviewIframe').src = finalUrl;
  document.getElementById('pdfModalExternalLink').href = finalUrl;
  const modal = document.getElementById('pdfPreviewModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.body.classList.add('overflow-hidden');
}
function closePdfPreview() {
  const modal = document.getElementById('pdfPreviewModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  document.getElementById('pdfPreviewIframe').src = 'about:blank';
  document.body.classList.remove('overflow-hidden');
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePdfPreview(); });





/* ---------- ดาวน์โหลดไฟล์ ---------- */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* =====================================================================
   UnsavedGuard (แก้ไข 8 ธ.ค. 2569) — เตือนก่อนออกจากหน้า/รีเฟรช เมื่อมีข้อมูลที่ยังไม่ได้กดบันทึก
   ใช้กับหน้าตรวจของกองทุนฯ และหน้ากลั่นกรองของเขต (หน้ายื่นข้อเสนอใช้ร่างอัตโนมัติแทน)
   • UnsavedGuard.watch(el)   เริ่มจับการพิมพ์/เลือกใน element
   • UnsavedGuard.clear()     เรียกหลังบันทึกสำเร็จ
   • UnsavedGuard.okToLeave() ใช้ก่อนเปลี่ยนหน้าภายในระบบ (คืน false ถ้าผู้ใช้เลือกอยู่ต่อ)
   ===================================================================== */
const UnsavedGuard = {
  dirty: false,
  watch(el) {
    this.dirty = false;
    if (!el || el.dataset.unsavedGuard) return;
    el.dataset.unsavedGuard = '1';
    const mark = e => { if (e.target && e.target.matches('input, textarea, select')) UnsavedGuard.dirty = true; };
    el.addEventListener('input', mark);
    el.addEventListener('change', mark);
  },
  clear() { this.dirty = false; },
  okToLeave() {
    if (!this.dirty) return true;
    const ok = window.confirm('มีข้อมูลที่แก้ไขแต่ยังไม่ได้กด "บันทึก"\nต้องการออกจากหน้านี้โดยไม่บันทึกหรือไม่?');
    if (ok) this.dirty = false;
    return ok;
  }
};
window.addEventListener('beforeunload', e => {
  if (!UnsavedGuard.dirty) return;
  e.preventDefault();
  e.returnValue = '';   // เบราว์เซอร์จะแสดงกล่อง "ออกจากเว็บไซต์? การเปลี่ยนแปลงอาจไม่ได้บันทึก"
});
