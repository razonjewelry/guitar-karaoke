/*
 * "למד את הקצב": מסך פשוט שמסביר את הפריטה של השיר בלי מספרי BPM.
 * הרעיון: היד זזה כל הזמן למטה-למעלה כמו מטוטלת (למטה על המספר, למעלה על ה"ו"). פורטים רק במקומות הצבעוניים;
 * במקומות האפורים היד ממשיכה לזוז באוויר. שלושה שלבים: רק יד וספירה → עם צליל הפריטה → עם השיר.
 * המהירות נבחרת במילים (לאט מאוד / לאט / כמעט / מהירות השיר).
 */
(function () {
  var GK = (window.GK = window.GK || {});
  GK.ui = GK.ui || {};
  var esc = GK.esc, NUM = ['אחת', 'שתיים', 'שלוש', 'ארבע', 'חמש', 'שש', 'שבע', 'שמונה'];
  var SPEEDS = [{ f: 0.4, t: '🐢 לאט מאוד' }, { f: 0.6, t: '🚶 לאט' }, { f: 0.8, t: '🏃 כמעט' }, { f: 1, t: '🎵 מהירות השיר' }];
  var R = null;

  /** דפוס פריטה -> משבצות של היד: [{label, dir:'down'|'up', action:'down'|'up'|'muted'|null, accent}] */
  function slotsOf(pat) {
    var bpb = pat.beatsPerBar || 4, frac = pat.steps.some(function (s) { return Math.abs(s.beat - Math.round(s.beat)) > 0.01; });
    var grid = frac || bpb <= 4 ? 0.5 : 1, n = Math.round(bpb / grid), out = [];
    for (var i = 0; i < n; i++) {
      var b = i * grid, st = null;
      pat.steps.forEach(function (s) { if (Math.abs(s.beat - b) < 0.01 && s.action !== 'rest') st = s; });
      var onBeat = grid === 1 || i % 2 === 0;
      out.push({ label: grid === 1 ? String(i + 1) : (onBeat ? String(i / 2 + 1) : 'וְ'), num: grid === 1 ? i : (onBeat ? i / 2 : -1), dir: st && (st.action === 'down' || st.action === 'up') ? st.action : (i % 2 === 0 ? 'down' : 'up'), action: st ? st.action : null, accent: !!(st && st.accent), beat: b });
    }
    return { slots: out, grid: grid };
  }
  GK.rhythmSlots = slotsOf;

  function stop() {
    if (!R) return;
    clearInterval(R.timer); cancelAnimationFrame(R.raf); R.playing = false;
    if (GK.sound.hush) GK.sound.hush();
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {}
    var b = R.el.querySelector('#ry-play'); if (b) b.textContent = '▶ התחל';
  }
  function close() { if (!R) return; stop(); R.el.remove(); R = null; }

  function say(word) {
    try {
      if (!window.speechSynthesis) return;
      var u = new SpeechSynthesisUtterance(word); u.lang = 'he-IL'; u.rate = 1.15; u.volume = 1;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function open(o) {
    close();
    var pat = o.getPattern(), sl = slotsOf(pat), slots = sl.slots;
    var el = document.createElement('div');
    el.className = 'ry';
    el.innerHTML =
      '<div class="ry-top"><b>🥁 הקצב של ' + esc(o.title || 'השיר') + '</b><button class="btn icon" id="ry-x" aria-label="סגור">✕</button></div>' +
      '<div class="ry-exp" id="ry-exp"></div>' +
      '<div class="ry-src ' + (pat.source === 'verified' ? 'ok' : '') + '">' + (pat.source === 'verified' ? '✓ פריטה מהמקור של השיר' : pat.source === 'manual' ? 'פריטה שבחרת בעצמך' : '⚠ פריטה מומלצת שמתאימה למשקל. לא נבדקה מול ההקלטה המקורית.') +
        (pat.source === 'verified' ? '' : ' <a target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/results?search_query=' + encodeURIComponent((o.query || o.title || '') + ' שיעור גיטרה פריטה') + '">🎬 שיעור פריטה לשיר ביוטיוב</a>') + '</div>' +
      '<div class="lyrics ry-lyr" id="ry-lyr" hidden></div>' +
      '<div class="ry-hand"><span class="ry-arrow" id="ry-arrow">↓</span><span class="ry-word" id="ry-word">מוכן?</span></div>' +
      '<div class="ry-row" id="ry-row">' + slots.map(function (s, i) {
        return '<div class="ry-s ' + (s.action ? (s.action === 'muted' ? 'mut' : 'hit') : 'air') + '" data-i="' + i + '"><span class="ry-l">' + s.label + '</span><span class="ry-d">' + (s.action === 'muted' ? '✕' : s.dir === 'down' ? '↓' : '↑') + '</span></div>';
      }).join('') + '</div>' +
      '<div class="ry-leg"><span><i class="h">↓</i> פורטים</span><span><i class="a">↓</i> היד זזה באוויר, בלי לגעת במיתרים</span></div>' +
      '<div class="ry-h">שלב</div><div class="ry-btns" id="ry-steps"><button class="btn tog" data-st="1">1 · רק היד וספירה</button><button class="btn tog" data-st="2">2 · עם צליל הפריטה</button><button class="btn tog" data-st="3">3 · עם המילים והאקורדים</button></div>' +
      '<div class="ry-h">מהירות</div><div class="ry-btns" id="ry-speeds">' + SPEEDS.map(function (s, i) { return '<button class="btn tog" data-sp="' + i + '">' + s.t + '</button>'; }).join('') + '</div>' +
      '<div class="ry-act"><button class="play" id="ry-play">▶ התחל</button></div>' +
      '<div class="ry-tip">כשזה מרגיש קל: עלה מהירות. כשהגעת ל"מהירות השיר", סגור ולחץ 🔊 כדי לנגן עם האקורדים.</div>';
    document.body.appendChild(el);
    R = { el: el, step: 1, sp: 0, playing: false };
    var q = function (s) { return el.querySelector(s); };
    var EXP = {
      1: 'היד זזה כל הזמן <b>למטה-למעלה</b>, כמו מטוטלת: למטה על המספר, למעלה על ה"ו". עוד לא נוגעים במיתרים. רק סופרים בקול וזזים עם הספירה.',
      2: 'אותה תנועה בדיוק, אבל עכשיו <b>פורטים רק במשבצות הכחולות</b>. במשבצות האפורות היד ממשיכה לזוז באוויר.',
      3: 'עכשיו עם השיר: <b>כל סיבוב של הספירה הוא אקורד אחד</b>. האקורד המסומן הוא זה שמנגנים עכשיו, והמילים שמתחתיו הן מה ששרים.'
    };
    function mark() {
      Array.prototype.forEach.call(el.querySelectorAll('[data-st]'), function (b) { b.classList.toggle('on', +b.getAttribute('data-st') === R.step); });
      Array.prototype.forEach.call(el.querySelectorAll('[data-sp]'), function (b) { b.classList.toggle('on', +b.getAttribute('data-sp') === R.sp); });
      q('#ry-exp').innerHTML = EXP[R.step];
      q('#ry-row').classList.toggle('s1', R.step === 1);
      q('#ry-lyr').hidden = R.step !== 3;
      if (R.step === 3) lyr(R.k || 0);
    }
    // שלב 3: השורה הנוכחית של השיר עם האקורדים מעל המילים; האקורד שמנגנים עכשיו מסומן
    function lyr(k) {
      var inf = o.stepInfo ? o.stepInfo(k) : null, box = q('#ry-lyr');
      if (!inf) { box.innerHTML = ''; return; }
      var line = function (segs, act) {
        return segs.map(function (s, i) { return '<span class="seg' + (i === act ? ' act' : '') + '"><span class="ch">' + (s.c ? esc(s.c) : '&nbsp;') + '</span><span class="tx">' + (esc(s.t) || '&nbsp;') + '</span></span>'; }).join('');
      };
      box.innerHTML = '<div class="ln cur" dir="' + inf.dir + '">' + line(inf.segs, inf.seg) + '</div>' + (inf.next ? '<div class="ln nx" dir="' + inf.dir + '">' + line(inf.next, -1) + '</div>' : '');
    }
    function start() {
      var ctx = GK.sound.ensure(); if (!ctx) { GK.toast('הדפדפן לא תומך באודיו'); return; }
      var bpm = (o.getBpm() || 80) * SPEEDS[R.sp].f, slotDur = 60 / (bpm * (o.pulse || 1)) * sl.grid;
      var k0 = o.startStep ? o.startStep() : 0, nSteps = o.stepCount ? o.stepCount() : 1;
      var chordAt = function (bar) { var inf = R.step === 3 && o.stepInfo ? o.stepInfo((k0 + bar) % nSteps) : null; return inf ? inf.chord : (o.chord() || 'Em'); };
      var t0 = ctx.currentTime + 0.4, next = 0, speak = slotDur * (sl.grid === 1 ? 1 : 2) >= 0.55;
      R.playing = true; q('#ry-play').textContent = '⏹ עצור';
      function pump() {
        while (t0 + next * slotDur < ctx.currentTime + 0.35) {
          var s = slots[next % slots.length], at = t0 + next * slotDur;
          if (s.num >= 0) {
            GK.sound.click(at, 'beat', s.num === 0);
            if (speak) (function (w, d) { setTimeout(function () { if (R && R.playing) say(w); }, Math.max(0, d)); })(NUM[s.num] || '', (at - ctx.currentTime) * 1000 - 120);
          }
          if (R.step >= 2 && s.action) GK.sound.guitar(at, chordAt(Math.floor(next / slots.length)), s.action, s.accent);
          next++;
        }
      }
      pump(); R.timer = setInterval(pump, 100);
      var last = -1;
      (function tick() {
        if (!R || !R.playing) return;
        var k = Math.floor((ctx.currentTime - t0) / slotDur);
        if (k >= 0 && k !== last) {
          last = k;
          var i = k % slots.length, s = slots[i];
          Array.prototype.forEach.call(el.querySelectorAll('.ry-s'), function (x, j) { x.classList.toggle('on', j === i); });
          if (R.step === 3 && i === 0) { R.k = (k0 + Math.floor(k / slots.length)) % nSteps; lyr(R.k); }
          var a = q('#ry-arrow'), w = q('#ry-word'), hit = R.step >= 2 && !!s.action;
          a.textContent = s.dir === 'down' ? '↓' : '↑';
          a.className = 'ry-arrow ' + (R.step === 1 ? 'air' : hit ? 'hit' : 'air');
          w.textContent = s.label + ' · ' + (s.dir === 'down' ? 'למטה' : 'למעלה') + (R.step >= 2 ? (hit ? ' · פרוט!' : ' · באוויר') : '');
        }
        R.raf = requestAnimationFrame(tick);
      })();
    }
    q('#ry-x').addEventListener('click', close);
    q('#ry-play').addEventListener('click', function () { if (R.playing) stop(); else start(); });
    q('#ry-steps').addEventListener('click', function (e) { var v = e.target.getAttribute('data-st'); if (!v) return; var was = R.playing; stop(); R.step = +v; mark(); if (was) start(); });
    q('#ry-speeds').addEventListener('click', function (e) { var v = e.target.getAttribute('data-sp'); if (v === null) return; var was = R.playing; stop(); R.sp = +v; mark(); if (was) start(); });
    mark();
  }

  GK.ui.rhythm = { open: open, close: close };
})();
