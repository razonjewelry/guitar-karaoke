/* מסך רשימת השירים + חיפוש + גיבוי/שחזור */
(function () {
  var GK = (window.GK = window.GK || {});
  GK.ui = GK.ui || {};
  var esc = GK.esc;

  function cardHtml(s) {
    var kn = GK.store.known(), nk = Object.keys(kn).length, fav = !!GK.store.songPrefs(s.id).fav;
    var ok = nk && s.chords.length && s.chords.every(function (c) { return kn[c.replace(/\/.*$/, '')]; });
    var text = (s.title + ' ' + s.artist + ' ' + s.text.slice(0, 400)).toLowerCase();
    return '<a class="card" href="#/song/' + encodeURIComponent(s.id) + '" data-q="' + esc(text) + '"' + (fav ? ' data-fav="1"' : '') + '>' +
      '<h3>' + (fav ? '<span class="star">★</span> ' : '') + esc(s.title) + (s.builtin ? '' : '<span class="badge">שלי</span>') + (ok ? '<span class="badge ok">🎯 אני יכול</span>' : '') + '</h3>' +
      (s.artist ? '<p>' + esc(s.artist) + '</p>' : '') +
      '<div class="chips">' + s.chords.slice(0, 8).map(function (c) { return '<span class="chip">' + esc(c) + '</span>'; }).join('') + (s.chords.length > 8 ? '<span class="chip">+' + (s.chords.length - 8) + '</span>' : '') + '</div>' +
      '<div class="meta">' + GK.buildSteps(s).length + ' אקורדים · ' + (s.timeKnown || s.builtin ? '<bdi>' + s.time + '</bdi>' : 'משקל לא ידוע') + (s.capo ? ' · קאפו ' + s.capo : '') + '</div></a>';
  }

  function download(name, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  GK.ui.library = {
    render: function () {
      var root = document.getElementById('v-library');
      var songs = GK.catalog.all();
      var isFav = function (s) { return GK.store.songPrefs(s.id).fav ? 1 : 0; };
      songs = songs.slice().sort(function (a, b) { return isFav(b) - isFav(a) || (a.builtin ? 1 : 0) - (b.builtin ? 1 : 0); });
      root.innerHTML =
        '<div class="lib-head"><h1>🎸 קריוקי לגיטרה<small>מילים, אקורדים ופריטה — תמיד איתך</small></h1>' +
        '<input class="search" id="lib-q" type="search" placeholder="חיפוש שיר…" autocomplete="off">' +
        '<div class="lib-tabs"><button class="btn tog on" id="lib-all">כל השירים</button><button class="btn tog" id="lib-fav">⭐ מועדפים</button></div></div>' +
        '<div class="lib-list" id="lib-list">' + (songs.map(cardHtml).join('') || '<div class="empty">אין שירים</div>') + '</div>' +
        '<div class="lib-foot"><a class="btn gold" href="#/find">🎸 חיפוש והוספת שירים</a><a class="btn gold" href="#/chords">🎯 מה אני יכול לנגן</a><details class="lib-more"><summary>עוד ▾</summary><div class="lib-morein"><a class="btn" href="#/course">🎓 קורס גיטרה</a><a class="btn" href="#/learn">🥁 לימוד פריטה</a><a class="btn" href="#/edit/new">＋ שיר חדש</a>' +
        '<button class="btn" id="lib-exp">⬇ גיבוי</button>' +
        '<label class="btn" for="lib-imp">⬆ שחזור</label><input id="lib-imp" type="file" accept=".json,application/json" hidden></div></details>' +
        '<div class="note">השירים המובנים: טקסטים בנחלת הכלל (מקרא, תפילה, המנון), עם הרמוניה בסיסית שלי. ' +
        'שירים שתוסיף נשמרים רק בטלפון שלך; מומלץ לגבות מדי פעם.</div></div>';

      var list = root.querySelector('#lib-list'), onlyFav = false;
      function filt() {
        var qv = root.querySelector('#lib-q').value.trim().toLowerCase();
        Array.prototype.forEach.call(list.children, function (c) {
          c.hidden = (!!qv && (c.getAttribute('data-q') || '').indexOf(qv) < 0) || (onlyFav && !c.getAttribute('data-fav'));
        });
      }
      root.querySelector('#lib-all').addEventListener('click', function () { onlyFav = false; root.querySelector('#lib-all').classList.add('on'); root.querySelector('#lib-fav').classList.remove('on'); filt(); });
      root.querySelector('#lib-fav').addEventListener('click', function () {
        onlyFav = true; root.querySelector('#lib-fav').classList.add('on'); root.querySelector('#lib-all').classList.remove('on'); filt();
        if (!list.querySelector('[data-fav]')) GK.toast('עדיין אין מועדפים. פתח שיר ולחץ על ☆');
      });
      root.querySelector('#lib-q').addEventListener('input', filt);
      root.querySelector('#lib-exp').addEventListener('click', function () {
        if (!GK.store.users().length) { GK.toast('אין עדיין שירים משלך לגיבוי'); return; }
        download('guitar-karaoke-backup.json', GK.store.exportJson());
        GK.toast('הגיבוי ירד כקובץ');
      });
      root.querySelector('#lib-imp').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var r = new FileReader();
        r.onload = function () {
          try { var n = GK.store.importJson(String(r.result)); GK.toast('שוחזרו ' + n + ' שירים'); GK.ui.library.render(); }
          catch (err) { GK.toast('הקובץ לא תקין'); }
        };
        r.readAsText(f);
      });
    }
  };
})();
