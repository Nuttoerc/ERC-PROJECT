/* =====================================================================
   checklist9722.js — แบบฟอร์มตรวจสอบความครบถ้วนของเอกสาร กฟ. 97(3)-22
                      (Modern GovTech UI v3 — 2 หน้า: ส่วนที่ 1–2 / ส่วนที่ 3–5)

   สิ่งที่เปลี่ยน:
   - ส่วนหัวแบบแถบ: โลโก้ + ชื่อหน่วยงาน (ซ้าย) / ป้าย กฟ. 97(3)-22 (ขวา)
   - แสดงทีละส่วน (ส่วนที่ 1 จาก 5) พร้อมเปอร์เซ็นต์ความสมบูรณ์แบบ real-time
   - ป้ายเลขส่วน 01–05 แบบไล่เฉด, การ์ดกรอบ 7 ด้านพร้อมไอคอน,
     ปุ่มประเภทผู้ได้รับจัดสรรแบบ Pill พร้อมไอคอน
   - แถบล่าง: สถานะการตรวจสอบ + ปุ่ม "ย้อนกลับ" / "บันทึกและไปต่อ"
   - id ของช่องกรอกทุกตัวคงเดิม → readChecklist9722 / applyChecklist9722Part1ToForm
     และ checklistSummary ใช้งานได้เหมือนเดิม
   - พิมพ์ (Ctrl+P) จะแสดงครบทุกส่วนอัตโนมัติ

   Hook (ไม่บังคับ) ที่ระบบหลักกำหนดได้:
     window.onC9722SaveStep(project, stepNo, checklistData)  — เมื่อกด "บันทึกและไปต่อ"
     window.onC9722Finish(project, checklistData)            — เมื่อกดบันทึกในส่วนสุดท้าย
     window.onC9722Back(project)                             — เมื่อกด "ย้อนกลับ" ที่ส่วนที่ 1
   และมี CustomEvent 'c9722:save-step' / 'c9722:finish' ส่งออกที่ document

   ตัวเลือกของ renderChecklist9722(p, opt):
     opt.editable   (bool)  แก้ไขได้หรือไม่
     opt.showPart4  (bool)  แสดงส่วนที่ 4–5 (ค่าเริ่มต้น true)
     opt.wizard     (bool)  แสดงทีละส่วน (ค่าเริ่มต้น true) — false = แสดงทุกส่วนต่อกัน
     opt.startStep  (num)   หน้าที่เริ่มแสดง (1 หรือ 2, ค่าเริ่มต้น 1)
     opt.nameSuggestions {checker:[], certifier:[]} รายชื่อสำหรับดรอปดาวน์ช่องลงชื่อในส่วนที่ 4
     opt.finalActions {left, right} HTML ปุ่มที่แสดงในแถบล่างของหน้าสุดท้าย (เช่น ตีกลับ / บันทึกร่าง / ยืนยัน)
     opt.fundName   (str)   ชื่อกองทุนที่แสดงบนหัวฟอร์ม (ถ้าไม่ส่ง จะใช้ p.fundName / p.form.fundName)
     opt.fiscalYear (str)   ปีงบประมาณบนหัวฟอร์ม (ถ้าไม่ส่ง จะใช้ p.fiscalYear / p.form.fiscalYear)
   ===================================================================== */

const C9722_DOC_MAP = {
  '__r1': [1],
  '__r2': [2],
  '6.1__r3': [3], '6.2__r3': [3], '6.7__r3': [3], '6.8__r3': [3],
  '6.1__r4': [7], '6.1__r5': [4, 5], '6.1__r6': [14],
  '6.2__r4': [4, 5], '6.2__r5': [6], '6.2__r6': [14],
  '6.8__r5': [16], '6.8__r6': [15],
  '__other': [16]
};

const C9722_ORG_OPTIONS = [
  'หน่วยงานของรัฐ', 'วิสาหกิจชุมชน', 'สหกรณ์', 'กองทุนหมู่บ้าน', 'มูลนิธิ', 'อื่นๆ'
];

const C9722_ORG_ICONS = {
  'หน่วยงานของรัฐ': 'fa-solid fa-building-columns',
  'วิสาหกิจชุมชน': 'fa-solid fa-users',
  'สหกรณ์': 'fa-solid fa-handshake',
  'กองทุนหมู่บ้าน': 'fa-solid fa-house',
  'มูลนิธิ': 'fa-regular fa-heart',
  'อื่นๆ': 'fa-regular fa-pen-to-square'
};

const C9722_PLAN_ICONS = {
  1: 'fa-solid fa-briefcase-medical',
  2: 'fa-solid fa-graduation-cap',
  3: 'fa-solid fa-coins',
  4: 'fa-solid fa-seedling',
  5: 'fa-solid fa-faucet-drip',
  6: 'fa-solid fa-bolt',
  7: 'fa-solid fa-hand-holding-heart'
};

const C9722_STEP_META = [
  { title: 'ข้อมูลทั่วไปเกี่ยวกับโครงการชุมชน', sub: 'ข้อมูลพื้นฐานและกรอบการพิจารณาจัดสรรเงินกองทุน' },
  { title: 'การตรวจสอบความถูกต้อง', sub: 'ตรวจสอบคุณสมบัติและประวัติการได้รับจัดสรรของผู้เสนอโครงการ' },
  { title: 'การตรวจสอบรายละเอียดและเอกสารประกอบการพิจารณา', sub: 'ตรวจเอกสารตามประเภทโครงการ — คลิกชื่อเอกสารที่มีป้าย PDF เพื่อเปิดดูไฟล์' },
  { title: 'ผู้ดำเนินการตรวจสอบความครบถ้วนของเอกสาร', sub: 'ลงชื่อผู้ตรวจสอบและผู้รับรองความถูกต้อง' },
  { title: 'ความเห็นหรือข้อสังเกตเพิ่มเติม', sub: 'สำหรับโครงการชุมชนนี้ (ถ้ามี) — ส่วนนี้ไม่บังคับกรอก' }
];

/* คลาสสถานะเลือก/ไม่เลือก ของการ์ดตัวเลือก (ใช้ทั้งตอน render และตอนคลิก) */
const C9722_CARD_CLS = {
  'c9722-plan-card': {
    base: 'c9722-plan-card group flex items-center gap-2.5 px-3.5 py-2 rounded-xl border text-sm font-normal transition',
    on: 'bg-[#EEF5FF] border-[#1967D2] text-[#1967D2] font-medium ring-1 ring-[#1967D2] shadow-[0_4px_14px_-8px_rgba(25,103,210,0.5)]',
    off: 'bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-slate-50'
  },
  'c9722-org-card': {
    base: 'c9722-org-card inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-sm font-normal transition',
    on: 'bg-[#1967D2] border-[#1967D2] text-white shadow-[0_8px_18px_-8px_rgba(25,103,210,0.7)]',
    off: 'bg-white border-slate-300 text-slate-700 hover:border-[#1967D2] hover:text-[#0B2C5D]'
  }
};

let _c9722CurrentProject = null;
let _c9722CurrentEditable = false;
let _c9722Step = 0;
let _c9722Wizard = true;
let _c9722TotalSteps = 5;

/* โหลดฟอนต์ IBM Plex Sans Thai + Prompt และ Style เฉพาะของฟอร์มอัตโนมัติ */
function _ensureC9722Styles() {
  if (!document.getElementById('c9722-google-fonts')) {
    const link = document.createElement('link');
    link.id = 'c9722-google-fonts';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&family=Prompt:wght@500;600;700&display=swap';
    document.head.appendChild(link);
  }
  if (document.getElementById('c9722-modern-styles-v3')) return;
  const style = document.createElement('style');
  style.id = 'c9722-modern-styles-v3';
  style.textContent = `
    .c9722-root {
      font-family: 'IBM Plex Sans Thai', 'Sarabun', sans-serif;
      color: #0B2C5D;
      font-size: 14px;
    }
    .c9722-font-head {
      font-family: 'IBM Plex Sans Thai', 'Sarabun', sans-serif;
      letter-spacing: -0.005em;
    }
    .c9722-step-no {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #FFFFFF;
      font-family: 'IBM Plex Sans Thai', sans-serif;
      font-weight: 700;
      font-size: 15px;
      background: linear-gradient(140deg, #0B2C5D 0%, #1A4F9C 55%, #F36F21 120%);
      box-shadow: 0 8px 18px -8px rgba(11, 44, 93, 0.55);
    }
    .c9722-check {
      width: 17px;
      height: 17px;
      border-radius: 6px;
      border: 1.5px solid #94A3B8;
      background: #FFFFFF;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: all 0.16s ease;
    }
    .c9722-check.checked {
      background: #1967D2;
      border-color: #1967D2;
      color: #FFFFFF;
      box-shadow: 0 2px 6px rgba(25, 103, 210, 0.25);
    }
    .c9722-pdf-link {
      color: #0B2C5D;
      font-weight: 600;
      cursor: pointer;
      transition: color 0.15s ease;
    }
    .c9722-pdf-link:hover,
    .c9722-pdf-link:focus-visible {
      color: #1967D2 !important;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .c9722-pdf-link .c9722-pdf-badge { transition: transform 0.15s ease; }
    .c9722-pdf-link:hover .c9722-pdf-badge { transform: translateX(2px); }

    .c9722-plan-card .c9722-card-ico { color: #64748B; }
    .c9722-plan-card[data-on="1"] .c9722-card-ico { color: #1967D2; }
    .c9722-org-card .c9722-card-ico { color: #64748B; }
    .c9722-org-card[data-on="1"] .c9722-card-ico { color: #FFFFFF; }
    .c9722-fit-num { field-sizing: content; min-width: 2ch; }
    @supports not (field-sizing: content) { .c9722-fit-num { width: 5.5rem; } }

    /* ช่องกรอกที่ยืดตามข้อความ (ชื่อผู้ได้รับจัดสรร) */
    .c9722-fit { field-sizing: content; min-width: 10ch; max-width: 100%; }
    @supports not (field-sizing: content) { .c9722-fit { flex: 1 1 auto; } }

    .c9722-root textarea.c9722-autosize { overflow: hidden; resize: none; }
    .c9722-root input:disabled, .c9722-root textarea:disabled, .c9722-root select:disabled {
      -webkit-text-fill-color: currentColor;
      opacity: 1;
    }
    .c9722-panel { animation: c9722Fade 0.22s ease; }
    @keyframes c9722Fade {
      from { opacity: 0; transform: translateY(6px); }
      to   { opacity: 1; transform: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      .c9722-panel { animation: none; }
    }
    @media print {
      .c9722-root { box-shadow: none !important; border: none !important; background: #fff !important; }
      .c9722-root [data-c9722-step] { display: block !important; break-inside: auto; }
      .c9722-root [data-c9722-step="1"] { break-before: page; border-top: none !important; }
      .c9722-root .c9722-formhead { display: block !important; }
      .c9722-root { font-size: 12.5px; }
      .c9722-nav { display: none !important; }
      .c9722-card { box-shadow: none !important; }
    }
  `;
  document.head.appendChild(style);
}

function _c9722MatchedPdfs(p, secKey, itemId) {
  const docIds = C9722_DOC_MAP[`${secKey}__${itemId}`] || C9722_DOC_MAP[`__${itemId}`] || [];
  if (!docIds.length) return [];
  const atts = (p.form && p.form.attachments) || [];
  return docIds
    .map(id => atts.find(a => Number(a.id) === Number(id) && a.status === 'ATTACHED'))
    .filter(Boolean);
}

function checklistSectionsFor(p, overrideCategory = null, overrideOutside = null) {
  const f = p.form || {};
  const cat = overrideCategory !== null ? overrideCategory : f.projectCategory;
  const outside = overrideOutside !== null ? overrideOutside : !!f.outsideArea;
  const keys = [];
  const k = (typeof getChecklistKeyForCategory === 'function') ? getChecklistKeyForCategory(cat) : null;
  if (k) keys.push(k);
  if (outside && !keys.includes('6.8')) keys.push('6.8');
  return keys
    .filter(key => typeof CHECKLIST_9722_PART3 !== 'undefined' && CHECKLIST_9722_PART3[key])
    .map(key => ({ key, ...CHECKLIST_9722_PART3[key] }));
}

function _part2Applies(item, p, overrideOrgType = null) {
  const orgType = overrideOrgType !== null ? overrideOrgType : (p.form && p.form.orgType);
  if (item.appliesTo === 'state') return orgType === 'หน่วยงานของรัฐ';
  if (item.appliesTo === 'juristicOrFoundation') {
    if (orgType === 'กองทุนหมู่บ้าน' || orgType === 'มูลนิธิ') return true;
    const o = (typeof getOrgType === 'function') ? getOrgType(orgType) : null;
    return !!(o && (o.juristic || o.foundation));
  }
  return true;
}

function _resolvePart1Org(f) {
  const raw = (f.orgType || '').trim();
  const other = (f.orgTypeOther || '').trim();
  if (C9722_ORG_OPTIONS.includes(raw)) return { choice: raw, otherText: raw === 'อื่นๆ' ? other : '' };
  if (other.includes('กองทุนหมู่บ้าน')) return { choice: 'กองทุนหมู่บ้าน', otherText: '' };
  if (raw) return { choice: 'อื่นๆ', otherText: other || raw };
  return { choice: '', otherText: '' };
}

function _c9722CheckIcon(checked) {
  return `<span class="c9722-check ${checked ? 'checked' : ''}">${checked ? '<i class="fa-solid fa-check text-[10px]"></i>' : ''}</span>`;
}

function _c9722CatIcon(secKey) {
  const map = {
    '6.1': 'fa-helmet-safety',
    '6.2': 'fa-cart-shopping',
    '6.3': 'fa-user-tie',
    '6.8': 'fa-map-location-dot'
  };
  return map[secKey] || 'fa-folder-open';
}

function _c9722Pad(n) {
  return String(n).padStart(2, '0');
}

/* ---------- ปุ่ม Pill ส่วนที่ 2 ---------- */
function _c9722Part2Pills(name, current, options, editable) {
  if (!editable) {
    const active = options.find(o => o.v === current);
    if (!active) return '<span class="text-xs text-slate-600 italic">ยังไม่ระบุผล</span>';
    const isPass = active.v === 'PASS';
    const isFail = active.v === 'FAIL';
    const cls = isPass
      ? 'bg-emerald-600 border-emerald-600 text-white font-semibold shadow-sm'
      : isFail
        ? 'bg-rose-600 border-rose-600 text-white font-semibold shadow-sm'
        : 'bg-slate-200 border-slate-300 text-slate-700 font-medium';
    const icon = isPass ? 'fa-check' : isFail ? 'fa-xmark' : 'fa-minus';
    return `<span class="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border text-xs ${cls}">
      <i class="fa-solid ${icon} text-[10px]"></i>${escapeHtml(active.t)}
    </span>`;
  }

  return `<div class="flex flex-wrap items-center gap-2">${options.map(o => {
    const checked = current === o.v;
    const isPass = o.v === 'PASS';
    const isFail = o.v === 'FAIL';
    const activeCls = isPass
      ? 'bg-emerald-600 border-emerald-600 text-white font-semibold shadow-sm'
      : isFail
        ? 'bg-rose-600 border-rose-600 text-white font-semibold shadow-sm'
        : 'bg-slate-200 border-slate-300 text-slate-800 font-semibold';
    const idleCls = 'bg-white border-slate-300 text-slate-600 font-medium hover:border-[#1967D2] hover:text-[#0B2C5D]';
    const icon = isPass ? 'fa-check' : isFail ? 'fa-xmark' : 'fa-minus';

    return `<label class="c9722-pill-label inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs transition cursor-pointer ${checked ? activeCls : idleCls}" data-pill-group="${name}" data-pill-val="${o.v}">
      <input type="radio" name="${name}" value="${o.v}" ${checked ? 'checked' : ''} onchange="onC9722PillChange(this)" class="sr-only">
      <i class="c9722-pill-icon fa-solid ${icon} text-[10px] ${checked ? '' : 'hidden'}"></i>
      <span>${escapeHtml(o.t)}</span>
    </label>`;
  }).join('')}</div>`;
}

/* ---------- ส่วนที่ 1 ---------- */
function _c9722Part1Html(p, editable) {
  const f = p.form || {};
  const fr = p.fundReview || {};
  const orgInfo = _resolvePart1Org(f);
  const currentPlan = (typeof projectPlanNo === 'function')
    ? projectPlanNo(p)
    : Number(String(f.frameworkPlan || '').match(/\d+/)?.[0] || 0);
  const planOpts = (typeof PLAN_OPTIONS !== 'undefined' ? PLAN_OPTIONS : []);
  const kprf = String(fr.kprfOrder || '');
  const cursor = editable ? 'cursor-pointer' : 'cursor-default';

  const planCards = planOpts.map(pl => {
    const isChecked = currentPlan === Number(pl.no)
      || f.frameworkPlan === pl.form
      || f.frameworkPlan === pl.master
      || !!(f.frameworkPlan && pl.master && String(f.frameworkPlan).includes(pl.master));
    const c = C9722_CARD_CLS['c9722-plan-card'];
    return `<label data-on="${isChecked ? 1 : 0}" class="${c.base} ${cursor} ${isChecked ? c.on : c.off}">
      <input type="radio" name="c9722Plan" value="${escapeHtml(pl.form)}" ${isChecked ? 'checked' : ''} ${editable ? 'onchange="onC9722OptionCardChange(\'c9722Plan\', \'c9722-plan-card\')"' : 'disabled'} class="sr-only">
      <i class="c9722-card-ico ${C9722_PLAN_ICONS[Number(pl.no)] || 'fa-solid fa-circle-dot'} text-sm w-4 text-center shrink-0"></i>
      <span class="flex-1 leading-snug">${escapeHtml(String(pl.no))}. ${escapeHtml(pl.master)}</span>
      <i class="c9722-card-tick fa-solid fa-circle-check text-base text-[#1967D2] ${isChecked ? '' : 'hidden'}"></i>
    </label>`;
  }).join('');

  const orgPills = C9722_ORG_OPTIONS.map(org => {
    const isChecked = orgInfo.choice === org;
    const c = C9722_CARD_CLS['c9722-org-card'];
    return `<label data-on="${isChecked ? 1 : 0}" class="${c.base} ${cursor} ${isChecked ? c.on : c.off}">
      <input type="radio" name="c9722OrgType" value="${escapeHtml(org)}" ${isChecked ? 'checked' : ''} ${editable ? 'onchange="onC9722OptionCardChange(\'c9722OrgType\', \'c9722-org-card\')"' : 'disabled'} class="sr-only">
      <i class="c9722-card-ico ${C9722_ORG_ICONS[org] || 'fa-solid fa-circle'} text-[13px]"></i>
      <span>${escapeHtml(org)}</span>
      <i class="c9722-card-tick fa-solid fa-circle-check text-sm text-white ${isChecked ? '' : 'hidden'}"></i>
    </label>`;
  }).join('');

  return `
    <!-- 1) ชื่อโครงการ + ลำดับที่ของ คพรฟ. -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
      <div class="lg:col-span-9 px-4 py-3 rounded-xl bg-[#F4F8FE] border border-blue-200/80">
        <label for="c9722ProjectTitle" class="flex items-center gap-2 text-[13px] font-semibold text-slate-700 mb-1">
          <i class="fa-regular fa-file-lines text-slate-500"></i>1) ชื่อโครงการ
        </label>
        <textarea id="c9722ProjectTitle" rows="1" ${editable ? '' : 'disabled'} placeholder="ระบุชื่อโครงการ"
          class="c9722-autosize w-full bg-transparent c9722-font-head text-[15px] font-semibold text-[#0B2C5D] leading-snug rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-200 focus:px-2 transition">${escapeHtml(f.projectTitle || '')}</textarea>
      </div>
      <div class="lg:col-span-3 px-4 py-3 rounded-xl bg-[#FFF6EE] border border-orange-200">
        <label for="fdKprfOrder" class="flex items-center gap-2 text-[13px] font-semibold text-slate-700 mb-1">
          <i class="fa-regular fa-bookmark text-[#F36F21]"></i>ลำดับที่ของ คพรฟ.
        </label>
        <input id="fdKprfOrder" type="text" inputmode="numeric" value="${escapeHtml(kprf)}" ${editable ? '' : 'disabled'} placeholder="—"
          class="w-full bg-transparent c9722-font-head text-[26px] font-bold text-[#F36F21] leading-tight rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-orange-200 transition">
      </div>
    </div>

    <!-- 2) กรอบการจัดสรรเงินกองทุนฯ 7 ด้าน -->
    <div class="space-y-2">
      <div class="flex flex-wrap items-center gap-2">
        <div class="text-[13px] font-semibold text-slate-700">2) สอดคล้องกับกรอบการจัดสรรเงินกองทุนพัฒนาไฟฟ้าในพื้นที่ประกาศด้านใด</div>
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
          <i class="fa-solid fa-circle-info text-[10px]"></i>เลือกได้ 1 ด้าน
        </span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
        ${planCards || '<div class="text-sm text-slate-600">ไม่พบรายการกรอบการจัดสรร (PLAN_OPTIONS)</div>'}
      </div>
    </div>

    <!-- 3) ประเภทของผู้ได้รับจัดสรร + ชื่อผู้ได้รับจัดสรร -->
    <div class="space-y-2">
      <div class="text-[13px] font-semibold text-slate-700">3) ประเภทของผู้ได้รับจัดสรร</div>
      <div class="flex flex-wrap items-center gap-2">${orgPills}</div>
      <div class="flex flex-col sm:flex-row sm:items-center gap-2">
        <label for="c9722OrgName" class="shrink-0 text-xs font-semibold text-slate-600">ระบุชื่อผู้ได้รับจัดสรร:</label>
        <div class="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-300 focus-within:border-[#1967D2] focus-within:ring-2 focus-within:ring-blue-100 transition">
          <div class="flex-1 min-w-0 flex items-center gap-2">
            <input id="c9722OrgName" type="text" value="${escapeHtml(f.orgName || '')}" ${editable ? '' : 'disabled'} placeholder="ชื่อหน่วยงาน/องค์กรผู้ได้รับจัดสรร"
              class="c9722-fit bg-transparent text-sm font-medium text-[#0B2C5D] focus:outline-none">
            <i id="c9722OrgNameOk" class="fa-solid fa-circle-check text-[#1967D2] shrink-0 ${String(f.orgName || '').trim() ? '' : 'hidden'}" title="ระบุชื่อแล้ว"></i>
          </div>
          ${editable ? `<button type="button" onclick="document.getElementById('c9722OrgName').focus()" class="shrink-0 w-7 h-7 rounded-md text-slate-500 hover:text-[#1967D2] hover:bg-blue-50 flex items-center justify-center" aria-label="แก้ไขชื่อผู้ได้รับจัดสรร">
            <i class="fa-regular fa-pen-to-square"></i>
          </button>` : ''}
        </div>
      </div>
    </div>`;
}

/* ---------- ส่วนที่ 2 (จัดกลุ่ม ข้อ 4 / ข้อ 5.1 กรอบเขียว / ข้อ 5.2 เส้นตั้งด้านซ้าย) ---------- */
function _renderPart2Html(p, saved, editable) {
  const items = (typeof CHECKLIST_9722_PART2 !== 'undefined' && Array.isArray(CHECKLIST_9722_PART2))
    ? CHECKLIST_9722_PART2
    : [];

  if (!items.length) return '<div class="p-5 text-sm text-slate-600">ไม่พบรายการตรวจสอบส่วนที่ 2</div>';

  const item4 = items.find(i => i.id === 'p2_4' || i.id === 'q4' || String(i.label).trim().startsWith('4)')) || items[0];
  const item51 = items.find(i => i !== item4 && (i.appliesTo === 'state' || String(i.label).includes('5.1')));
  const items52 = items.filter(i => i !== item4 && i !== item51);

  const pillsFor = (item, includeNA = true) => {
    const applies = _part2Applies(item, p);
    const val = saved[item.id] || (applies ? '' : 'NA');
    const opts = [
      { v: 'PASS', t: (item.options && item.options[0]) || 'ครบถ้วน' },
      { v: 'FAIL', t: (item.options && item.options[1]) || 'ไม่ครบถ้วน' }
    ];
    if (includeNA) opts.push({ v: 'NA', t: 'ไม่เกี่ยวข้อง' });
    return { val, applies, html: _c9722Part2Pills('c9722__' + item.id, val, opts, editable) };
  };

  let html = '';

  if (item4) {
    const r4 = pillsFor(item4, true);
    html += `
      <div class="px-4 py-3 space-y-2 bg-white">
        <div class="text-[13px] leading-relaxed font-semibold text-slate-800">
          ${escapeHtml(item4.label)}
        </div>
        <div class="pl-4">${r4.html}</div>
      </div>`;
  }

  if (item51 || items52.length) {
    html += `<div class="px-4 py-3 space-y-3 bg-white">
      <div class="text-[13px] font-semibold text-slate-800">5) ผู้ได้รับจัดสรร ที่เคยเป็นผู้ได้รับจัดสรรมาก่อนหน้า</div>`;

    if (item51) {
      const r51 = pillsFor(item51, true);
      html += `
        <div class="pl-3 sm:pl-4 space-y-2">
          <div class="text-[13px] leading-relaxed ${r51.applies ? 'text-slate-800 font-medium' : 'text-slate-600 font-normal'}">
            ${escapeHtml(item51.label)}
          </div>
          <div class="pl-4">${r51.html}</div>
        </div>`;
    }

    if (items52.length) {
      html += `
        <div class="pl-3 sm:pl-4 border-l-2 border-slate-200 space-y-3">
          <div class="text-[13px] font-medium text-slate-700">5.2 ผู้ได้รับจัดสรรที่เป็นนิติบุคคลในชุมชนซึ่งมาจากการจดทะเบียน และมูลนิธิ</div>
          ${items52.map(it => {
            const r = pillsFor(it, true);
            return `
              <div class="space-y-2 pl-2">
                <div class="text-[13px] leading-relaxed ${r.applies ? 'text-slate-800 font-medium' : 'text-slate-600 font-normal'}">
                  ${escapeHtml(it.label)}
                </div>
                <div class="pl-4">${r.html}</div>
              </div>`;
          }).join('')}
        </div>`;
    }

    html += `</div>`;
  }

  return html;
}

function r51IsStateOnly(p) {
  return (p.form && p.form.orgType) === 'หน่วยงานของรัฐ';
}

/* ---------- ส่วนที่ 3 (+ ช่องย่อย 6.2 + กลุ่มเฉพาะกรณี + เอกสารอื่น ๆ) ---------- */
function _renderPart3SectionsHtml(p, saved, editable, catVal, outsideVal) {
  const sections = checklistSectionsFor(p, catVal, outsideVal);

  if (!sections.length) {
    return `<div class="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-sm font-medium flex items-center gap-2">
      <i class="fa-solid fa-triangle-exclamation"></i>กรุณาเลือกประเภทโครงการเพื่อแสดงรายการเอกสารประกอบการพิจารณา
    </div>`;
  }

  const sub62 = saved.__sub62 || {};
  const otherChecked = !!saved.__otherChecked;
  const otherText = saved.__otherText || '';

  return sections.map((sec, secIdx) => {
    const reqItems = sec.items.filter(i => i.group !== 'special');
    const spItems = sec.items.filter(i => i.group === 'special');

    const reqDone = reqItems.filter(i => {
      const v = saved[`${sec.key}__${i.id}`];
      return v === 'HAS' || v === 'NA';
    }).length;
    const pct = reqItems.length ? Math.round((reqDone / reqItems.length) * 100) : 0;

    const renderDocRow = (item) => {
      const key = `${sec.key}__${item.id}`;
      const val = saved[key] || (item.group === 'special' ? 'NA' : '');
      const isChecked = val === 'HAS';
      const pdfs = _c9722MatchedPdfs(p, sec.key, item.id);
      const firstPdf = pdfs[0];

      const labelHtml = firstPdf
        ? `<button type="button" onclick="openPdfPreview(${jsArg({ title: `รายการที่ ${firstPdf.id}: ${firstPdf.title}`, meta: `${firstPdf.fileName} (${firstPdf.fileSize})`, fileKey: FileStore.key(p.id, firstPdf.id) })})"
            class="c9722-pdf-link text-left text-[13px] leading-relaxed inline">
            <span>${escapeHtml(item.label)}</span>
            <span class="c9722-pdf-badge inline-flex items-center gap-1 ml-1.5 px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold align-middle">
              <i class="fa-solid fa-file-pdf"></i>PDF
            </span>
          </button>`
        : `<span class="text-[13px] leading-relaxed ${isChecked ? 'font-semibold text-[#0B2C5D]' : 'font-normal text-slate-700'}">${escapeHtml(item.label)}</span>`;

      const extraPdfsHtml = pdfs.length > 1
        ? `<div class="flex flex-wrap gap-1.5 mt-1.5">${pdfs.slice(1).map(att =>
            `<button type="button" onclick="openPdfPreview(${jsArg({ title: `รายการที่ ${att.id}: ${att.title}`, meta: `${att.fileName} (${att.fileSize})`, fileKey: FileStore.key(p.id, att.id) })})"
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold cursor-pointer">
              <i class="fa-solid fa-file-pdf"></i>${escapeHtml(att.fileName || att.title)}
            </button>`
          ).join('')}</div>`
        : '';

      let sub62Html = '';
      if (sec.key === '6.2' && item.id === 'r4') {
        sub62Html = `
          <div class="mt-2.5 pl-4 border-l-2 border-blue-200 space-y-2">
            <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
              <label class="inline-flex items-center gap-2 ${editable ? 'cursor-pointer' : 'cursor-default'}">
                <input id="c9722Sub62Bb" type="checkbox" ${sub62.bb ? 'checked' : ''} ${editable ? 'onchange="onC9722SimpleCheckChange(this)"' : 'disabled'} class="sr-only">
                ${_c9722CheckIcon(!!sub62.bb)}
                <span class="text-xs ${sub62.bb ? 'font-semibold text-[#0B2C5D]' : 'font-medium text-slate-600'}">สำนักงบประมาณ</span>
              </label>
              <div class="inline-flex items-center gap-2">
                <label class="inline-flex items-center gap-2 ${editable ? 'cursor-pointer' : 'cursor-default'}">
                  <input id="c9722Sub62Gov" type="checkbox" ${sub62.gov ? 'checked' : ''} ${editable ? 'onchange="onC9722SimpleCheckChange(this)"' : 'disabled'} class="sr-only">
                  ${_c9722CheckIcon(!!sub62.gov)}
                  <span class="text-xs ${sub62.gov ? 'font-semibold text-[#0B2C5D]' : 'font-medium text-slate-600'}">หน่วยราชการอื่น โปรดระบุ</span>
                </label>
                <input id="c9722Sub62GovText" type="text" value="${escapeHtml(sub62.govText || '')}" ${editable ? '' : 'disabled'} placeholder="..."
                  class="px-2.5 py-0.5 rounded-lg bg-slate-50 border border-slate-300 text-xs font-medium text-[#0B2C5D] w-36 focus:bg-white focus:border-[#1967D2] focus:outline-none">
              </div>
            </div>
            <label class="flex items-start gap-2 ${editable ? 'cursor-pointer' : 'cursor-default'}">
              <input id="c9722Sub62Q3" type="checkbox" ${sub62.q3 ? 'checked' : ''} ${editable ? 'onchange="onC9722SimpleCheckChange(this)"' : 'disabled'} class="sr-only">
              ${_c9722CheckIcon(!!sub62.q3)}
              <span class="text-xs ${sub62.q3 ? 'font-semibold text-[#0B2C5D]' : 'font-medium text-slate-600'}">รายละเอียดคุณลักษณะเฉพาะและใบเสนอราคา จากผู้จำหน่ายไม่น้อยกว่า 3 ราย</span>
            </label>
          </div>`;
      }

      return `
        <div class="c9722-doc-row flex items-start gap-2.5 py-1.5 px-3 rounded-xl border transition ${isChecked ? 'bg-[#F0F7FF] border-blue-200/80' : 'bg-white border-transparent hover:bg-slate-50'}" data-doc-sec="${sec.key}">
          <label class="pt-0.5 inline-flex items-center ${editable ? 'cursor-pointer' : 'cursor-default'}">
            <input type="checkbox" name="c9722__${key}" value="HAS" data-doc-group="${item.group || 'required'}" data-sec-key="${sec.key}"
              ${isChecked ? 'checked' : ''} ${editable ? 'onchange="onC9722DocCheckChange(this)"' : 'disabled'} class="sr-only">
            ${_c9722CheckIcon(isChecked)}
          </label>
          <div class="flex-1 min-w-0">
            <div>${labelHtml}</div>
            ${extraPdfsHtml}
            ${sub62Html}
          </div>
        </div>`;
    };

    let specialHtml = '';
    if (spItems.length) {
      const groups = [];
      spItems.forEach(it => {
        const gLabel = it.caseLabel || it.case || it.subGroup || '';
        const last = groups[groups.length - 1];
        if (last && last.label === gLabel) last.items.push(it);
        else groups.push({ label: gLabel, items: [it] });
      });

      specialHtml = `
        <div class="pt-4 border-t border-slate-200 space-y-2.5">
          <div class="text-xs font-semibold text-slate-600">เอกสารเพิ่มเติมเฉพาะกรณี</div>
          ${groups.map(g => `
            <div class="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
              ${g.label ? `<div class="text-xs font-medium text-slate-600 px-1">${escapeHtml(g.label)}</div>` : ''}
              ${g.items.map(renderDocRow).join('')}
            </div>
          `).join('')}
        </div>`;
    }

    const otherHtml = (secIdx === sections.length - 1) ? `
      <div class="pt-4 border-t border-slate-200 flex flex-wrap sm:flex-nowrap items-center gap-3 px-2">
        <label class="inline-flex items-center gap-2.5 shrink-0 ${editable ? 'cursor-pointer' : 'cursor-default'}">
          <input id="c9722OtherChecked" type="checkbox" ${otherChecked ? 'checked' : ''} ${editable ? 'onchange="onC9722SimpleCheckChange(this)"' : 'disabled'} class="sr-only">
          ${_c9722CheckIcon(otherChecked)}
          <span class="text-xs font-semibold text-slate-600">เอกสารอื่น ๆ (ถ้ามี) โปรดระบุ</span>
        </label>
        <input id="c9722OtherText" type="text" value="${escapeHtml(otherText)}" ${editable ? '' : 'disabled'} placeholder="..."
          class="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs font-medium text-[#0B2C5D] focus:bg-white focus:border-[#1967D2] focus:outline-none">
      </div>` : '';

    return `
      <div class="rounded-2xl border border-blue-200/90 overflow-hidden bg-white shadow-sm">
        <div class="grid grid-cols-1 md:grid-cols-12 bg-slate-100/90 border-b border-slate-200 text-xs font-semibold text-slate-700">
          <div class="md:col-span-3 px-4 py-2 md:border-r border-slate-200">6) ประเภทของโครงการ</div>
          <div class="md:col-span-9 px-4 py-2">เอกสารประกอบการพิจารณา</div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-12">
          <!-- ซ้าย: ป้ายหมวด + สรุปความคืบหน้า -->
          <div class="md:col-span-3 p-4 md:border-r border-b md:border-b-0 border-slate-200 bg-[#FAFCFF]">
            <div class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0B2C5D] text-white c9722-font-head font-semibold text-sm shadow-sm">
              <i class="fa-solid ${_c9722CatIcon(sec.key)} text-sky-300 text-xs"></i>
              <span>${escapeHtml(sec.title)}</span>
            </div>
            <div id="c9722Summary__${sec.key}" class="mt-3 p-3 rounded-2xl bg-white border border-blue-200/80 shadow-sm">
              <div class="text-xs font-medium text-slate-600">เอกสารพื้นฐานครบแล้ว</div>
              <div class="flex items-baseline justify-between mt-1">
                <span class="c9722-font-head text-xl font-bold ${pct === 100 ? 'text-emerald-600' : 'text-[#F36F21]'}">${reqDone}/${reqItems.length}</span>
                <span class="c9722-font-head text-xs font-bold text-slate-700">${pct}%</span>
              </div>
              <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-2">
                <div class="h-full ${pct === 100 ? 'bg-emerald-500' : 'bg-[#F36F21]'} transition-all" style="width:${pct}%"></div>
              </div>
            </div>
          </div>

          <!-- ขวา: รายการเอกสาร -->
          <div class="md:col-span-9 p-4 space-y-3">
            <div>
              <div class="text-xs font-semibold text-slate-600 mb-2">เอกสารที่ต้องมีเป็นส่วนหนึ่งของการพิจารณา</div>
              <div class="space-y-0.5">${reqItems.map(renderDocRow).join('')}</div>
            </div>
            ${specialHtml}
            ${otherHtml}
          </div>
        </div>
      </div>`;
  }).join('');
}

function _c9722Part3Html(p, saved, editable) {
  const f = p.form || {};
  return `
    <div class="flex flex-wrap items-end gap-3 bg-[#F4F8FE] border border-blue-200/80 px-4 py-3 rounded-xl">
      <div class="space-y-1">
        <label for="c9722CategorySelect" class="block text-xs font-semibold text-slate-600">ประเภทโครงการ</label>
        <select id="c9722CategorySelect" ${editable ? 'onchange="onC9722CategoryChange()"' : 'disabled'}
          class="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-semibold text-[#0B2C5D] ${editable ? 'cursor-pointer' : ''} focus:outline-none focus:ring-2 focus:ring-[#1967D2]">
          ${(typeof PROJECT_CATEGORIES !== 'undefined' ? PROJECT_CATEGORIES : []).map(c =>
            `<option value="${escapeHtml(c.key)}" ${f.projectCategory === c.key ? 'selected' : ''}>${escapeHtml(c.key)}</option>`
          ).join('')}
        </select>
      </div>
      <label class="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 ${editable ? 'cursor-pointer hover:border-[#F36F21]' : ''}">
        <input id="c9722OutsideArea" type="checkbox" ${f.outsideArea ? 'checked' : ''} ${editable ? 'onchange="onC9722CategoryChange()"' : 'disabled'} class="accent-[#F36F21] w-4 h-4">
        <span>6.8 ดำเนินโครงการนอกพื้นที่ประกาศ</span>
      </label>
    </div>
    <div id="c9722Part3Body" class="space-y-5">
      ${_renderPart3SectionsHtml(p, saved, editable, f.projectCategory, !!f.outsideArea)}
    </div>`;
}

/* ---------- ส่วนที่ 4 ---------- */
function _c9722Part4Html(fr, editable, names = {}) {
  // ช่องลงชื่อ + ปุ่มดรอปดาวน์รายชื่อที่เคยบันทึกไว้ในโครงการอื่น
  const nameField = (o) => {
    const list = editable ? (o.suggestions || []).filter(Boolean) : [];
    const input = `<input id="${o.nameId}" type="text" value="${escapeHtml(o.name || '')}" ${editable ? '' : 'disabled'} placeholder="${o.placeholder}"
            ${list.length ? `autocomplete="off" data-date-id="${o.dateId}" onfocus="c9722ComboOpen(this)" oninput="c9722ComboFilter(this)" onblur="c9722ComboClose(this)" onkeydown="c9722ComboKey(event, this)"` : ''}
            class="w-full ${list.length ? 'pl-3 pr-9' : 'px-3'} py-1.5 rounded-lg bg-white border border-slate-300 text-sm font-semibold text-[#0B2C5D] focus:outline-none focus:border-[#1967D2] focus:ring-2 focus:ring-blue-100">`;
    if (!list.length) return input;
    return `<div class="relative">
          ${input}
          <button type="button" tabindex="-1" onmousedown="event.preventDefault(); c9722ComboToggle('${o.nameId}')"
            class="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md text-slate-500 hover:text-[#1967D2] hover:bg-blue-50 flex items-center justify-center" aria-label="เลือกจากรายชื่อที่เคยบันทึก">
            <i class="fa-solid fa-chevron-down text-xs"></i>
          </button>
          <ul id="${o.nameId}__menu" class="c9722-combo-menu hidden absolute z-30 left-0 right-0 mt-1 py-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-52 overflow-auto" role="listbox">
            <li class="px-3 pt-1 pb-1.5 text-[11px] font-semibold text-slate-500">รายชื่อที่เคยบันทึก</li>
            ${list.map(n => `<li><button type="button" data-val="${escapeHtml(n)}" onmousedown="event.preventDefault(); c9722ComboPick(this)"
              class="c9722-combo-opt w-full text-left px-3 py-1.5 text-sm text-[#0B2C5D] hover:bg-blue-50">${escapeHtml(n)}</button></li>`).join('')}
          </ul>
        </div>`;
  };

  const signBox = (o) => `
    <div class="px-4 py-3 rounded-xl ${o.bg} border ${o.border} space-y-3">
      <div class="flex items-center gap-3">
        <span class="w-8 h-8 rounded-lg ${o.iconBg} ${o.iconColor} flex items-center justify-center shrink-0">
          <i class="fa-solid ${o.icon}"></i>
        </span>
        <div>
          <div class="c9722-font-head text-sm font-semibold text-[#0B2C5D]">${o.title}</div>
          <div class="text-xs font-normal text-slate-600">${o.desc}</div>
        </div>
      </div>
      <div class="space-y-2 pt-2 border-t ${o.border}">
        <div class="space-y-1">
          <label for="${o.nameId}" class="block text-xs font-semibold text-slate-600">ลงชื่อ</label>
          ${nameField(o)}
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="space-y-1">
            <div class="text-xs font-semibold text-slate-600">ตำแหน่ง</div>
            <div class="px-3 py-1.5 rounded-lg bg-white/70 border border-slate-200 text-[13px] font-medium text-slate-700">${o.position}</div>
          </div>
          <div class="space-y-1">
            <label for="${o.dateId}" class="block text-xs font-semibold text-slate-600">วันที่</label>
            <input id="${o.dateId}" type="date" value="${escapeHtml(o.date || '')}" ${editable ? '' : 'disabled'}
              class="w-full px-3 py-1 rounded-lg bg-white border border-slate-300 text-sm font-semibold ${o.dateColor} focus:outline-none focus:border-[#1967D2] focus:ring-2 focus:ring-blue-100">
          </div>
        </div>
      </div>
    </div>`;

  return `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      ${signBox({
        bg: 'bg-[#F4F8FE]', border: 'border-blue-200/80', iconBg: 'bg-blue-100', iconColor: 'text-[#1967D2]', icon: 'fa-user-check',
        title: 'ผู้ตรวจสอบ', desc: 'ได้ตรวจสอบความครบถ้วนของเอกสารเรียบร้อยแล้ว',
        nameId: 'fdCheckerName', name: fr.checkerName, placeholder: 'ระบุชื่อ-นามสกุลเจ้าหน้าที่', suggestions: names.checker,
        position: 'เจ้าหน้าที่กองทุน', dateId: 'fdCheckedDate', date: fr.checkedDate, dateColor: 'text-[#1967D2]'
      })}
      ${signBox({
        bg: 'bg-[#FFF8F2]', border: 'border-orange-200/80', iconBg: 'bg-orange-100', iconColor: 'text-[#F36F21]', icon: 'fa-stamp',
        title: 'ผู้รับรองความถูกต้อง', desc: 'ขอรับรองความถูกต้องของการตรวจสอบความครบถ้วนของเอกสาร',
        nameId: 'fdCertifierName', name: fr.certifierName, placeholder: 'ระบุชื่อผู้จัดการ/เลขานุการ คพรฟ.', suggestions: names.certifier,
        position: 'ผู้จัดการสำนักงาน/เลขานุการ คพรฟ.', dateId: 'fdCertifiedDate', date: fr.certifiedDate, dateColor: 'text-[#C2410C]'
      })}
    </div>`;
}

/* ---------- ส่วนที่ 5 ---------- */
function _c9722Part5Html(fr, editable) {
  return `
    <div class="px-4 py-3 rounded-xl bg-[#F4F8FE] border border-blue-200/80">
      <label for="c9722Comment" class="sr-only">ความเห็นหรือข้อสังเกตเพิ่มเติม</label>
      <textarea id="c9722Comment" rows="3" ${editable ? '' : 'disabled'}
        placeholder="ระบุความเห็นหรือข้อสังเกตเพิ่มเติม..."
        class="w-full bg-transparent text-sm font-medium text-[#0B2C5D] leading-relaxed focus:outline-none resize-y">${escapeHtml(fr.comment || '')}</textarea>
    </div>`;
}

/* ---------- ป้ายปุ่มนำทาง ---------- */
function _c9722NextLabel(idx, total, editable) {
  return editable ? `บันทึกและไปต่อ (หน้า ${idx + 2})` : `ถัดไป (หน้า ${idx + 2})`;
}

function _c9722BackLabel(idx) {
  return idx === 0 ? 'กลับหน้ารายการ' : `ย้อนกลับ (หน้า ${idx})`;
}

/* =====================================================================
   RENDER หลัก — 2 หน้า: หน้า 1 = ส่วนที่ 1–2 / หน้า 2 = ส่วนที่ 3–5
   ===================================================================== */
function renderChecklist9722(p, opt = {}) {
  _ensureC9722Styles();

  const editable = !!opt.editable;
  const showPart4 = opt.showPart4 !== false;
  const wizard = opt.wizard !== false;
  _c9722CurrentProject = p;
  _c9722CurrentEditable = editable;
  _c9722Wizard = wizard;

  const f = p.form || {};
  const fr = p.fundReview || {};
  const saved = fr.checklist || {};

  const fundTitle = opt.fundName || p.fundName || f.fundName || 'กองทุนพัฒนาไฟฟ้า';
  const fiscalYear = opt.fiscalYear || p.fiscalYear || f.fiscalYear || '2570';

  const part = (no, html) => `
    <div class="c9722-part space-y-4">
      <div class="flex items-center gap-3">
        <div class="c9722-step-no">${_c9722Pad(no)}</div>
        <div class="min-w-0">
          <h2 class="c9722-font-head text-[17px] font-bold text-[#0B2C5D] leading-snug">ส่วนที่ ${no} ${escapeHtml(C9722_STEP_META[no - 1].title)}</h2>
          <p class="text-xs text-slate-600">${escapeHtml(C9722_STEP_META[no - 1].sub)}</p>
        </div>
      </div>
      ${html}
    </div>`;

  const page1 = [
    part(1, _c9722Part1Html(p, editable)),
    part(2, `<div class="rounded-2xl border border-slate-200 divide-y divide-slate-200 overflow-hidden bg-white">${_renderPart2Html(p, saved, editable)}</div>`)
  ];
  const page2 = [part(3, _c9722Part3Html(p, saved, editable))];
  if (showPart4) {
    page2.push(part(4, _c9722Part4Html(fr, editable, opt.nameSuggestions || {})));
    page2.push(part(5, _c9722Part5Html(fr, editable)));
  }
  const pages = [page1, page2];
  const total = pages.length;
  _c9722TotalSteps = total;
  _c9722Step = Math.min(Math.max((Number(opt.startStep) || 1) - 1, 0), total - 1);
  const idx = _c9722Step;
  const isLast = idx === total - 1;

  // ปุ่มที่ระบบหลักส่งมาแสดงในหน้าสุดท้าย (เช่น ตีกลับ / บันทึกร่าง / ยืนยัน)
  const finalLeft = (opt.finalActions && opt.finalActions.left) || '';
  const finalRight = (opt.finalActions && opt.finalActions.right) || '';
  const hasFinal = !!(finalLeft || finalRight);

  const backDisabled = idx === 0 && typeof window.onC9722Back !== 'function';

  setTimeout(() => { if (document.querySelector('.c9722-root')) c9722Refresh(); }, 0);

  const pagesHtml = pages.map((parts, i) => `
    <div data-c9722-step="${i}" class="c9722-panel ${wizard && i !== idx ? 'hidden' : ''} p-5 sm:p-6 space-y-7 ${!wizard && i > 0 ? 'border-t border-slate-200' : ''}">
      ${parts.join('<div class="border-t border-dashed border-slate-200"></div>')}
    </div>`).join('');

  return `
  <section class="c9722-root w-full bg-[#F6F8FC] rounded-3xl border border-slate-200 overflow-hidden"
    oninput="c9722Refresh()" onchange="c9722Refresh()">

    <!-- ส่วนหัว (แสดงเฉพาะหน้า 1): ป้ายแบบฟอร์มมุมขวา + โลโก้กึ่งกลาง + ชื่อแบบฟอร์ม -->
    <div id="c9722FormHead" class="c9722-formhead ${wizard && idx !== 0 ? 'hidden' : ''} px-4 sm:px-6 pt-4">
      <div class="flex justify-end">
        <span class="c9722-font-head inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B2C5D] text-white text-xs font-semibold tracking-wide shadow-sm">
          <i class="fa-solid fa-file-shield text-sky-300 text-[10px]"></i>กฟ. 97(3)-22
        </span>
      </div>
      <div class="flex flex-col items-center text-center gap-2.5 -mt-3">
        <img src="https://lh3.googleusercontent.com/d/1b3M9txprVIb3mDiledozX9Vdo7qO4Ckr=w1000"
          onerror="this.onerror=null; this.src='https://drive.google.com/thumbnail?id=1b3M9txprVIb3mDiledozX9Vdo7qO4Ckr&sz=w1000';"
          alt="โลโก้กองทุนพัฒนาไฟฟ้า และ สำนักงาน กกพ."
          class="h-14 sm:h-16 w-auto object-contain mx-auto"
          referrerpolicy="no-referrer">
        <h1 class="c9722-font-head text-base sm:text-lg font-bold text-[#0B2C5D] tracking-tight">
          แบบฟอร์มการตรวจสอบความครบถ้วนของเอกสารในการเสนอโครงการชุมชน
        </h1>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EEF5FF] border border-blue-200">
            <i class="fa-regular fa-building text-[#1967D2] text-xs"></i>
            <span class="text-xs text-slate-600">กองทุนพัฒนาไฟฟ้า</span>
            <span class="c9722-font-head text-sm font-bold text-[#0B2C5D]">${escapeHtml(fundTitle)}</span>
          </div>
          <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-50 border border-orange-200">
            <i class="fa-regular fa-calendar text-[#F36F21] text-xs"></i>
            <span class="text-xs text-slate-600">แผนงานประจำปีงบประมาณ</span>
            <span class="c9722-font-head text-sm font-bold text-[#F36F21]">พ.ศ. ${escapeHtml(String(fiscalYear))}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="px-3 sm:px-6 pt-4 pb-5">
      <div class="c9722-card bg-white rounded-2xl border border-slate-200 shadow-[0_10px_30px_-16px_rgba(11,44,93,0.18)] overflow-hidden">
        <div class="h-1 w-full bg-gradient-to-r from-[#0B2C5D] via-[#1967D2] to-[#F36F21]"></div>

        ${pagesHtml}

        ${wizard ? `
        <div class="c9722-nav flex flex-wrap items-center gap-2.5 px-5 sm:px-6 py-3.5 bg-white border-t border-slate-200">
          <button id="c9722BtnBack" type="button" onclick="c9722Prev()" ${backDisabled ? 'disabled' : ''}
            class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent transition">
            <i class="fa-solid fa-arrow-left"></i><span id="c9722BtnBackText">${_c9722BackLabel(idx)}</span>
          </button>
          <div id="c9722FinalLeft" class="${isLast && hasFinal ? 'flex' : 'hidden'} items-center gap-2">${finalLeft}</div>
          <div class="flex-1"></div>
          <div id="c9722FinalRight" class="${isLast && hasFinal ? 'flex' : 'hidden'} flex-wrap items-center gap-2">${finalRight}</div>
          <button id="c9722BtnNext" type="button" onclick="c9722Next()"
            class="${isLast ? 'hidden' : 'inline-flex'} items-center gap-2 px-5 py-2 rounded-xl bg-[#1967D2] hover:bg-[#1557B0] text-white text-sm font-semibold shadow-[0_8px_18px_-8px_rgba(25,103,210,0.8)] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1967D2] transition">
            <span id="c9722BtnNextText">${_c9722NextLabel(idx, total, editable)}</span>
            <i class="fa-solid fa-arrow-right"></i>
          </button>
        </div>` : (hasFinal ? `
        <div class="c9722-nav flex flex-wrap items-center gap-2.5 px-5 sm:px-6 py-3.5 bg-white border-t border-slate-200">
          ${finalLeft}<div class="flex-1"></div>${finalRight}
        </div>` : '')}
      </div>
    </div>
  </section>`;
}

/* ---------- Wizard Navigation ---------- */
function c9722Refresh() {
  if (!_c9722CurrentProject || !document.querySelector('.c9722-root')) return;

  document.querySelectorAll('.c9722-root textarea.c9722-autosize').forEach(t => {
    t.style.height = 'auto';
    t.style.height = t.scrollHeight + 'px';
  });

  const orgName = document.getElementById('c9722OrgName');
  const orgOk = document.getElementById('c9722OrgNameOk');
  if (orgName && orgOk) orgOk.classList.toggle('hidden', !orgName.value.trim());

  if (!_c9722Wizard) return;

  const total = _c9722TotalSteps;
  const idx = _c9722Step;
  const isLast = idx === total - 1;

  const head = document.getElementById('c9722FormHead');
  if (head) head.classList.toggle('hidden', idx !== 0);

  const back = document.getElementById('c9722BtnBack');
  const backText = document.getElementById('c9722BtnBackText');
  if (back) back.disabled = idx === 0 && typeof window.onC9722Back !== 'function';
  if (backText) backText.textContent = _c9722BackLabel(idx);

  const next = document.getElementById('c9722BtnNext');
  const nextText = document.getElementById('c9722BtnNextText');
  if (next) {
    next.classList.toggle('hidden', isLast);
    next.classList.toggle('inline-flex', !isLast);
  }
  if (nextText && !isLast) nextText.textContent = _c9722NextLabel(idx, total, _c9722CurrentEditable);

  ['c9722FinalLeft', 'c9722FinalRight'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const show = isLast && el.innerHTML.trim() !== '';
    el.classList.toggle('hidden', !show);
    el.classList.toggle('flex', show);
  });
}

function c9722GoStep(i) {
  const panels = document.querySelectorAll('.c9722-root [data-c9722-step]');
  if (!panels.length) return;
  const n = Math.min(Math.max(Number(i) || 0, 0), panels.length - 1);
  _c9722Step = n;
  panels.forEach(el => el.classList.toggle('hidden', _c9722Wizard && Number(el.dataset.c9722Step) !== n));
  c9722Refresh();

  const root = document.querySelector('.c9722-root');
  if (root && root.getBoundingClientRect().top < 0) {
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function c9722Prev() {
  if (_c9722Step > 0) return c9722GoStep(_c9722Step - 1);
  if (typeof window.onC9722Back === 'function') window.onC9722Back(_c9722CurrentProject);
}

function c9722Next() {
  const p = _c9722CurrentProject;
  if (!p) return;
  const idx = _c9722Step;
  if (idx >= _c9722TotalSteps - 1) return;

  if (_c9722CurrentEditable) {
    const data = readChecklist9722(p);
    try {
      if (typeof window.onC9722SaveStep === 'function') window.onC9722SaveStep(p, idx + 1, data);
    } catch (err) {
      console.error('[c9722] onC9722SaveStep error:', err);
    }
    document.dispatchEvent(new CustomEvent('c9722:save-step', { detail: { project: p, page: idx + 1, data } }));
  }
  c9722GoStep(idx + 1);
}

/* ---------- ดรอปดาวน์รายชื่อผู้ลงนาม (ส่วนที่ 4) ---------- */
function _c9722ComboMenu(input) {
  return input ? document.getElementById(input.id + '__menu') : null;
}

function c9722ComboFilter(input) {
  const menu = _c9722ComboMenu(input);
  if (!menu) return;
  const q = input.value.trim().toLowerCase();
  let shown = 0;
  menu.querySelectorAll('.c9722-combo-opt').forEach(b => {
    const v = (b.dataset.val || '').toLowerCase();
    const show = !q || (v.includes(q) && v !== q);
    b.parentElement.classList.toggle('hidden', !show);
    b.classList.remove('bg-blue-50');
    if (show) shown++;
  });
  menu.classList.toggle('hidden', shown === 0);
}

function c9722ComboOpen(input) { c9722ComboFilter(input); }

function c9722ComboClose(input) {
  const menu = _c9722ComboMenu(input);
  if (menu) menu.classList.add('hidden');
}

function c9722ComboToggle(inputId) {
  const input = document.getElementById(inputId);
  const menu = _c9722ComboMenu(input);
  if (!input || !menu) return;
  if (!menu.classList.contains('hidden')) return menu.classList.add('hidden');
  input.focus();
  // ปุ่มลูกศร → แสดงรายชื่อทั้งหมด ไม่กรองตามข้อความที่พิมพ์
  menu.querySelectorAll('.c9722-combo-opt').forEach(b => b.parentElement.classList.remove('hidden'));
  menu.classList.remove('hidden');
}

function c9722ComboPick(btn) {
  const menu = btn.closest('.c9722-combo-menu');
  const input = menu && document.getElementById(menu.id.replace(/__menu$/, ''));
  if (!input) return;
  input.value = btn.dataset.val || '';
  // ถ้ายังไม่ได้ใส่วันที่ → ใส่วันที่วันนี้ให้
  const dateEl = input.dataset.dateId && document.getElementById(input.dataset.dateId);
  if (dateEl && !dateEl.value) {
    const d = new Date();
    dateEl.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    dateEl.dispatchEvent(new Event('change', { bubbles: true }));
  }
  input.dispatchEvent(new Event('input', { bubbles: true }));
  menu.classList.add('hidden');
}

function c9722ComboKey(e, input) {
  const menu = _c9722ComboMenu(input);
  if (!menu) return;
  const opts = Array.from(menu.querySelectorAll('.c9722-combo-opt')).filter(b => !b.parentElement.classList.contains('hidden'));
  const cur = opts.findIndex(b => b.classList.contains('bg-blue-50'));
  if (e.key === 'Escape') { menu.classList.add('hidden'); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (menu.classList.contains('hidden')) { c9722ComboToggle(input.id); return; }
    if (!opts.length) return;
    const next = e.key === 'ArrowDown' ? (cur + 1) % opts.length : (cur - 1 + opts.length) % opts.length;
    opts.forEach(b => b.classList.remove('bg-blue-50'));
    opts[next].classList.add('bg-blue-50');
    opts[next].scrollIntoView({ block: 'nearest' });
    return;
  }
  if (e.key === 'Enter' && !menu.classList.contains('hidden') && cur >= 0) {
    e.preventDefault();
    c9722ComboPick(opts[cur]);
  }
}

/* ---------- UI Interactive Handlers ---------- */
function onC9722OptionCardChange(radioName, cardClass) {
  const c = C9722_CARD_CLS[cardClass];
  if (!c) return;
  document.querySelectorAll(`.${cardClass}`).forEach(card => {
    const input = card.querySelector(`input[name="${radioName}"]`);
    const checked = !!(input && input.checked);
    card.className = `${c.base} cursor-pointer ${checked ? c.on : c.off}`;
    card.dataset.on = checked ? '1' : '0';
    const tick = card.querySelector('.c9722-card-tick');
    if (tick) tick.classList.toggle('hidden', !checked);
  });
}

function onC9722PillChange(radioEl) {
  const group = radioEl.name;
  document.querySelectorAll(`label[data-pill-group="${group}"]`).forEach(lbl => {
    const val = lbl.dataset.pillVal;
    const checked = lbl.querySelector('input')?.checked;
    const icon = lbl.querySelector('.c9722-pill-icon');
    const isPass = val === 'PASS';
    const isFail = val === 'FAIL';
    const activeCls = isPass
      ? 'bg-emerald-600 border-emerald-600 text-white font-semibold shadow-sm'
      : isFail
        ? 'bg-rose-600 border-rose-600 text-white font-semibold shadow-sm'
        : 'bg-slate-200 border-slate-300 text-slate-800 font-semibold';
    const idleCls = 'bg-white border-slate-300 text-slate-600 font-medium hover:border-[#1967D2] hover:text-[#0B2C5D]';
    lbl.className = `c9722-pill-label inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs transition cursor-pointer ${checked ? activeCls : idleCls}`;
    if (icon) icon.classList.toggle('hidden', !checked);
  });
}

function onC9722SimpleCheckChange(cbEl) {
  const checked = cbEl.checked;
  const box = cbEl.parentElement?.querySelector('.c9722-check');
  const txt = cbEl.parentElement?.querySelector('span:last-child');
  if (box) {
    box.className = `c9722-check ${checked ? 'checked' : ''}`;
    box.innerHTML = checked ? '<i class="fa-solid fa-check text-[10px]"></i>' : '';
  }
  if (txt && !txt.classList.contains('c9722-check')) {
    txt.className = `text-xs ${checked ? 'font-semibold text-[#0B2C5D]' : 'font-medium text-slate-600'}`;
  }
}

function onC9722DocCheckChange(cbEl) {
  const checked = cbEl.checked;
  const row = cbEl.closest('.c9722-doc-row');
  const box = cbEl.parentElement?.querySelector('.c9722-check');
  if (box) {
    box.className = `c9722-check ${checked ? 'checked' : ''}`;
    box.innerHTML = checked ? '<i class="fa-solid fa-check text-[10px]"></i>' : '';
  }
  if (row) {
    row.className = `c9722-doc-row flex items-start gap-3 py-2.5 px-3.5 rounded-xl border transition ${
      checked ? 'bg-[#F0F7FF] border-blue-200/80' : 'bg-white border-transparent hover:bg-slate-50'
    }`;
  }
  const secKey = cbEl.dataset.secKey;
  const boxEl = document.getElementById(`c9722Summary__${secKey}`);
  if (boxEl) {
    const reqCbs = Array.from(document.querySelectorAll(`input[data-sec-key="${secKey}"][data-doc-group="required"]`));
    const done = reqCbs.filter(c => c.checked).length;
    const pct = reqCbs.length ? Math.round((done / reqCbs.length) * 100) : 0;
    boxEl.innerHTML = `
      <div class="text-xs font-medium text-slate-600">เอกสารพื้นฐานครบแล้ว</div>
      <div class="flex items-baseline justify-between mt-1">
        <span class="c9722-font-head text-xl font-bold ${pct === 100 ? 'text-emerald-600' : 'text-[#F36F21]'}">${done}/${reqCbs.length}</span>
        <span class="c9722-font-head text-xs font-bold text-slate-700">${pct}%</span>
      </div>
      <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-2">
        <div class="h-full ${pct === 100 ? 'bg-emerald-500' : 'bg-[#F36F21]'} transition-all" style="width:${pct}%"></div>
      </div>`;
  }
}

function onC9722CategoryChange() {
  if (!_c9722CurrentProject) return;
  const catEl = document.getElementById('c9722CategorySelect');
  const outEl = document.getElementById('c9722OutsideArea');
  const body = document.getElementById('c9722Part3Body');
  if (!catEl || !body) return;

  const currentSaved = Object.assign(
    {},
    (_c9722CurrentProject.fundReview && _c9722CurrentProject.fundReview.checklist) || {},
    readChecklist9722(_c9722CurrentProject)
  );
  body.innerHTML = _renderPart3SectionsHtml(
    _c9722CurrentProject,
    currentSaved,
    _c9722CurrentEditable,
    catEl.value,
    !!(outEl && outEl.checked)
  );
}

/* ---------- อ่าน/บันทึกข้อมูลเชื่อมต่อกับระบบหลัก (โครงสร้างข้อมูลเดิม) ---------- */
function readChecklist9722(p) {
  const data = {};
  (typeof CHECKLIST_9722_PART2 !== 'undefined' ? CHECKLIST_9722_PART2 : []).forEach(item => {
    const el = document.querySelector(`input[name="c9722__${item.id}"]:checked`);
    if (el) data[item.id] = el.value;
  });

  const catEl = document.getElementById('c9722CategorySelect');
  const outEl = document.getElementById('c9722OutsideArea');
  const catVal = catEl ? catEl.value : (p.form && p.form.projectCategory);
  const outVal = outEl ? outEl.checked : !!(p.form && p.form.outsideArea);

  checklistSectionsFor(p, catVal, outVal).forEach(sec => {
    sec.items.forEach(item => {
      const key = `${sec.key}__${item.id}`;
      const el = document.querySelector(`input[name="c9722__${key}"]`);
      if (!el) return;
      if (el.checked) data[key] = 'HAS';
      else if (item.group === 'special') data[key] = 'NA';
      else data[key] = '';
    });
  });

  // ช่องย่อย 6.2 และเอกสารอื่น ๆ
  const bb = document.getElementById('c9722Sub62Bb');
  const gov = document.getElementById('c9722Sub62Gov');
  const govText = document.getElementById('c9722Sub62GovText');
  const q3 = document.getElementById('c9722Sub62Q3');
  if (bb || gov || q3) {
    data.__sub62 = {
      bb: !!(bb && bb.checked),
      gov: !!(gov && gov.checked),
      govText: govText ? govText.value.trim() : '',
      q3: !!(q3 && q3.checked)
    };
  }

  const otherCb = document.getElementById('c9722OtherChecked');
  const otherTxt = document.getElementById('c9722OtherText');
  if (otherCb) data.__otherChecked = !!otherCb.checked;
  if (otherTxt) data.__otherText = otherTxt.value.trim();

  return data;
}

function applyChecklist9722Part1ToForm(p) {
  p.form = p.form || {};
  p.fundReview = p.fundReview || {};

  const titleEl = document.getElementById('c9722ProjectTitle');
  if (titleEl && titleEl.value.trim()) p.form.projectTitle = titleEl.value.trim();

  const planEl = document.querySelector('input[name="c9722Plan"]:checked');
  if (planEl) p.form.frameworkPlan = planEl.value;

  const orgEl = document.querySelector('input[name="c9722OrgType"]:checked');
  if (orgEl) p.form.orgType = orgEl.value;

  const orgNameEl = document.getElementById('c9722OrgName');
  if (orgNameEl && orgNameEl.value.trim()) p.form.orgName = orgNameEl.value.trim();

  const catEl = document.getElementById('c9722CategorySelect');
  if (catEl) p.form.projectCategory = catEl.value;

  const outEl = document.getElementById('c9722OutsideArea');
  if (outEl) p.form.outsideArea = !!outEl.checked;

  const certNameEl = document.getElementById('fdCertifierName');
  if (certNameEl) p.fundReview.certifierName = certNameEl.value.trim();

  const certDateEl = document.getElementById('fdCertifiedDate');
  if (certDateEl) p.fundReview.certifiedDate = certDateEl.value;
}

function checklistSummary(p) {
  const saved = (p.fundReview && p.fundReview.checklist) || {};
  const res = { required: 0, has: 0, missing: 0, unchecked: 0, part2Fail: 0 };
  checklistSectionsFor(p).forEach(sec =>
    sec.items.filter(i => i.group === 'required').forEach(item => {
      res.required++;
      const v = saved[`${sec.key}__${item.id}`];
      if (v === 'HAS' || v === 'NA') res.has++;
      else if (v === 'MISSING') res.missing++;
      else res.unchecked++;
    })
  );
  (typeof CHECKLIST_9722_PART2 !== 'undefined' ? CHECKLIST_9722_PART2 : []).forEach(item => {
    if (_part2Applies(item, p) && saved[item.id] === 'FAIL') res.part2Fail++;
  });
  return res;
}
