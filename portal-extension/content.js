/* تعبئة الدرجات في بوابة سلطنة عمان التعليمية من ملف Excel (الاسم + الدرجة).
   لا تحفظ الإضافة شيئًا: تعبّئ الخانات فقط، والحفظ بزر البوابة بيدك. */
(function () {
  'use strict';
  if (window.__gbPortalExt) return;
  window.__gbPortalExt = true;
  var d = document;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function digits(s) { return String(s == null ? '' : s).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }); }
  function onlyDig(s) { return digits(s).replace(/\D/g, ''); }
  function toks(s) {
    s = String(s || '').replace(/[ً-ٰٟـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^ء-ي0-9 ]/g, ' ');
    return s.split(/\s+/).filter(function (w) { return w && w !== 'بن' && w !== 'ابن' && w !== 'بنت'; });
  }
  function sub(a, b) { return a.length >= 2 && a[0] === b[0] && a[a.length - 1] === b[b.length - 1] && a.every(function (w) { return b.indexOf(w) >= 0; }); }
  function jac(a, b) { var i = a.filter(function (w) { return b.indexOf(w) >= 0; }).length; return i / (a.length + b.length - i || 1); }
  function sel(id) { var e = d.getElementById(id); return e && e.options && e.selectedIndex >= 0 ? e.options[e.selectedIndex].text : ''; }
  function colName(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }

  /* ---------- طلاب البوابة ---------- */
  function portalStudents() {
    var inputs = [].slice.call(d.querySelectorAll('input[id$="_tbMark"]'));
    return inputs.map(function (inp) {
      var tb = inp.closest('table'), hd = tb && tb.querySelector('.TDRowItemHeader'), txt = '';
      if (hd) txt = ((hd.cells && hd.cells[1]) ? hd.cells[1].innerText : hd.innerText).replace(/\s+/g, ' ').trim();
      var m = /^(.*?)\s*-\s*(\d+)\s*$/.exec(txt), name = (m ? m[1] : txt).replace(/^اسم الطالب\s*/, '').trim();
      var mx = d.getElementById(inp.id.replace('tbMark', 'lblMaxMark'));
      return { inp: inp, name: name, no: m ? m[2] : '', t: toks(name), max: mx ? parseInt(mx.textContent, 10) : null };
    });
  }

  /* ---------- قراءة الملف ---------- */
  function numOf(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var t = digits(v).replace(/[٬,]/g, '').replace(/٫/g, '.').trim();
    if (t === '' || !/^\d+(\.\d+)?$/.test(t)) return null;
    return parseFloat(t);
  }
  function isArabicText(v) { return typeof v === 'string' && (v.match(/[ء-ي]/g) || []).length >= 2 && numOf(v) == null; }
  function detect(aoa) {
    var nc = 0; aoa.forEach(function (r) { if (r.length > nc) nc = r.length; });
    var st = [];
    for (var c = 0; c < nc; c++) st.push({ ar: 0, num: 0, id: 0 });
    aoa.forEach(function (r) {
      for (var c = 0; c < nc; c++) {
        var v = r[c];
        if (v === '' || v == null) continue;
        if (isArabicText(v)) st[c].ar++;
        else {
          var n = numOf(v);
          if (n != null) { if (onlyDig(v).length >= 8 && Math.round(n) === n) st[c].id++; else st[c].num++; }
        }
      }
    });
    var name = -1, best = 0, hn = -1, hg = -1;
    aoa.slice(0, 6).forEach(function (r) { r.forEach(function (v, c) { var t = String(v).trim(); if (/^(الاسم|اسم الطالب|الطالب)$/.test(t) && hn < 0) hn = c; if (/^(المجموع|الدرجة|الدرجه|المجموع الكلي)$/.test(t) && hg < 0) hg = c; }); });
    st.forEach(function (s, c) { if (s.ar > best) { best = s.ar; name = c; } });
    var grade = -1, gb = 0;
    st.forEach(function (s, c) {
      if (c === name || s.num === 0) return;
      var score = s.num * 10 - (name >= 0 ? Math.abs(c - name) : 0);
      if (score > gb) { gb = score; grade = c; }
    });
    var idc = -1, ib = 0;
    st.forEach(function (s, c) { if (c !== name && c !== grade && s.id > ib) { ib = s.id; idc = c; } });
    if (hn >= 0) name = hn; if (hg >= 0) grade = hg;
    return { nc: nc, name: name, grade: grade, id: idc };
  }
  function extract(aoa, cn, cg, ci) {
    var out = [];
    aoa.forEach(function (r) {
      var n = r[cn];
      if (!isArabicText(n) || /^(الاسم|اسم الطالب|الطالب)$/.test(String(n).trim())) return;
      var gv = r[cg], g = numOf(gv), sk = '';
      if (g == null) sk = (gv === '' || gv == null) ? 'لا درجة في الملف' : 'درجة غير رقمية (' + gv + ')';
      out.push({ n: String(n).replace(/\s+/g, ' ').trim(), p: ci >= 0 ? onlyDig(r[ci]) : '', k: g, skip: sk });
    });
    return out;
  }

  /* ---------- المطابقة ---------- */
  function matchAll(ps, recs) {
    var R = recs.map(function (r) { return { r: r, t: toks(r.n), d: r.p || '' }; });
    var rows = ps.map(function (p) {
      var best = null, lvl = '', c;
      if (p.no) { c = R.filter(function (x) { return x.d && x.d === p.no; }); if (c.length === 1) { best = c[0]; lvl = jac(best.t, p.t) >= 0.5 ? 'رقم' : 'تقريبي'; } }
      if (!best) {
        c = R.filter(function (x) { return x.t.join(' ') === p.t.join(' '); });
        if (c.length === 1) { best = c[0]; lvl = 'اسم مطابق'; } else if (c.length > 1) lvl = 'amb';
      }
      if (!best && lvl !== 'amb') {
        c = R.filter(function (x) { return sub(x.t, p.t) || sub(p.t, x.t); });
        if (c.length === 1) { best = c[0]; lvl = 'اسم جزئي'; } else if (c.length > 1) lvl = 'amb';
      }
      if (!best && lvl !== 'amb') {
        var bj = 0; R.forEach(function (x) { var j = jac(x.t, p.t); if (x.t[0] === p.t[0] && j > bj) { bj = j; best = x; } });
        if (best && bj >= 0.6) lvl = 'تقريبي'; else best = null;
      }
      return { p: p, rec: best, lvl: lvl };
    });
    var cnt = {};
    rows.forEach(function (x) { if (x.rec) { var k = x.rec.r.n; cnt[k] = (cnt[k] || 0) + 1; } });
    rows.forEach(function (x) {
      if (x.rec && cnt[x.rec.r.n] > 1) x.lvl = 'amb';
      var k = x.rec ? x.rec.r.k : null, cur = x.p.inp.value.trim();
      x.cur = cur; x.val = (k == null) ? null : Math.round(k); x.frac = (k != null && Math.round(k) !== k);
      var sure = x.rec && x.lvl !== 'amb' && x.lvl !== 'تقريبي';
      x.st = ''; x.on = false; x.dis = false;
      if (!x.rec) { x.st = x.lvl === 'amb' ? 'اسم مكرر، لا يمكن الحسم' : 'غير موجود في الملف'; x.dis = true; }
      else if (x.val == null) { x.st = x.rec.r.skip || 'لا درجة في الملف'; x.dis = true; }
      else if (x.p.max != null && x.val > x.p.max) { x.st = 'أكبر من الدرجة العظمى في البوابة (' + x.p.max + ')'; x.dis = true; }
      else if (cur === String(x.val)) { x.st = 'مدخلة مسبقًا بالقيمة نفسها'; }
      else if (cur !== '') { x.st = 'ستستبدل الدرجة الحالية (' + esc(cur) + ')'; }
      else if (!sure) { x.st = 'يحتاج تأكيدًا'; }
      else { x.st = 'جاهزة'; x.on = true; }
    });
    return rows;
  }

  /* ---------- الواجهة ---------- */
  var box = null, state = { sheets: [], cur: 0, rows: [], recs: [], undo: [], ps: [] };
  function btn(id, t, ghost) {
    return '<button type="button" id="' + id + '" style="padding:7px 14px;border-radius:8px;border:1px solid #0b6e6e;background:' + (ghost ? '#fff' : '#0b6e6e') + ';color:' + (ghost ? '#0b6e6e' : '#fff') + ';cursor:pointer;font:inherit;margin:2px">' + t + '</button>';
  }
  function frame(inner) {
    var ps = state.ps;
    box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:17px">تعبئة الدرجات من ملف Excel</b>' + btn('gbX', 'إغلاق', true) + '</div>' +
      '<div style="margin:6px 0;color:#444;font-size:13px">الامتحان: <b>' + esc(sel('ddlExam')) + '</b> · الشعبة: <b>' + esc(sel('ddlClass')) + '</b> · عدد الطلاب في الصفحة: <b>' + ps.length + '</b></div>' + inner;
    d.getElementById('gbX').onclick = closePanel;
  }
  function closePanel() { if (box && box.parentNode) box.parentNode.removeChild(box); box = null; }
  function openPanel() {
    if (box) { closePanel(); return; }
    box = d.createElement('div'); box.id = 'gbPortalExt'; box.setAttribute('dir', 'rtl');
    box.style.cssText = 'position:fixed;top:8px;right:8px;left:8px;max-width:980px;margin:0 auto;z-index:2147483647;background:#fff;color:#111;border:2px solid #0b6e6e;border-radius:12px;box-shadow:0 8px 40px rgba(0,0,0,.35);font:14px Tahoma,Arial,sans-serif;max-height:94vh;overflow:auto;padding:14px';
    d.body.appendChild(box);
    state.ps = portalStudents();
    if (!state.ps.length) {
      frame('<div style="background:#fde2e2;padding:10px;border-radius:8px">لا توجد خانات درجات في هذه الصفحة. اختر الصف والمادة والشعبة حتى تظهر أسماء الطلاب، ثم افتح الإضافة من جديد.</div>');
      return;
    }
    pick();
  }
  function pick(msg) {
    frame((msg ? '<div style="background:#fff3cd;border:1px solid #e0c060;padding:8px;border-radius:8px;margin:6px 0">' + msg + '</div>' : '') +
      '<p style="margin:8px 0">اختر ملف Excel الخاص بالصف. يكفي أن يحتوي عمودًا للاسم وعمودًا للدرجة (ويقبل ملف CSV أيضًا).</p>' +
      '<input type="file" id="gbFile" accept=".xlsx,.xls,.csv" style="margin:6px 0">');
    d.getElementById('gbFile').onchange = function (e) { var f = e.target.files[0]; if (f) readFile(f); };
  }
  function parseBuf(buf) {
    var wb = null, err = null;
    try { wb = XLSX.read(new Uint8Array(buf), { type: 'array' }); } catch (e1) {
      err = e1;
      try {
        var u = new Uint8Array(buf), bs = '';
        for (var i = 0; i < u.length; i += 8192) bs += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
        wb = XLSX.read(bs, { type: 'binary' }); err = null;
      } catch (e2) { err = e2; }
    }
    if (!wb) throw err || new Error('تعذر قراءة الملف');
    return wb;
  }
  function readFile(f) {
    var fr = new FileReader(), info = '';
    fr.onerror = function () { pick('تعذر فتح الملف.'); };
    fr.onload = function () {
      try {
        var wb = parseBuf(fr.result);
        state.sheets = wb.SheetNames.map(function (sn) {
          var aoa = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '', raw: true });
          var det = detect(aoa);
          info += ' [' + sn + ': ' + aoa.length + ' صف]';
          return { name: sn, aoa: aoa, det: det, cn: det.name, cg: det.grade, ci: det.id };
        }).filter(function (s) { return s.det.name >= 0 && s.det.grade >= 0; });
      } catch (e) { state.sheets = []; info = ' (تفاصيل الخطأ: ' + (e && e.message ? e.message : e) + ')'; }
      if (!state.sheets.length) { pick('لم أجد في الملف عمود أسماء وعمود درجات. تأكد أن الملف يحتوي الاسم والدرجة.' + info); return; }
      var sect = sel('ddlClass').replace(/\s+/g, ' ').trim(), bi = 0;
      state.sheets.forEach(function (x, i) { if (sect && (sect.indexOf(x.name) >= 0 || x.name.indexOf(sect) >= 0)) bi = i; });
      state.cur = bi;
      run();
    };
    fr.readAsArrayBuffer(f);
  }
  function run() {
    state.recs = [];
    var cs = state.sheets[state.cur]; state.recs = extract(cs.aoa, cs.cn, cs.cg, cs.ci);
    state.rows = matchAll(state.ps, state.recs);
    show();
  }
  function colSelect(id, s, cur, none) {
    var h = '<select id="' + id + '" style="font:inherit;padding:3px">' + (none ? '<option value="-1">بدون</option>' : '');
    for (var c = 0; c < s.det.nc; c++) {
      var hv = ''; for (var r = 0; r < Math.min(3, s.aoa.length); r++) { var v = s.aoa[r][c]; if (typeof v === 'string' && v && !hv) hv = v; }
      h += '<option value="' + c + '"' + (c === cur ? ' selected' : '') + '>' + colName(c) + (hv ? ' — ' + esc(hv.slice(0, 18)) : '') + '</option>';
    }
    return h + '</select>';
  }
  function show() {
    var rows = state.rows, okc = rows.filter(function (x) { return x.on; }).length, nomatch = rows.filter(function (x) { return !x.rec; }).length, warn = '';
    if (rows.length && nomatch / rows.length > 0.5) warn += '<div style="background:#fde2e2;border:1px solid #d66;padding:8px;border-radius:8px;margin:6px 0">أغلب أسماء هذه الصفحة غير موجودة في الملف. تأكد من اختيار ملف الصف نفسه وأنك في الشعبة الصحيحة.</div>';
    var sh = state.sheets[state.cur], ctrl = '';
    if (state.sheets.length > 1) {
      ctrl = '<div style="font-size:13px;margin:6px 0">ورقة الملف: <select id="gbSh" style="font:inherit;padding:3px">' + state.sheets.map(function (x, i) { return '<option value="' + i + '"' + (i === state.cur ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></div>';
    }
    ctrl += '<div style="font-size:13px;margin:6px 0">عمود الاسم: ' + colSelect('gbCN', sh, sh.cn) + ' · عمود الدرجة: ' + colSelect('gbCG', sh, sh.cg) + ' · عمود الرقم (اختياري): ' + colSelect('gbCI', sh, sh.ci, true) + '</div>';
    var h = warn + ctrl + '<table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#e8f2f2"><th></th><th style="text-align:right;padding:5px">اسم الطالب في البوابة</th><th style="text-align:right">المطابق في الملف</th><th>المطابقة</th><th>الدرجة</th><th>الحالة</th></tr></thead><tbody>';
    rows.forEach(function (x, i) {
      var vv = x.val == null ? '—' : (x.frac ? (x.rec.r.k + ' ← ' + x.val) : x.val);
      h += '<tr style="border-top:1px solid #ddd;' + (x.on ? '' : 'color:#666') + '"><td style="padding:4px"><input type="checkbox" data-i="' + i + '"' + (x.on ? ' checked' : '') + (x.dis ? ' disabled' : '') + '></td><td style="padding:4px">' + esc(x.p.name) + '</td><td>' + esc(x.rec ? x.rec.r.n : '') + '</td><td style="text-align:center">' + (x.lvl === 'amb' ? '' : esc(x.lvl)) + '</td><td style="text-align:center"><b>' + esc(vv) + '</b></td><td style="font-size:12px">' + x.st + '</td></tr>';
    });
    h += '</tbody></table><div style="margin-top:8px">' + btn('gbFill', 'تعبئة المحدد (<span id="gbN">' + okc + '</span>)') + btn('gbUndo', 'تراجع عن التعبئة', true) + btn('gbAgain', 'ملف آخر', true) + '</div><div id="gbMsg" style="margin-top:8px;font-size:13px;color:#064"></div>' +
      '<p style="font-size:12px;color:#555;margin:8px 0 0">الإضافة لا تحفظ شيئًا. بعد التعبئة راجع الدرجات ثم اضغط زر الحفظ في البوابة بنفسك. تقبل البوابة أعدادًا صحيحة فقط، لذلك تُقرَّب الكسور لأقرب عدد صحيح.</p>';
    frame(h);
    if (state.sheets.length > 1) d.getElementById('gbSh').onchange = function () { state.cur = +this.value; run(); };
    {
      ['gbCN', 'gbCG', 'gbCI'].forEach(function (id) {
        d.getElementById(id).onchange = function () {
          sh.cn = +d.getElementById('gbCN').value; sh.cg = +d.getElementById('gbCG').value; sh.ci = +d.getElementById('gbCI').value; run();
        };
      });
    }
    [].forEach.call(box.querySelectorAll('input[data-i]'), function (c) {
      c.onchange = function () { rows[+c.getAttribute('data-i')].on = c.checked; d.getElementById('gbN').textContent = rows.filter(function (x) { return x.on; }).length; };
    });
    d.getElementById('gbAgain').onclick = function () { pick(); };
    d.getElementById('gbFill').onclick = function () {
      state.undo = []; var n = 0, bad = 0;
      rows.forEach(function (x) {
        if (!x.on || x.val == null) return;
        var i = x.p.inp; state.undo.push([i, i.value, i.style.background]);
        i.value = String(x.val);
        ['input', 'change', 'keyup', 'blur'].forEach(function (ev) { try { i.dispatchEvent(new Event(ev, { bubbles: true })); } catch (e) { } });
        if (i.value === String(x.val)) { i.style.background = '#c8f7c5'; n++; } else bad++;
      });
      d.getElementById('gbMsg').innerHTML = 'تمت تعبئة <b>' + n + '</b> طالبًا' + (bad ? ' · فشل ' + bad : '') + '. راجع الدرجات ثم احفظ من زر الحفظ في البوابة.';
    };
    d.getElementById('gbUndo').onclick = function () {
      state.undo.forEach(function (u) { u[0].value = u[1]; u[0].style.background = u[2]; });
      d.getElementById('gbMsg').textContent = state.undo.length ? 'تم التراجع عن ' + state.undo.length + ' خانة' : 'لا يوجد ما يُتراجع عنه';
      state.undo = [];
    };
  }

  /* ---------- زر الإضافة العائم ---------- */
  var fab = d.createElement('button');
  fab.type = 'button'; fab.id = 'gbPortalFab'; fab.textContent = 'تعبئة الدرجات من Excel';
  fab.style.cssText = 'position:fixed;bottom:16px;left:16px;z-index:2147483646;padding:10px 16px;border-radius:24px;border:0;background:#0b6e6e;color:#fff;font:bold 14px Tahoma,Arial,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3)';
  fab.onclick = openPanel;
  d.body.appendChild(fab);
})();
