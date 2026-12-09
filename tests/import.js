// בדיקות ייבוא (הדבקה → ChordPro), פרסור אקורדים מורחב, ושמירה מקומית של שיר מיובא.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const sb = { console, Math }; sb.window = sb; vm.createContext(sb);
['js/util.js', 'js/chords-db.js', 'js/parser.js', 'js/fft.js', 'js/chroma.js', 'js/importer.js', 'js/ui-riff.js', 'js/ui-rhythm.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sb, { filename: f }));
const GK = sb.GK; let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

// 10. עברית + אקורדים בסדר הנכון (מעל המילים, LTR)
const txt = ['שיר בדיקה - אמן לדוגמה', 'קאפו 3', 'בית', 'Am         G', 'שלום עולם גדול', 'F        C', 'ואנחנו כאן יחד'].join('\n');
const r = GK.importPaste(txt, { mode: 'ltr' });
const s = GK.parseSong(r.song);
ok(s.title === 'שיר בדיקה' && s.artist === 'אמן לדוגמה' && s.capo === 3, 'כותרת, אמן וקאפו זוהו: ' + s.title + '/' + s.artist + '/' + s.capo);
ok(s.chords.join() === 'Am,G,F,C', 'אקורדים לפי הסדר: ' + s.chords.join());
ok(s.lines[0].segs[0].c === 'Am' && s.lines[0].segs[0].t.startsWith('שלום'), 'Am מעל תחילת "שלום"');
ok(s.lines[0].segs.map((x) => x.t).join('').replace(/\s+/g, ' ').trim() === 'שלום עולם גדול', 'המילים לא נפגעו ולא נוספו מילים');
ok(s.lines[1].segs.map((x) => x.t).join('').replace(/\s+/g, ' ').trim() === 'ואנחנו כאן יחד', 'שורה שנייה תקינה');
ok(s.section === undefined && s.lines[0].section === 'בית', 'קטע "בית" נשמר');
ok(s.timeKnown === false, 'משקל לא ידוע כשלא מופיע במקור (לא ממציאים)');
ok(s.strumVerified === false && s.strumDeclared === false, 'אין פריטת מקור (לא ממציאים)');
// אקורדים מורחבים
['Cmaj7', 'Dsus4', 'Dsus2', 'G/B', 'F#m7', 'Bb', 'E5', 'Bdim', 'Caug', 'Cadd9', 'A7sus4', 'Bm7b5'].forEach((c) => ok(!!GK.chroma.parseChord(c), 'parseChord ' + c));
ok(!GK.chroma.parseChord('H') && !GK.chroma.parseChord('Xm'), 'אקורד לא חוקי נדחה');
const r2 = GK.importPaste('Cmaj7  Dsus4  G/B  F#m7  Bb\nמילים כאן ועוד', { mode: 'ltr' });
ok(GK.parseSong(r2.song).chords.join() === 'Cmaj7,Dsus4,G/B,F#m7,Bb', 'ייבוא אקורדים מורחבים: ' + GK.parseSong(r2.song).chords.join());
// חזרות
const r3 = GK.importPaste('Am G F C x2', {});
ok(GK.parseSong(r3.song).lines.length === 2, 'x2 מתפרש לשתי שורות');
// קלט ללא אקורדים: אזהרה, לא המצאה
const r4 = GK.importPaste('שורה אחת\nשורה שנייה', {});
ok(r4.warnings.length > 0 && GK.parseSong(r4.song).chords.length === 0, 'טקסט בלי אקורדים: אזהרה ובלי אקורדים מומצאים');
// משקל במקור
const r5 = GK.importPaste('משקל 3/4\nAm\nלה לה', { mode: 'ltr' });
ok(GK.parseSong(r5.song).timeKnown && GK.parseSong(r5.song).time === '3/4', 'משקל שמופיע במקור נקלט');
// שורת אקורדים לא מתבלבלת עם מילים אנגליות
ok(GK.importPaste('Am\nAbout love', { mode: 'ltr' }).stats.merged === 1 && GK.importPaste('A day\nAbout love', { mode: 'ltr' }).stats.chordLines === 0, 'מילים באנגלית לא נחשבות אקורדים');
// RTL: האקורד הימני שייך לתחילת המילים
const r6 = GK.importPaste('                 Am\nשלום עולם', { mode: 'rtl' });
ok(GK.parseSong(r6.song).lines[0].segs[0].c === 'Am' || GK.parseSong(r6.song).lines[0].segs[0].t === '' , 'יישור RTL: אקורד בקצה הימני צמוד לתחילת השורה');

// ───── אנגלית: Ultimate-Guitar-style, זיהוי אוטומטי של כיוון, ChordPro בתוך השורה ─────
{
  const ug = ['Let It Be Chords by The Beatles', 'Tuning: Standard', 'Capo: 2nd fret', '[Verse 1]', '[ch]C[/ch]           [ch]G[/ch]', 'When I find myself in times of trouble', '[ch]Am[/ch]        [ch]F[/ch]', 'Mother Mary comes to me', 'e|---0---1---|', 'B|---1---0---|'].join('\n');
  const e = GK.importPaste(ug, {});                 // בלי mode: אוטומטי → LTR
  const es = GK.parseSong(e.song);
  ok(es.title === 'Let It Be' && es.artist === 'The Beatles', 'כותרת/אמן מ-"X Chords by Y": ' + es.title + '/' + es.artist);
  ok(es.capo === 2, 'קאפו מ-"2nd fret": ' + es.capo);
  ok(es.chords.join() === 'C,G,Am,F', 'אקורדים עם תגי [ch]: ' + es.chords.join());
  ok(es.lines[0].segs[0].c === 'C' && es.lines[0].segs[0].t.startsWith('When'), 'C בתחילת "When" (LTR אוטומטי)');
  ok(!/e\|---/.test(e.song) && !/Tuning/.test(e.song), 'שורות טאב ו-Tuning הוסרו');
  const cp = GK.importPaste('{title: Test Song}\n[C]Hello [G]world [Am]how are [F]you\n[C]Fine [G]thanks [Am]and [F]you', {});
  const cps = GK.parseSong(cp.song);
  ok(cps.title === 'Test Song' && cps.chords.join() === 'C,G,Am,F', 'ChordPro בתוך השורה עובר כמו שהוא: ' + cps.chords.join());
}
// אקורדים שנדבקו למילים (העתקה מ-chordie בטלפון): "AmWalking", "F#cool", "DI saw"
{
  const glued = ['strum d/d/u/u/d/u', 'Intro: Am - G - F - E (2X)', 'AmWalking down the river, F#cool wind tonight',
    'GUp along the valley, Erising with the light', 'DI saw a quiet morning, CStill and California', 'EmMy song is never ending'].join('\n');
  const g = GK.importPaste(glued, { title: 'Glue test' });
  const gs = GK.parseSong(g.song);
  ok(gs.chords.join() === 'Am,G,F,E,F#,D,C,Em', 'אקורדים דבוקים הופרדו: ' + gs.chords.join());
  ok(/\[Am\]Walking/.test(g.song) && /\[F#\]cool/.test(g.song) && /\[D\]I saw/.test(g.song) && /\[E\]rising/.test(g.song), 'מיקום מדויק בתחילת המילה');
  ok(/California/.test(g.song) && !/\[C\]alifornia/.test(g.song), '"California" לא פוצל (שם פרטי)' );
  ok(/פריטה לפי המקור: ↓ ↓ ↑ ↑ ↓ ↑/.test(g.song), 'שורת strum נקלטה כהערה ולא ככותרת');
  ok(gs.title === 'Glue test', 'כותרת מהשדה');
  const heb = GK.importPaste('Amשלום לך ילדה Gקטנה ויפה\nFהנה בא Eהבוקר\nAmועוד שורה', {});
  ok(GK.parseSong(heb.song).chords.join() === 'Am,G,F,E', 'אקורדים דבוקים לעברית: ' + GK.parseSong(heb.song).chords.join());
  const plain = GK.importPaste('Every day I see the sun\nAnd Grace is in the garden', {});
  ok(GK.parseSong(plain.song).chords.length === 0, 'טקסט רגיל בלי אקורדים לא מפוצל (Every, And, Grace)');
}
// קאפו: אקורד G עם קאפו 2 נשמע כמו A
{
  GK.chroma.setCapo(0); const a0 = GK.chroma.template('A'); GK.chroma.setCapo(2); const g2 = GK.chroma.template('G'); GK.chroma.setCapo(0);
  ok(a0.every((x, i) => Math.abs(x - g2[i]) < 1e-9), 'קאפו 2: תבנית G = תבנית A');
  ok(GK.chroma.getCapo() === 0, 'קאפו חוזר ל-0');
}
// פריטה מהאתר נכנסת כפריטה אמיתית (לא רק הערה), וצורות ברה לאקורדים בלי צורה פתוחה
{
  const st = GK.importPaste('strum d/d/u/u/d/u\nAmWalking down the road, Gtonight\nFI saw the light, Ehere\nAmmorning comes again', { title: 'Strum test' });
  const ss = GK.parseSong(st.song);
  ok(ss.strumDeclared && ss.strumVerified && ss.lines[0].strum.join(' ') === 'D - D U - U D U', 'strum d/d/u/u/d/u → D - D U - U D U מהמקור: ' + ss.lines[0].strum.join(' '));
  ok(ss.timeKnown && ss.time === '4/4', 'עם פריטה מהמקור המשקל 4/4');
  ok(GK.strumToGrid(['D','U','D','U','D','U','D','U']) === 'D U D U D U D U', 'רצף של 8 נשמר כמו שהוא');
  const fs = GK.barreShape('F#'), bb = GK.barreShape('Bb'), cs = GK.barreShape('C#m');
  ok(fs && fs.f.join() === '2,4,4,3,2,2', 'F# ברה בסריג 2: ' + (fs && fs.f.join()));
  ok(bb && bb.f.join() === ',1,3,3,3,1', 'Bb צורת A בסריג 1: ' + (bb && bb.f.join()));
  ok(cs && cs.f.join() === ',4,6,6,5,4', 'C#m צורת Am בסריג 4: ' + (cs && cs.f.join()));
  ok(GK.shapeFor('E').f[0] === 0 && GK.shapeFor('Am').f[0] === null, 'אקורדים פתוחים לא מוחלפים');
}
// טרנספוזיציה
{
  const t = '{capo: 2}\n[Am]la [G/B]la [F#m7]la [C]\n';
  ok(GK.transposeText(t, 2) === '{capo: 2}\n[Bm]la [A/C#]la [G#m7]la [D]\n'.replace('G#m7', 'Abm7'), 'העלאה ב-2: ' + JSON.stringify(GK.transposeText(t, 2)));
  ok(GK.transposeText(t, 0) === t && GK.transposeText(t, 12) === t, '0 ו-12 לא משנים');
  ok(GK.transposeText(GK.transposeText(t, 5), -5).replace(/Ab|G#/g, 'x') === t.replace(/Ab|G#/g, 'x') || GK.parseSong(GK.transposeText(GK.transposeText(t, 5), -5)).chords.join() === 'Am,G/B,F#m7,C', 'הלוך ושוב חוזר לאקורדים המקוריים');
  ok(GK.parseSong(GK.transposeText('[Em]a [Bb]b [Cmaj7]c', -2)).chords.join() === 'Dm,Ab,Bbmaj7', 'הורדה ב-2 עם איכויות: ' + GK.parseSong(GK.transposeText('[Em]a [Bb]b [Cmaj7]c', -2)).chords.join());
}
// ריף בטאבים
{
  const rows = ['e|--------0--3--|', 'B|-----1--------|', 'G|--0-----------|', 'D|--------------|', 'A|--------------|', 'E|--2-----------|'];
  const r = GK.parseTab(rows.join('\n'), 6);
  ok(r.events.length === 4, 'ארבעה מועדי נגינה: ' + r.events.length);
  ok(r.events[0].notes.length === 2 && Math.abs(r.events[0].beat - 2 / 6) < 1e-9, 'שני תווים יחד בעמודה 2');
  ok(r.events[1].notes[0].s === 4 && r.events[1].notes[0].f === 1, 'מיתר B סריג 1');
  ok(r.events[3].notes[0].s === 5 && r.events[3].notes[0].f === 3, 'e גבוה סריג 3');
  const two = ['e|--12--|', 'B|------|', 'G|------|', 'D|------|', 'A|------|', 'E|------|'];
  ok(GK.parseTab(two.join('\n'), 6).events[0].notes[0].f === 12, 'סריג דו-ספרתי');
  ok(GK.parseTab('שלום עולם', 6).events.length === 0, 'טקסט רגיל לא נחשב טאב');
}
// למד את הקצב: משבצות היד
{
  const r = GK.rhythmSlots({ beatsPerBar: 4, steps: [{ beat: 0, action: 'down', accent: true }, { beat: 1, action: 'down' }, { beat: 1.5, action: 'up' }, { beat: 2.5, action: 'up' }, { beat: 3, action: 'down' }, { beat: 3.5, action: 'up' }] });
  ok(r.slots.length === 8, 'שמונה משבצות ב-4/4');
  ok(r.slots.map((s) => s.label).join(' ') === '1 וְ 2 וְ 3 וְ 4 וְ', 'ספירה: ' + r.slots.map((s) => s.label).join(' '));
  ok(r.slots.map((s) => s.dir[0]).join('') === 'dudududu', 'היד מתחלפת למטה-למעלה');
  ok(r.slots.map((s) => (s.action ? 1 : 0)).join('') === '10110111', 'פורטים רק במשבצות של הדפוס');
}
// גרסה קלה: משולשים בלבד (הכלל נלמד מההשוואה בין הגרסה המקורית לקלה ב"זמן להתעורר")
{
  const t = { 'C/G': 'C', Fmaj7: 'F', Bdim: 'Dm', Am: 'Am', Am7: 'Am', G7: 'G', Dsus4: 'D', Cmaj7: 'C', CM7: 'C', 'F#m7b5': 'Am', Caug: 'C', 'Em/B': 'Em', Bbmaj7: 'Bb', Dm9: 'Dm', A5: 'A', Emin: 'Em', Bb: 'Bb' };
  Object.keys(t).forEach((k) => ok(GK.easyChord(k) === t[k], 'אקורד קל ' + k + ' -> ' + GK.easyChord(k) + ' (מצופה ' + t[k] + ')'));
  ok(GK.easyText('[Fmaj7]שלום [C/G]עולם {note: [x]}') === '[F]שלום [C]עולם {note: [x]}', 'easyText מחליף רק אקורדים');
}
// זיהוי שם שיר ואמן מהשורה הראשונה
{
  const body = '\nAm G\nשלום עולם';
  const cases = [
    ['אשליה', 'אשליה', ''], ['מישל', 'מישל', ''], ['שיר-אהבה', 'שיר-אהבה', ''],
    ['אני ואתה - אריק איינשטיין', 'אני ואתה', 'אריק איינשטיין'],
    ['אקורדים לשיר זמן להתעורר של הדג נחש', 'זמן להתעורר', 'הדג נחש'],
    ['זמן להתעורר, הדג נחש- אקורדים לגיטרה', 'זמן להתעורר', 'הדג נחש'],
    ['שמש / הדג נחש', 'שמש', 'הדג נחש'],
    ['Hallelujah chords by Leonard Cohen', 'Hallelujah', 'Leonard Cohen']
  ];
  cases.forEach(([h, t, a]) => { const r = GK.importPaste(h + body, {}); ok(r.title === t && r.artist === a, 'שם מ"' + h + '": ' + r.title + ' | ' + r.artist); });
}
// גרסה קלה עם קאפו
{
  const mk = (h) => '{title: t}\n{artist: a}\n' + Object.entries(h).map(([c, n]) => Array(n).fill('[' + c + ']x').join(' ')).join('\n');
  const a1 = GK.easyPlan(mk({ Bb: 10, Gm: 10, Eb: 10, F: 10 }));
  ok(a1.capo === 3 && a1.cost === 0, 'Bb Gm Eb F -> קאפו 3 בלי ברה: capo ' + a1.capo + ' cost ' + a1.cost);
  ok(/\{capo: 3\}/.test(a1.text) && /\[G\]/.test(a1.text) && !/\[Bb\]/.test(a1.text), 'האקורדים הוזזו והקאפו נכתב');
  const a2 = GK.easyPlan(mk({ G: 5, C: 5, D: 5 }));
  ok(a2.capo === 0 && !/\{capo/.test(a2.text), 'שיר קל לא מקבל קאפו');
  const a3 = GK.easyPlan('{title: t}\n{capo: 2}\n[G]a [C]b [D]c');
  ok(a3.capo === 0 && /\[A\]a \[D\]b \[E\]c/.test(a3.text) && !/\{capo/.test(a3.text), 'קאפו קיים מוחזר לצלילים האמיתיים');
  ok(GK.parseSong(a1.text).capo === 3, 'הפרסר קורא את הקאפו');
}
// כתובת חיפוש
ok(GK.tab4uSearchUrl('אמן שיר').startsWith('https://www.tab4u.com/resultsSimple?tab=songs&q=%D7'), 'כתובת חיפוש Tab4U');
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
