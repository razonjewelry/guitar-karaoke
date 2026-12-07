/*
 * ריף בטאבים: מדביקים טאב ASCII (6 שורות e B G D A E) והוא רץ לפי הקצב — תווים זזים אל קו קבוע, עם צליל גיטרה ומטרונום.
 * נשמר לכל שיר בנפרד (songPrefs.riff). פונקציות הניתוח טהורות כדי שאפשר לבדוק אותן ב-Node.
 */
(function () {
  var GK = (window.GK = window.GK || {});
  GK.ui = GK.ui || {};
  var OPEN = [40, 45, 50, 55, 59, 64];              // E A D G B e (מנמוך לגבוה)

  /** טאב ASCII -> {events:[{beat, notes:[{s,f}]}], cols}. s: 0=E נמוך … 5=e גבוה. colsPerBeat: כמה עמודות = פעימה. */
  function parseTab(text, colsPerBeat) {
    var lines = String(text || '').split(/\r?\n/), rows = [], blocks = [], i;
    lines.forEach(function (ln) {
      var m = /^\s*([eEBGDA])?\s*[|:]?([-0-9|hpbrx\/\\~^()sS.\s*]+)$/.exec(ln);
      if (m && /[-]/.test(m[2]) && /^\s*[eEBGDA]?\s*[|:]/.test(ln)) rows.push(m[2].replace(/\|/g, '-'));
      else { if (rows.length) blocks.push(rows); rows = []; }
    });
    if (rows.length) blocks.push(rows);
    var notes = {}, off = 0, maxCol = 0;
    blocks.forEach(function (b) {
      for (var g = 0; g + 6 <= b.length; g += 6) {
        var w = 0;
        for (var r = 0; r < 6; r++) {
          var row = b[g + r], s = 5 - r, re = /\d+/g, mm;
          w = Math.max(w, row.length);
          while ((mm = re.exec(row))) {
            var col = off + mm.index;
            (notes[col] = notes[col] || []).push({ s: s, f: parseInt(mm[0], 10) });
          }
        }
        off += w; maxCol = off;
      }
    });
    var cpb = colsPerBeat || 6;
    var events = Object.keys(notes).map(Number).sort(function (a, b) { return a - b; }).map(function (c) { return { beat: c / cpb, notes: notes[c] }; });
    return { events: events, cols: maxCol, beats: maxCol / cpb };
  }
  GK.parseTab = parseTab;

  var raf = 0, cur = null;
  function stop() {
    if (!cur) return;
    cancelAnimationFrame(raf); raf = 0;
    if (GK.sound && GK.sound.hush) GK.sound.hush();
    if (cur.btn) cur.btn.textContent = '▶ נגן ריף';
    cur = null;
  }

  function mount(box, song, getBpm) {
    if (!box) return;
    var pref = GK.store.songPrefs(song.id || '_x'), cpbSaved = pref.riffCols || 6;
    box.innerHTML =
      '<textarea class="rf-in" dir="ltr" spellcheck="false" placeholder="הדבק כאן טאב, למשל:\ne|--------0--3--|\nB|-----1--------|\nG|--0-----------|\nD|--------------|\nA|--------------|\nE|--------------|"></textarea>' +
      '<div class="rf-bar"><button class="btn" id="rf-play">▶ נגן ריף</button>' +
      '<label>עמודות לפעימה <select id="rf-cols"><option>2</option><option>3</option><option>4</option><option>6</option><option>8</option></select></label>' +
      '<span class="rf-msg" id="rf-msg"></span></div>' +
      '<canvas class="rf-cv" id="rf-cv" width="640" height="150"></canvas>';
    var ta = box.querySelector('.rf-in'), btn = box.querySelector('#rf-play'), sel = box.querySelector('#rf-cols'), msg = box.querySelector('#rf-msg'), cv = box.querySelector('#rf-cv');
    ta.value = pref.riff || ''; sel.value = String(cpbSaved);

    function draw(pos, tab) {
      var c = cv.getContext('2d'), W = cv.width, H = cv.height, HX = 150, PX = 80, i;
      c.clearRect(0, 0, W, H);
      c.font = '700 15px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (i = 0; i < 6; i++) { var y = 18 + i * 23; c.strokeStyle = '#3a4258'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      c.strokeStyle = '#2ecc71'; c.lineWidth = 3; c.beginPath(); c.moveTo(HX, 4); c.lineTo(HX, H - 4); c.stroke();
      if (!tab) return;
      tab.events.forEach(function (ev) {
        var x = HX + (ev.beat - pos) * PX;
        if (x < -20 || x > W + 20) return;
        var past = ev.beat < pos - 0.02;
        ev.notes.forEach(function (n) {
          var y = 18 + (5 - n.s) * 23;
          c.fillStyle = past ? '#2b3345' : (Math.abs(ev.beat - pos) < 0.12 ? '#2ecc71' : '#f5b73a');
          c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill();
          c.fillStyle = past ? '#667087' : '#101420'; c.fillText(String(n.f), x, y + 1);
        });
      });
    }
    draw(-1, null);

    function save() {
      GK.store.setSongPref(song.id || '_x', 'riff', ta.value);
      GK.store.setSongPref(song.id || '_x', 'riffCols', parseInt(sel.value, 10));
    }
    ta.addEventListener('change', save); sel.addEventListener('change', save);

    btn.addEventListener('click', function () {
      if (cur && cur.btn === btn) { stop(); return; }
      stop();
      var tab = parseTab(ta.value, parseInt(sel.value, 10));
      if (!tab.events.length) { msg.textContent = 'לא זוהו תווים. הדבק טאב עם 6 שורות (e B G D A E)'; return; }
      msg.textContent = tab.events.length + ' תווים';
      save();
      var ctx = GK.sound.ensure(); if (!ctx) { GK.toast('הדפדפן לא תומך באודיו'); return; }
      var bpm = getBpm() || 80, spb = 60 / bpm, t0 = ctx.currentTime + 4 * spb + 0.2, capo = GK.chroma.getCapo ? GK.chroma.getCapo() : 0, b;
      for (b = -4; b < Math.ceil(tab.beats) + 1; b++) GK.sound.click(t0 + b * spb, b < 0 ? 'count' : 'beat', b % 4 === 0);
      tab.events.forEach(function (ev) { ev.notes.forEach(function (n) { GK.sound.note(t0 + ev.beat * spb, OPEN[n.s] + n.f + capo, 0.24); }); });
      cur = { btn: btn };
      btn.textContent = '⏹ עצור';
      (function tick() {
        if (!cur || cur.btn !== btn) return;
        var pos = (ctx.currentTime - t0) / spb;
        draw(pos, tab);
        if (pos > tab.beats + 1) { stop(); draw(-1, tab); return; }
        raf = requestAnimationFrame(tick);
      })();
    });
  }

  GK.ui.riff = { mount: mount, stop: stop };
})();
