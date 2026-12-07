/*
 * מסך השיר: מילים עם אקורדים מעליהן, פס פריטה, דיאגרמות.
 * מצב "הקשבה": האפליקציה מקשיבה למיקרופון, סופרת את הפריטות שלך ומתקדמת בדפוס הפריטה;
 * כשמנגנים נכון את האקורד המסומן היא מאשרת ועוברת לבא ("דפוס מלא" = גם צריך לסיים את כל הפריטות של האקורד).
 */
(function () {
  var GK = (window.GK = window.GK || {});
  GK.ui = GK.ui || {};
  var esc = GK.esc;
  var ARROW = { D: '↓', U: '↑', X: '×', '-': '·' };
  var S = null;                                   // הסשן הנוכחי

  // ───── בניית ה-HTML ─────
  function strumMini(arr) { return arr.map(function (a) { return '<span>' + ARROW[a] + '</span>'; }).join(''); }

  function segHtml(s) {
    var words = s.parts.map(function (p) { return p.w ? '<span class="w">' + esc(p.t) + '</span>' : esc(p.t); }).join('');
    return '<span class="seg"><span class="ch">' + (s.c ? esc(s.c) : '&nbsp;') + '</span><span class="tx">' + (words || '&nbsp;') + '</span></span>';
  }

  /** שיר באנגלית מוצג משמאל לימין: האקורד מעל תחילת המילה, והפסיקים בסוף השורה ולא בתחילתה */
  function songDir(song) {
    var t = song.lines.map(function (l) { return l.segs.map(function (s) { return s.t; }).join(''); }).join(' ');
    var he = (t.match(/[֐-׿]/g) || []).length, la = (t.match(/[A-Za-z]/g) || []).length;
    return la > he * 2 ? 'ltr' : 'rtl';
  }
  GK.songDir = songDir;

  function lyricsHtml(song) {
    var out = [], d = ' dir="' + songDir(song) + '"';
    song.lines.forEach(function (l) {
      if (l.section) out.push('<div class="sec"' + d + '>' + esc(l.section) + '</div>');
      else if (l.gap && l.i > 0) out.push('<div class="gap"></div>');
      if (l.strumChanged) out.push('<div class="mini">' + strumMini(l.strum) + '</div>');
      out.push('<div class="ln" data-i="' + l.i + '"' + d + '>' + l.segs.map(segHtml).join('') + '</div>');
    });
    return out.join('');
  }

  GK.ui.lyricsHtml = lyricsHtml;

  function stripHtml(song, pat) {
    return song.labels.map(function (lb, i) {
      return '<div class="slot' + (song.acc.indexOf(i) >= 0 ? ' acc' : '') + '"><span class="ar">' + ARROW[pat[i]] + '</span><span class="lb">' + lb + '</span></div>';
    }).join('');
  }

  // ───── עדכוני תצוגה ─────
  function setStrip(pat) {
    S.pos = GK.strumPositions(pat);
    var key = pat.join('');
    if (S.patKey === key) return;
    S.patKey = key;
    for (var i = 0; i < S.slots.length; i++) S.slots[i].querySelector('.ar').textContent = ARROW[pat[i]];
  }

  /** מסמן בפס הפריטה אילו פריטות כבר נוגנו בתיבה הנוכחית ומה הפריטה הבאה, ומעדכן את המונה */
  function renderHits() {
    var len = S.pos.length, c = S.stepOnsets.length;
    var inBar = len ? (c === 0 ? 0 : ((c - 1) % len) + 1) : 0;
    for (var s = 0; s < S.slots.length; s++) {
      var pi = S.pos.indexOf(s);
      S.slots[s].classList.toggle('hit', pi >= 0 && pi < inBar);
      S.slots[s].classList.toggle('next', pi >= 0 && S.listening && pi === inBar % len);
    }
    S.cnt.textContent = 'פריטות: ' + (S.set.full && len ? Math.min(c, len) + '/' + len : c);
  }

  function setChord(c) {
    if (S.curChord && S.cards[S.curChord]) S.cards[S.curChord].classList.remove('on');
    S.curChord = c;
    if (c && S.cards[c]) {
      var el = S.cards[c];
      el.classList.add('on');
      S.bar.scrollTo({ left: el.offsetLeft - S.bar.clientWidth / 2 + el.offsetWidth / 2, behavior: 'smooth' });
    }
  }

  function setHint(html, cls) {
    S.hint.innerHTML = html;
    S.hint.className = 'hint' + (cls ? ' ' + cls : '');
  }

  function setHeard(heard, target, score) {
    var txt = '🎤 ' + (heard ? heard + (score ? ' ' + Math.round(score * 100) + '%' : '') : '—');
    if (S.heard.textContent !== txt) S.heard.textContent = txt;
    S.heard.className = 'heard' + (heard ? (heard === target ? ' ok' : ' bad') : '');
  }

  function setLevel(rms) {
    var pct = Math.max(0, Math.min(1, (Math.log10(Math.max(rms, 1e-5)) + 3.2) / 2.4)) * 100;
    S.lvl.style.width = pct.toFixed(0) + '%';
  }

  var VIEWS_OK = ['full', 'stage'];             // רק שני מצבים: רגיל ובמה. "אקורדים בלבד" ו"מילים בלבד" הוסרו כי הם העלימו חצי מהשיר בלחיצה אחת
  var LARR = { down: '↓', up: '↑', muted: '✕' };
  /** פס הפריטה (עם קו נע בהדגמה) ודיאגרמה גדולה של האקורד הנוכחי והבא */
  function liveDraw() {
    if (!S || !S.coach) return;
    var strip = S.root.querySelector('#lv-strip'), box = S.root.querySelector('#lv-chord');
    if (!strip || !box) return;
    var pat = S.coach.getPattern(), bpb = pat.beatsPerBar || 4;
    var nums = '';
    for (var bn = 0; bn < bpb; bn++) nums += '<span class="lv-n" style="left:' + (bn / bpb * 100) + '%">' + (bn + 1) + '</span>';
    strip.innerHTML = nums + '<div class="lv-line"></div>' + pat.steps.filter(function (st) { return st.action !== 'rest'; }).map(function (st) {
      return '<span class="lv-a ' + st.action + (st.accent ? ' acc' : '') + '" data-f="' + (st.beat / bpb) + '" style="left:' + (st.beat / bpb * 100) + '%">' + (LARR[st.action] || '') + '</span>';
    }).join('') + '<i class="lv-head"></i>';
    var cur = S.steps[S.idx], nx = S.steps[S.idx + 1];
    box.innerHTML = cur ? '<div class="lv-cur"><b dir="ltr">' + esc(cur.chord) + '</b>' + GK.chordSvg(cur.chord) + '</div>' +
      (nx ? '<div class="lv-nx">הבא ›<b dir="ltr">' + esc(nx.chord) + '</b>' + GK.chordSvg(nx.chord) + '</div>' : '') : '';
  }
  function liveTick(D) {
    if (!S || S.demo !== D) { var h0 = S && S.root.querySelector('.lv-head'); if (h0) h0.style.display = 'none'; return; }
    var head = S.root.querySelector('.lv-head'), x = (D.ctx.currentTime - D.t0) / D.bar;
    if (head && x >= 0) {
      var f = x - Math.floor(x);
      head.style.display = 'block'; head.style.left = (f * 100) + '%';
      Array.prototype.forEach.call(S.root.querySelectorAll('.lv-a'), function (a) { a.classList.toggle('hit', parseFloat(a.getAttribute('data-f')) <= f); });
    }
    requestAnimationFrame(function () { liveTick(D); });
  }

  /** מעביר את "הצעד הנוכחי" לאקורד מספר i ומעדכן את כל הסימונים. carry = פריטות שכבר שייכות לצעד החדש; keepPrev = מעבר אוטומטי */
  function setStep(i, carry, keepPrev) {
    var n = S.steps.length, cur = S.steps[i] || null;
    S.idx = i; S.chordOk = false; S.confirmIdx = 0; S.stepOnsets = carry || [];
    S.steps.forEach(function (st, k) {
      var el = S.segEls[st.line][st.seg];
      el.classList.toggle('done', k < i);
      el.classList.toggle('act', k === i);
    });
    var curLine = cur ? cur.line : S.lines.length;
    for (var L = 0; L < S.lines.length; L++) {
      S.lines[L].classList.toggle('past', L < curLine);
      S.lines[L].classList.toggle('cur', cur !== null && L === curLine);
      S.lines[L].classList.toggle('nxl', cur !== null && L === curLine + 1);
    }
    S.step.textContent = Math.min(i + 1, n) + '/' + n;
    S.now.textContent = cur ? cur.chord : '—';
    S.nxt.textContent = S.steps[i + 1] ? S.steps[i + 1].chord : '—';
    if (S.song.id) GK.store.setSongPref(S.song.id, 'step', i);
    S.matcher.reset(keepPrev);
    if (cur) {
      setChord(cur.chord);
      setStrip(S.song.lines[cur.line].strum);
      setHint('נגן: <b>' + esc(cur.chord) + '</b>' + (S.steps[i + 1] ? ' <small class="nx">← ' + esc(S.steps[i + 1].chord) + '</small>' : ''));
      S.lyr.scrollTo({ top: Math.max(0, S.lines[cur.line].offsetTop - S.lyr.clientHeight * 0.3), behavior: 'smooth' });
    } else {
      setChord(null);
      setHint('כל הכבוד! סיימת את השיר 🎸', 'ok');
    }
    renderHits();
    liveDraw();
    setHeard(null, null);
  }

  function flash(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;                          // מאתחל את האנימציה
    el.classList.add(cls);
  }

  // ───── הקשבה ─────
  /** עובר לאקורד הבא אחרי שהאקורד אושר (ובמצב דפוס מלא — אחרי שהושלמו הפריטות) */
  function advance() {
    var st = S.steps[S.idx];
    flash(S.segEls[st.line][st.seg], 'just');
    if (S.cards[st.chord]) flash(S.cards[st.chord], 'flash');
    if (navigator.vibrate) navigator.vibrate(35);
    S.lastAdv = S.pendingT !== undefined ? S.pendingT : S.lastAdv;
    var carry = S.set.full ? [] : S.stepOnsets.filter(function (i) { return i > S.confirmIdx; });   // פריטות שכבר שייכות לאקורד הבא
    if (S.idx + 1 >= S.steps.length) { if (S.song.id) GK.store.setSongPref(S.song.id, 'done', Date.now()); setStep(S.steps.length); stopListen(); GK.toast('סיימת את השיר 🎸'); }
    else setStep(S.idx + 1, carry, true);
  }

  /** בודק אם אפשר להתקדם: האקורד אושר, ובמצב דפוס מלא גם הושלמו כל הפריטות */
  function maybeAdvance() {
    if (!S.chordOk) return;
    var need = S.pos.length;
    // אותו אקורד פעמיים ברצף (סוף שורה + תחילת הבאה): אי אפשר להבדיל "המשכתי" מ"עברתי", אז דורשים פריטות כמו בדפוס
    var dup = S.idx > 0 && S.steps[S.idx - 1] && S.steps[S.idx - 1].chord === S.steps[S.idx].chord;
    if (dup && need && S.stepOnsets.length < need) {
      setHint('<b>' + esc(S.steps[S.idx].chord) + '</b> שוב — המשך לפרוט (' + S.stepOnsets.length + '/' + need + ')', 'ok');
      return;
    }
    if (S.set.full && need && S.stepOnsets.length < need) {
      setHint('✓ <b>' + esc(S.steps[S.idx].chord) + '</b> — השלם את הדפוס (' + S.stepOnsets.length + '/' + need + ')', 'ok');
      return;
    }
    advance();
  }

  function onResult(r) {
    if (!S || !S.listening) return;
    setLevel(r.level);
    S.calls++;
    if (S.coach && S.coach.gated()) return;          // בזמן הסבר קולי / ספירה מקדימה לא מקשיבים (הרמקול יישמע במיקרופון)
    if (S.coach && S.coach.isActive() && GK.sound.ctx()) {
      var streamMs = (S.calls * 512 / S.sr) * 1000;
      r.onsets.forEach(function (o) {
        var age = Math.max(0, Math.min(400, streamMs - o.t));
        S.coach.feedOnset(GK.sound.now() - age / 1000 - 0.03);
      });
    }
    r.onsets.forEach(function (o) {                // כל פריטה נספרת מיד, לפני שהאקורד נותח
      S.stepOnsets.push(o.idx);
      S.total++;
      renderHits();
      maybeAdvance();
    });
    r.analyses.forEach(function (a) {
      var st = S.steps[S.idx];
      if (!st || !S.listening) return;
      if (S.lastAdv !== undefined && a.t - S.lastAdv < 350) return;          // זנב הצליל של האקורד הקודם — לא פריטה חדשה
      var j = S.matcher.judge(a, st.chord, S.song.chords, S.steps[S.idx - 1] ? S.steps[S.idx - 1].chord : null);
      if (j.status === 'prev') {                   // פריטה נוספת של האקורד הקודם: לא שייכת לצעד הזה, לא נספרת בו
        S.stepOnsets = S.stepOnsets.filter(function (i) { return i !== a.idx; });
        renderHits();
        setHeard(j.heard, j.heard, j.score);
        return;
      }
      setHeard(j.heard, st.chord, j.score);
      if (j.status === 'confirm') { S.chordOk = true; S.confirmIdx = a.idx; S.pendingT = a.t; maybeAdvance(); }
      else if (j.status === 'maybe') setHint('כמעט… עוד פריטה של <b>' + esc(st.chord) + '</b>');
      else if (j.status === 'wrong') setHint('שמעתי <b>' + esc(j.heard) + '</b> — צריך <b>' + esc(st.chord) + '</b>', 'warn');
    });
  }

  function setListenUi(on) {
    S.playBtn.textContent = on ? '⏹ עצור' : '🎤 התחל';
    S.playBtn.classList.toggle('on', on);
    renderHits();
  }

  /** מזהה סרטון יוטיוב מקישור (watch, youtu.be, shorts, embed) */
  function ytId(u) {
    var m = String(u || '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
    return m ? m[1] : null;
  }
  GK.ytId = ytId;
  function videoUrl() { return (GK.store.songPrefs(S.song.id).video) || S.song.video || ''; }
  var PIPED = ['https://api.piped.private.coffee', 'https://pipedapi.kavin.rocks'];
  /** חיפוש אוטומטי ביוטיוב דרך ממשק חיפוש ציבורי (Piped, פתוח לקריאה מדפדפן). מחזיר Promise<[{id,title}]>; ריק אם אין תוצאה/שירות */
  function findVideos(q) {
    var i = 0;
    function next() {
      if (i >= PIPED.length) return Promise.resolve([]);
      var base = PIPED[i++], ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 9000);
      return fetch(base + '/search?q=' + encodeURIComponent(q) + '&filter=videos', { signal: ctl.signal }).then(function (r) { clearTimeout(t); return r.ok ? r.json() : null; }, function () { clearTimeout(t); return null; }).then(function (d) {
        var items = d && d.items ? d.items.map(function (x) { var m = /v=([\w-]{11})/.exec(x.url || ''); return m ? { id: m[1], title: x.title || '' } : null; }).filter(Boolean) : [];
        return items.length ? items.slice(0, 6) : next();
      });
    }
    return next();
  }
  GK.findVideos = findVideos;
  function videoQuery() { var a = S.song.builtin ? '' : (S.song.artist || ''); return (S.song.title + ' ' + a).trim(); }
  function showEmbed(box, id, results, k) {
    box.hidden = false;
    box.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + id + '?playsinline=1" title="השיר המקורי" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>' +
      '<div class="pv-act"><span>המיקרופון כבוי בזמן ההאזנה.</span>' + (results && results.length > 1 ? '<button class="btn" id="pv-next">לא זה? הבא</button>' : '') + '<button class="btn" id="pv-redo">🔄 חפש אחר</button><button class="btn" id="pv-close">סגור</button></div>';
    box.querySelector('#pv-redo').addEventListener('click', function () { S.skipVid = id; GK.store.setSongPref(S.song.id, 'video', ''); S.song.video = ''; box.hidden = true; box.innerHTML = ''; toggleVideo(); });
    box.querySelector('#pv-close').addEventListener('click', function () { box.hidden = true; box.innerHTML = ''; });
    var nx = box.querySelector('#pv-next');
    if (nx) nx.addEventListener('click', function () { var n = (k + 1) % results.length; GK.store.setSongPref(S.song.id, 'video', 'https://youtu.be/' + results[n].id); showEmbed(box, results[n].id, results, n); });
  }
  function manualBox(box, why) {
    var q = encodeURIComponent(videoQuery());
    box.hidden = false;
    box.innerHTML = '<div class="pv-none">' + why + '</div><a class="btn" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/results?search_query=' + q + '">🔍 חפש ביוטיוב</a>' +
      '<input class="search" id="pv-in" placeholder="הדבק כאן קישור מיוטיוב" dir="ltr"><button class="btn gold" id="pv-save">שמור</button>';
    box.querySelector('#pv-save').addEventListener('click', function () {
      var v = box.querySelector('#pv-in').value.trim();
      if (!ytId(v)) { GK.toast('זה לא נראה כמו קישור ליוטיוב'); return; }
      GK.store.setSongPref(S.song.id, 'video', v); showEmbed(box, ytId(v), null, 0);
    });
  }
  function toggleVideo() {
    var box = S.root.querySelector('#p-video');
    if (!box.hidden) { box.hidden = true; box.innerHTML = ''; return; }
    if (S.listening) stopListen();
    if (S.coach) S.coach.stop();
    var id = ytId(videoUrl());
    if (id) { showEmbed(box, id, null, 0); return; }
    box.hidden = false; box.innerHTML = '<div class="pv-none">🔎 מחפש את השיר ביוטיוב…</div>';
    var sid = S.song.id;
    findVideos(videoQuery()).then(function (res) {
      if (!S || S.song.id !== sid || box.hidden) return;
      if (!res.length) { manualBox(box, 'לא הצלחתי למצוא אוטומטית (השירות לא זמין כרגע).'); return; }
      var k = 0; if (S.skipVid) { for (var z = 0; z < res.length; z++) if (res[z].id === S.skipVid) k = (z + 1) % res.length; S.skipVid = null; }
      GK.store.setSongPref(sid, 'video', 'https://youtu.be/' + res[k].id);
      showEmbed(box, res[k].id, res, k);
    });
  }

  function startListen() {
    if (S.idx >= S.steps.length) setStep(0);
    var vb = S.root.querySelector('#p-video'); if (vb && !vb.hidden) { vb.hidden = true; vb.innerHTML = ''; }
    S.playBtn.disabled = true;
    GK.sound.ensure();
    GK.listen.start(onResult, GK.SENS[S.set.sens].k).then(function (sr) {
      if (!S) { GK.listen.stop(); return; }
      S.sr = sr || 16000; S.calls = 0;
      S.listening = true;
      S.playBtn.disabled = false;
      S.matcher.reset();
      setListenUi(true);
    }).catch(function () {
      if (!S) return;
      S.playBtn.disabled = false;
      GK.toast('אין גישה למיקרופון — אשר הרשאה בדפדפן');
    });
  }

  function stopListen() {
    GK.listen.stop();
    if (!S) return;
    S.listening = false;
    setListenUi(false);
    setHeard(null, null);
    S.lvl.style.width = '0';
  }

  /**
   * הדגמה: איך השיר אמור להישמע. גיטרה מסונתזת מנגנת את האקורדים לפי הסדר, תיבה לכל אקורד,
   * בפריטה ובקצב שבמאמן — והשורה הנוכחית מסומנת כמו בקריוקי. מתחיל מהאקורד הנוכחי.
   */
  function startDemo() {
    if (!S || S.demo) return;
    if (S.listening) stopListen();
    if (S.coach) S.coach.stop();
    if (S.audio) S.audio.pause();
    var ctx = GK.sound.ensure(); if (!ctx) { GK.toast('הדפדפן לא תומך באודיו'); return; }
    var pat = S.coach.getPattern(), m = GK.pat.meterOf(pat), bpm = S.coach.getBpm();
    var beat = 60 / (bpm * (m.pulse || 1)), bar = beat * pat.beatsPerBar;
    var start = S.idx >= S.steps.length ? 0 : S.idx, t0 = ctx.currentTime + 0.25, next = start;
    var D = S.demo = { timers: [], ctx: ctx, t0: t0, bar: bar };
    function pump() {
      if (S.demo !== D) return;
      while (next < S.steps.length && t0 + (next - start) * bar < ctx.currentTime + 1.2) {
        var at = t0 + (next - start) * bar, ch = S.steps[next].chord, i = next;
        pat.steps.forEach(function (st) { GK.sound.guitar(at + st.beat * beat, ch, st.action, st.accent); });
        D.timers.push(setTimeout(function () { if (S && S.demo === D) setStep(i); }, Math.max(0, (at - ctx.currentTime) * 1000)));
        next++;
      }
      if (next >= S.steps.length) { D.timers.push(setTimeout(function () { if (S && S.demo === D) stopDemo(); }, Math.max(0, (t0 + (next - start) * bar - ctx.currentTime) * 1000 + 600))); return; }
      D.pump = setTimeout(pump, 300);
    }
    pump();
    liveDraw(); requestAnimationFrame(function () { liveTick(D); });
    S.root.querySelector('#p-demo').textContent = '⏹';
    GK.toast('🔊 הדגמה: ' + bpm + ' BPM, תיבה לכל אקורד. לחץ ⏹ לעצירה');
  }
  function stopDemo() {
    if (!S || !S.demo) return;
    clearTimeout(S.demo.pump); S.demo.timers.forEach(clearTimeout); S.demo = null;
    GK.sound.hush();
    var b = S.root.querySelector('#p-demo'); if (b) b.textContent = '🔊';
  }

  function jumpToLine(i) {
    for (var k = 0; k < S.steps.length; k++) if (S.steps[k].line >= i) { setStep(k); return; }
  }

  function close() {
    if (!S) return;
    stopDemo();
    if (GK.ui.rhythm) GK.ui.rhythm.close();
    if (GK.ui.riff) GK.ui.riff.stop();
    if (S.audio) S.audio.pause();
    GK.chroma.setCapo(0);
    GK.listen.stop();
    if (S.coach) S.coach.destroy();
    document.removeEventListener('visibilitychange', S.onHide);
    S.root.innerHTML = '';
    S = null;
  }

  function open(song, noTranspose) {
    close();
    var origSong = song, tp0 = noTranspose ? 0 : (GK.store.songPrefs(song.id).transpose || 0);
    if (tp0) { song = GK.parseSong(GK.transposeText(song.text, tp0), { id: song.id, builtin: song.builtin }); song.orig = origSong; }
    var root = document.getElementById('v-player');
    var set = GK.store.settings();
    var steps = GK.buildSteps(song);
    var prefs0 = GK.store.songPrefs(song.id);
    var capoNow = prefs0.capo !== undefined ? prefs0.capo : (song.capo || 0);
    GK.chroma.setCapo(capoNow);
    var first = song.lines[0] ? song.lines[0].strum : ['-'];
    var meta = (song.timeKnown || song.builtin ? '<bdi>' + song.time + '</bdi>' : 'משקל לא ידוע') + (song.capo ? ' · קאפו ' + song.capo : '') + (song.artist ? ' · ' + esc(song.artist) : '');

    root.innerHTML =
      '<header class="p-top"><a class="btn icon" href="#/" aria-label="חזרה">→</a>' +
      '<div class="p-title"><h1>' + esc(song.title) + '</h1><small>' + meta + '</small></div>' +
      '<button class="btn icon" id="p-fav" aria-label="מועדפים">☆</button><button class="btn icon" id="p-vid" aria-label="השיר המקורי ביוטיוב">🎬</button></header>' +
      '<div class="chordbar" id="p-chords">' + song.chords.map(function (c) {
        return '<div class="cc" data-c="' + esc(c) + '">' + GK.chordSvg(c) + '<span>' + esc(c) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="p-known" id="p-known"></div>' +
      '<details class="p-coach" id="p-riffbox"><summary><span>🎼 ריף בטאבים ▾</span></summary><div id="p-riff"></div></details>' +
      '<div class="p-live" id="p-live"><div class="lv-strip" id="lv-strip"></div><div class="lv-chord" id="lv-chord"></div><div class="lv-leg"><span><i class="d">↓</i> מטה</span><span><i class="d">↑</i> מעלה</span><span><i class="m">✕</i> חסימה</span></div></div>' +
      '<div class="p-info" id="p-info" hidden></div>' +
      '<button class="p-ry" id="p-ry">🥁 למד את הקצב של השיר</button>' +
      '<div class="nownext" hidden><b id="p-now">—</b><b id="p-next">—</b></div>' +
      '<details class="p-coach" id="p-coachbox"><summary><span>🥁 מאמן פריטה ▾</span><span class="co-mini" id="p-mini" dir="ltr"></span></summary><div id="p-coach"></div></details>' +
      '<div class="status"><span class="step" id="p-step">0/' + steps.length + '</span><span class="hint" id="p-hint"></span><span class="heard" id="p-heard">🎤 —</span></div>' +
      '<div class="p-tools" id="p-tools" hidden>' +
      '<button class="btn" id="p-orig" hidden>🎧 קטע מהשיר המקורי</button>' +
      '<button class="btn" id="p-hear" aria-label="שמע איך הפריטה נשמעת">🔊 שמע פריטה</button><button class="btn" id="p-edit" aria-label="' + (song.builtin ? 'עותק לעריכה' : 'עריכה') + '">✎ עריכת השיר</button>' +
      '<button class="btn tog" id="p-full" aria-label="מצב דפוס"></button><button class="btn tog" id="p-sens" aria-label="רגישות המיקרופון"></button><button class="btn tog" id="p-font" aria-label="גודל גופן">Aa</button>' +
      '<span class="pill" dir="ltr"><button id="p-tr-dn" aria-label="הורד חצי טון">−</button><span id="p-tr">טרנספוז ' + (tp0 > 0 ? '+' : '') + tp0 + '</span><button id="p-tr-up" aria-label="העלה חצי טון">＋</button></span>' +
      '<button class="btn tog" id="p-view" aria-label="מצב תצוגה"></button><button class="btn" id="p-tap" aria-label="הקש את הקצב של השיר">👆 הקש קצב</button>' +
      '<span class="pill" dir="ltr"><button id="p-capo-dn" aria-label="קאפו פחות">−</button><span id="p-capo">קאפו ' + capoNow + '</span><button id="p-capo-up" aria-label="קאפו יותר">＋</button></span>' +
      '<span class="cnt" id="p-cnt">פריטות: 0</span><i class="lvl" title="עוצמת המיקרופון"><b id="p-lvl"></b></i></div>' +
      '<div class="p-video" id="p-video" hidden></div>' +
      '<div class="lwrap"><div class="lyrics" id="p-lyrics">' + lyricsHtml(song) + '</div></div>' +
      '<footer class="dock"><button class="play" id="p-play">🎤 התחל</button>' +
      '<button class="btn" id="p-demo" aria-label="הדגמה: איך השיר אמור להישמע">🔊</button>' +
      '<button class="btn" id="p-restart" aria-label="התחל מההתחלה">↺</button><button class="btn" id="p-back" aria-label="אקורד קודם">⏮</button>' +
      '<button class="btn" id="p-skip" aria-label="דלג על האקורד">⏭</button>' +
      '<button class="btn tog" id="p-more" aria-label="עוד כלים">⋯</button></footer>';
    root.style.setProperty('--fs', set.fontPx + 'px');

    var q = function (sel) { return root.querySelector(sel); };
    (function knownBar() {
      var box = q('#p-known'), bs = {};
      song.chords.forEach(function (c) { bs[c.replace(/\/.*$/, '')] = 1; });
      var names = Object.keys(bs);
      function draw() {
        var kn = GK.store.known(), miss = names.filter(function (c) { return !kn[c]; });
        box.innerHTML = miss.length
          ? '<span>למדת ' + (names.length - miss.length) + ' מתוך ' + names.length + ' אקורדים. לחץ על אקורד שכבר למדת:</span> ' + miss.map(function (c) { return '<button class="chip" data-k="' + esc(c) + '">' + esc(c) + '</button>'; }).join('')
          : '<span class="ok">🎯 למדת את כל האקורדים של השיר</span>';
      }
      box.addEventListener('click', function (e) {
        var k = e.target.getAttribute && e.target.getAttribute('data-k');
        if (k) { GK.store.setKnown(k, true); draw(); }
      });
      draw();
    })();
    S = {
      song: song, root: root, set: set, steps: steps, idx: 0, listening: false, chordOk: false, confirmIdx: 0, stepOnsets: [], total: 0, pos: [],
      lyr: q('#p-lyrics'), bar: q('#p-chords'), playBtn: q('#p-play'), hint: q('#p-hint'), heard: q('#p-heard'), step: q('#p-step'),
      cnt: q('#p-cnt'), lvl: q('#p-lvl'), now: q('#p-now'), nxt: q('#p-next'), calls: 0, sr: 16000,
      slots: root.querySelectorAll('#p-slots .slot'), cards: {}, lines: [], segEls: [],
      patKey: first.join(''), curChord: null, matcher: GK.createMatcher(GK.SENS[set.sens] || GK.SENS[1])
    };
    S.pos = GK.strumPositions(first);
    var prefs = GK.store.songPrefs(song.id);
    var verified = (song.strumVerified && song.strumDeclared) ? GK.pat.fromLegacy(first, song.time, 'verified', 'src-' + song.id, 'פריטת המקור') : null;
    // שירים שיובאו לפני שהפריטה מהאתר נשמרה כפריטה אמיתית: לוקחים אותה מההערה "פריטה לפי המקור: ↓ ↓ ↑…"
    var srcNote = !verified && /פריטה לפי המקור:\s*([↓↑X ]+)/.exec(song.note || '');
    if (srcNote && GK.strumToGrid) {
      var grid = GK.strumToGrid(srcNote[1].replace(/\s/g, '').split('').map(function (c) { return c === '↓' ? 'D' : c === '↑' ? 'U' : 'X'; }));
      if (grid) verified = GK.pat.fromLegacy(grid.split(' '), '4/4', 'verified', 'src-' + song.id, 'פריטת המקור');
    }
    function makeCoach(c) {
      if (S.coach) S.coach.destroy();
      S.coach = GK.ui.createCoach(q('#p-coach'), {
        mini: q('#p-mini'),
        mode: 'song', meter: c.meter, timeKnown: c.timeKnown, verified: c.verified, bpm: c.bpm,
        patternId: c.patternId,
        onPattern: function (p) { GK.store.setSongPref(song.id, 'patternId', p.id); GK.store.setSongPref(song.id, 'patternManual', 1); setTimeout(liveDraw, 0); },
        onMeter: function (m) { GK.store.setSongPref(song.id, 'time', m); },
        onBpm: function (b) { GK.store.setSongPref(song.id, 'bpm', b); },
        onPhase: function (ph) { if (ph === 'idle') setHint(S.steps[S.idx] ? 'נגן: <b>' + esc(S.steps[S.idx].chord) + '</b>' : ''); else if (ph === 'explain') setHint('מקשיבים להסבר…'); else if (ph === 'count') setHint('ספירה…'); }
      });
    }
    var known = song.timeKnown || !!verified;
    makeCoach({
      meter: song.timeKnown ? song.time : verified ? '4/4' : (prefs.time || '4/4'), timeKnown: known, verified: verified,
      patternId: prefs.patternId, bpm: prefs.bpm || (song.builtin || song.bpmKnown ? song.bpm : 0)
    });
    // קצב, משקל ופריטה מהשיר המקורי (ניתוח קטע של 30 שניות) — לשירים שהמקור לא אמר מה הפריטה
    function showInfo(inf) {
      var box = q('#p-info'); if (!S || !box) return;
      var pat = S.coach.getPattern();
      box.hidden = false;
      if (!inf.found) { box.innerHTML = '🎵 לא מצאתי את השיר המקורי לניתוח קצב — בחרתי פריטה רגילה. <button class="lnk" id="p-info-re">נסה שוב</button>'; }
      else box.innerHTML = '🎵 <b>' + (S.coach.getBpm ? S.coach.getBpm() : inf.bpm) + ' BPM · <bdi>' + S.coach.getMeter() + '</bdi></b> · פריטה: <b dir="ltr">' + GK.pat.symbolText(pat) + '</b>' +
        '<small>' + (verified ? 'הפריטה מהאתר שממנו העתקת; הקצב' : esc(inf.why || '') + ' — זוהה') + ' מניתוח השיר המקורי</small>' +
        (inf.alt ? ' <button class="lnk" id="p-info-alt">מרגיש מהר/לאט מדי? ' + inf.alt + '</button>' : '');
      var re = q('#p-info-re'); if (re) re.onclick = function () { box.innerHTML = '🎵 מנתח…'; GK.songInfo.forSong(song, true).then(apply, function () { box.innerHTML = '🎵 אין חיבור לרשת'; }); };
      var al = q('#p-info-alt'); if (al) al.onclick = function () { var b = inf.alt; inf.alt = inf.bpm; inf.bpm = b; GK.songInfo.set(song.id, inf); GK.store.setSongPref(song.id, 'bpm', b); S.coach.setBpm(b); showInfo(inf); };
      var orig = q('#p-orig'); if (orig && inf.preview) orig.hidden = false;
    }
    function apply(inf) {
      if (!S || S.song !== song) return;
      S.info = inf;
      if (inf.found) {
        var p2 = GK.store.songPrefs(song.id), useDet = !verified && !song.timeKnown && !p2.patternManual;
        makeCoach({
          meter: song.timeKnown ? song.time : verified ? '4/4' : (useDet ? inf.meter : (p2.time || inf.meter)), timeKnown: true, verified: verified,
          patternId: useDet ? inf.patternId : p2.patternId, bpm: p2.bpm || inf.bpm
        });
      }
      showInfo(inf);
    }
    if (!song.builtin && GK.songInfo) {
      var cachedInf = GK.songInfo.cached(song.id);
      if (cachedInf) apply(cachedInf);
      else { q('#p-info').hidden = false; q('#p-info').textContent = '🎵 מאזין לשיר המקורי כדי לזהות קצב ופריטה…'; GK.songInfo.forSong(song).then(apply, function () { if (S) { q('#p-info').textContent = '🎵 לא הצלחתי לנתח עכשיו (אין רשת?)'; } }); }
    }
    Array.prototype.forEach.call(root.querySelectorAll('.cc'), function (c) { S.cards[c.getAttribute('data-c')] = c; });
    Array.prototype.forEach.call(S.lyr.querySelectorAll('.ln'), function (ln) {
      S.lines.push(ln);
      S.segEls.push(ln.querySelectorAll('.seg'));
    });
    S.onHide = function () { if (document.hidden && S) { if (S.listening) stopListen(); if (S.coach) S.coach.stop(); } };   // חוסך סוללה ופרטיות
    document.addEventListener('visibilitychange', S.onHide);

    var senLabel = function () { q('#p-sens').textContent = '🎚 ' + GK.SENS[S.set.sens].name; };
    var fullLabel = function () { q('#p-full').textContent = S.set.full ? '🥁 דפוס מלא' : '🥁 חופשי'; q('#p-full').classList.toggle('on', !!S.set.full); };
    senLabel(); fullLabel();

    // אירועים
    S.lyr.addEventListener('click', function (e) {
      var ln = e.target.closest ? e.target.closest('.ln') : null;
      if (ln) jumpToLine(parseInt(ln.getAttribute('data-i'), 10));
    });
    S.playBtn.addEventListener('click', function () { stopDemo(); if (S.listening) stopListen(); else startListen(); });
    function setCapo(n) {
      n = Math.max(0, Math.min(11, n)); capoNow = n; GK.chroma.setCapo(n);
      GK.store.setSongPref(song.id, 'capo', n); q('#p-capo').textContent = 'קאפו ' + n;
      if (S.matcher) S.matcher.reset(false);
      GK.toast(n ? 'קאפו ' + n + ': המיקרופון מצפה לצליל גבוה ב-' + n + ' חצאי טון מצורת האקורד' : 'בלי קאפו');
    }
    q("#p-capo-dn").addEventListener('click', function () { setCapo(capoNow - 1); });
    q('#p-capo-up').addEventListener('click', function () { setCapo(capoNow + 1); });
    // טרנספוזיציה: משנה את שמות האקורדים בשיר (ולכן גם מה שהמיקרופון מצפה לשמוע); נשמר לכל שיר
    function setTranspose(n) {
      n = Math.max(-11, Math.min(11, n));
      GK.store.setSongPref(origSong.id, 'transpose', n);
      GK.toast(n ? 'טרנספוזיציה ' + (n > 0 ? '+' : '') + n + ' חצאי טון — האקורדים הוחלפו' : 'בלי טרנספוזיציה');
      open(origSong);
    }
    q('#p-tr-dn').addEventListener('click', function () { setTranspose(tp0 - 1); });
    q('#p-tr-up').addEventListener('click', function () { setTranspose(tp0 + 1); });
    q('#p-tr').addEventListener('click', function () { if (tp0) setTranspose(0); });
    // מצב תצוגה: מלא / אקורדים גדולים בלי מילים / מילים בלבד (לזמר)
    if (VIEWS_OK.indexOf(S.set.view) < 0) { S.set.view = 'full'; GK.store.setSetting('view', 'full'); }
    var VIEWS = VIEWS_OK, VLAB = { full: '👁 אקורדים ומילים', stage: '🎬 מצב במה', chords: '🎸 אקורדים בלבד', words: '🎤 מילים בלבד' };
    function viewApply() { var v = S.set.view || 'full'; S.lyr.classList.toggle('v-chords', v === 'chords'); S.lyr.classList.toggle('v-words', v === 'words'); S.lyr.classList.toggle('v-stage', v === 'stage'); S.root.classList.toggle('stage', v === 'stage'); q('#p-view').textContent = VLAB[v] || VLAB.full; }
    q('#p-view').addEventListener('click', function () { S.set.view = VIEWS[(VIEWS.indexOf(S.set.view || 'full') + 1) % VIEWS.length]; GK.store.setSetting('view', S.set.view); viewApply(); });
    viewApply();
    q('#p-more').addEventListener('click', function () { var t = q('#p-tools'); t.hidden = !t.hidden; q('#p-more').classList.toggle('on', !t.hidden); root.classList.toggle('more', !t.hidden); });
    // מועדפים: כוכב בכותרת השיר
    (function () {
      var b = q('#p-fav'); if (!b) return;
      var on = !!GK.store.songPrefs(song.id).fav;
      var draw = function () { b.textContent = on ? '★' : '☆'; b.classList.toggle('on', on); };
      b.addEventListener('click', function () { on = !on; GK.store.setSongPref(song.id, 'fav', on ? 1 : 0); draw(); GK.toast(on ? '⭐ נוסף למועדפים' : 'הוסר מהמועדפים'); });
      draw();
    })();
    // "למד את הקצב": מסך פשוט בלי מספרי BPM
    q('#p-ry').addEventListener('click', function () {
      stopDemo(); if (S.listening) stopListen(); if (S.coach) S.coach.stop();
      var pat = S.coach.getPattern();
      GK.ui.rhythm.open({ pick: GK.strumFor ? GK.strumFor(song) : null, title: song.title, query: (song.title || '') + ' ' + (song.artist || ''), getPattern: function () { return S.coach.getPattern(); }, getBpm: function () { return S.coach.getBpm(); },
        pulse: (GK.pat.meterOf(pat).pulse || 1),
        startStep: function () { return S.idx >= S.steps.length ? 0 : S.idx; }, stepCount: function () { return S.steps.length; },
        stepInfo: function (k) {
          var st = S.steps[k]; if (!st) return null;
          var mk = function (l) { return l ? l.segs.map(function (sg) { return { c: sg.c || '', t: sg.parts ? sg.parts.map(function (p) { return p.t; }).join('') : (sg.t || '') }; }) : null; };
          var nl = null; for (var j = st.line + 1; j < song.lines.length && !nl; j++) if (song.lines[j].segs && song.lines[j].segs.length) nl = song.lines[j];
          return { chord: st.chord, seg: st.seg, segs: mk(song.lines[st.line]), next: mk(nl), dir: GK.songDir(song) };
        },
        chord: function () { var c = S.steps[Math.min(S.idx, S.steps.length - 1)]; return c ? c.chord : 'Em'; } });
    });
    // הקשת קצב: מקישים יחד עם השיר (4 הקשות ומעלה) והמהירות נקבעת לפי ההקשות
    var taps = [];
    q('#p-tap').addEventListener('click', function () {
      var now = performance.now();
      if (taps.length && now - taps[taps.length - 1] > 2500) taps = [];
      taps.push(now);
      if (taps.length < 4) { q('#p-tap').textContent = '👆 עוד ' + (4 - taps.length); return; }
      var d = []; for (var i = 1; i < taps.length; i++) d.push(taps[i] - taps[i - 1]);
      d.sort(function (a, b) { return a - b; });
      var bpm = Math.max(40, Math.min(200, Math.round(60000 / d[d.length >> 1])));
      if (S.coach && S.coach.setBpm) S.coach.setBpm(bpm);
      GK.store.setSongPref(S.song.id, 'bpm', bpm);
      q('#p-tap').textContent = '👆 ' + bpm + ' BPM';
      if (taps.length > 8) taps = taps.slice(-8);
    });

    q('#p-restart').addEventListener('click', function () {
      if (S.coach) S.coach.stop();
      S.matcher.reset(false); S.lastAdv = -1e9;
      setStep(0); GK.toast('מההתחלה');
    });
    q('#p-back').addEventListener('click', function () { setStep(Math.max(0, Math.min(S.idx, S.steps.length) - 1)); });
    q('#p-skip').addEventListener('click', function () { if (S.idx < S.steps.length) setStep(S.idx + 1); });
    q('#p-sens').addEventListener('click', function () {
      S.set.sens = (S.set.sens + 1) % GK.SENS.length;
      GK.store.setSetting('sens', S.set.sens);
      S.matcher.setSens(GK.SENS[S.set.sens]);
      GK.listen.setK(GK.SENS[S.set.sens].k);
      senLabel();
      GK.toast('רגישות: ' + GK.SENS[S.set.sens].name);
    });
    q('#p-hear').addEventListener('click', function () {
      if (S.listening) { GK.toast('עצור את ההקשבה כדי לשמוע את הפריטה'); return; }
      var on = S.coach.demo();
      q('#p-hear').textContent = on ? '⏹ עצור' : '🔊 שמע פריטה';
    });
    q('#p-vid').addEventListener('click', function () { toggleVideo(); });
    q('#p-demo').addEventListener('click', function () { if (S.demo) stopDemo(); else startDemo(); });
    q('#p-orig').addEventListener('click', function () {
      if (!S.info || !S.info.preview) return;
      if (S.audio && !S.audio.paused) { S.audio.pause(); q('#p-orig').textContent = '🎧 קטע מהשיר המקורי'; return; }
      stopDemo();
      S.audio = S.audio || new Audio(S.info.preview);
      S.audio.onended = function () { q('#p-orig').textContent = '🎧 קטע מהשיר המקורי'; };
      S.audio.play().then(function () { q('#p-orig').textContent = '⏹ עצור את המקור'; }, function () { GK.toast('לא הצלחתי לנגן את הקטע'); });
    });
    q('#p-full').addEventListener('click', function () {
      S.set.full = !S.set.full;
      GK.store.setSetting('full', S.set.full);
      fullLabel(); renderHits();
      GK.toast(S.set.full ? 'דפוס מלא: עוברים לאקורד הבא רק אחרי שמסיימים את כל הפריטות' : 'חופשי: עוברים ברגע שהאקורד נכון');
    });
    var SIZES = [18, 22, 26, 30, 34, 40];            // לחיצה על Aa עוברת לגודל הבא וחוזרת להתחלה
    q('#p-font').addEventListener('click', function () {
      var next = SIZES.filter(function (x) { return x > S.set.fontPx; })[0] || SIZES[0];
      S.set.fontPx = next;
      GK.store.setSetting('fontPx', next);
      root.style.setProperty('--fs', next + 'px');
    });
    q('#p-edit').addEventListener('click', function () {
      if (song.builtin) {
        var id = GK.store.newId();
        GK.store.saveUser(id, song.text);
        GK.toast('נוצר עותק שלך לעריכה');
        location.hash = '#/edit/' + id;
      } else location.hash = '#/edit/' + encodeURIComponent(song.id);
    });

    if (GK.ui.riff) GK.ui.riff.mount(q('#p-riff'), song, function () { return S && S.coach ? S.coach.getBpm() : 80; });
    if (steps.length) setStep(Math.min(prefs.step || 0, steps.length - 1));
    else setHint('אין אקורדים בשיר הזה', 'warn');
  }

  GK.ui.player = { open: open, close: close, isPlaying: function () { return !!(S && (S.listening || (S.coach && S.coach.isActive()))); } };
})();
