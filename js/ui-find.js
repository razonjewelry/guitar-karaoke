/*
 * "חיפוש והוספת שירים". ייבוא אוטומטי מ-Tab4U לא פעיל: האתר לא חושף API ולא מאפשר CORS לקריאה מדפדפן,
 * ואנחנו לא עוקפים הגנות. במקום זה: פותחים את החיפוש של Tab4U בלשונית חדשה, מעתיקים את העמוד עם האקורדים (או משתפים אליו),
 * מדביקים כאן, בודקים תצוגה מקדימה ושומרים. כל מה שנשמר נשאר בטלפון.
 */
(function () {
  var GK = (window.GK = window.GK || {});
  GK.ui = GK.ui || {};
  var esc = GK.esc, lastShare = null;

  GK.ui.find = {
    /** נקרא מ-app.js כשהאפליקציה נפתחת דרך "שתף" מדפדפן */
    setShare: function (p) { lastShare = p; },
    close: function () {},
    open: function () {
      var root = document.getElementById('v-find'), share = lastShare; lastShare = null;
      root.innerHTML =
        '<header class="p-top"><a class="btn icon" href="#/" aria-label="חזרה">→</a>' +
        '<div class="p-title"><h1>🎸 חיפוש והוספת שירים</h1><small>מחפשים, לוחצים על שיר, והוא נכנס</small></div></header>' +
        '<div class="e-body">' +
        '<label class="f-easy"><input type="checkbox" id="f-easy"' + (GK.store.settings().easyImport ? ' checked' : '') + '> <b>אקורדים בגרסה קלה</b> <small>(אקורדים בסיסיים, ואם צריך קאפו שהופך ברה לאקורדים פתוחים. הצלילים נשארים כמו בשיר)</small></label>' +
        '<div class="f-step"><b>🇮🇱 חיפוש שיר בעברית</b><div class="f-search"><input class="search" id="f-ngq" type="search" placeholder="שם שיר או שם אמן" autocomplete="off">' +
        '<button class="btn gold" id="f-nggo">🔍 חפש</button></div><div class="f-lib" id="f-ngres"></div></div>' +
        '<details class="f-more"><summary>עוד דרכים להוסיף שיר ▾</summary>' +
        '<div class="f-step"><b>🇮🇱 שירים בעברית — רשימה</b> <small id="f-hecount"></small><div class="f-search"><input class="search" id="f-heq" type="search" placeholder="חפש שיר או אמן" autocomplete="off"></div>' +
        '<div class="f-lib" id="f-he"><span class="note">טוען רשימה…</span></div>' +
        '<div class="note">לחיצה על שיר מוסיפה אותו לספרייה שלך עם המילים והאקורדים ופותחת אותו. המקור: האתר "תווים לכולם".</div></div>' +
        '<div class="f-step"><b>1. חפש שיר</b><div class="f-search"><input class="search" id="f-q" type="search" placeholder="שם שיר או אמן" autocomplete="off">' +
        '<button class="btn gold" id="f-open">פתח ב-Tab4U ↗</button></div>' +
        '<div class="note">הייבוא האוטומטי מ-Tab4U <b>לא פעיל</b>: האתר לא מאפשר לאפליקציה לקרוא אותו, ואנחנו לא עוקפים הגנות. ' +
        'בחר שיר באתר, סמן והעתק את העמוד עם האקורדים (או השתמש ב"שתף" ← האפליקציה, אם הותקנה על המסך הראשי).</div></div>' +
        '<div class="f-step"><b>או: הדבק קישור לדף שיר</b><div class="f-search"><input class="search" id="f-url" type="url" dir="ltr" placeholder="https://…">' +
        '<button class="btn" id="f-fetch">🔗 הבא מהקישור</button></div><div class="note">מדביקים קישור לדף של שיר, והאפליקציה מביאה ממנו את המילים והאקורדים. Tab4U ונגנו לא נקראים כך — שם מעתיקים ומדביקים. אם יש בדף קישור ליוטיוב, הוא נשמר עם השיר.</div></div>' +
        '<div class="f-step"><b>📚 ספרייה פתוחה באנגלית</b><div class="f-search"><input class="search" id="f-lq" type="search" placeholder="חפש בספרייה (למשל Amazing, Silent, Abide)" dir="ltr"></div>' +
        '<div class="f-lib" id="f-lib"><span class="note">טוען רשימה…</span></div>' +
        '<div class="note">שירי חג ומזמורים שפורסמו בקבצי ChordPro פתוחים. לחץ על שיר כדי לראות תצוגה מקדימה ולשמור.</div></div>' +
        '<div class="f-step"><b>2. הדבק</b><div class="f-search"><button class="btn" id="f-paste">📋 הדבק מהלוח</button>' +
        '<label class="f-mode">יישור אקורדים: <select id="f-mode"><option value="auto">אוטומטי</option><option value="rtl">ימין-לשמאל (עברית)</option><option value="ltr">שמאל-לימין (אנגלית)</option></select></label></div>' +
        '<textarea class="e-area" id="f-txt" placeholder="הדבק כאן את הטקסט עם האקורדים…" spellcheck="false"></textarea>' +
        '<div class="f-search"><input class="search" id="f-title" placeholder="שם השיר (אם לא זוהה)"><input class="search" id="f-artist" placeholder="אמן (אופציונלי)"></div></div>' +
        '<div class="f-step"><b>3. תצוגה מקדימה</b><div id="f-warn" class="warn"></div><div class="lyrics f-prev" id="f-prev"></div></div>' +
        '<div class="f-step f-act"><button class="btn gold" id="f-save" disabled>💾 שמור ופתח לתרגול</button><button class="btn" id="f-edit" disabled>✎ שמור וערוך</button></div>' +
        '<div class="note">המילים והאקורדים נשמרים כפי שהודבקו; האפליקציה לא ממציאה תוכן. אם משקל או פריטה לא מופיעים במקור, תתבקש לבחור פריטה לתרגול בעצמך.</div></details></div>';
      var q = function (s) { return root.querySelector(s); }, cur = null, timer = 0, vid = '';
      function preview() {
        var mo = q('.f-more'); if (mo && q('#f-txt').value.trim()) mo.open = true;
        var txt = q('#f-txt').value;
        if (!txt.trim()) { q('#f-prev').innerHTML = ''; q('#f-warn').textContent = ''; q('#f-save').disabled = q('#f-edit').disabled = true; cur = null; return; }
        // שם ואמן שזוהו אוטומטית נכנסים לשדה (וניתנים לעריכה). מה שהקלדת בעצמך לא נדרס.
        var tEl = q('#f-title'), aEl = q('#f-artist'), tTyped = tEl.value.trim() && !tEl.dataset.auto, aTyped = aEl.value.trim() && !aEl.dataset.auto;
        var r = GK.importPaste(txt, { video: vid, mode: q('#f-mode').value, title: tTyped ? tEl.value.trim() : '', artist: aTyped ? aEl.value.trim() : '' });
        cur = r;
        if (!tTyped) { tEl.value = r.title || ''; tEl.dataset.auto = '1'; }
        if (!aTyped) { aEl.value = r.artist || ''; aEl.dataset.auto = '1'; }
        if (!r.title) tEl.placeholder = 'לא זוהה שם. כתוב כאן את שם השיר';
        var song = GK.parseSong(r.song);
        q('#f-prev').innerHTML = GK.ui.lyricsHtml(song);
        q('#f-warn').innerHTML = r.warnings.concat(song.chords.length ? [] : ['לא נמצאו אקורדים']).map(esc).join('<br>') + '<br><span class="ok">' + song.chords.length + ' אקורדים · ' + r.stats.merged + ' שורות מחוברות</span>';
        q('#f-save').disabled = q('#f-edit').disabled = !song.chords.length;
      }
      function save(edit) {
        if (!cur) return;
        var id = GK.store.newId(), easy = q('#f-easy') && q('#f-easy').checked, plan = easy ? GK.easyPlan(cur.song) : null;
        if (!GK.store.saveUser(id, plan ? plan.text : cur.song)) { GK.toast('השמירה נכשלה (אין מקום באחסון)'); return; }
        GK.toast(plan && plan.capo ? 'השיר נשמר בגרסה קלה: קאפו ' + plan.capo : 'השיר נשמר בספרייה');
        location.hash = (edit ? '#/edit/' : '#/song/') + encodeURIComponent(id);
      }
      q('#f-easy').addEventListener('change', function () { GK.store.setSetting('easyImport', q('#f-easy').checked); });
      q('#f-txt').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(preview, 250); });
      // הדבקה חכמה: אם בלוח יש גם גרסת HTML (כך מעתיקים מדפדפן), לוקחים ממנה את מיקום האקורדים המדויק
      q('#f-txt').addEventListener('paste', function (e) {
        var html = e.clipboardData && e.clipboardData.getData('text/html');
        var t = html && GK.htmlToSongText(html);
        if (!t) return;                                   // אין מבנה אקורדים ב-HTML: הדבקה רגילה
        e.preventDefault();
        q('#f-txt').value = t; preview();
        GK.toast('✓ האקורדים נקלטו לפי המיקום המדויק שלהם בדף');
      });
      ['#f-title', '#f-artist'].forEach(function (s) { q(s).addEventListener('input', function () { delete q(s).dataset.auto; }); });
      ['#f-mode', '#f-title', '#f-artist'].forEach(function (s) { q(s).addEventListener('input', preview); });
      q('#f-open').addEventListener('click', function () {
        var v = q('#f-q').value.trim();
        if (!v) { GK.toast('הקלד שם שיר או אמן'); return; }
        window.open(GK.tab4uSearchUrl(v), '_blank', 'noopener');
      });
      q('#f-q').addEventListener('keydown', function (e) { if (e.key === 'Enter') q('#f-open').click(); });
      q('#f-paste').addEventListener('click', function () {
        if (!navigator.clipboard || !navigator.clipboard.readText) { GK.toast('הדפדפן לא מאפשר קריאת לוח — הדבק ידנית בתיבה'); q('#f-txt').focus(); return; }
        var plain = function () { navigator.clipboard.readText().then(function (t) { q('#f-txt').value = t; preview(); }, function () { GK.toast('אין הרשאה ללוח — לחץ לחיצה ארוכה בתיבה ← הדבק'); q('#f-txt').focus(); }); };
        if (!navigator.clipboard.read) { plain(); return; }
        // קודם מנסים את גרסת ה-HTML (מיקום אקורדים מדויק), ואם אין — טקסט רגיל
        navigator.clipboard.read().then(function (items) {
          var it = items.filter(function (x) { return x.types.indexOf('text/html') >= 0; })[0];
          if (!it) { plain(); return; }
          return it.getType('text/html').then(function (b) { return b.text(); }).then(function (html) {
            var t = GK.htmlToSongText(html);
            if (!t) { plain(); return; }
            q('#f-txt').value = t; preview(); GK.toast('✓ האקורדים נקלטו לפי המיקום המדויק שלהם בדף');
          });
        }).catch(plain);
      });
      function renderLib(items, term) {
        var t = (term || '').toLowerCase().trim(), box = q('#f-lib');
        var list = items.filter(function (x) { return !t || x.name.toLowerCase().indexOf(t) >= 0; }).slice(0, 40);
        box.innerHTML = list.length ? list.map(function (x, i) { return '<button class="btn" data-li="' + items.indexOf(x) + '" dir="ltr">' + esc(x.name) + '</button>'; }).join('') : '<span class="note">לא נמצא שיר כזה בספרייה</span>';
      }
      // שירים בעברית (תווים לכולם): רשימה עם חיפוש, לחיצה = תצוגה מקדימה ושמירה
      var heItems = [];
      function renderHe(term) {
        var t = (term || '').trim(), box = q('#f-he');
        var list = heItems.filter(function (x) { return !t || (x.title + ' ' + x.artist).indexOf(t) >= 0; }).slice(0, 80);
        box.innerHTML = list.length ? list.map(function (x) { return '<button class="btn" data-he="' + heItems.indexOf(x) + '">' + esc(x.title) + (x.artist ? ' <small>· ' + esc(x.artist) + '</small>' : '') + '</button>'; }).join('') : '<span class="note">לא נמצא שיר כזה</span>';
      }
      GK.heIndex().then(function (items) {
        heItems = items;
        if (!items.length) { q('#f-he').innerHTML = '<span class="note">הרשימה לא זמינה כרגע (אין חיבור?)</span>'; return; }
        q('#f-hecount').textContent = items.length + ' שירים';
        renderHe('');
      });
      q('#f-heq').addEventListener('input', function () { renderHe(q('#f-heq').value); });
      q('#f-he').addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-he]') : null; if (!b) return;
        var it = heItems[+b.getAttribute('data-he')];
        GK.toast('⏳ טוען…');
        GK.heFetch(it).then(function (txt) {
          var song = GK.parseSong(txt);
          if (!song.chords.length) { GK.toast('בשיר הזה לא נמצאו אקורדים'); return; }
          cur = { song: txt, warnings: [], stats: { merged: 0 } };
          GK.toast('✓ השיר נקלט ונשמר');
          save(false);
        }, function (err) { GK.toast(err.message || 'הטעינה נכשלה'); });
      });
      var libItems = [];
      GK.libIndex().then(function (items) {
        libItems = items;
        if (!items.length) { q('#f-lib').innerHTML = '<span class="note">הספרייה לא זמינה כרגע (אין חיבור?)</span>'; return; }
        renderLib(items, '');
      });
      q('#f-lq').addEventListener('input', function () { renderLib(libItems, q('#f-lq').value); });
      q('#f-lib').addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-li]') : null; if (!b) return;
        var it = libItems[+b.getAttribute('data-li')];
        GK.libFetch(it).then(function (txt) {
          var r = GK.chordproToSong(txt, it.src.repo);
          cur = { song: r.song, warnings: [], stats: { merged: 0 } };
          var song = GK.parseSong(r.song);
          q('#f-prev').innerHTML = GK.ui.lyricsHtml(song);
          q('#f-warn').innerHTML = esc(r.title || it.name) + '<br><span class="ok">' + song.chords.length + ' אקורדים · ' + esc(it.src.label) + '</span>';
          q('#f-save').disabled = q('#f-edit').disabled = !song.chords.length;
          q('#f-prev').scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, function (err) { GK.toast(err.message || 'הטעינה נכשלה'); });
      });
      q('#f-fetch').addEventListener('click', function () {
        var b = q('#f-fetch'); b.disabled = true; b.textContent = '⏳ טוען…';
        GK.importLink(q('#f-url').value).then(function (r) {
          if (r.ready) { cur = { song: r.text, warnings: [], stats: { merged: 0 } }; GK.toast('✓ השיר נקלט ונשמר'); save(false); return; }
          q('#f-txt').value = r.text; vid = r.video || '';
          if (r.title && !q('#f-title').value) q('#f-title').value = r.title.replace(/\s+[-–—]\s+.*$/, '');
          preview(); GK.toast('הדף נקרא — בדוק את התצוגה המקדימה');
        }, function (e) { GK.toast(e.message); }).then(function () { b.disabled = false; b.textContent = '🔗 הבא מהקישור'; });
      });
      q('#f-save').addEventListener('click', function () { save(false); });
      q('#f-edit').addEventListener('click', function () { save(true); });
      // שיתוף של קישור בלבד (כך דפדפן בטלפון משתף דף): מביאים את הדף, ואם זוהו 3+ אקורדים שומרים ופותחים
      var shUrl = share && /https?:\/\/\S+/.exec([share.url, share.text, share.title].join(' '));
      var shOnlyLink = shUrl && !/\[[A-G]|\n/.test(share.text || '');
      function autoLink(url, failMsg) {
        q('#f-url').value = url;
        GK.toast('⏳ מביא את השיר…');
        GK.importLink(url).then(function (r) {
          if (r.ready) { cur = { song: r.text, warnings: [], stats: { merged: 0 } }; GK.toast('✓ השיר נקלט ונשמר'); save(false); return; }
          if (failMsg) { GK.toast(failMsg); return; }
          q('#f-txt').value = r.text; vid = r.video || '';
          if (r.title && !q('#f-title').value) q('#f-title').value = r.title.replace(/\s+[-–—]\s+.*$/, '');
          preview();
          var sg = cur && GK.parseSong(cur.song);
          if (sg && sg.chords.length >= 3) { GK.toast('✓ השיר נקלט ונשמר'); setTimeout(function () { save(false); }, 400); }
          else GK.toast('הדף נקרא, אבל לא זוהו בו מספיק אקורדים — בדוק את התצוגה המקדימה');
        }, function (e) { GK.toast(failMsg || e.message); });
      }
      // חיפוש בעברית: שם שיר או שם אמן. שיר = לחיצה מוסיפה אותו. אמן = לחיצה מציגה את כל השירים שלו.
      var ngItems = [];
      function ngRender(note) {
        q('#f-ngres').innerHTML = (note ? '<span class="note">' + esc(note) + '</span>' : '') + ngItems.map(function (x, i) {
          return x.type === 'artist'
            ? '<button class="btn" data-ng="' + i + '">👤 ' + esc(x.name) + ' <small>· כל השירים</small></button>'
            : '<button class="btn" data-ng="' + i + '">' + esc(x.name) + (x.artist ? ' <small>· ' + esc(x.artist) + '</small>' : '') + '</button>';
        }).join('');
      }
      function ngSearch() {
        var v = q('#f-ngq').value.trim();
        if (v.length < 2) { GK.toast('כתוב שם שיר או שם אמן'); return; }
        ngItems = []; ngRender('⏳ מחפש…');
        GK.neginaSearch(v).then(function (items) {
          ngItems = items;
          ngRender(items.length ? '' : 'לא נמצאו תוצאות. נסה כתיב אחר או רק חלק מהשם.');
        }, function () { ngRender('החיפוש לא זמין כרגע. נסה שוב בעוד רגע.'); });
      }
      q('#f-nggo').addEventListener('click', ngSearch);
      q('#f-ngq').addEventListener('keydown', function (e) { if (e.key === 'Enter') ngSearch(); });
      q('#f-ngres').addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-ng]') : null; if (!b) return;
        var it = ngItems[+b.getAttribute('data-ng')];
        if (it.type === 'artist') {
          ngItems = []; ngRender('⏳ טוען את השירים של ' + it.name + '…');
          GK.neginaArtist(it).then(function (songs) { ngItems = songs; ngRender(songs.length ? songs.length + ' שירים של ' + it.name + ':' : 'לא נמצאו שירים לאמן הזה.'); },
            function () { ngRender('הטעינה נכשלה. נסה שוב.'); });
          return;
        }
        autoLink(it.url, 'השיר הזה לא נטען. נסה שוב בעוד רגע.');
      });
      if (shOnlyLink) { autoLink(shUrl[0]); return; }
      if (share && (share.text || share.title)) {
        var sh = GK.shareToText(share);
        q('#f-txt').value = sh.text || sh.title;
        if (sh.title && !sh.text) q('#f-q').value = sh.title;
        preview();
        // שיתוף = ייבוא אוטומטי: אם זוהו לפחות 3 אקורדים, השיר נשמר ונפתח בלי שלבים נוספים. אחרת נשארים בתצוגה המקדימה לתיקון.
        var shared = cur && GK.parseSong(cur.song);
        if (shared && shared.chords.length >= 3) { GK.toast('✓ השיר נקלט ונשמר'); setTimeout(function () { save(false); }, 400); }
        else GK.toast('התקבל תוכן משיתוף — בדוק ושמור');
      }
    }
  };
})();
