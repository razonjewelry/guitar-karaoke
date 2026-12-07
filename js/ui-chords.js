/* "מה אני יכול לנגן": מסמנים אילו אקורדים למדתי, והאפליקציה מראה אילו שירים כבר אפשר לנגן (ומה חסר לשאר) */
(function () {
  var GK = (window.GK = window.GK || {});
  GK.ui = GK.ui || {};
  var esc = GK.esc;
  var base = function (c) { return String(c).replace(/\/.*$/, ''); };

  GK.ui.chords = {
    render: function () {
      var root = document.getElementById('v-chords');
      var songs = GK.catalog.all(), kn = GK.store.known(), use = {}, info = [];
      songs.forEach(function (s) {
        var cs = {};
        s.chords.forEach(function (c) { cs[base(c)] = 1; });
        var list = Object.keys(cs);
        info.push({ s: s, chords: list });
        list.forEach(function (c) { use[c] = (use[c] || 0) + 1; });
      });
      var all = Object.keys(use).sort(function (a, b) { return use[b] - use[a] || (a < b ? -1 : 1); });
      var nk = all.filter(function (c) { return kn[c]; }).length;
      var ok = [], near = [], unlock = {};
      info.forEach(function (x) {
        var miss = x.chords.filter(function (c) { return !kn[c]; });
        if (!x.chords.length) return;
        if (!miss.length) ok.push(x);
        else if (miss.length <= 2) near.push({ s: x.s, miss: miss });
        if (miss.length === 1) unlock[miss[0]] = (unlock[miss[0]] || 0) + 1;
      });
      near.sort(function (a, b) { return a.miss.length - b.miss.length; });
      function row(x, extra) {
        return '<a class="card" href="#/song/' + encodeURIComponent(x.s.id) + '"><h3>' + esc(x.s.title) + '</h3>' +
          (x.s.artist ? '<p>' + esc(x.s.artist) + '</p>' : '') + (extra || '') + '</a>';
      }
      root.innerHTML =
        '<header class="p-top"><a class="btn icon" href="#/" aria-label="חזרה">→</a>' +
        '<div class="p-title"><h1>🎯 מה אני יכול לנגן</h1><small>מסמנים אקורדים שלמדת, ורואים אילו שירים מוכנים</small></div></header>' +
        '<div class="l-body"><div class="kn-sum"><b>' + nk + '</b> אקורדים למדת · <b>' + ok.length + '</b> שירים מוכנים</div>' +
        '<div class="kn-grid" id="kn-grid">' + all.map(function (c) {
          var on = !!kn[c];
          return '<button class="kn-c' + (on ? ' on' : '') + '" data-c="' + esc(c) + '">' + GK.chordSvg(c) +
            '<span class="kn-n" dir="ltr">' + esc(c) + '</span>' +
            '<span class="kn-b">' + (on ? '✓ למדתי' : (unlock[c] ? 'פותח ' + unlock[c] + ' שירים' : 'למדתי?')) + '</span></button>';
        }).join('') + '</div>' +
        '<h2 class="kn-h">🎯 שירים שאתה יכול לנגן</h2>' +
        (ok.length ? ok.map(function (x) { return row(x); }).join('') : '<div class="empty">סמן למעלה אקורדים שלמדת, והשירים יופיעו כאן</div>') +
        (near.length && nk ? '<h2 class="kn-h">כמעט שם</h2>' + near.slice(0, 12).map(function (x) {
          return row(x, '<div class="chips">' + x.miss.map(function (c) { return '<span class="chip">חסר ' + esc(c) + '</span>'; }).join('') + '</div>');
        }).join('') : '') + '</div>';
      root.querySelector('#kn-grid').addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.kn-c');
        if (!b) return;
        var c = b.getAttribute('data-c');
        GK.store.setKnown(c, !GK.store.known()[c]);
        var y = window.scrollY;
        GK.ui.chords.render();
        window.scrollTo(0, y);
      });
    }
  };
})();
