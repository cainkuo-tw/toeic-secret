(function () {
  const PREFIX = 'toeic_';
  const FORMAT = 'toeic-all-save';
  const FILENAME = 'toeic_all_save.json';

  function collectAll() {
    const storage = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) {
          storage[k] = localStorage.getItem(k);
        }
      }
    } catch (e) {}
    return storage;
  }

  function summarize() {
    const storage = collectAll();
    const keys = Object.keys(storage);
    let srsUnits = 0;
    let practiceDone = 0;
    let mockDone = 0;
    keys.forEach(k => {
      if (/_srs_/.test(k)) srsUnits++;
      else if (/_practice_/.test(k)) {
        try { practiceDone += Object.keys(JSON.parse(storage[k] || '{}')).length; } catch (e) {}
      } else if (/_mock\d*_/.test(k)) {
        try { mockDone += Object.keys(JSON.parse(storage[k] || '{}')).length; } catch (e) {}
      }
    });
    return { totalKeys: keys.length, srsUnits, practiceDone, mockDone };
  }

  function exportAll(onDone) {
    const storage = collectAll();
    const payload = {
      format: FORMAT,
      version: 1,
      exportedAt: new Date().toISOString(),
      storage
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = FILENAME;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    if (typeof onDone === 'function') onDone(summarize());
  }

  function importFile(file, onSuccess, onError) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (parsed && parsed.format === FORMAT && parsed.storage && typeof parsed.storage === 'object') {
          let count = 0;
          Object.entries(parsed.storage).forEach(([k, v]) => {
            if (typeof k === 'string' && k.startsWith(PREFIX) && typeof v === 'string') {
              localStorage.setItem(k, v);
              count++;
            }
          });
          if (typeof onSuccess === 'function') onSuccess({ mode: 'unified', count, summary: summarize() });
          return;
        }
        if (parsed && parsed.srsData) {
          if (typeof onSuccess === 'function') onSuccess({ mode: 'legacy', parsed });
          return;
        }
        throw new Error('Invalid save format');
      } catch (err) {
        if (typeof onError === 'function') onError(err);
      }
    };
    reader.readAsText(file);
  }

  function mountWidget(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const render = (msg) => {
      const s = summarize();
      el.innerHTML = `
        <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <span class="text-xs font-extrabold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">全站單一存檔</span>
              <span class="text-xs font-bold text-slate-800">學習進度 · 單元練習 · 模擬考試</span>
            </div>
            <p class="text-xs text-slate-500 mt-1">
              目前已自動暫存：<strong>${s.srsUnits}</strong> 個字卡單元、<strong>${s.practiceDone}</strong> 題練習、<strong>${s.mockDone}</strong> 題模擬考（含未來所有章節，共用同一個 <code>${FILENAME}</code>）
            </p>
            ${msg ? `<p class="text-xs font-semibold text-emerald-700 mt-1">${msg}</p>` : ''}
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" data-toeic-export class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition">💾 匯出存檔</button>
            <button type="button" data-toeic-import class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200 transition">📂 匯入還原</button>
            <input type="file" accept=".json,application/json" data-toeic-file class="hidden" />
          </div>
        </div>
      `;
      const fileInput = el.querySelector('[data-toeic-file]');
      el.querySelector('[data-toeic-export]').addEventListener('click', () => {
        exportAll(() => render(`✓ 已下載全站單一存檔 ${FILENAME}！`));
      });
      el.querySelector('[data-toeic-import]').addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        importFile(f, (res) => {
          if (res.mode === 'unified') {
            render(`✓ 已還原全站存檔（共 ${res.count} 筆紀錄）！`);
          } else {
            render('⚠️ 這是舊版單一單元進度檔，請在該單元字卡頁面匯入。');
          }
        }, () => render('❌ 讀取存檔失敗，請確認為 .json 存檔。'));
        fileInput.value = '';
      });
    };
    render('');
  }

  window.ToeicSave = { PREFIX, FILENAME, collectAll, summarize, exportAll, importFile, mountWidget };
})();
