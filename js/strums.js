/*
 * פריטות שנבדקו מול שיעור גיטרה של השיר עצמו (לא ניחוש לפי משקל). אין כאן מילים או אקורדים, רק הפריטה והמקור.
 * pick = פריטת אצבעות, תו לכל שמינית: p אגודל (מיתר 3, ולפעמים 4), i אצבע (מיתר 2), m אמה (מיתר 1).
 */
(function () {
  var GK = (window.GK = window.GK || {});
  var LIST = [
    { title: 'זמן להתעורר', artist: 'הדג נחש', time: '4/4', pick: ['p', 'i', 'm', 'i', 'm', 'i', 'p', 'i'],
      src: 'https://www.youtube.com/watch?v=kDr3BAdAiZQ', by: 'שיעור הגיטרה של לירון (ערוץ "לימוד גיטרה")',
      note: 'זו הפריטה של הפתיחה והפזמון. בבית אין ליווי אקורדים בהקלטה אלא ריף, אז ממשיכים שם באותה פריטה.' }
  ];
  function norm(s) { return String(s || '').replace(/[\u0591-\u05C7]/g, '').replace(/[^\u05D0-\u05EAa-z0-9]+/gi, ' ').trim().toLowerCase(); }
  /** מחזיר פריטה מאומתת לשיר, או null */
  GK.strumFor = function (song) {
    if (!song) return null;
    var t = norm(song.title), a = norm(song.artist), hit = null;
    LIST.forEach(function (x) { if (!hit && t.indexOf(norm(x.title)) >= 0 && (!a || a.indexOf(norm(x.artist)) >= 0 || t.indexOf(norm(x.artist)) >= 0)) hit = x; });
    return hit;
  };
  GK.PICK = { p: { s: 3, n: 'אגודל' }, i: { s: 2, n: 'אצבע' }, m: { s: 1, n: 'אמה' } };
})();
