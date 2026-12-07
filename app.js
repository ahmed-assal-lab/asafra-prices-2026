/* Lab price list + invoice app — data from the two 2026 PDFs only. */
(function () {
  'use strict';

  var DATA = (window.LAB_DATA && window.LAB_DATA.items) || [];
  var byId = Object.create(null);
  DATA.forEach(function (it) { byId[it.id] = it; });

  var STORE_KEY = 'asafra.invoice.v2';
  var PAGE = 60;

  var state = {
    mode: 'pt',
    lines: [],
    patient: '',
    no: '',
    date: new Date().toISOString().slice(0, 10),
    q: '',
    cat: '',
    priceFilter: 'all',
    shown: PAGE
  };

  var el = {
    search: document.getElementById('search'),
    clearSearch: document.getElementById('clearSearch'),
    catFilter: document.getElementById('catFilter'),
    priceFilter: document.getElementById('priceFilter'),
    results: document.getElementById('results'),
    resultCount: document.getElementById('resultCount'),
    emptyState: document.getElementById('emptyState'),
    moreBtn: document.getElementById('moreBtn'),
    lines: document.getElementById('lines'),
    linesEmpty: document.getElementById('linesEmpty'),
    totalPt: document.getElementById('totalPt'),
    totalLb: document.getElementById('totalLb'),
    totalPtRow: document.getElementById('totalPtRow'),
    totalLbRow: document.getElementById('totalLbRow'),
    missingNote: document.getElementById('missingNote'),
    patientName: document.getElementById('patientName'),
    invoiceNo: document.getElementById('invoiceNo'),
    invoiceDate: document.getElementById('invoiceDate'),
    modePt: document.getElementById('modePt'),
    modeLb: document.getElementById('modeLb'),
    printBtn: document.getElementById('printBtn'),
    shareBtn: document.getElementById('shareBtn'),
    copyBtn: document.getElementById('copyBtn'),
    clearBtn: document.getElementById('clearBtn'),
    invoicePanel: document.getElementById('invoicePanel'),
    openInvoice: document.getElementById('openInvoice'),
    closeInvoice: document.getElementById('closeInvoice'),
    backdrop: document.getElementById('backdrop'),
    bottomBar: document.getElementById('bottomBar'),
    barCount: document.getElementById('barCount'),
    barTotal: document.getElementById('barTotal'),
    toast: document.getElementById('toast'),
    updateBar: document.getElementById('updateBar'),
    updateBtn: document.getElementById('updateBtn'),
    printArea: document.getElementById('printArea'),
    installBtn: document.getElementById('installBtn')
  };

  /* ---------------- helpers ---------------- */
  function norm(s) {
    return (s || '').toString().toLowerCase()
      .replace(/[\u064B-\u0652\u0670]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  }

  function money(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return Number(n).toLocaleString('en-US');
  }

  var toastTimer = null;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.add('hidden'); }, 2200);
  }

  function linePrices(line) {
    var it = byId[line.id];
    if (!it) return { pt: null, lb: null };
    var pt = it.pt, lb = it.lb;
    if (it.opts && it.opts.length) {
      var chosen = null;
      for (var i = 0; i < it.opts.length; i++) {
        if (it.opts[i].label === line.opt) { chosen = it.opts[i]; break; }
      }
      if (!chosen) chosen = it.opts[0];
      if (chosen) {
        lb = chosen.price;
        pt = (chosen.pt === null || chosen.pt === undefined) ? null : chosen.pt;
      }
    }
    return { pt: pt, lb: lb };
  }

  /* ---------------- persistence ---------------- */
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        mode: state.mode, lines: state.lines, patient: state.patient,
        no: state.no, date: state.date
      }));
    } catch (e) { /* storage may be blocked; app still works */ }
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (s && typeof s === 'object') {
        state.mode = s.mode === 'lb' ? 'lb' : 'pt';
        state.lines = (s.lines || []).filter(function (l) { return byId[l.id]; });
        state.patient = s.patient || '';
        state.no = s.no || '';
        state.date = s.date || state.date;
      }
    } catch (e) { /* ignore corrupt state */ }
  }

  /* ---------------- catalog rendering ---------------- */
  var index = DATA.map(function (it) {
    return { it: it, hay: norm(it.name) };
  });

  var filtered = [];

  function applyFilters() {
    var toks = norm(state.q).split(' ').filter(Boolean);
    filtered = [];
    for (var i = 0; i < index.length; i++) {
      var it = index[i].it;
      if (state.cat && it.cat !== state.cat) continue;
      if (state.priceFilter === 'both' && !(it.pt !== null && it.lb !== null)) continue;
      if (state.priceFilter === 'pt' && it.pt === null) continue;
      if (state.priceFilter === 'lb' && it.lb === null) continue;
      if (toks.length) {
        var ok = true;
        for (var t = 0; t < toks.length; t++) {
          if (index[i].hay.indexOf(toks[t]) === -1) { ok = false; break; }
        }
        if (!ok) continue;
      }
      filtered.push(it);
    }
    state.shown = PAGE;
    renderResults();
  }

  function chip(label, value, cls) {
    var v = (value === null || value === undefined) ? null : value;
    return '<div class="price-chip ' + (v === null ? 'none' : cls) + '">' +
      '<small>' + label + '</small>' + (v === null ? '—' : money(v)) + '</div>';
  }

  function renderResults() {
    var slice = filtered.slice(0, state.shown);
    var html = [];
    for (var i = 0; i < slice.length; i++) {
      var it = slice[i];
      var metaBits = [];
      if (it.cat) metaBits.push(it.cat);
      if (it.spec) metaBits.push(it.spec);
      if (it.tat) metaBits.push(it.tat);
      html.push(
        '<li class="test" data-id="' + it.id + '">' +
          '<div>' +
            '<div class="test-name">' + escapeHtml(it.name) + '</div>' +
            '<div class="test-meta">' + escapeHtml(metaBits.join(' · ')) + '</div>' +
          '</div>' +
          '<div class="prices">' +
            chip('مريض', it.pt, 'pt') +
            chip('معمل', it.lb, 'lb') +
          '</div>' +
          '<button class="add-btn" type="button" aria-label="إضافة">+</button>' +
        '</li>'
      );
    }
    el.results.innerHTML = html.join('');
    el.resultCount.textContent = filtered.length ? (filtered.length + ' تحليل') : '';
    el.emptyState.classList.toggle('hidden', filtered.length > 0);
    el.moreBtn.classList.toggle('hidden', filtered.length <= state.shown);
  }

  function escapeHtml(s) {
    return (s || '').replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* ---------------- invoice ---------------- */
  function addItem(id) {
    var it = byId[id];
    if (!it) return;
    var existing = null;
    for (var i = 0; i < state.lines.length; i++) {
      if (state.lines[i].id === id) { existing = state.lines[i]; break; }
    }
    if (existing) {
      existing.qty = (existing.qty || 1) + 1;
      toast('تم زيادة العدد');
    } else {
      state.lines.push({ id: id, qty: 1, opt: (it.opts && it.opts.length) ? (it.opt || it.opts[0].label) : null });
      toast('أُضيف إلى الفاتورة');
    }
    save();
    renderInvoice();
    flashAdded(id);
  }

  function flashAdded(id) {
    var btn = el.results.querySelector('[data-id="' + id + '"] .add-btn');
    if (!btn) return;
    btn.classList.add('added');
    btn.textContent = '✓';
    setTimeout(function () { btn.classList.remove('added'); btn.textContent = '+'; }, 900);
  }

  function renderInvoice() {
    var html = [];
    var totalPt = 0, totalLb = 0, missPt = 0, missLb = 0;

    state.lines.forEach(function (line, idx) {
      var it = byId[line.id];
      var p = linePrices(line);
      var qty = line.qty || 1;
      if (p.pt === null) missPt++; else totalPt += p.pt * qty;
      if (p.lb === null) missLb++; else totalLb += p.lb * qty;

      var unit = state.mode === 'lb' ? p.lb : p.pt;
      var optSelect = '';
      if (it.opts && it.opts.length) {
        optSelect = '<select data-opt="' + idx + '" aria-label="نوع الفحص">' +
          it.opts.map(function (o) {
            var sel = (line.opt === o.label) ? ' selected' : '';
            var pp = (o.pt === null || o.pt === undefined) ? '—' : money(o.pt);
            return '<option value="' + escapeHtml(o.label) + '"' + sel + '>' +
              escapeHtml(o.label) + ' — مريض ' + pp + ' / معمل ' + money(o.price) + '</option>';
          }).join('') + '</select>';
      }

      html.push(
        '<li class="line">' +
          '<div class="line-top">' +
            '<div>' +
              '<div class="line-name">' + escapeHtml(it.name) + '</div>' +
              '<div class="line-sub">' + escapeHtml(it.spec || it.cat || '') + '</div>' +
            '</div>' +
            '<div class="line-price">' + (unit === null ? '—' : money(unit * qty)) + '</div>' +
          '</div>' +
          optSelect +
          '<div class="line-controls">' +
            '<div class="qty">' +
              '<button type="button" data-dec="' + idx + '" aria-label="أنقص">−</button>' +
              '<span>' + qty + '</span>' +
              '<button type="button" data-inc="' + idx + '" aria-label="زد">+</button>' +
            '</div>' +
            '<button type="button" class="del-btn" data-del="' + idx + '">حذف</button>' +
          '</div>' +
        '</li>'
      );
    });

    el.lines.innerHTML = html.join('');
    el.linesEmpty.classList.toggle('hidden', state.lines.length > 0);
    el.totalPt.textContent = money(totalPt) + ' ج.م';
    el.totalLb.textContent = money(totalLb) + ' ج.م';
    el.totalPtRow.classList.toggle('active', state.mode === 'pt');
    el.totalLbRow.classList.toggle('active', state.mode === 'lb');

    var notes = [];
    if (missPt) notes.push(missPt + ' تحليل بدون سعر مريض في القائمتين');
    if (missLb) notes.push(missLb + ' تحليل بدون سعر معمل');
    el.missingNote.textContent = notes.join(' · ');
    el.missingNote.classList.toggle('hidden', notes.length === 0);

    var activeTotal = state.mode === 'lb' ? totalLb : totalPt;
    el.barCount.textContent = state.lines.length;
    el.barTotal.textContent = money(activeTotal) + ' ج.م';

    el.modePt.classList.toggle('active', state.mode === 'pt');
    el.modeLb.classList.toggle('active', state.mode === 'lb');

    buildPrintArea();
  }

  /* ---------------- print / share ---------------- */
  function buildText() {
    var rows = [];
    var totalPt = 0, totalLb = 0;
    state.lines.forEach(function (line, i) {
      var it = byId[line.id];
      var p = linePrices(line);
      var qty = line.qty || 1;
      if (p.pt !== null) totalPt += p.pt * qty;
      if (p.lb !== null) totalLb += p.lb * qty;
      var name = it.name + (line.opt && it.opts && it.opts.length > 1 ? ' (' + line.opt + ')' : '');
      rows.push((i + 1) + '. ' + name + ' × ' + qty +
        ' — مريض: ' + (p.pt === null ? '—' : money(p.pt * qty)) +
        ' / معمل: ' + (p.lb === null ? '—' : money(p.lb * qty)));
    });
    var head = 'فاتورة تحاليل — معامل مبرة العصافرة';
    var meta = [];
    if (state.patient) meta.push('المريض: ' + state.patient);
    if (state.no) meta.push('رقم الفاتورة: ' + state.no);
    meta.push('التاريخ: ' + state.date);
    return head + '\n' + meta.join(' | ') + '\n\n' + rows.join('\n') +
      '\n\nإجمالي سعر المريض: ' + money(totalPt) + ' ج.م' +
      '\nإجمالي سعر المعمل: ' + money(totalLb) + ' ج.م' +
      '\n(الأسعار من قائمة 2026 — معامل مبرة العصافرة)';
  }

  function buildPrintArea() {
    var rows = [];
    var totalPt = 0, totalLb = 0;
    state.lines.forEach(function (line, i) {
      var it = byId[line.id];
      var p = linePrices(line);
      var qty = line.qty || 1;
      var name = it.name + ((line.opt && it.opts && it.opts.length > 1) ? ' — ' + line.opt : '');
      var ptTot = p.pt === null ? null : p.pt * qty;
      var lbTot = p.lb === null ? null : p.lb * qty;
      if (ptTot !== null) totalPt += ptTot;
      if (lbTot !== null) totalLb += lbTot;
      rows.push('<tr><td>' + (i + 1) + '</td><td class="pn">' + escapeHtml(name) + '</td><td>' + qty +
        '</td><td>' + (ptTot === null ? '—' : money(ptTot)) + '</td><td>' + (lbTot === null ? '—' : money(lbTot)) + '</td></tr>');
    });
    el.printArea.innerHTML =
      '<div class="print-head"><h1>معامل مبرة العصافرة</h1>' +
        '<p>Mabaret El Asafra Laboratories — قائمة أسعار التحاليل 2026</p></div>' +
      '<div class="print-meta">' +
        '<span>المريض: ' + escapeHtml(state.patient || '—') + '</span>' +
        '<span>رقم الفاتورة: ' + escapeHtml(state.no || '—') + '</span>' +
        '<span>التاريخ: ' + escapeHtml(state.date) + '</span>' +
      '</div>' +
      '<table class="print-table"><thead><tr><th>#</th><th>التحليل</th><th>الكمية</th>' +
        '<th>سعر المريض</th><th>سعر المعمل</th></tr></thead><tbody>' + rows.join('') + '</tbody>' +
        '<tfoot><tr><td colspan="3">الإجمالي</td><td>' + money(totalPt) + ' ج.م</td><td>' + money(totalLb) + ' ج.م</td></tr></tfoot></table>' +
      '<p class="print-foot">الأسعار من قائمة أسعار 2026 (سعر المريض) وكتيب المعامل V13.0 (سعر المعمل) — معامل مبرة العصافرة.</p>';
  }

  function printInvoice() {
    if (!state.lines.length) { toast('أضف تحاليل أولاً'); return; }
    buildPrintArea();
    window.print();
  }

  function shareInvoice() {
    if (!state.lines.length) { toast('أضف تحاليل أولاً'); return; }
    var text = buildText();
    if (navigator.share) {
      navigator.share({ title: 'فاتورة تحاليل', text: text }).catch(function () { /* user cancelled */ });
    } else {
      copyText(text);
    }
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('تم النسخ'); },
        function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('تم النسخ'); }
    catch (e) { toast('تعذر النسخ'); }
    document.body.removeChild(ta);
  }

  /* ---------------- sheet (mobile) ---------------- */
  function openSheet() {
    el.invoicePanel.classList.add('open');
    el.backdrop.classList.remove('hidden');
  }
  function closeSheet() {
    el.invoicePanel.classList.remove('open');
    el.backdrop.classList.add('hidden');
  }

  /* ---------------- events ---------------- */
  if (el.updateBtn) el.updateBtn.addEventListener('click', function () { applyUpdate(); });

  el.search.addEventListener('input', function () {
    state.q = el.search.value;
    el.clearSearch.classList.toggle('hidden', !state.q);
    applyFilters();
  });
  el.clearSearch.addEventListener('click', function () {
    el.search.value = '';
    state.q = '';
    el.clearSearch.classList.add('hidden');
    applyFilters();
    el.search.focus();
  });
  el.catFilter.addEventListener('change', function () { state.cat = el.catFilter.value; applyFilters(); });
  el.priceFilter.addEventListener('change', function () { state.priceFilter = el.priceFilter.value; applyFilters(); });
  el.moreBtn.addEventListener('click', function () { state.shown += PAGE; renderResults(); });

  el.results.addEventListener('click', function (e) {
    var btn = e.target.closest('.add-btn');
    if (!btn) return;
    var li = btn.closest('.test');
    if (li) addItem(li.getAttribute('data-id'));
  });

  el.lines.addEventListener('click', function (e) {
    var t = e.target;
    if (t.dataset.inc !== undefined) {
      state.lines[+t.dataset.inc].qty++;
      save(); renderInvoice();
    } else if (t.dataset.dec !== undefined) {
      var i = +t.dataset.dec;
      state.lines[i].qty--;
      if (state.lines[i].qty <= 0) state.lines.splice(i, 1);
      save(); renderInvoice();
    } else if (t.dataset.del !== undefined) {
      state.lines.splice(+t.dataset.del, 1);
      save(); renderInvoice();
    }
  });
  el.lines.addEventListener('change', function (e) {
    var sel = e.target.closest('select[data-opt]');
    if (!sel) return;
    state.lines[+sel.getAttribute('data-opt')].opt = sel.value;
    save(); renderInvoice();
  });

  el.modePt.addEventListener('click', function () { state.mode = 'pt'; save(); renderInvoice(); });
  el.modeLb.addEventListener('click', function () { state.mode = 'lb'; save(); renderInvoice(); });

  el.patientName.addEventListener('input', function () { state.patient = el.patientName.value; save(); });
  el.invoiceNo.addEventListener('input', function () { state.no = el.invoiceNo.value; save(); });
  el.invoiceDate.addEventListener('change', function () { state.date = el.invoiceDate.value; save(); });

  el.printBtn.addEventListener('click', printInvoice);
  el.shareBtn.addEventListener('click', shareInvoice);
  el.copyBtn.addEventListener('click', function () {
    if (!state.lines.length) { toast('أضف تحاليل أولاً'); return; }
    copyText(buildText());
  });
  el.clearBtn.addEventListener('click', function () {
    if (!state.lines.length) return;
    if (!confirm('مسح كل تحاليل الفاتورة؟')) return;
    state.lines = [];
    save(); renderInvoice();
  });

  el.openInvoice.addEventListener('click', openSheet);
  el.closeInvoice.addEventListener('click', closeSheet);
  el.backdrop.addEventListener('click', closeSheet);

  /* ---------------- install ---------------- */
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    el.installBtn.classList.remove('hidden');
  });
  el.installBtn.addEventListener('click', function () {
    if (!deferredPrompt) { toast('افتح قائمة المتصفح ثم اختر: إضافة إلى الشاشة الرئيسية'); return; }
    deferredPrompt.prompt();
    deferredPrompt.userChoice.finally(function () {
      deferredPrompt = null;
      el.installBtn.classList.add('hidden');
    });
  });

  /* ---------------- service worker ---------------- */
  var updating = false;
  function applyUpdate() {
    if (updating) return;
    updating = true;
    location.reload();
  }
  function showUpdateBar() {
    if (el.updateBar) el.updateBar.classList.remove('hidden');
  }

  if ('serviceWorker' in navigator) {
    /* A new worker only ever takes control after the page already loaded, so the
       running page still holds the old scripts. Reload once automatically, but
       never while an invoice is being built: then offer the bar instead. */
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController) { hadController = true; return; }
      if (updating) return;
      if (state.lines.length) { showUpdateBar(); return; }
      applyUpdate();
    });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache unavailable */ });
    });
  }

  document.documentElement.dataset.build = 'b4';

  /* ---------------- boot ---------------- */
  function boot() {
    load();

    if (location.hash.indexOf('demo') > -1 && !state.lines.length) {
      ['CBC', 'PCR for CMV', 'Glucose', 'TSH'].forEach(function (q) {
        var needle = norm(q);
        for (var i = 0; i < DATA.length; i++) {
          if (norm(DATA[i].name) === needle) {
            state.lines.push({ id: DATA[i].id, qty: 1, opt: (DATA[i].opts && DATA[i].opts.length) ? (DATA[i].opt || DATA[i].opts[0].label) : null });
            break;
          }
        }
      });
      state.patient = 'أحمد عسل';
      state.no = '1001';
      save();
    }

    var cats = {};
    DATA.forEach(function (it) { if (it.cat) cats[it.cat] = (cats[it.cat] || 0) + 1; });
    var opts = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; });
    el.catFilter.innerHTML = '<option value="">كل الأقسام</option>' +
      opts.map(function (c) { return '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + ' (' + cats[c] + ')</option>'; }).join('');

    el.patientName.value = state.patient;
    el.invoiceNo.value = state.no;
    el.invoiceDate.value = state.date;

    applyFilters();
    renderInvoice();
    if (location.hash.indexOf('open') > -1) openSheet();
  }

  boot();
})();
