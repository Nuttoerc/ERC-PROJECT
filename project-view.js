/* =====================================================================
   project-view.js — การ์ดแสดงรายละเอียดโครงการ (ใช้ร่วม fund.html / audit.html)
   =====================================================================
   หมายเหตุ: แบบฟอร์ม กฟ. 97(3)-22 แยกไปอยู่ที่ assets/js/checklist9722.js แล้ว

   สารบัญ (กด Cmd+F ค้นหาคำว่า "SECTION" เพื่อกระโดดไปแต่ละส่วน):
   - SECTION 1: ตัวช่วยสร้างหัวการ์ดและกล่องข้อมูล (_cardHeader, _box)
   - SECTION 2: การ์ด 1 ข้อมูลข้อเสนอโครงการ แบบ กฟ. 97(3)-03 (renderProjectInfoCard)
   - SECTION 3: การ์ด 2 รายการค่าใช้จ่าย ข้อ 10 (renderBudgetItemsCard)
   - SECTION 4: การ์ด 3 เอกสารแนบประกอบการพิจารณา 16 รายการ (renderAttachmentsCard)
   - SECTION 5: ตรวจเงื่อนไขนโยบายและสัดส่วนแผน 3 เศรษฐกิจชุมชน (policyChecks2570, econPlanShare)
   ===================================================================== */


/* =====================================================================
   SECTION 1: ตัวช่วยสร้างหัวการ์ดและกล่องข้อมูล
   ===================================================================== */

function _cardHeader(num, title, right = '', numColor = '#38BDF8') {
  return `<div class="bg-gradient-to-r from-[#0B3873] via-[#1967D2] to-[#0B3873] px-5 py-3 text-white flex flex-wrap items-center justify-between gap-2">
    <h4 class="font-prompt font-bold text-sm sm:text-base flex items-center gap-2">
      <span class="w-6 h-6 rounded-lg text-[#0B3873] text-xs font-extrabold flex items-center justify-center shadow-sm" style="background:${numColor}">${num}</span>${title}
    </h4>${right}</div>`;
}

function _box(label, inner, tone = 'white') {
  const bg = tone === 'ice'
    ? 'bg-[#F0F6FF]/80 border-blue-200'
    : tone === 'slate'
      ? 'bg-slate-50/80 border-slate-200'
      : 'bg-white border-blue-100';
  return `<div class="p-3.5 rounded-2xl border ${bg}"><div class="text-xs font-bold text-[#0B3873] mb-1.5">${label}</div>${inner}</div>`;
}


/* =====================================================================
   SECTION 2: การ์ด 1 ข้อมูลข้อเสนอโครงการ แบบ กฟ. 97(3)-03
   ===================================================================== */

function renderProjectInfoCard(p) {
  const f = p.form || {};
  const list = arr => (arr && arr.length)
    ? `<ul class="list-disc list-inside space-y-1 text-slate-700 leading-relaxed">${arr.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul>`
    : '<p class="text-slate-400">-</p>';
  const mgmt = (f.mgmt || [])
    .map((m, i) => m.checked ? `${['มีผู้ดูแลรักษาและรับภาระค่าใช้จ่าย', 'มีการขยายผล/ต่อยอด', 'อื่นๆ'][i]}: ${m.detail || '-'}` : null)
    .filter(Boolean);
  const totalTg = (f.targetGroups || []).reduce((s, t) => s + (parseInt(t.count, 10) || 0), 0);
  const planNo = ProjectHelper.planNo(p);

  const kpi = (icon, iconBg, label, valHtml, subHtml = '') => `
    <div class="p-3.5 rounded-2xl bg-white border border-blue-100 shadow-sm flex items-start gap-3">
      <span class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-sm ${iconBg}"><i class="fa-solid ${icon}"></i></span>
      <div class="min-w-0 flex-1">
        <div class="text-[11px] font-bold text-slate-500">${label}</div>
        <div class="mt-0.5">${valHtml}</div>
        ${subHtml ? `<div class="text-[11px] text-slate-500 mt-0.5">${subHtml}</div>` : ''}
      </div>
    </div>`;

  return `
  <section class="erc-card overflow-hidden border border-blue-200 shadow-sm">
    ${_cardHeader(1, 'ข้อมูลข้อเสนอโครงการ (แบบ กฟ. 97(3)-03)', `<span class="text-xs text-sky-100 bg-white/15 px-3 py-0.5 rounded-full">ปีงบประมาณ พ.ศ. ${escapeHtml(f.fiscalYear || APP.fiscalYear)} • ${escapeHtml(f.projectCategory || 'ยังไม่ระบุหมวดหมู่')}${f.outsideArea ? ' • นอกพื้นที่ประกาศ' : ''}</span>`)}

    <div class="p-5 space-y-4 text-xs sm:text-sm bg-[#FAFDFE]">
      <!-- แถบสรุปข้อมูลสำคัญ 4 กล่อง -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        ${kpi('fa-sack-dollar', 'bg-orange-50 text-[#F36F21]', 'งบประมาณที่เสนอขอ (กองทุนฯ)',
          `<span class="font-prompt font-extrabold text-base sm:text-lg text-[#F36F21]">${fmtMoney(f.budgetFund)}</span> <span class="text-xs text-slate-500">บาท</span>`,
          ProjectHelper.otherBudget(p) > 0 ? `แหล่งอื่น ${fmtMoney(ProjectHelper.otherBudget(p))} บาท` : '')}
        ${kpi('fa-layer-group', 'bg-blue-50 text-[#1967D2]', 'ความสอดคล้อง (แผนงาน)',
          `<span class="font-bold text-[#0B3873] text-xs sm:text-sm">${planNo ? `แผน ${planNo}: ` : ''}${escapeHtml(f.frameworkPlan || '-')}</span>`,
          f.impactDimension ? escapeHtml(f.impactDimension) : '')}
        ${kpi('fa-users', 'bg-emerald-50 text-emerald-600', 'กลุ่มเป้าหมายผู้ได้รับประโยชน์',
          `<span class="font-prompt font-extrabold text-base sm:text-lg text-emerald-700">${fmtInt(totalTg)}</span> <span class="text-xs text-slate-500">คน</span>`,
          (f.targetGroups || []).length ? `${f.targetGroups.length} กลุ่มเป้าหมาย` : '')}
        ${kpi('fa-calendar-days', 'bg-sky-50 text-sky-600', 'ระยะเวลาดำเนินการ',
          `<span class="font-bold text-[#0B3873] text-xs">${escapeHtml(ProjectHelper.durationText(p))}</span>`)}
      </div>

      <!-- ที่มาของโครงการ (เต็มความกว้าง อ่านง่าย ไม่เกิดช่องว่างโล่ง) -->
      ${_box('ที่มาของโครงการ (ข้อ 4)', `<p class="text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(f.origin || '-')}</p>`)}

      <!-- พื้นที่ดำเนินการ + วัตถุประสงค์ + ประโยชน์/ตัวชี้วัด -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        <div class="space-y-3.5">
          ${_box('พื้นที่ดำเนินการ (ข้อ 2)', `<div class="font-bold text-[#1967D2]">${escapeHtml(ProjectHelper.locationText(p))}</div><div class="text-[11px] font-mono text-slate-500 mt-1">พิกัด: ${escapeHtml(f.coordinates || '-')}</div>`, 'ice')}
          ${_box('กลุ่มเป้าหมายรายละเอียด (ข้อ 7)', (f.targetGroups && f.targetGroups.length)
            ? `<ul class="space-y-1 text-xs text-slate-700">${f.targetGroups.map(t => `<li class="flex justify-between gap-2"><span>• ${escapeHtml(t.name)}</span><strong class="text-[#0B3873]">${fmtInt(t.count)}</strong></li>`).join('')}<li class="flex justify-between pt-1 border-t border-slate-200 font-bold"><span>รวม</span><span>${fmtInt(totalTg)} คน</span></li></ul>`
            : '<p class="text-slate-400">-</p>', 'slate')}
        </div>
        ${_box('วัตถุประสงค์ของโครงการ (ข้อ 5)', list(f.objectives))}
        ${_box('ประโยชน์ที่คาดว่าจะได้รับ / ตัวชี้วัด (ข้อ 6)', (f.benefits && f.benefits.length)
          ? `<div class="space-y-2 text-xs">${f.benefits.map(b => `
              <div class="p-2.5 rounded-xl bg-[#F0F6FF]/70 border border-blue-100">
                <div class="font-semibold text-slate-800">${escapeHtml(b.benefit || '-')}</div>
                <div class="text-[11px] text-slate-600 mt-0.5">ตัวชี้วัด: ${escapeHtml(b.kpi || '-')}</div>
              </div>`).join('')}</div>`
          : '<p class="text-slate-400">-</p>')}
      </div>

      <!-- การบริหารจัดการ + ผู้เสนอ + ผู้ได้รับจัดสรร + ผู้รับผิดชอบ -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        ${_box('วิธีการบริหารจัดการ/ดูแลรักษา (ข้อ 11)', `<p class="text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(mgmt.join('\n') || '-')}</p>`)}
        ${_box('ผู้เสนอโครงการ (ข้อ 12)', `<div class="font-semibold text-slate-800">${escapeHtml(f.proposerName || '-')}</div>`, 'slate')}
        ${_box('ผู้ได้รับจัดสรร (ข้อ 13)', `<div class="font-bold text-[#0B3873]">${escapeHtml(f.allocatedOrg || '-')}</div><div class="text-[11px] text-slate-500 mt-0.5">ประเภท: ${escapeHtml(f.orgType === 'อื่นๆ' ? 'อื่นๆ ' + (f.orgTypeOther || '') : (f.orgType || '-'))}${f.firstTimeAllocation ? ' • ขอรับจัดสรรครั้งแรก' : ''}</div>`, 'slate')}
        ${_box('ผู้รับผิดชอบโครงการ (ข้อ 14)', `<div class="font-semibold text-slate-800">${escapeHtml(f.responsiblePerson || '-')}</div><div class="text-xs font-mono text-[#1967D2] mt-0.5">โทร: ${escapeHtml(f.responsiblePhone || '-')}</div>${f.contactEmail ? `<div class="text-[11px] text-slate-600 mt-0.5">อีเมล: ${escapeHtml(f.contactEmail)}</div>` : ''}<div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(f.orgAddress || '')}</div>`, 'slate')}
      </div>

      ${f.operationSummary ? _box('ลักษณะการดำเนินงาน (โดยสังเขป)', `<p class="text-slate-700 whitespace-pre-line">${escapeHtml(f.operationSummary)}</p>`, 'ice') : ''}
    </div>
  </section>`;
}


/* =====================================================================
   SECTION 3: การ์ด 2 รายการค่าใช้จ่าย (ข้อ 10)
   ===================================================================== */

function renderBudgetItemsCard(p) {
  const items = (p.form && p.form.budgetItems) || [];
  const sum = items.reduce((s, r) => s + (parseFloat(r.total) || 0), 0);
  const diff = Math.abs(sum - ProjectHelper.budget(p)) >= 0.01;
  return `
  <section class="erc-card overflow-hidden border border-blue-200 shadow-sm">
    ${_cardHeader(2, 'รายการค่าใช้จ่าย (ข้อ 10)', `<span class="text-xs bg-white/15 px-3 py-0.5 rounded-full">รวม ${items.length} รายการ</span>`)}
    <div class="p-5">
      <div class="overflow-x-auto border border-blue-200 rounded-xl">
        <table class="w-full text-left border-collapse text-xs sm:text-sm">
          <thead class="bg-[#F0F6FF] text-[#0B3873] font-bold border-b border-blue-200"><tr>
            <th class="py-2.5 px-3 text-center w-14">ลำดับ</th><th class="py-2.5 px-3 w-48">หมวด</th><th class="py-2.5 px-3">รายการ</th>
            <th class="py-2.5 px-3 text-center w-28">จำนวน</th><th class="py-2.5 px-3 text-right w-32">บาท/หน่วย</th><th class="py-2.5 px-3 text-right w-36">รวม (บาท)</th></tr></thead>
          <tbody class="divide-y divide-blue-100 bg-white">
            ${items.length ? items.map((r, i) => `<tr class="hover:bg-[#F8FBFF]">
              <td class="py-2 px-3 text-center font-bold">${i + 1}</td><td class="py-2 px-3 text-slate-600">${escapeHtml(r.cat)}</td>
              <td class="py-2 px-3 font-medium text-[#0B3873]">${escapeHtml(r.desc)}</td><td class="py-2 px-3 text-center">${escapeHtml(r.qty)}</td>
              <td class="py-2 px-3 text-right">${fmtMoney(r.unitPrice)}</td><td class="py-2 px-3 text-right font-prompt font-bold text-[#1967D2]">${fmtMoney(r.total)}</td></tr>`).join('')
              : '<tr><td colspan="6" class="py-4 text-center text-slate-400">ไม่มีรายการค่าใช้จ่าย</td></tr>'}
          </tbody>
          <tfoot class="bg-[#F0F6FF] font-bold text-[#0B3873] border-t border-blue-200"><tr>
            <td colspan="5" class="py-2.5 px-3 text-right">รวมรายการค่าใช้จ่าย (ข้อ 10) / งบที่ขอจากกองทุนฯ (ข้อ 9.1)</td>
            <td class="py-2.5 px-3 text-right font-prompt ${diff ? 'text-rose-600' : 'text-[#F36F21]'}">${fmtMoney(sum)}<div class="text-[11px] font-normal text-slate-500">${fmtMoney(ProjectHelper.budget(p))}</div></td></tr></tfoot>
        </table>
      </div>
      ${diff ? '<p class="mt-2 text-xs font-bold text-rose-600"><i class="fa-solid fa-triangle-exclamation mr-1"></i>ยอดรวมข้อ 10 ไม่ตรงกับงบประมาณข้อ 9.1</p>' : ''}
    </div>
  </section>`;
}


/* =====================================================================
   SECTION 4: การ์ด 3 เอกสารแนบประกอบการพิจารณา (16 รายการ)
   ===================================================================== */

function renderAttachmentsCard(p) {
  const docs = (p.form && p.form.attachments) || [];
  const attached = docs.filter(d => d.status === 'ATTACHED').length;
  const done = docs.filter(d => d.status !== 'PENDING').length;
  return `
  <section class="erc-card overflow-hidden border border-blue-200 shadow-sm">
    ${_cardHeader(3, 'เอกสารแนบประกอบการพิจารณา', `<span class="text-xs bg-white/15 px-3 py-0.5 rounded-full">แนบแล้ว ${attached} • ตรวจครบ ${done}/${docs.length}</span>`)}
    <div class="p-5 space-y-2.5 text-xs sm:text-sm">
      <div class="p-3 rounded-xl bg-blue-50/80 border border-blue-200 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <span class="w-8 h-8 rounded-lg bg-[#1967D2] text-white flex items-center justify-center font-bold text-xs">หลัก</span>
          <div><div class="font-bold text-[#0B3873]">แบบเสนอโครงการชุมชน (แบบ กฟ. 97(3)-03)</div><div class="text-[11px] text-slate-600">เลขที่รับเรื่อง ${escapeHtml(p.kprCode || '-')}</div></div>
        </div>
        <a href="submit.html?id=${encodeURIComponent(p.id)}&view=1" target="_blank" class="px-3.5 py-1.5 rounded-full bg-[#1967D2] hover:bg-[#0B3873] text-white text-xs font-bold transition flex items-center gap-1.5">
          <i class="fa-solid fa-file-lines"></i> เปิดดูแบบ กฟ. 97(3)-03</a>
      </div>
      <div class="border border-slate-200 rounded-xl divide-y divide-slate-100">
        ${docs.map(d => {
          const isAtt = d.status === 'ATTACHED', isNA = d.status === 'NA';
          const key = FileStore.key(p.id, d.id);
          return `<div class="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isAtt ? 'bg-emerald-50/30' : ''}">
            <div class="flex-1 min-w-0 flex items-start gap-1.5"><span class="font-bold text-[#0B3873] shrink-0">${d.id}.</span>
              <div class="min-w-0"><div class="text-slate-800 leading-relaxed">${escapeHtml(d.title)}</div>
              ${isAtt ? `<div class="text-[11px] text-emerald-700 font-semibold mt-1"><i class="fa-solid fa-file-pdf text-rose-600 mr-1"></i>${escapeHtml(d.fileName)} (${escapeHtml(d.fileSize || '-')})</div>` : ''}</div></div>
            <div class="flex items-center gap-2 shrink-0">
              ${isAtt ? `<button type="button" onclick="openPdfPreview(${jsArg({ title: `รายการที่ ${d.id}: ${d.title}`, meta: `${d.fileName} (${d.fileSize})`, fileKey: key })})" class="px-3 py-1 rounded-lg bg-[#1967D2] hover:bg-[#0B3873] text-white text-[11px] font-bold cursor-pointer flex items-center gap-1"><i class="fa-solid fa-eye text-[10px]"></i>เปิดดู</button>` : ''}
              ${isAtt ? '<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">✅ แนบแล้ว</span>'
                : isNA ? '<span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">➖ ไม่เกี่ยวข้อง</span>'
                : '<span class="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">⏳ ยังไม่แนบ</span>'}
            </div></div>`;
        }).join('')}
      </div>
    </div>
  </section>`;
}


/* =====================================================================
   SECTION 5: ตรวจเงื่อนไขนโยบายและสัดส่วนแผน 3 เศรษฐกิจชุมชน
   ===================================================================== */

/** เงื่อนไขนโยบายรายโครงการ → [{ok, text}] */
function policyChecks2570(p) {
  const f = p.form || {};
  const out = [];
  const isComJuristic = ProjectHelper.isJuristic(p);
  if (isComJuristic && f.firstTimeAllocation) {
    const ok = ProjectHelper.budget(p) <= POLICY.firstTimeJuristicMaxBaht;
    out.push({ ok, text: `นิติบุคคลในชุมชนขอรับจัดสรรครั้งแรก วงเงินไม่เกิน ${fmtInt(POLICY.firstTimeJuristicMaxBaht)} บาท (เสนอขอ ${fmtMoney(ProjectHelper.budget(p))} บาท)` });
  }
  const itemsSum = (f.budgetItems || []).reduce((s, r) => s + (parseFloat(r.total) || 0), 0);
  out.push({ ok: Math.abs(itemsSum - ProjectHelper.budget(p)) < 0.01, text: 'ยอดรวมรายการค่าใช้จ่าย (ข้อ 10) ตรงกับงบประมาณที่ขอ (ข้อ 9.1)' });
  out.push({ ok: !!f.projectCategory, text: 'ระบุหมวดหมู่โครงการ (1 ใน 8 ประเภทตามแนวปฏิบัติ)' });
  const atts = f.attachments || [];
  const pending = atts.filter(a => a.status === 'PENDING').length;
  out.push({ ok: pending === 0, text: pending === 0 ? `เอกสารแนบ ${atts.length || REQUIRED_DOCUMENTS.length} รายการ ตรวจสถานะครบ` : `เอกสารแนบยังไม่ระบุสถานะ ${pending} รายการ` });
  return out;
}

/** สัดส่วนงบแผน 3 (เศรษฐกิจชุมชน) ของชุดโครงการ */
function econPlanShare(projects) {
  const total = projects.reduce((s, p) => s + ProjectHelper.budget(p), 0);
  const econ = projects.filter(p => ProjectHelper.planNo(p) === POLICY.econPlanNo).reduce((s, p) => s + ProjectHelper.budget(p), 0);
  const pct = total > 0 ? (econ / total) * 100 : 0;
  return { total, econ, pct, ok: pct >= POLICY.econPlanMinPct };
}

function econShareBar(projects) {
  const s = econPlanShare(projects);
  const tone = s.total === 0 ? 'bg-slate-300' : s.ok ? 'bg-emerald-500' : 'bg-rose-500';
  return `<div class="flex items-center gap-2 min-w-[150px]" title="แผน 3 ด้านเศรษฐกิจชุมชน ${fmtMoney(s.econ)} จาก ${fmtMoney(s.total)} บาท">
    <div class="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden relative">
      <div class="h-full ${tone}" style="width:${Math.min(100, s.pct).toFixed(1)}%"></div>
      <div class="absolute top-0 bottom-0 w-px bg-[#0B3873]" style="left:${POLICY.econPlanMinPct}%"></div>
    </div>
    <span class="text-[11px] font-bold ${s.total === 0 ? 'text-slate-400' : s.ok ? 'text-emerald-700' : 'text-rose-600'}">${s.pct.toFixed(1)}%</span></div>`;
}