/* =====================================================================
   storage.js — ชั้นจัดเก็บข้อมูลของระบบ (ฝั่งเบราว์เซอร์)
   =====================================================================
   สารบัญ (กด Cmd+F ค้นหาคำว่า "SECTION" เพื่อกระโดดไปแต่ละส่วน):
   - SECTION 1: คีย์จัดเก็บข้อมูล และ Session การล็อกอิน (STORAGE_KEYS, Session)
   - SECTION 2: โครงสร้างต้นแบบฟอร์ม กฟ. 97(3)-03 (emptyForm)
   - SECTION 3: ตัวช่วยอ่านค่าและคำนวณข้อมูลโครงการ (ProjectHelper)
   - SECTION 4: ระบบเทียบชื่อหน่วยงานแบบยืดหยุ่น (ORG_ABBR, normalizeOrgName)
   - SECTION 5: ระบบบันทึกข้อมูลโครงการ และจัดการฉบับร่าง (Store)
   - SECTION 6: ระบบเก็บไฟล์ PDF ใน IndexedDB และโฟลเดอร์ data (FileStore)
   - SECTION 7: ระบบย้ายข้อมูลจากเวอร์ชันเก่า v1 → v2 อัตโนมัติ (Migration)
   ===================================================================== */


/* =====================================================================
   SECTION 1: คีย์จัดเก็บข้อมูล และ Session การล็อกอิน
   ===================================================================== */

const STORAGE_KEYS = {
  projects: 'erc_r8_projects_v2',
  legacyProjects: 'erc_region8_real_projects_v1', // ข้อมูลจากไฟล์เดียวเวอร์ชันแรก (ย้ายให้อัตโนมัติ)
  session: 'erc_r8_session',
  migrated: 'erc_r8_migrated_v1'
};

// จัดการข้อมูลผู้ใช้ที่ล็อกอินอยู่ (sessionStorage — ปิดแท็บแล้วต้อง Login ใหม่)
const Session = {
  get() {
    try { return JSON.parse(sessionStorage.getItem(STORAGE_KEYS.session) || 'null'); }
    catch (e) { return null; }
  },
  set(data) {
    sessionStorage.setItem(STORAGE_KEYS.session, JSON.stringify({ ...data, loginAt: new Date().toISOString() }));
  },
  clear() {
    sessionStorage.removeItem(STORAGE_KEYS.session);
  }
};


/* =====================================================================
   SECTION 2: โครงสร้างต้นแบบฟอร์ม กฟ. 97(3)-03 (emptyForm)
   ===================================================================== */

function emptyForm() {
  return {
    // ส่วนหัวแบบฟอร์ม
    fundId: null, fundName: '', fundType: '', fundCode: '',
    headerVillage: '', headerMoo: '', headerTambon: '', headerMunicipality: '',
    headerAmphoe: '', headerProvince: '', fiscalYear: APP.fiscalYear, dopaCode: '',

    // ข้อ 1-2 ชื่อโครงการและพื้นที่ดำเนินการ
    projectTitle: '', projectCategory: '', outsideArea: false,
    placeName: '', placeMoo: '', placeTambon: '', placeAmphoe: '', placeProvince: '', coordinates: '',

    // ข้อ 3-4 ความสอดคล้องและที่มา
    frameworkPlan: '', impactDimension: '', origin: '',

    // ข้อ 5-8 วัตถุประสงค์ ประโยชน์ กลุ่มเป้าหมาย และระยะเวลา
    objectives: [], benefits: [], targetGroups: [],
    startDay: '', startMonth: '', startYear: '', endDay: '', endMonth: '', endYear: '',
    durYears: 0, durMonths: 0, durDays: 0,

    // ข้อ 9-10 งบประมาณและรายละเอียดค่าใช้จ่าย
    budgetFund: 0,
    otherSources: [{ name: '', amount: 0 }, { name: '', amount: 0 }, { name: '', amount: 0 }],
    threeYear: { enabled: false, years: ['2571', '2572', '2573'], rows: [] },
    operationSummary: '',
    budgetItems: [],

    // ข้อ 11-14 การบริหารจัดการ ผู้เสนอ และผู้รับผิดชอบ
    mgmt: [{ checked: true, detail: '' }, { checked: false, detail: '' }, { checked: false, detail: '' }],
    proposerName: '', allocatedOrg: '', orgType: 'หน่วยงานของรัฐ', orgTypeOther: '', firstTimeAllocation: false,
    responsiblePerson: '', responsiblePhone: '', orgAddress: '',

    // เอกสารแนบ 16 รายการ (ไฟล์จริงอยู่ใน FileStore คีย์ `${projectId}:${docId}`)
    attachments: REQUIRED_DOCUMENTS.map((title, i) => ({
      id: i + 1,
      title,
      status: 'PENDING',
      fileName: '',
      fileSize: ''
    }))
  };
}


/* =====================================================================
   SECTION 3: ตัวช่วยอ่านค่าและคำนวณข้อมูลโครงการ (ProjectHelper)
   ===================================================================== */

const ProjectHelper = {
  title: p => (p.form && p.form.projectTitle) || '-',
  budget: p => parseFloat(p.form && p.form.budgetFund) || 0,
  otherBudget: p => ((p.form && p.form.otherSources) || []).reduce((s, o) => s + (parseFloat(o.amount) || 0), 0),
  planNo: p => { const pl = getPlanByForm(p.form && p.form.frameworkPlan); return pl ? pl.no : null; },
  locationText: p => {
    const f = p.form || {};
    return [f.placeName, f.placeMoo, f.placeTambon && `ต.${f.placeTambon}`, f.placeAmphoe && `อ.${f.placeAmphoe}`, f.placeProvince && `จ.${f.placeProvince}`]
      .filter(Boolean).join(' ') || '-';
  },
  durationText: p => {
    const f = p.form || {};
    const range = (f.startDay || f.endDay)
      ? `${f.startDay} ${f.startMonth} ${f.startYear} - ${f.endDay} ${f.endMonth} ${f.endYear}` : '';
    return `${range} (${f.durYears || 0} ปี ${f.durMonths || 0} เดือน ${f.durDays || 0} วัน)`.trim();
  },
  attachedCount: p => ((p.form && p.form.attachments) || []).filter(a => a.status === 'ATTACHED').length,
  isJuristic: p => { const o = getOrgType(p.form && p.form.orgType); return !!(o && o.juristic); },
  isFoundation: p => { const o = getOrgType(p.form && p.form.orgType); return !!(o && o.foundation); },
  regionDecision: p => (p.regionReview && p.regionReview.decision) || 'PENDING',
  acknowledgedBudget: p => (p.regionReview && p.regionReview.decision === 'ACKNOWLEDGED')
    ? (parseFloat(p.regionReview.acknowledgedBudget) || 0) : 0
};


/* =====================================================================
   SECTION 4: ระบบเทียบชื่อหน่วยงานแบบยืดหยุ่น
   ตัวอย่าง: "อบต.บางนาง" = "องค์การบริหารส่วนตำบลบางนาง"
   ===================================================================== */

const ORG_ABBR = [
  [/^อบต\.?\s*/, 'องค์การบริหารส่วนตำบล'],
  [/^อบจ\.?\s*/, 'องค์การบริหารส่วนจังหวัด'],
  [/^ทต\.?\s*/, 'เทศบาลตำบล'],
  [/^ทม\.?\s*/, 'เทศบาลเมือง'],
  [/^ทน\.?\s*/, 'เทศบาลนคร'],
  [/^รร\.?\s*/, 'โรงเรียน'],
  [/^รพ\.สต\.?\s*/, 'โรงพยาบาลส่งเสริมสุขภาพตำบล'],
  [/^รพ\.?\s*/, 'โรงพยาบาล']
];

// แปลงชื่อย่อเป็นชื่อเต็มสำหรับแสดงผล/บันทึก
function normalizeOrgName(name) {
  let s = String(name || '').replace(/\s+/g, ' ').trim();
  for (const [re, full] of ORG_ABBR) {
    if (re.test(s)) { s = s.replace(re, full); break; }
  }
  return s;
}

// สร้างคีย์สำหรับเทียบชื่อหน่วยงาน (ไม่สนช่องว่าง/จุด/ตัวพิมพ์)
function orgKey(name) {
  return normalizeOrgName(name).replace(/[\s.]/g, '').toLowerCase();
}

function sameOrg(a, b) {
  return !!a && !!b && orgKey(a) === orgKey(b);
}


/* =====================================================================
   SECTION 5: ระบบบันทึกข้อมูลโครงการ และจัดการฉบับร่าง (Store)
   ===================================================================== */

const Store = {
  _read() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.projects) || '[]'); }
    catch (e) { console.error('อ่านข้อมูลโครงการไม่สำเร็จ', e); return []; }
  },

  // opt.silent = เขียนเฉพาะในเบราว์เซอร์ (ใช้ตอนรวมข้อมูลจากโฟลเดอร์ data)
  _write(list, opt = {}) {
    try {
      localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(list));
      if (!opt.silent && typeof DataMeta !== 'undefined') DataMeta.touch();
      if (!opt.silent && typeof DataFolder !== 'undefined') DataFolder.onLocalWrite(); // บันทึกลงโฟลเดอร์ data
      return true;
    } catch (e) {
      console.error('บันทึกข้อมูลไม่สำเร็จ', e);
      if (typeof showToast === 'function') showToast('⚠️ บันทึกข้อมูลไม่สำเร็จ: พื้นที่จัดเก็บของเบราว์เซอร์เต็ม', 'error');
      return false;
    }
  },

  all() { return this._read(); },
  get(id) { return this._read().find(p => p.id === id) || null; },
  byFund(fundId) { return this._read().filter(p => Number(p.fundId) === Number(fundId)); },

  // โครงการที่ยื่นแล้ว (ไม่รวมฉบับร่าง) ของกองทุน — สิ่งที่เจ้าหน้าที่กองทุนฯ เห็น
  submittedByFund(fundId) { return this.byFund(fundId).filter(p => p.status !== 'DRAFT'); },

  // โครงการที่ส่งให้สำนักงาน กกพ. แล้ว (สิ่งที่เขตและผู้บริหารเห็น)
  sentToErc() { return this._read().filter(p => p.status === 'SENT_TO_ERC'); },

  save(project) {
    const list = this._read();
    project.updatedAt = new Date().toISOString();
    const idx = list.findIndex(p => p.id === project.id);
    if (idx === -1) list.push(project); else list[idx] = project;
    return this._write(list) ? project : null;
  },

  remove(id) {
    if (typeof DataMeta !== 'undefined') DataMeta.markDeleted(id); // กันโครงการที่ลบแล้วฟื้นกลับจากโฟลเดอร์ data
    this._write(this._read().filter(p => p.id !== id));
    return FileStore.deleteByPrefix(id + ':');
  },

  newId() {
    return 'PRJ-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
  },

  // รหัสโครงการ: ปีงบ-F(รหัสกองทุน 2 หลัก)-ลำดับ 3 หลัก เช่น 2571-F01-003
  nextKprCode(fundId, fiscalYear) {
    const prefix = `${fiscalYear || APP.fiscalYear}-F${String(fundId).padStart(2, '0')}-`;
    const used = this._read().filter(p => (p.kprCode || '').startsWith(prefix))
      .map(p => parseInt(p.kprCode.slice(prefix.length), 10) || 0);
    return prefix + String((used.length ? Math.max(...used) : 0) + 1).padStart(3, '0');
  },

  addHistory(project, action, note = '') {
    const s = Session.get() || {};
    project.history = project.history || [];
    project.history.push({ at: new Date().toISOString(), role: s.role || '-', action, note });
  }
};


/* =====================================================================
   SECTION 6: ระบบเก็บไฟล์ PDF ใน IndexedDB และโฟลเดอร์ data (FileStore)
   ===================================================================== */

const FileStore = {
  DB_NAME: 'erc_r8_files',
  STORE: 'files',
  _dbPromise: null,

  _open() {
    if (this._dbPromise) return this._dbPromise;
    this._dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('เบราว์เซอร์ไม่รองรับ IndexedDB')); return; }
      const req = indexedDB.open(this.DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(this.STORE)) db.createObjectStore(this.STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this._dbPromise;
  },

  async _tx(mode, fn) {
    const db = await this._open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.STORE, mode);
      const store = tx.objectStore(this.STORE);
      let result;
      Promise.resolve(fn(store)).then(r => { result = r; });
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  },

  key(projectId, docId) { return `${projectId}:${docId}`; },

  // บันทึกไฟล์ (File/Blob) ลง IndexedDB และสำเนาลงโฟลเดอร์ data
  async put(key, file, opt = {}) {
    const record = {
      blob: file,
      name: file.name || 'document.pdf',
      size: file.size,
      type: file.type || 'application/pdf',
      savedAt: new Date().toISOString()
    };
    await this._tx('readwrite', store => { store.put(record, key); });
    if (!opt.localOnly && typeof DataFolder !== 'undefined') {
      await DataFolder.putFile(key, file);
    }
  },

  // อ่านไฟล์ → { blob, name, size, type } หรือ null (ไม่มีในเบราว์เซอร์ → ดึงจากโฟลเดอร์ data)
  async get(key) {
    const local = await this._getLocal(key);
    if (local || typeof DataFolder === 'undefined') return local;
    const rec = await DataFolder.getFile(key);
    if (rec) {
      this.put(key, new File([rec.blob], rec.name, { type: rec.type }), { localOnly: true }).catch(() => {});
    }
    return rec;
  },

  _getLocal(key) {
    return this._tx('readonly', store => new Promise(res => {
      const r = store.get(key);
      r.onsuccess = () => res(r.result || null);
      r.onerror = () => res(null);
    }));
  },

  // รายการคีย์ไฟล์ทั้งหมดในเบราว์เซอร์
  keys() {
    return this._tx('readonly', store => new Promise(res => {
      const r = store.getAllKeys();
      r.onsuccess = () => res(r.result || []);
      r.onerror = () => res([]);
    }));
  },

  async delete(key) {
    await this._tx('readwrite', store => { store.delete(key); });
    if (typeof DataFolder !== 'undefined') await DataFolder.deleteFile(key);
  },

  async deleteByPrefix(prefix) {
    if (typeof DataFolder !== 'undefined') DataFolder.deleteProjectFiles(prefix);
    return this._tx('readwrite', store => new Promise(res => {
      const r = store.openCursor();
      r.onsuccess = () => {
        const cur = r.result;
        if (!cur) { res(); return; }
        if (String(cur.key).startsWith(prefix)) cur.delete();
        cur.continue();
      };
      r.onerror = () => res();
    }));
  },

  // คืน Object URL สำหรับเปิดดูตัวอย่าง PDF
  async objectUrl(key) {
    const rec = await this.get(key);
    return rec ? URL.createObjectURL(rec.blob) : null;
  }
};


/* =====================================================================
   SECTION 7: ระบบย้ายข้อมูลจากเวอร์ชันเก่า v1 → v2 อัตโนมัติ (Migration)
   ===================================================================== */

const Migration = {
  run() {
    if (localStorage.getItem(STORAGE_KEYS.migrated)) return;
    let legacy = [];
    try { legacy = JSON.parse(localStorage.getItem(STORAGE_KEYS.legacyProjects) || '[]'); } catch (e) { legacy = []; }
    if (!Array.isArray(legacy) || legacy.length === 0) {
      localStorage.setItem(STORAGE_KEYS.migrated, new Date().toISOString());
      return;
    }
    const current = Store._read();
    const pendingFiles = [];
    legacy.forEach(old => {
      if (current.some(p => p.id === old.id)) return;
      const p = this._convert(old, pendingFiles);
      current.push(p);
    });
    Store._write(current);
    localStorage.setItem(STORAGE_KEYS.migrated, new Date().toISOString());

    // แปลงไฟล์ dataURL เดิม → IndexedDB (ทำเบื้องหลัง)
    pendingFiles.forEach(({ key, dataUrl, name }) => {
      fetch(dataUrl).then(r => r.blob())
        .then(blob => FileStore.put(key, new File([blob], name || 'document.pdf', { type: 'application/pdf' })))
        .catch(err => console.warn('ย้ายไฟล์แนบเดิมไม่สำเร็จ', key, err));
    });
    console.info(`[Migration] ย้ายข้อมูลเวอร์ชันเดิม ${legacy.length} โครงการเรียบร้อย`);
  },

  _convert(old, pendingFiles) {
    const fund = getFundByName(old.fundName) || FUNDS[0];
    const f = emptyForm();
    Object.assign(f, {
      fundId: fund.id, fundName: fund.name, fundType: old.fundType || '', fundCode: '',
      headerVillage: old.headerVillage || '', headerMoo: old.headerMoo || '', headerTambon: old.headerTambon || '',
      headerAmphoe: old.headerAmphoe || '', headerProvince: old.headerProvince || '',
      fiscalYear: old.fiscalYear || APP.fiscalYear,
      projectTitle: old.title || '', placeName: old.locationText || '', coordinates: old.coords || '',
      frameworkPlan: old.frameworkPlan || '', impactDimension: old.impactDimension || '', origin: old.origin || '',
      objectives: old.objectives || [],
      benefits: (old.benefits || []).map(b => ({ benefit: b.benefit || '', kpi: b.kpi || '' })),
      targetGroups: old.targetGroups || [],
      budgetFund: parseFloat(old.budgetForm03) || 0,
      budgetItems: (old.boqRows || []).map(r => {
        const m = /^\[(.*?)\]\s*(.*)$/.exec(r.item || '');
        return { cat: m ? m[1] : '', desc: m ? m[2] : (r.item || ''), qty: r.qty || '', unitPrice: parseFloat(r.price) || 0, total: parseFloat(r.price) || 0 };
      }),
      proposerName: old.proposerName || '', allocatedOrg: old.allocatedOrg || '', orgType: old.orgType || 'หน่วยงานของรัฐ',
      responsiblePerson: old.responsiblePerson || '', responsiblePhone: old.responsiblePhone || '', orgAddress: old.orgAddress || ''
    });

    if (old.managementPlan && old.managementPlan !== '-') {
      f.mgmt[0] = { checked: true, detail: old.managementPlan };
    }

    // จับคู่เอกสารแนบตามชื่อเอกสารเพื่อให้ตรงกับรายการ 16 ข้อใหม่
    if (Array.isArray(old.attachedDocs) && old.attachedDocs.length) {
      const oldMap = new Map(old.attachedDocs.map(d => [(d.title || '').trim(), d]));
      f.attachments = f.attachments.map(att => {
        const matched = oldMap.get(att.title.trim());
        if (!matched) return att;
        if (matched.status === 'ATTACHED' && typeof matched.fileUrl === 'string' && matched.fileUrl.startsWith('data:')) {
          pendingFiles.push({ key: FileStore.key(old.id, att.id), dataUrl: matched.fileUrl, name: matched.fileName });
        }
        return { ...att, status: matched.status, fileName: matched.fileName || '', fileSize: matched.fileSize || '' };
      });
    }

    const decisionMap = {
      ACKNOWLEDGED: 'ACKNOWLEDGED', APPROVED: 'ACKNOWLEDGED',
      NOT_ACKNOWLEDGED: 'NOT_ACKNOWLEDGED', VIOLATION: 'NOT_ACKNOWLEDGED',
      RETURN_EDIT: 'NEED_INFO', REVISION: 'NEED_INFO'
    };
    const decision = decisionMap[old.officerStatus] || 'PENDING';

    return {
      id: old.id || Store.newId(),
      kprCode: old.kprCode || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      fundId: fund.id,
      fundName: fund.name,
      createdBy: { role: 'legacy', orgName: old.allocatedOrg || '' },
      status: 'SENT_TO_ERC',
      form: f,
      fundReview: { kprfOrder: '', checklist: {}, legacyChecklist: old.checklist9722 || {}, comment: '', returnNote: '', checkedAt: null, sentAt: null },
      regionReview: {
        decision,
        acknowledgedBudget: decision === 'ACKNOWLEDGED' ? (parseFloat(old.acknowledgedBudget) || parseFloat(old.budgetForm03) || 0) : 0,
        comment: old.officerComment || '', policyNotes: '', reviewedAt: decision !== 'PENDING' ? new Date().toISOString() : null
      },
      history: [{ at: new Date().toISOString(), role: 'system', action: 'ย้ายข้อมูลจากระบบเวอร์ชันแรก', note: old.submittedAt || '' }]
    };
  }
};

Migration.run();