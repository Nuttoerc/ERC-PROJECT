/* =====================================================================
   pages/login.js — หน้า Login (index.html)
   ตุ๊กตาบทบาท 1 ตัว + Dropdown 4 กลุ่ม → ช่องกรอกเปลี่ยนตามบทบาท
   → Login สำเร็จเข้าหน้าหลักของกลุ่มนั้นทันที (ไม่ผ่านหน้า Portal)
   ===================================================================== */
(function () {
  const ROLE_ORDER = ['applicant', 'fund', 'region', 'exec'];
  let selectedRole = null;

  const $ = id => document.getElementById(id);

  // ถ้า Login ค้างอยู่แล้ว → ไปหน้าหลักของบทบาทนั้น
  const existing = Session.get();
  if (existing && ROLES[existing.role]) {
    location.replace(ROLES[existing.role].home);
    return;
  }

  /* ---------- ตั้งค่าเริ่มต้น ---------- */
  const logo = $('loginLogo');
  logo.src = APP.logos.fundAndErc;
  logo.onerror = () => { logo.onerror = null; logo.src = APP.logos.fundAndErcFallback; };
  $('loginSystemName').textContent = `${APP.name} • แผนงานประจำปีงบประมาณ พ.ศ. ${APP.fiscalYear}`;
  $('loginFooter').textContent = APP.office;
  $('loginFund').innerHTML = '<option value="">— เลือกกองทุน —</option>' +
    FUNDS.map(f => `<option value="${f.id}">${escapeHtml(f.name)}</option>`).join('');
  // รายชื่อหน่วยงานที่เคยยื่นข้อเสนอในกองทุนที่เลือก (ให้เลือกชื่อเดิมได้ ไม่ต้องพิมพ์ใหม่)
  const orgList = document.createElement('datalist');
  orgList.id = 'loginOrgList';
  document.body.appendChild(orgList);
  $('loginOrg').setAttribute('list', 'loginOrgList');
  const refreshOrgList = () => {
    const fid = parseInt($('loginFund').value, 10) || 0;
    const names = [...new Set(Store.byFund(fid).filter(p => p.createdBy && p.createdBy.role === 'applicant').map(p => p.createdBy.orgName).filter(Boolean))];
    orgList.innerHTML = names.map(n => `<option value="${escapeHtml(n)}"></option>`).join('');
  };
  $('loginFund').addEventListener('change', refreshOrgList);

  $('roleMenu').innerHTML = ROLE_ORDER.map((key, i) => {
    const r = ROLES[key];
    return `<li><button type="button" data-role="${key}" role="option"
      class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F0F6FF] text-left cursor-pointer transition">
      <span class="w-10 h-10 rounded-full flex items-center justify-center text-white shadow" style="background:${r.color}"><i class="fa-solid ${r.icon}"></i></span>
      <span class="flex-1"><span class="block text-sm font-bold text-[#0B3873]">${i + 1}. ${escapeHtml(r.label)}</span></span>
      <i class="fa-solid fa-check text-[#1967D2] hidden" data-check></i></button></li>`;
  }).join('');

  /* ---------- Dropdown ---------- */
  function toggleMenu(force) {
    const menu = $('roleMenu');
    const open = typeof force === 'boolean' ? force : menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !open);
    $('roleAvatarBtn').setAttribute('aria-expanded', String(open));
    $('roleChevron').className = `fa-solid ${open ? 'fa-chevron-up' : 'fa-chevron-down'} text-sm`;
  }
  $('roleAvatarBtn').addEventListener('click', () => toggleMenu());
  $('roleLabelBtn').addEventListener('click', () => toggleMenu());
  document.addEventListener('click', e => {
    if (!e.target.closest('#roleMenu') && !e.target.closest('#roleAvatarBtn') && !e.target.closest('#roleLabelBtn')) toggleMenu(false);
  });
  $('roleMenu').addEventListener('click', e => {
    const btn = e.target.closest('[data-role]');
    if (!btn) return;
    selectRole(btn.dataset.role);
    toggleMenu(false);
  });

  /* ---------- เลือกบทบาท → ปรับช่องกรอก ---------- */
  function selectRole(key) {
    selectedRole = key;
    const r = ROLES[key];
    $('roleAvatarBtn').style.background = `linear-gradient(145deg, ${r.color}, #0B3873)`;
    $('roleAvatarFace').innerHTML = `<i class="fa-solid ${r.icon}"></i>`;
    $('roleLabel').textContent = r.label;
    document.querySelectorAll('#roleMenu [data-check]').forEach(el => el.classList.add('hidden'));
    document.querySelector(`#roleMenu [data-role="${key}"] [data-check]`).classList.remove('hidden');

    $('fieldFund').classList.toggle('hidden', !(key === 'applicant' || key === 'fund'));
    $('fieldOrg').classList.toggle('hidden', key !== 'applicant');
    $('fieldPassword').classList.remove('hidden');
    $('loginPassword').value = '';
    $('loginPasswordLabel').textContent = key === 'applicant' ? 'รหัสประจำกองทุน (4 หลัก)' : 'รหัสผ่าน';
    $('loginPassword').setAttribute('inputmode', key === 'applicant' ? 'numeric' : 'text');
    $('loginHint').textContent = key === 'applicant'
      ? 'ใช้รหัสประจำกองทุนที่ได้รับจากเจ้าหน้าที่กองทุนฯ (4 หลัก) เพื่อเข้าสู่ระบบ'
      : key === 'fund' ? 'ระบบจะแสดงเฉพาะโครงการของกองทุนที่เลือก' : '';
    $('loginError').classList.add('hidden');
    $('loginSubmit').disabled = false;
    setTimeout(() => (key === 'applicant' || key === 'fund' ? $('loginFund') : $('loginPassword')).focus(), 50);
  }

  $('togglePw').addEventListener('click', () => {
    const inp = $('loginPassword');
    inp.type = inp.type === 'password' ? 'text' : 'password';
    $('togglePw').innerHTML = `<i class="fa-solid ${inp.type === 'password' ? 'fa-eye' : 'fa-eye-slash'}"></i>`;
  });

  /* ---------- ตรวจสอบและเข้าสู่ระบบ ---------- */
  function fail(msg) {
    const el = $('loginError');
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  $('loginForm').addEventListener('submit', e => {
    e.preventDefault();
    if (!selectedRole) { fail('กรุณาเลือกกลุ่มผู้ใช้งาน'); return; }
    const pw = $('loginPassword').value.trim();
    const fundId = parseInt($('loginFund').value, 10) || null;
    const fund = fundId ? getFundById(fundId) : null;

    if (selectedRole === 'applicant') {
      // ใช้ชื่อเดิมที่เคยยื่นไว้ถ้าตรงกัน (อบต. = องค์การบริหารส่วนตำบล) → เข้าระบบแล้วเห็นโครงการเดิมเสมอ
      const typed = $('loginOrg').value.trim();
      const known = Store.byFund(fundId || 0).map(p => p.createdBy && p.createdBy.orgName).find(n => sameOrg(n, typed));
      const org = known || normalizeOrgName(typed);
      if (!fund) return fail('กรุณาเลือกกองทุนพัฒนาไฟฟ้า');
      if (!org) return fail('กรุณากรอกชื่อหน่วยงานผู้ยื่นข้อเสนอ');
      if (!fund.code) return fail('กองทุนนี้ยังไม่ได้กำหนดรหัสประจำกองทุน กรุณาติดต่อเจ้าหน้าที่กองทุนฯ');
      if (pw !== fund.code) return fail('รหัสประจำกองทุนไม่ถูกต้อง');
      Session.set({ role: 'applicant', fundId: fund.id, orgName: org });
    } else if (selectedRole === 'fund') {
      if (!fund) return fail('กรุณาเลือกกองทุนพัฒนาไฟฟ้า');
      if (pw !== ROLE_PASSWORDS.fund) return fail('รหัสผ่านไม่ถูกต้อง');
      Session.set({ role: 'fund', fundId: fund.id });
    } else {
      if (pw !== ROLE_PASSWORDS[selectedRole]) return fail('รหัสผ่านไม่ถูกต้อง');
      Session.set({ role: selectedRole });
    }
    location.href = ROLES[selectedRole].home;
  });
})();
