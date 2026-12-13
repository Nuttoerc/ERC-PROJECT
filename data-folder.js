/* =====================================================================
   data-folder.js — เก็บข้อมูลจริงลงโฟลเดอร์ "data" ในเครื่อง
   =====================================================================
   โครงสร้างโฟลเดอร์ data/
     projects.json                      ข้อมูลโครงการทั้งหมด (อ่านด้วย Notepad/TextEdit ได้)
     attachments/<รหัสโครงการ>/          ไฟล์ PDF แนบ (<เลขเอกสาร>-<ชื่อไฟล์>.pdf)
     backups/projects_YYYY-MM-DD.json   สำรองอัตโนมัติวันละ 1 ไฟล์ (เก็บ 60 วันล่าสุด)

   สารบัญ (กด Cmd+F ค้นหาคำว่า "SECTION" เพื่อกระโดดไปแต่ละส่วน):
   - SECTION 1: ข้อมูลเมตาและตัวช่วยพื้นฐาน (DATA_SCHEMA, DataMeta)
   - SECTION 2: จัดเก็บสิทธิ์โฟลเดอร์ใน IndexedDB และตัวช่วยอ่าน/เขียนไฟล์
   - SECTION 3: การเชื่อมต่อ ขออนุญาต และย้ายโครงสร้างโฟลเดอร์อัตโนมัติ
   - SECTION 4: การรวมข้อมูล (Merge) ซิงก์ และสำรองข้อมูลอัตโนมัติ 60 วัน
   - SECTION 5: ระบบจัดการไฟล์ PDF แนบในโฟลเดอร์ attachments/
   - SECTION 6: ระบบส่งออกและนำเข้าไฟล์สำรอง (.json) ด้วยมือ
   - SECTION 7: ป้ายสถานะมุมขวาล่าง (Badge UI) และคำแนะนำ README
   ===================================================================== */


/* =====================================================================
   SECTION 1: ข้อมูลเมตาและตัวช่วยพื้นฐาน (DATA_SCHEMA, DataMeta)
   ===================================================================== */

const DATA_SCHEMA = 1;

const DataMeta = {
  KEY: 'erc_r8_meta',
  get() {
    try {
      return Object.assign(
        { updatedAt: '', lastSyncAt: '', deleted: {} },
        JSON.parse(localStorage.getItem(this.KEY) || '{}')
      );
    } catch (e) {
      return { updatedAt: '', lastSyncAt: '', deleted: {} };
    }
  },
  set(m) {
    try { localStorage.setItem(this.KEY, JSON.stringify(m)); }
    catch (e) { /* พื้นที่เบราว์เซอร์เต็ม */ }
  },
  touch() {
    const m = this.get();
    m.updatedAt = new Date().toISOString();
    this.set(m);
  },
  markDeleted(id) {
    const m = this.get();
    m.deleted[id] = new Date().toISOString();
    m.updatedAt = m.deleted[id];
    this.set(m);
  }
};


/* =====================================================================
   SECTION 2: จัดเก็บสิทธิ์โฟลเดอร์ใน IndexedDB และตัวช่วยอ่าน/เขียนไฟล์
   ===================================================================== */

const DataFolder = {
  supported: typeof window.showDirectoryPicker === 'function',
  handle: null,
  state: 'init',            // init | unsupported | none | needs-permission | connected | error
  lastError: '',
  _queue: Promise.resolve(),
  _writing: false,

  // เก็บ handle ของโฟลเดอร์ใน IndexedDB (ฐานข้อมูลแยกจากไฟล์แนบ)
  _kv(mode, fn) {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('erc_r8_settings', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction('kv', mode);
        const r = fn(tx.objectStore('kv'));
        tx.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
        tx.onerror = () => reject(tx.error);
      };
    });
  },
  _loadHandle() { return this._kv('readonly', s => s.get('dataDir')).catch(() => null); },
  _saveHandle(h) { return this._kv('readwrite', s => s.put(h, 'dataDir')); },
  _forgetHandle() { return this._kv('readwrite', s => s.delete('dataDir')); },

  // ตัวช่วยอ่าน/เขียนไฟล์ในโฟลเดอร์
  async _dir(path, create = true) {
    let d = this.handle;
    for (const part of path.split('/').filter(Boolean)) {
      d = await d.getDirectoryHandle(part, { create });
    }
    return d;
  },
  async _writeText(dir, name, text) {
    const fh = await dir.getFileHandle(name, { create: true });
    const w = await fh.createWritable(); // เขียนลงไฟล์ชั่วคราวก่อน แล้วสลับเมื่อ close() → ไฟล์ไม่เสียถ้าไฟดับกลางทาง
    await w.write(text);
    await w.close();
  },
  async _readJson(dir, name) {
    try {
      const f = await (await dir.getFileHandle(name)).getFile();
      return JSON.parse(await f.text());
    } catch (e) {
      if (e.name === 'NotFoundError') return null;
      throw e;
    }
  },
  _safeName(s) {
    return String(s || 'document.pdf').replace(/[\\/:*?"<>|\u0000-\u001F]/g, '_').slice(0, 120);
  },
  _splitKey(key) {
    const i = String(key).lastIndexOf(':');
    return { pid: key.slice(0, i), docId: key.slice(i + 1) };
  },
  _esc(s) {
    if (typeof escapeHtml === 'function') return escapeHtml(s);
    const d = document.createElement('div');
    d.textContent = s || '';
    return d.innerHTML;
  },


  /* ===================================================================
     SECTION 3: การเชื่อมต่อ ขออนุญาต และย้ายโครงสร้างโฟลเดอร์อัตโนมัติ
     =================================================================== */

  // เริ่มต้นทำงาน (เรียกอัตโนมัติทุกหน้า)
  async init() {
    if (!this.supported) { this.state = 'unsupported'; this.renderBadge(); return; }
    this.handle = await this._loadHandle();
    if (!this.handle) { this.state = 'none'; this.renderBadge(); return; }

    let perm = 'prompt';
    try { perm = await this.handle.queryPermission({ mode: 'readwrite' }); } catch (e) { perm = 'prompt'; }

    if (perm === 'granted') {
      await this._useDataSubfolder();
      await this._onConnected(false);
    } else {
      this.state = 'needs-permission';
      this.renderBadge();
    }
  },

  // เลือกโฟลเดอร์ data (ต้องเรียกจากการกดปุ่ม)
  async choose() {
    if (!this.supported) {
      return showToast('เบราว์เซอร์นี้เลือกโฟลเดอร์ไม่ได้ กรุณาใช้ Google Chrome หรือ Microsoft Edge', 'error');
    }
    let h;
    try {
      h = await window.showDirectoryPicker({ id: 'erc-data', mode: 'readwrite', startIn: 'desktop' });
    } catch (e) {
      if (e.name !== 'AbortError') showToast('เลือกโฟลเดอร์ไม่สำเร็จ: ' + e.message, 'error');
      return;
    }
    this.handle = h;
    const switched = await this._useDataSubfolder();
    if (!switched && this.handle.name !== 'data') {
      const ok = window.confirm(
        `โฟลเดอร์ที่เลือกชื่อ "${h.name}"\nแนะนำให้เลือกโฟลเดอร์ "data" ที่อยู่ใน ERC Project\n\nต้องการใช้โฟลเดอร์ "${h.name}" เก็บข้อมูลหรือไม่?`
      );
      if (!ok) { this.handle = null; return; }
    }
    await this._saveHandle(this.handle);
    await this._onConnected(true);
  },

  // ขออนุญาตใช้โฟลเดอร์เดิมอีกครั้ง (ต้องเรียกจากการกดปุ่ม)
  async reauthorize() {
    if (!this.handle) return this.choose();
    try {
      const perm = await this.handle.requestPermission({ mode: 'readwrite' });
      if (perm === 'granted') {
        await this._useDataSubfolder();
        await this._onConnected(true);
      } else {
        showToast('ยังไม่ได้รับอนุญาตให้เข้าถึงโฟลเดอร์ข้อมูล', 'error');
      }
    } catch (e) {
      this.state = 'error';
      this.lastError = e.message;
      this.renderBadge();
    }
  },

  // หากผู้ใช้เลือกโฟลเดอร์แม่ ERC Project มา → เปลี่ยนไปใช้โฟลเดอร์ data ข้างในให้อัตโนมัติ
  async _useDataSubfolder() {
    const root = this.handle;
    if (!root || root.name === 'data') return false;
    const has = async (fn) => { try { await fn(); return true; } catch (e) { return false; } };
    const isProject = await has(() => root.getFileHandle('index.html')) || await has(() => root.getDirectoryHandle('data'));
    if (!isProject) return false;

    const data = await root.getDirectoryHandle('data', { create: true });
    try {
      const old = await this._readJson(root, 'projects.json');
      if (old && Array.isArray(old.projects)) {
        const meta = DataMeta.get();
        Object.entries(old.deleted || {}).forEach(([id, at]) => {
          if (!meta.deleted[id] || at > meta.deleted[id]) meta.deleted[id] = at;
        });
        DataMeta.set(meta);
        Store._write(this.merge(Store._read(), old.projects, meta.deleted), { silent: true });
        await root.removeEntry('projects.json');
      }
      if (await has(() => root.getDirectoryHandle('backups'))) {
        const src = await root.getDirectoryHandle('backups');
        const dst = await data.getDirectoryHandle('backups', { create: true });
        for await (const [name, h] of src.entries()) {
          if (h.kind !== 'file' || await has(() => dst.getFileHandle(name))) continue;
          const w = await (await dst.getFileHandle(name, { create: true })).createWritable();
          await w.write(await h.getFile());
          await w.close();
        }
        await root.removeEntry('backups', { recursive: true });
      }
      if (await has(() => root.getDirectoryHandle('attachments'))) {
        const src = await root.getDirectoryHandle('attachments');
        const dst = await data.getDirectoryHandle('attachments', { create: true });
        for await (const [pid, ph] of src.entries()) {
          if (ph.kind !== 'directory') continue;
          const dp = await dst.getDirectoryHandle(pid, { create: true });
          for await (const [name, fh] of ph.entries()) {
            if (fh.kind !== 'file' || await has(() => dp.getFileHandle(name))) continue;
            const w = await (await dp.getFileHandle(name, { create: true })).createWritable();
            await w.write(await fh.getFile());
            await w.close();
          }
        }
        await root.removeEntry('attachments', { recursive: true });
      }
      if (await has(() => root.getFileHandle('อ่านก่อน.txt'))) await root.removeEntry('อ่านก่อน.txt');
    } catch (e) {
      console.warn('[DataFolder] ย้ายข้อมูลเดิมเข้าโฟลเดอร์ data ไม่ครบ', e);
    }
    this.handle = data;
    await this._saveHandle(data);
    return true;
  },

  async disconnect() {
    if (!window.confirm('ยกเลิกการเชื่อมต่อโฟลเดอร์ข้อมูล?\n(ไฟล์ในโฟลเดอร์ไม่ถูกลบ ข้อมูลยังอยู่ในเบราว์เซอร์นี้)')) return;
    await this._forgetHandle();
    this.handle = null;
    this.state = 'none';
    this.renderBadge();
  },

  async _onConnected(interactive) {
    this.state = 'connected';
    this.lastError = '';
    try {
      const changedLocal = await this.syncNow();
      this.renderBadge();
      if (interactive) showToast('เชื่อมต่อโฟลเดอร์ข้อมูลเรียบร้อย — บันทึกลงโฟลเดอร์อัตโนมัติทุกครั้ง');
      this.syncAttachments(); // ซิงก์ไฟล์แนบเบื้องหลัง
      if (changedLocal) {
        const flag = 'erc_r8_reloaded_after_sync';
        if (!sessionStorage.getItem(flag)) {
          sessionStorage.setItem(flag, '1');
          location.reload();
          return;
        }
      }
      sessionStorage.removeItem('erc_r8_reloaded_after_sync');
    } catch (e) {
      console.error('[DataFolder] sync', e);
      this.state = 'error';
      this.lastError = e.message;
      this.renderBadge();
    }
  },


  /* ===================================================================
     SECTION 4: การรวมข้อมูล (Merge) ซิงก์ และสำรองข้อมูลอัตโนมัติ 60 วัน
     =================================================================== */

  // รวมข้อมูล เครื่อง ⇄ โฟลเดอร์ (ฉบับที่แก้ล่าสุดชนะ, ลบแล้วไม่ฟื้น)
  merge(localList, fileList, deleted) {
    const byId = new Map();
    for (const p of [...(localList || []), ...(fileList || [])]) {
      if (!p || !p.id) continue;
      const cur = byId.get(p.id);
      if (!cur || String(p.updatedAt || '') > String(cur.updatedAt || '')) byId.set(p.id, p);
    }
    return [...byId.values()].filter(p => !(deleted[p.id] && deleted[p.id] >= String(p.updatedAt || '')));
  },

  // คืน true ถ้าข้อมูลในเบราว์เซอร์ถูกเปลี่ยนตามโฟลเดอร์
  async syncNow() {
    if (this.state !== 'connected') return false;
    const root = this.handle;
    const file = await this._readJson(root, 'projects.json');
    const meta = DataMeta.get();
    const local = Store._read();

    const deleted = Object.assign({}, (file && file.deleted) || {});
    for (const [id, at] of Object.entries(meta.deleted || {})) {
      if (!deleted[id] || at > deleted[id]) deleted[id] = at;
    }

    const merged = this.merge(local, file && file.projects, deleted);
    const sortKey = l => JSON.stringify([...l].sort((a, b) => (a.id < b.id ? -1 : 1)));
    const changedLocal = sortKey(merged) !== sortKey(local);

    if (changedLocal) Store._write(merged, { silent: true });
    meta.deleted = deleted;
    meta.updatedAt = new Date().toISOString();
    DataMeta.set(meta);

    if (!file || sortKey(merged) !== sortKey(file.projects || []) || JSON.stringify(deleted) !== JSON.stringify(file.deleted || {})) {
      await this._writeAll(merged, deleted);
    } else {
      meta.lastSyncAt = new Date().toISOString();
      DataMeta.set(meta);
    }
    return changedLocal;
  },

  async _writeAll(list, deleted) {
    const now = new Date().toISOString();
    const payload = {
      app: typeof APP !== 'undefined' ? APP.name : 'ERC Project',
      office: typeof APP !== 'undefined' ? APP.office : '',
      fiscalYear: typeof APP !== 'undefined' ? APP.fiscalYear : '',
      schema: DATA_SCHEMA,
      updatedAt: now,
      count: list.length,
      deleted: deleted || DataMeta.get().deleted || {},
      projects: list
    };
    const text = JSON.stringify(payload, null, 1);
    await this._writeText(this.handle, 'projects.json', text);

    const backups = await this._dir('backups');
    await this._writeText(backups, `projects_${now.slice(0, 10)}.json`, text);
    await this._pruneBackups(backups, 60);

    const m = DataMeta.get();
    m.lastSyncAt = now;
    DataMeta.set(m);

    if (!(await this._exists(this.handle, 'อ่านก่อน.txt'))) {
      await this._writeText(this.handle, 'อ่านก่อน.txt', DATA_README);
    }
  },

  async _exists(dir, name) {
    try { await dir.getFileHandle(name); return true; } catch (e) { return false; }
  },

  async _pruneBackups(dir, keep) {
    const names = [];
    for await (const [name, h] of dir.entries()) {
      if (h.kind === 'file' && /^projects_\d{4}-\d{2}-\d{2}\.json$/.test(name)) names.push(name);
    }
    names.sort().reverse().slice(keep).forEach(n => dir.removeEntry(n).catch(() => {}));
  },

  // เรียกจาก Store._write ทุกครั้งที่บันทึก — เข้าคิวเขียนลงโฟลเดอร์ตามลำดับ (กันไฟล์ทับกันเอง)
  onLocalWrite() {
    this.renderBadge();
    if (this.state !== 'connected') return;
    this._queue = this._queue.then(async () => {
      this._writing = true;
      this.renderBadge();
      try {
        await this._writeAll(Store._read(), DataMeta.get().deleted);
      } catch (e) {
        console.error('[DataFolder] write', e);
        this.state = 'error';
        this.lastError = e.message;
        showToast('⚠️ เขียนลงโฟลเดอร์ข้อมูลไม่สำเร็จ: ' + e.message, 'error');
      }
      this._writing = false;
      this.renderBadge();
    });
    return this._queue;
  },


  /* ===================================================================
     SECTION 5: ระบบจัดการไฟล์ PDF แนบในโฟลเดอร์ attachments/
     =================================================================== */

  async putFile(key, file) {
    if (this.state !== 'connected' || String(key).startsWith('draft:')) return;
    const { pid, docId } = this._splitKey(key);
    try {
      const dir = await this._dir(`attachments/${pid}`);
      await this._removeDoc(dir, docId);
      const fh = await dir.getFileHandle(`${docId}-${this._safeName(file.name)}`, { create: true });
      const w = await fh.createWritable();
      await w.write(file);
      await w.close();
    } catch (e) {
      console.error('[DataFolder] putFile', key, e);
    }
  },

  async _removeDoc(dir, docId) {
    const del = [];
    for await (const [name] of dir.entries()) {
      if (name.startsWith(`${docId}-`)) del.push(name);
    }
    for (const n of del) await dir.removeEntry(n).catch(() => {});
  },

  async getFile(key) {
    if (this.state !== 'connected') return null;
    const { pid, docId } = this._splitKey(key);
    try {
      const dir = await this._dir(`attachments/${pid}`, false);
      for await (const [name, h] of dir.entries()) {
        if (h.kind === 'file' && name.startsWith(`${docId}-`)) {
          const f = await h.getFile();
          return {
            blob: f,
            name: name.slice(String(docId).length + 1),
            size: f.size,
            type: f.type || 'application/pdf',
            savedAt: new Date(f.lastModified).toISOString()
          };
        }
      }
    } catch (e) { /* ไม่มีไฟล์ */ }
    return null;
  },

  async deleteFile(key) {
    if (this.state !== 'connected' || String(key).startsWith('draft:')) return;
    const { pid, docId } = this._splitKey(key);
    try {
      await this._removeDoc(await this._dir(`attachments/${pid}`, false), docId);
    } catch (e) { /* ไม่มีไฟล์ */ }
  },

  async deleteProjectFiles(prefix) {
    if (this.state !== 'connected' || String(prefix).startsWith('draft:')) return;
    const pid = String(prefix).replace(/:$/, '');
    try {
      await (await this._dir('attachments', false)).removeEntry(pid, { recursive: true });
    } catch (e) { /* ไม่มีโฟลเดอร์ */ }
  },

  // คัดลอก PDF ที่มีในเบราว์เซอร์แต่ยังไม่มีในโฟลเดอร์ (เช่น แนบไว้ก่อนเชื่อมต่อโฟลเดอร์)
  async syncAttachments() {
    if (this.state !== 'connected') return;
    try {
      const keys = await FileStore.keys();
      for (const key of keys) {
        if (String(key).startsWith('draft:')) continue;
        if (await this.getFile(key)) continue;
        const rec = await FileStore._getLocal(key);
        if (rec && rec.blob) {
          await this.putFile(key, new File([rec.blob], rec.name || 'document.pdf', { type: rec.type || 'application/pdf' }));
        }
      }
    } catch (e) {
      console.warn('[DataFolder] syncAttachments', e);
    }
  },


  /* ===================================================================
     SECTION 6: ระบบส่งออกและนำเข้าไฟล์สำรอง (.json) ด้วยมือ
     =================================================================== */

  downloadBackup() {
    const payload = {
      app: typeof APP !== 'undefined' ? APP.name : 'ERC Project',
      schema: DATA_SCHEMA,
      updatedAt: new Date().toISOString(),
      deleted: DataMeta.get().deleted,
      projects: Store._read()
    };
    const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
    const fileName = `ERC_backup_${new Date().toISOString().slice(0, 10)}.json`;

    if (typeof downloadBlob === 'function') {
      downloadBlob(blob, fileName);
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    }
    showToast(`ดาวน์โหลดไฟล์สำรอง ${payload.projects.length} โครงการแล้ว (ไม่รวมไฟล์ PDF แนบ)`);
  },

  importBackup() {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.onchange = async () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!Array.isArray(data.projects)) throw new Error('ไม่ใช่ไฟล์สำรองของระบบ');
        const meta = DataMeta.get();
        const deleted = Object.assign({}, data.deleted || {}, meta.deleted || {});
        const merged = this.merge(Store._read(), data.projects, deleted);

        if (!window.confirm(
          `นำเข้าข้อมูลจาก "${f.name}"\nในไฟล์ ${data.projects.length} โครงการ → หลังรวมจะมี ${merged.length} โครงการ\n(โครงการเดียวกัน ใช้ฉบับที่แก้ไขล่าสุด)\n\nดำเนินการต่อ?`
        )) return;

        meta.deleted = deleted;
        DataMeta.set(meta);
        Store._write(merged);
        showToast(`นำเข้าข้อมูลเรียบร้อย (${merged.length} โครงการ)`);
        setTimeout(() => location.reload(), 800);
      } catch (e) {
        showToast('นำเข้าไม่สำเร็จ: ' + e.message, 'error');
      }
    };
    inp.click();
  },


  /* ===================================================================
     SECTION 7: ป้ายสถานะมุมขวาล่าง (Badge UI) และคำแนะนำ README
     =================================================================== */

  renderBadge() {
    if (!document.body) return;
    let el = document.getElementById('dataFolderBadge');
    if (!el) {
      el = document.createElement('div');
      el.id = 'dataFolderBadge';
      el.className = 'no-print';
      el.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:55;font-family:Sarabun,Prompt,sans-serif;font-size:13px;';
      document.body.appendChild(el);
    }

    const meta = DataMeta.get();
    const pending = meta.updatedAt && (!meta.lastSyncAt || meta.updatedAt > meta.lastSyncAt);
    const lastSyncText = meta.lastSyncAt
      ? (typeof fmtDateTH === 'function' ? fmtDateTH(meta.lastSyncAt, true) : new Date(meta.lastSyncAt).toLocaleString('th-TH'))
      : '-';

    const S = {
      init: ['#64748b', 'fa-spinner fa-spin', 'กำลังตรวจสอบโฟลเดอร์ข้อมูล…'],
      unsupported: ['#64748b', 'fa-database', 'ข้อมูลเก็บในเบราว์เซอร์นี้'],
      none: ['#F36F21', 'fa-folder-plus', 'ยังไม่ได้เชื่อมต่อโฟลเดอร์ data'],
      'needs-permission': ['#F36F21', 'fa-lock', 'คลิกเพื่ออนุญาตเข้าถึงโฟลเดอร์ data'],
      connected: ['#059669', this._writing ? 'fa-rotate fa-spin' : 'fa-circle-check', this._writing ? 'กำลังบันทึกลงโฟลเดอร์…' : `บันทึกลงโฟลเดอร์ "${this.handle && this.handle.name}" แล้ว`],
      error: ['#e11d48', 'fa-triangle-exclamation', 'โฟลเดอร์ข้อมูลมีปัญหา — คลิกเพื่อดู']
    }[this.state] || ['#64748b', 'fa-database', ''];

    // เชื่อมต่อแล้วและไม่ได้กำลังบันทึก → ซ่อนปุ่มสถานะ เหลือปุ่ม ⋯ พร้อมจุดเขียว
    const hidePill = this.state === 'connected' && !this._writing;

    const quick = this.state === 'needs-permission'
      ? 'DataFolder.reauthorize()'
      : (this.state === 'none' ? 'DataFolder.choose()' : 'DataFolder.togglePanel()');

    el.innerHTML = `
      <div id="dataFolderPanel" style="display:none;margin-bottom:8px;width:300px;background:#fff;border:1px solid #dbeafe;border-radius:16px;box-shadow:0 12px 30px rgba(11,56,115,.18);padding:14px;color:#0B3873">
        <div style="font-weight:700;margin-bottom:6px"><i class="fa-solid fa-folder-open"></i> โฟลเดอร์เก็บข้อมูล</div>
        <div style="font-size:12px;color:#475569;line-height:1.5;margin-bottom:10px">
          ${this.state === 'connected' ? `เชื่อมต่อ: <b>${this._esc(this.handle.name)}</b><br>บันทึกล่าสุด: ${this._esc(lastSyncText)}`
            : this.state === 'unsupported' ? 'เบราว์เซอร์นี้เขียนไฟล์ลงโฟลเดอร์ไม่ได้ (ใช้ Chrome/Edge เพื่อเก็บลงโฟลเดอร์ data) — ใช้ปุ่มสำรองด้านล่างแทน'
            : this.state === 'error' ? `ผิดพลาด: ${this._esc(this.lastError)}`
            : 'ข้อมูลตอนนี้อยู่ในเบราว์เซอร์เท่านั้น — เลือกโฟลเดอร์ <b>ERC Project/data</b> เพื่อบันทึกเป็นไฟล์จริง'}
          <br>จำนวนโครงการ: ${Store._read().length}${pending && this.state !== 'connected' ? '<br><span style="color:#e11d48;font-weight:700">มีข้อมูลที่ยังไม่ได้บันทึกลงโฟลเดอร์</span>' : ''}
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${this.supported ? `<button type="button" onclick="DataFolder.${this.state === 'needs-permission' ? 'reauthorize' : 'choose'}()" style="${this._btn('#1967D2')}"><i class="fa-solid fa-folder-open"></i> ${this.state === 'needs-permission' ? 'อนุญาตเข้าถึงโฟลเดอร์เดิม' : this.handle ? 'เปลี่ยนโฟลเดอร์ข้อมูล' : 'เลือกโฟลเดอร์ data'}</button>` : ''}
          ${this.state === 'connected' ? `<button type="button" onclick="DataFolder.manualSync()" style="${this._btn('#059669')}"><i class="fa-solid fa-rotate"></i> บันทึก/ซิงก์ตอนนี้</button>` : ''}
          <button type="button" onclick="DataFolder.downloadBackup()" style="${this._btn('#0B3873')}"><i class="fa-solid fa-download"></i> ดาวน์โหลดไฟล์สำรอง (.json)</button>
          <button type="button" onclick="DataFolder.importBackup()" style="${this._btn('#64748b')}"><i class="fa-solid fa-upload"></i> นำเข้าไฟล์สำรอง</button>
          ${this.handle ? `<button type="button" onclick="DataFolder.disconnect()" style="background:none;border:none;color:#94a3b8;font-size:11px;cursor:pointer;text-decoration:underline">ยกเลิกการเชื่อมต่อโฟลเดอร์</button>` : ''}
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:6px">
        ${hidePill ? '' : `<button type="button" onclick="${quick}" title="สถานะการจัดเก็บข้อมูล"
          style="display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;border:none;cursor:pointer;color:#fff;font-weight:700;background:${S[0]};box-shadow:0 6px 16px rgba(0,0,0,.18)">
          <i class="fa-solid ${S[1]}"></i><span>${S[2]}</span>
        </button>`}
        <button type="button" onclick="DataFolder.togglePanel()" title="${hidePill ? this._esc(S[2]) + ' — คลิกเพื่อดูตัวเลือก' : 'ตัวเลือก'}" style="position:relative;padding:7px 10px;border-radius:999px;border:none;cursor:pointer;background:#fff;color:#0B3873;box-shadow:0 6px 16px rgba(0,0,0,.18)"><i class="fa-solid fa-ellipsis"></i>${hidePill ? '<span style="position:absolute;top:2px;right:2px;width:9px;height:9px;border-radius:50%;background:#059669;border:2px solid #fff"></span>' : ''}</button>
      </div>`;
  },

  _btn(c) {
    return `background:${c};color:#fff;border:none;border-radius:999px;padding:7px 10px;font-weight:700;font-size:12px;cursor:pointer;text-align:left`;
  },

  togglePanel() {
    const p = document.getElementById('dataFolderPanel');
    if (p) p.style.display = p.style.display === 'none' ? 'block' : 'none';
  },

  async manualSync() {
    try {
      const changed = await this.syncNow();
      await this.syncAttachments();
      this.renderBadge();
      showToast('ซิงก์ข้อมูลกับโฟลเดอร์เรียบร้อย');
      if (changed) setTimeout(() => location.reload(), 600);
    } catch (e) {
      this.state = 'error';
      this.lastError = e.message;
      this.renderBadge();
    }
  }
};

const DATA_README = `โฟลเดอร์ข้อมูลของ ${typeof APP !== 'undefined' ? APP.name : 'ระบบ'}
=========================================================
projects.json        ข้อมูลโครงการทั้งหมด (ระบบเขียนให้อัตโนมัติทุกครั้งที่กดบันทึก)
attachments/         ไฟล์ PDF แนบ แยกโฟลเดอร์ตามรหัสโครงการ
backups/             สำรอง projects.json อัตโนมัติวันละ 1 ไฟล์ (เก็บ 60 วันล่าสุด)

ข้อควรระวัง
- อย่าแก้ไข projects.json ด้วยมือ ถ้าจำเป็นให้สำรองไฟล์ก่อน
- ย้าย/คัดลอกทั้งโฟลเดอร์ ERC Project ไปเครื่องอื่นได้ แล้วเลือกโฟลเดอร์ data นี้ในระบบ ข้อมูลจะตามไปด้วย
- กู้ข้อมูลย้อนหลัง: ใช้ปุ่ม "นำเข้าไฟล์สำรอง" ที่มุมขวาล่างของระบบ แล้วเลือกไฟล์ใน backups/
`;

document.addEventListener('DOMContentLoaded', () => DataFolder.renderBadge());
if (document.readyState !== 'loading') DataFolder.renderBadge();
DataFolder.init();