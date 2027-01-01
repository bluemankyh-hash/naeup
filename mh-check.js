/* ============================================================================
   맨홀주문서: 원본과 나란히 보기 + 읽기 + 점검  (나의 업무 > 맨홀발주에서만 불러옴)
   · 1부 읽기·점검 규칙(화면과 상관없음)  · 2부 화면
   · 원칙: 주문서에 없는 값은 짐작해서 채우지 않음 → 빈칸 + 빨간 표시
   · 관종 목록·외경 숫자·상한값은 부장님이 스페이스프로에 직접 넣으신 2020-06~2026-09 주문 396건(맨홀 3,469개)에서 뽑음
   ============================================================================ */
(function (root) {
'use strict';
var MHX = root.MHX = root.MHX || {};

/* ---------- 관종 목록: 부장님이 실제로 쓰신 것만, 스페이스프로에 저장된 이름 그대로, 많이 쓴 순서 (부장님 2027-01-01)
   · 전체 목록(수백 가지)은 일부러 안 넣음. 자주 쓰게 되는 관종은 여기에 한 줄 추가
   · 두 번째 값 1 = 지금 서버(Code.gs)가 자재 번호를 아는 것 → 바로 기입 가능 ---------- */
MHX.GROUPS = [
  ['PVC 이중벽관', [
    ['뉴보텍_고강성PVC이중벽관'], ['용전DRP_고강성PVC이중벽관'], ['신우산업_고강성PVC이중벽관(PVC-DC)'], ['홍일산업_고강성PVC이중벽관(PVC DC)'],
    ['건설화성/건화_고강성 PVC 이중벽 하수관'], ['뉴보텍_고강성PVC이중벽관 소켓'], ['두리화학_고강성PVC이중벽관', 1]]],
  ['내충격 PVC', [
    ['뉴보텍_내충격PVC하수관(VG1)'], ['뉴보텍_내충격PVC하수관(VG2)'], ['두리화학_내충격PVC하수관(HI-VG2)', 1], ['두리화학_내충격PVC하수관(HI-VG1)', 1],
    ['유영화학_내충격PVC하수관(VG2)'], ['유영화학_내충격PVC하수관(VG1)'], ['신우산업_내충격PVC하수관(HI-VG1)'], ['평화산업_내충격수도관(HI-VP)'], ['고리파이프_HI-3P(편수칼라관)']]],
  ['PE·다중벽관', [
    ['새한합성_다중벽관'], ['대원산업_다중벽관'], ['용전DRP_삼중벽O.T복층관'], ['용전DRP_삼중벽O.T신축관(복층) 암구'], ['용전DRP_이중벽PE관(단층)'], ['용전DRP_이중벽PE관(복층)'],
    ['삼진화학_PE이중벽관2종'], ['신우산업_PE하수관(이중벽)'], ['대림개발_PE 삼중벽관'], ['새한합성_다중벽관(피복형)'], ['한미실업(주)_PCF관']]],
  ['STS·강관', [
    ['STS파이프_STS파이프'], ['STS플랜지_1악(10K)', 1], ['STS플랜지_2악(10K)', 1], ['STS플랜지_1악(주철)', 1], ['STS플랜지_10K'],
    ['(주)중원_CF양면피복파형강관(플랜지)'], ['(주)중원_양면피복파형강관(니콜처리)'], ['㈜중원_내면피복파형강관(니콜처리)'], ['픽슨_일반파형강관'], ['픽슨_일반파형강관(리콜처리)']]]
];
MHX.DIAS = [15, 20, 25, 40, 50, 65, 80, 90, 100, 125, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 850, 900, 1000, 1050, 1100, 1200, 1300, 1350, 1400, 1500, 1600, 1650, 1700, 1800, 2000, 2200, 2250, 2400, 2500, 2600, 2700, 2800, 3000, 3300, 3330];
/* 관종 GRP일 때 두께보강(외경)에 넣으신 숫자 — 많이 쓴 순서 */
MHX.OUTER = { 150: [176, 180, 172], 200: [232, 230, 228, 224], 250: [280, 284, 278], 300: [340, 338, 328], 350: [400], 400: [460], 450: [510, 526], 500: [570, 584], 600: [700, 694, 680], 700: [800, 816], 1000: [1124], 1200: [1390, 1350] };
/* 호수별로 지금까지 넣은 가장 큰 분기관 */
MHX.MAXDIA = { 600: 300, 900: 600, 1200: 700, 1500: 900, 1800: 1500, 2100: 1500 };
var HO = { 600: '소형', 900: '1호', 1200: '2호', 1500: '3호', 1800: '4호', 2100: '5호' };
var CAN = {};
MHX.GROUPS.forEach(function (g) { g[1].forEach(function (p) { if (p[1]) CAN[p[0]] = 1; }); });
MHX.baseOf = function (tag, dia) { var s = String(tag || ''), t = '(' + dia + ')'; return dia && s.slice(-t.length) === t ? s.slice(0, -t.length) : s.replace(/\((\d{2,4})\)$/, ''); };
/* 서버가 자재 번호를 아는 관종만 보냄. 서버 목록(SRV)이 오면 그것을, 아직이면 위 목록의 1 표시를 봄
   관경 번호가 기호인 것(50·125 등)은 스페이스프로 목록으로 확인이 안 돼서 보내지 않음 */
var SRV = null, ODD = /^(15|20|25|40|50|65|90|125|550|650|750|850|1050|1300|1400|1600|1700|2250|2600|2700|2800|3300|3330)$/;
MHX.srv = function (m) { SRV = m; };
MHX.canSend = function (tag, dia) { if (/^(GRP|GRP연결구|천공)$/.test(tag)) return true; return !!(SRV || CAN)[MHX.baseOf(tag, dia)] && !ODD.test(S(dia)); };
MHX.tagOf = function (base, dia) { return !base ? '' : (/^(GRP|GRP연결구|천공)$/.test(base) ? base : base + '(' + (dia || '') + ')'); };

/* ---------- 글자 도우미 ---------- */
var S = function (v) { return String(v === null || v === undefined ? '' : v).replace(/\u00a0/g, ' ').trim(); };
var NS = function (v) { return S(v).replace(/\s+/g, ''); };
function num(v) { var m = S(v).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null; }
function rnd(n, d) { return Number(Number(n).toFixed(d === undefined ? 3 : d)); }
MHX.num = num;

function innerOf(t) {
  var s = NS(t); if (!s) return 0;
  var m = s.match(/(?:^|\D)(600|900|1200|1500|1800|2100)(?:\D|$)/); if (m) return +m[1];
  if (/소형/.test(s)) return 600;
  m = s.match(/([1-5])(?:\.0+)?호/) || s.match(/^\(?([1-5])(?:\.0+)?\)?(?:맨홀.*)?$/);
  return m ? [0, 900, 1200, 1500, 1800, 2100][+m[1]] : 0;
}
/* 높이 글자 → mm. 1.35 / H= 2.90 M / 1350 모두 */
function heightOf(t) {
  var n = num(S(t).replace(/^[Hh]\s*[:=]?\s*/, '')); if (!n || n <= 0) return { mm: 0 };
  if (n < 15) return { mm: Math.round(n * 1000) };
  if (n >= 300 && n <= 15000) return { mm: Math.round(n), conv: 1 };
  return { mm: Math.round(n * 1000), odd: 1 };
}
function cleanCo(x) { return S(x).replace(/^[\s:：/·,-]+|[\s:：/·,-]+$/g, '').replace(/\s{2,}/g, ' '); }
var CO_RE = /\(주\)|㈜|주식회사|건설|건업|토건|토목|개발|이엔씨|이엔지|산업|산자|기업|종합|콘텍|엔지니어링|환경|테크|상사|조경|시스템/;
var OURS = /스페이스프로|성원산업|예연산업|\(주\)영화|㈜영화|주식회사영화/;
/* '상호:○○ 담당:○○ 연락처:010…' · '정민건설 / 정한준 / 010…' · '장원토목 서지완차장(010-…)' · '김승욱 010-…' */
function contactOf(t) {
  var s = S(t).replace(/[\r\n]+/g, ' '), o = { company: '', contact: '', phone: '' };
  var ph = s.match(/(01[016789])[.\-\s)]*(\d{3,4})[.\-\s]*(\d{4})/) || s.match(/(0\d{1,2})[.\-\s)]*(\d{3,4})[.\-\s]*(\d{4})/);
  if (ph) { o.phone = ph[1] + '-' + ph[2] + '-' + ph[3]; s = s.replace(ph[0], ' '); }
  var m = s.match(/상\s*호\s*[:：]\s*(.*?)(?=\s*[,/]?\s*(?:담\s*당|연\s*락|$))/); if (m) o.company = cleanCo(m[1]);
  m = s.match(/담\s*당(?:\s*자)?\s*[:：]\s*(.*?)(?=\s*[,/]?\s*(?:연\s*락|전\s*화|H\.?P|상\s*호|$))/i); if (m) o.contact = cleanCo(m[1]);
  if (!o.company && !o.contact && !/상\s*호\s*[:：]|담\s*당\s*[:：]/.test(s)) {
    s = s.replace(/연\s*락\s*처|전\s*화|H\.?P\.?|[HT]\s*[:：]|\(\s*\)|[()]\s*$/gi, ' ').replace(/\(\s*$/, ' ');
    var tk = s.split(/\s*[\/,|]\s*|\s{1,}/).map(cleanCo).filter(function (x) { return x && x !== '(' && x !== ')'; });
    tk.forEach(function (x) { x = x.replace(/[()]+$/, function (p) { return /\(주$|\(유$/.test(x.slice(0, -1)) ? p : ''; }); if (!o.company && (CO_RE.test(x))) o.company = x; else if (!o.contact && /^[가-힣]{2,4}(?:과장|차장|부장|대리|소장|사장|팀장|이사|주임|기사|실장|대표|반장|님)?$/.test(x) && x !== o.company) o.contact = x; else if (o.contact && /^(과장|차장|부장|대리|소장|사장|팀장|이사|주임|기사|실장|대표)$/.test(x)) o.contact += ' ' + x; });
  }
  return o;
}
MHX.contactOf = contactOf;

/* ---------- 관종 글자 → 스페이스프로 관종 ----------
   부장님 방식: PE관은 '타관'이 아니라 GRP + 두께보강(외경)으로 넣음 */
var MAKER = ['뉴보텍', '용전', '신우', '홍일', '두리', '건화', '건설화성', '유영', '평화', '고리', '새한', '대원', '삼진', '대림', '한미', '세종', '만평', '남정', '중원', '픽슨'];
MHX.pipeOf = function (raw) {
  var t = S(raw).replace(/[\r\n]+/g, ' '), s = NS(t).replace(/P\.?V\.?C\.?/gi, 'PVC').replace(/P\.?E\.?(?=관|이중|삼중|다중|$)/gi, 'PE').toUpperCase();
  var r = { src: t, base: '', kind: '', lv: '', m: '', cands: [], outer: false };
  if (!s || /^[-–—.]*$/.test(s)) return r;
  var mk = MAKER.filter(function (x) { return s.indexOf(x) >= 0; })[0] || '';
  var all = function (re) { var o = []; MHX.GROUPS.forEach(function (g) { g[1].forEach(function (p) { if (re.test(p[0].replace(/\s/g, '').toUpperCase())) o.push(p[0]); }); }); return o; };
  var pick = function (kind, re) {
    r.kind = kind; r.cands = all(re);
    var mine = mk ? r.cands.filter(function (x) { return x.indexOf(mk) >= 0; }) : [];
    if (mine.length) { r.base = mine[0]; if (mine.length > 1) { r.lv = 'warn'; r.m = '주문서: “' + t + '”. 같은 회사 제품이 여러 개라 확인해 주세요'; } }
    else if (kind === 'PVC이중벽') r.base = r.cands[0];   // 뉴보텍·용전DRP는 특별한 경우가 아니면 같은 것으로 봄(부장님 2027-01-01)
    else { r.base = r.cands[0] || ''; r.lv = 'warn'; r.m = '주문서: “' + t + '”. 회사 이름이 없어 많이 쓰신 ' + (r.base.split('_')[0] || '') + '로 넣었어요'; }
  };
  if (/천공/.test(s)) { r.base = '천공'; r.kind = '천공'; return r; }
  if (/한국화이바|스페이스프로|GRP|유리섬유|화이바|FRP/.test(s)) { r.base = 'GRP'; r.kind = 'GRP'; if (/20000|2-4/.test(s)) r.grp = '하수2-4'; else if (/10000|1-4/.test(s)) r.grp = '하수1-4'; return r; }
  if (/파형강관/.test(s)) { pick('파형강관', /파형강관/); return r; }
  if (/주철/.test(s)) { pick('주철', /주철/); return r; }
  if (/STS|SUS|스텐|스테인|강관/.test(s)) { pick('STS', /STS파이프/); return r; }
  if (/HI-?VG2|VG2/.test(s)) { pick('내충격', /내충격.*VG2/); return r; }
  if (/HI-?VG|VG1|내충격|HIVP|HI-VP/.test(s)) { pick('내충격', /HI-?VP/.test(s) ? /HI-VP/ : /내충격.*VG/); return r; }
  if (/PVC.*(이중|DC)|고강성/.test(s)) { pick('PVC이중벽', /고강성/); return r; }
  if (/PE|다중벽|삼중벽|이중벽|벽관/.test(s)) { r.kind = 'PE'; r.base = 'GRP'; r.outer = true; r.cands = all(/PE|다중벽|삼중벽|이중벽(?!하수)/).filter(function (x) { return !/PVC/.test(x); }); return r; }
  if (/PVC/.test(s)) { r.kind = 'PVC'; r.cands = all(/PVC/); r.lv = 'err'; r.m = '주문서: “' + t + '”. 이중벽관인지 내충격인지 골라 주세요'; return r; }
  return r;   // 도로 이름 등 관종이 아닌 글자
};

/* ---------- 1부-가. 엑셀 읽기 ---------- */
/* 시트 → rows[r][c] = {t:보이는 글자, v:원래 값} */
MHX.gridOf = function (XLSX, ws) {
  var ref = ws['!ref']; if (!ref) return [];
  var R = XLSX.utils.decode_range(ref), rows = [], maxR = Math.min(R.e.r, 600), maxC = Math.min(R.e.c, 40);
  for (var r = 0; r <= maxR; r++) { var row = []; for (var c = 0; c <= maxC; c++) { var x = ws[XLSX.utils.encode_cell({ r: r, c: c })]; row.push(x ? { t: S(x.w !== undefined ? x.w : x.v), v: x.v } : null); } rows.push(row); }
  return rows;
};
function metaFromGrid(g, firstBlock) {
  var m = { project: '', address: '', company: '', contact: '', phone: '', notes: [], src: {} };
  var end = Math.min(firstBlock < 0 ? g.length : firstBlock, g.length);
  var right = function (r, c) { for (var k = c + 1; k < (g[r] || []).length; k++) { var x = g[r][k]; if (x && x.t) return { t: x.t, r: r, c: k }; } return null; };
  for (var r = 0; r < end; r++) for (var c = 0; c < (g[r] || []).length; c++) {
    var x = g[r][c]; if (!x || !x.t) continue; var k = NS(x.t), v;
    if (/^(현장명|공사명)[:：]?$/.test(k) && !m.project) { v = right(r, c); if (v && !/^(연락처|현장주소|발주일)$/.test(NS(v.t))) { m.project = S(v.t).replace(/\s*\n\s*/g, ' '); m.src.project = v; } }
    else if (/^(연락처|담당자|거래처)[:：]?$/.test(k) && !m.company && !m.contact) { v = right(r, c); if (v) { var o = contactOf(v.t); m.company = o.company; m.contact = o.contact; m.phone = o.phone; m.src.contact = v; } }
    else if (/^(현장주소|납품장소|하차지)[:：]?$/.test(k) && !m.address) { v = right(r, c); if (v) m.address = S(v.t).replace(/\s*\n\s*/g, ' '); }
    else if (/^\*?특이사항[:：]?$/.test(k)) {
      for (var q = r; q < end; q++) for (var d = c; d <= c + 7; d++) { if (q === r && d === c) continue; var y = g[q] && g[q][d]; if (!y || !y.t) continue; var s = S(y.t).replace(/\s*\n\s*/g, ' ');
        if (/^\d+\.?(?:0+)?\.?$/.test(NS(s)) || /^(맨홀|소형|[1-5]호|소형맨홀.*|[1-5]호맨홀\(D\d+\))$/.test(NS(s)) || /^(600|900|1200|1500|1800|2100)$/.test(NS(s)) || /^\*\s*h1?는/.test(s)) continue;
        if (m.notes.indexOf(s) < 0) { m.notes.push(s); if (!m.src.notes) m.src.notes = { r: q, c: d }; } }
    }
  }
  return m;
}
MHX.readGrid = function (g, sheet) {
  var blocks = [], first = -1, T = function (r, c) { var x = g[r] && g[r][c]; return x ? S(x.t) : ''; }, last = { inner: 0 };
  for (var r = 0; r < g.length; r++) {
    var row = g[r] || [], cols = [], cO = -1, cL = -1, cN = -1, cQ = -1;
    for (var c = 0; c < row.length; c++) { var h = NS(T(r, c)).toUpperCase(); if (!h) continue;
      if (h === 'OUT') { cO = c; cols.push({ c: c, use: 'OUT' }); } else if (/^IN\d*$/.test(h)) cols.push({ c: c, use: 'IN' }); else if (h === '부관') cols.push({ c: c, use: '부관' });
      else if (/^사다리/.test(h)) cL = c; else if (/^맨홀(NO|번호)/.test(h)) cN = c; else if (h === '수량') cQ = c; }
    if (cO < 0 || cols.length < 2) continue;
    if (first < 0) first = r;
    var rD = -1, rH = -1, cD = -1, cM = -1, hUnit = '';
    for (var q = r + 1; q <= r + 5 && q < g.length; q++) for (var k = 0; k < cO; k++) { var w = NS(T(q, k));
      if (/^D\(?mm\)?$/i.test(w) || (w === '관경' && rD < 0)) { if (rD < 0) rD = q; if (/^D/i.test(w)) cD = k; if (w === '관경') cM = k; } else if (rD >= 0 && q > rD && q <= rD + 1 && /^h\(?(m|mm)?\)?$/i.test(w)) { rH = q; if (/mm/i.test(w)) hUnit = 'mm'; if (w === 'h' || /^h\(/.test(w)) { if (k > cD && cM < 0) cM = cM; } } }
    if (rD < 0) continue; if (rH < 0) rH = rD + 1; if (cD < 0) cD = Math.max(1, (cM > 0 ? cM : cO) - 1);
    var ref = function (rr, cc) { return T(rr, cc) ? { s: sheet, r: rr, c: cc } : null; };
    var b = { src: {}, cols: [], row: r, hUnit: hUnit };
    // 호수: 머리줄에서 '분기관' 왼쪽 · 번호: NO.n
    for (k = 0; k < cO; k++) { w = T(r, k); if (!w) continue; if (/^no\.?\s*\d*$/i.test(NS(w))) { b.no = num(w); continue; } if (/분기관|관종|각도/.test(NS(w))) break; if (!b.hosu) { b.hosu = w; b.src.inner = ref(r, k); } }
    // 높이: D(mm) 왼쪽 · 구수: h 줄의 왼쪽
    for (k = cD - 1; k >= 0; k--) { w = T(rD, k); if (w && !/^no/i.test(w)) { b.H = w; b.src.H = ref(rD, k); break; } }
    for (k = cD - 1; k >= 0; k--) { w = T(rH, k); if (w && !/^no/i.test(w)) { b.gu = w; b.src.gu = ref(rH, k); break; } }
    // 관종 글자: D(mm)와 OUT(또는 '관경') 사이
    var pe = cM > cD ? cM : cO, pt = []; for (q = rD; q <= rH; q++) for (k = cD + 1; k < pe; k++) { w = T(q, k); if (w && !/^(관경|h|h\(m\)|h\(mm\)|-|각도)$/i.test(NS(w))) { pt.push(w); if (!b.src.pipe) b.src.pipe = ref(q, k); } }
    b.pipe = pt.join('\n');
    cols.forEach(function (x) { b.cols.push({ use: x.use, ang: T(r + 1, x.c), dia: T(rD, x.c), h: T(rH, x.c), src: { ang: ref(r + 1, x.c), dia: ref(rD, x.c), h: ref(rH, x.c) } }); });
    if (cL >= 0) { b.lad = T(r + 1, cL); b.src.lad = ref(r + 1, cL); if (/없음/.test(T(r, cL))) b.noLad = 1; }
    if (cN >= 0) { var ps = []; for (q = r + 1; q <= rH; q++) { w = T(q, cN); if (w) { ps.push(w); if (!b.src.mh) b.src.mh = ref(q, cN); } } b.mh = ps; }
    if (cQ >= 0) { b.qty = num(T(rD, cQ)); b.src.qty = ref(rD, cQ); if (cN < 0) { w = T(rD, cQ + 1); if (w) { b.mh = [w]; b.src.mh = ref(rD, cQ + 1); } } }
    blocks.push(b);
  }
  return { meta: metaFromGrid(g, first), blocks: blocks };
};

/* ---------- 1부-나. PDF 읽기 (글자 위치로 칸을 찾음) ----------  toks: [{p,x,y,w,h,t}] (y는 위→아래) */
MHX.readPdf = function (toks) {
  var out = { meta: { project: '', address: '', company: '', contact: '', phone: '', notes: [], src: {} }, blocks: [] };
  var byP = {}; toks.forEach(function (t) { (byP[t.p] = byP[t.p] || []).push(t); });
  Object.keys(byP).sort(function (a, b) { return a - b; }).forEach(function (p) {
    var T = byP[p], cx = function (t) { return t.x + t.w / 2; }, heads = T.filter(function (t) { return NS(t.t).toUpperCase() === 'OUT'; }).sort(function (a, b) { return a.y - b.y; });
    var box = function (a) { if (!a.length) return null; var x0 = Math.min.apply(0, a.map(function (t) { return t.x; })), y0 = Math.min.apply(0, a.map(function (t) { return t.y - t.h; })), x1 = Math.max.apply(0, a.map(function (t) { return t.x + t.w; })), y1 = Math.max.apply(0, a.map(function (t) { return t.y; })); return { p: +p, x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
    var txt = function (a) { return a.sort(function (m, n) { return Math.abs(m.y - n.y) > 4 ? m.y - n.y : m.x - n.x; }).map(function (t) { return S(t.t); }).join(' ').trim(); };
    // 머리 정보 (첫 장 첫 칸 위)
    var top = heads.length ? heads[0].y - 12 : 1e9;
    if (!out.meta.project) T.filter(function (t) { return t.y < top; }).forEach(function (t) {
      var k = NS(t.t), line = T.filter(function (u) { return u !== t && Math.abs(u.y - t.y) <= 7 && u.x > t.x; }), v = txt(line);
      if (/^(현장명|공사명)$/.test(k)) { out.meta.project = v; out.meta.src.project = box(line); }
      else if (/^연락처$/.test(k)) { var o = contactOf(v); out.meta.company = o.company; out.meta.contact = o.contact; out.meta.phone = o.phone; out.meta.src.contact = box(line); }
      else if (/^현장주소$/.test(k)) out.meta.address = v;
      else if (/특이사항$/.test(k)) { var ys = {}; T.forEach(function (u) { if (u.y > t.y + 5 && u.y < top - 4 && u.x >= t.x - 6) { var ky = Object.keys(ys).filter(function (z) { return Math.abs(z - u.y) <= 4; })[0] || u.y; (ys[ky] = ys[ky] || []).push(u); } });
        Object.keys(ys).sort(function (a, b) { return a - b; }).forEach(function (y) { var s = txt(ys[y]); if (s && !/^\d+\.?$/.test(NS(s)) && !/^\*\s*h1?는/.test(s)) { out.meta.notes.push(s); if (!out.meta.src.notes) out.meta.src.notes = box(ys[y]); } }); }
    });
    heads.forEach(function (hd, i) {
      var y0 = hd.y, y1 = heads[i + 1] ? heads[i + 1].y - 3 : y0 + 66, B = T.filter(function (t) { return t.y > y0 - 9 && t.y < y1; });
      var hs = B.filter(function (t) { return Math.abs(t.y - y0) <= 4 && (/^IN\s*\d*$/i.test(S(t.t)) || NS(t.t) === '부관' || t === hd); }).sort(function (a, b) { return a.x - b.x; }); if (hs.length < 2) return;
      var gap = (cx(hs[hs.length - 1]) - cx(hs[0])) / (hs.length - 1), lad = B.filter(function (t) { return /^사다리/.test(NS(t.t)) && Math.abs(t.y - y0) <= 9; })[0], mhH = B.filter(function (t) { return /맨홀NO/i.test(NS(t.t)); })[0];
      var dl = B.filter(function (t) { return /^D\(?mm/i.test(NS(t.t)); })[0], gl = B.filter(function (t) { return NS(t.t) === '관경'; })[0], rD = (gl || dl || {}).y; if (!rD) return;
      var hl = B.filter(function (t) { return /^h(\(.*\))?$/i.test(NS(t.t)) && t.y > rD + 5; }).sort(function (a, b) { return b.x - a.x; })[0], rH = hl ? hl.y : rD + 19;
      var near = function (X, a, b) { return B.filter(function (t) { return t.y > a && t.y <= b && Math.abs(cx(t) - X) < gap * 0.48; }); };
      var b = { src: {}, cols: [], page: +p, hUnit: hl && /mm/i.test(hl.t) ? 'mm' : '' }, lx = dl ? dl.x : hd.x - 130, labR = (gl || hl || hd).x - 2;
      var L = B.filter(function (t) { return t.x < lx - 2; }), a = L.filter(function (t) { return /호\s*맨홀|소형|맨홀\s*\(/.test(t.t); }); if (a.length) { b.hosu = txt(a); b.src.inner = box(a); }
      a = L.filter(function (t) { return Math.abs(t.y - rD) <= 5 && !/^NO/i.test(t.t) && t.x > 55; }); if (a.length) { b.H = txt(a); b.src.H = box(a); }
      a = L.filter(function (t) { return t.y > rD + 6 && /구/.test(t.t); }); if (a.length) { b.gu = txt(a); b.src.gu = box(a); }
      a = B.filter(function (t) { return dl && t.x > dl.x + dl.w && cx(t) < labR && t.y > rD - 6 && t.y < rH + 9 && !/^(관경|h|H \(M\)|h\(M\)|D\(mm\))$/i.test(S(t.t)) && !/^H\s*\(/i.test(S(t.t)); }); b.pipe = txt(a); if (a.length) b.src.pipe = box(a);
      hs.forEach(function (h) { var X = cx(h), A = near(X, y0 + 5, rD - 6), D = near(X, rD - 6, rD + 6), H = near(X, rD + 9, y1); b.cols.push({ use: h === hd ? 'OUT' : (NS(h.t) === '부관' ? '부관' : 'IN'), ang: txt(A), dia: txt(D), h: txt(H), src: { ang: /\d/.test(txt(A)) ? box(A) : null, dia: box(D), h: box(H) } }); });
      if (lad) { a = near(cx(lad), y0 + 5, rD - 6); b.lad = txt(a); if (/\d/.test(b.lad)) b.src.lad = box(a); }
      if (mhH) { a = B.filter(function (t) { return t !== mhH && t.y > mhH.y + 4 && Math.abs(cx(t) - cx(mhH)) < 38; }).sort(function (m, n) { return m.y - n.y; }); b.mh = a.map(function (t) { return S(t.t); }); b.src.mh = box(a.filter(function (t) { return !/^OS-[\d-]+$/i.test(NS(t.t)); })); }
      out.blocks.push(b);
    });
  });
  return out;
};

/* ---------- 1부-다. 읽은 칸 → 맨홀 한 개 ---------- */
function mhName(ps) {
  var o = ''; (ps || []).forEach(function (p) { String(p).split(/\n/).forEach(function (x) { x = S(x); if (!x || /^OS-[\d-]+$/i.test(NS(x)) || x.length > 25 || /^(차도|보도|마감캡)$/.test(x)) return; o += (!o || /-$/.test(o) || /^[-(]/.test(x)) ? x : ' ' + x; }); });
  return o.replace(/\bOS-[\d-]+\b/gi, '').trim();
}
MHX.itemOf = function (b) {
  var H = heightOf(b.H), cols = b.cols || [], out = cols.filter(function (c) { return c.use === 'OUT'; })[0] || {}, oD = num(out.dia) || 0;
  if (oD < 50 && !H.mm) return null;   // 빈 양식 칸
  if (!H.mm && !innerOf(b.hosu) && !mhName(b.mh)) return null;   // 호수·높이·번호가 모두 없는 남은 칸
  if (oD < 50 && !(b.cols || []).some(function (c) { return (num(c.dia) || 0) >= 50 || (c.use !== 'OUT' && num(c.ang) > 0); })) return null;   // 관경이 하나도 없는 칸
  var gu = num(S(b.gu).replace(/형태\s*=?/, '')) || 0; if (gu > 6) gu = 0;
  var ins = cols.filter(function (c) { return c.use !== 'OUT'; }), full = ins.filter(function (c) { return (num(c.dia) || 0) >= 50; });
  var half = ins.filter(function (c) { return full.indexOf(c) < 0 && num(c.ang) !== null && (num(c.ang) > 0); });
  var use = gu && gu === 1 + full.length ? full : ins.filter(function (c) { return full.indexOf(c) >= 0 || half.indexOf(c) >= 0; });
  var hs = cols.map(function (c) { return num(c.h); }).filter(function (x) { return x !== null; }), mm = b.hUnit === 'mm' || hs.some(function (x) { return x >= 10; });
  var hv = function (c) { var n = num(c.h); return n === null ? null : (mm ? n / 1000 : n); }, oH = hv(out) || 0;
  // 관종: '유출관: 강관 / 유입관1: PE이중벽관' 처럼 관마다 적힌 경우
  var per = {}, pt = S(b.pipe); pt.split(/\n/).forEach(function (ln) { var m = ln.match(/(유출관|OUT|유[입인]관|IN)\s*(\d?)\s*[:：]\s*(.+)/i); if (m) per[/유출|OUT/i.test(m[1]) ? 'OUT' : 'IN' + (m[2] || 1)] = S(m[3]); });
  var hasPer = Object.keys(per).length > 0, whole = hasPer ? '' : pt.replace(/\n/g, ' ');
  var it = { innerDia: innerOf(b.hosu), heightMm: H.mm, gu: gu, ladder: num(b.lad) === null ? '' : String(num(b.lad)), mhNo: mhName(b.mh), pipeText: pt, conv: H.conv || H.odd || 0, mmStep: mm, noLad: b.noLad || 0, qty: b.qty || 1, src: b.src || {} };
  it.src.hosuText = S(b.hosu);
  var mk = function (c, key, isOut) { var h = hv(c), p = MHX.pipeOf(hasPer ? per[key] : whole), a = num(c.ang); return { usageLabel: isOut ? 'OUT' : (c.use === '부관' ? '부관' : 'IN'), angle: a === null ? (isOut ? '0' : '') : String(rnd(a, 1)), dia: (num(c.dia) || 0) >= 15 ? String(Math.round(num(c.dia))) : '', dancha: isOut ? '0' : String(h === null ? 0 : rnd(h >= oH ? h - oH : h)), noStep: !isOut && h === null, pipe: p, src: c.src || {} }; };
  it.out = mk(out, 'OUT', true); it.ins = use.map(function (c, i) { return mk(c, 'IN' + (ins.indexOf(c) + 1), false); });
  // IN은 각도가 작은 것부터 (부장님 주문의 97%가 이 순서). 부관은 짝이 되는 IN 바로 뒤
  var was = it.ins.map(function (x) { return x.angle; }).join();
  it.ins = it.ins.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { var p = a.x.angle === '' ? 999 : +a.x.angle, q = b.x.angle === '' ? 999 : +b.x.angle; return p - q || (a.x.usageLabel === '부관') - (b.x.usageLabel === '부관') || a.i - b.i; }).map(function (z) { return z.x; });
  it.sorted = was !== it.ins.map(function (x) { return x.angle; }).join();
  return it;
};
/* 엑셀 전체: 시트마다 읽고, 예시·설명서·숨긴 시트는 빼고 고름 */
MHX.readBook = function (XLSX, wb) {
  return wb.SheetNames.map(function (n, i) {
    var info = (wb.Workbook && wb.Workbook.Sheets && wb.Workbook.Sheets[i]) || {}, g = MHX.gridOf(XLSX, wb.Sheets[n]), r = MHX.readGrid(g, n), items = [];
    r.blocks.forEach(function (b) { var it = MHX.itemOf(b); if (it) { it.no = b.no || items.length + 1; items.push(it); } });
    var m = r.meta, skip = info.Hidden ? '숨김' : ((/부북마을|석남천월류수/.test(m.project) || /^011-123-4567$|^000/.test(m.phone)) ? '견본' : (/예시|샘플|설명서/.test(n) ? '예시' : ''));
    return { name: n, grid: g, merges: wb.Sheets[n]['!merges'] || [], colw: wb.Sheets[n]['!cols'] || [], meta: m, items: items, skip: skip, on: !skip && items.length > 0 };
  }).map(function (x, i, all) {
    if (!all.some(function (y) { return y.on; }) && x.skip === '예시' && x.items.length) x.on = true;   // '예시' 시트에 진짜 주문을 적어 보낸 경우
    return x;
  }).map(function (x, i, all) {
    if (x.on && !x.meta.project && !x.meta.company && all.some(function (y) { return y !== x && y.on && (y.meta.project || y.meta.company); })) x.on = false;   // 현장·상호가 빈 시트는 지난 양식
    return x;
  });
};

/* ---------- 1부-라. 점검 ----------
   items: 화면의 portalManholeItems, meta:{project,company,contact,phone,etc,deliv}
   돌려주는 값: [{i, k, lv:'err'|'warn', g:묶음 이름, m:설명}]  i=-1은 위쪽 공통 칸 */
var near = function (a, b) { var d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
MHX.check = function (items, meta) {
  var F = [], add = function (i, k, lv, g, m) { F.push({ i: i, k: k, lv: lv, g: g, m: m }); }; meta = meta || {};
  if (!S(meta.project)) add(-1, 'project', 'err', '공사명', '공사명이 비어 있어요');
  if (!S(meta.company)) add(-1, 'company', 'err', '시공사', '시공사명이 비어 있어요');
  if (!S(meta.contact) || !S(meta.phone)) add(-1, !S(meta.contact) ? 'contact' : 'phone', 'warn', '담당자', '담당자나 연락처가 비어 있어요');
  if (/외경|관종|벽관|사다리|뚜껑|인버|수정|각도|연결구|즉시|긴급/.test(S(meta.notes))) add(-1, 'etc', 'warn', '특이사항', '주문서 특이사항을 기타사항에 옮겼어요. 아래 칸에도 맞게 들어갔는지 봐 주세요');
  // OUT 연결구 삽입 = TYPE (A) (부장님 2027-01-01 확정) → 자동으로 O·(A). 사람이 X로 바꿨을 때만 물어봄
  if (/연결구\s*삽입/.test(S(meta.notes)) && meta.coup === 'X') add(-1, 'coup', 'warn', 'TYPE', '주문서에 “OUT 연결구 삽입”이 있는데 X로 되어 있어요. 삽입이면 O로 바꿔 주세요 (TYPE A)');
  var dv = S(meta.deliv).replace(/\D/g, ''); if (!dv) add(-1, 'deliv', 'warn', '납기일자', '납기일자가 비어 있어요'); else if (meta.today && dv < meta.today) add(-1, 'deliv', 'err', '납기일자', '납기일자가 지난 날짜예요');
  var seen = {};
  items.forEach(function (it, i) {
    var x = it.mhx || {}, D = num(it.innerDia) || 0, H = num(it.heightMm) || 0, hm = H / 1000, oD = num(it.outDia) || 0;
    var ins = (it.inBranches || []).map(function (b, s) { return { b: b, s: s }; }).filter(function (z) { return z.b && (z.b.usageLabel || z.b.dia); });
    if (it.hMissing || !H) add(i, 'H', 'err', '높이', '높이가 없어요');
    else { if (x.conv) add(i, 'H', 'warn', '높이', '주문서 글자 “' + S(x.srcH) + '”를 ' + hm + 'm로 읽었어요'); if (hm < 0.8 || hm > 6.5) add(i, 'H', 'warn', '높이', '높이 ' + hm + 'm — 평소 넣으시던 범위(0.8~6.5m)를 벗어나요'); }
    if (!HO[D] && it.hosuLabel !== '기타') add(i, 'inner', 'err', '주관경', '맨홀 호수를 못 읽었어요');
    if (!S(it.mhNo)) add(i, 'mh', 'warn', '맨홀번호', '맨홀번호가 비어 있어요');
    else { if (x.autoNo) add(i, 'mh', 'warn', '맨홀번호', '주문서에 번호가 없어 ' + it.mhNo + '로 넣었어요'); var key = NS(it.mhNo); if (seen[key] !== undefined) add(i, 'mh', 'warn', '맨홀번호', '맨홀번호가 ' + (seen[key] + 1) + '번과 같아요'); else seen[key] = i; }
    if (x.gu && x.gu !== 1 + ins.length) add(i, 'gu', 'err', '분기관수', '주문서에는 ' + x.gu + '구인데 관경이 적힌 관은 ' + (1 + ins.length) + '개예요');
    if (x.qty > 1) add(i, 'gu', 'warn', '수량', '주문서 수량이 ' + x.qty + '개예요. 같은 맨홀이면 [복사]로 늘려 주세요');
    var one = function (k, lab, d, a, tag, rf, px, isOut, dc) {
      if (!d) add(i, k + 'dia', 'err', '관경', lab + ' 관경이 없어요');
      else { var mx = MHX.MAXDIA[D]; if (D && d >= D) add(i, k + 'dia', 'err', '관경', lab + ' 관경 ' + d + '이 맨홀(' + D + ')보다 커요'); else if (mx && d > mx) add(i, k + 'dia', 'warn', '관경', (HO[D] || D) + '에 ' + d + ' 관은 지금까지 넣은 적이 없어요 (가장 큰 것 ' + mx + ')'); if (MHX.DIAS.indexOf(d) < 0) add(i, k + 'dia', 'err', '관경', '관경 ' + d + '은 스페이스프로 목록에 없어요'); }
      if (!isOut) { if (S(a) === '') add(i, k + 'ang', 'err', '각도', lab + ' 각도가 없어요'); else if (+a < 0 || +a >= 360) add(i, k + 'ang', 'err', '각도', lab + ' 각도 ' + a + '는 0~359 사이가 아니에요'); else if (near(+a, 0) < 25) add(i, k + 'ang', 'warn', '각도', lab + ' 각도 ' + a + '°가 OUT(0°)과 너무 가까워요'); }
      else if (S(a) !== '' && +a !== 0) add(i, k + 'ang', 'warn', '각도', 'OUT 각도는 보통 0°예요');
      if (!S(tag)) add(i, k + 'pk', 'err', '관종', lab + (px && px.m ? ' 관종 — ' + px.m : ' 관종이 주문서에 없어요. 거래처에 물어보고 골라 주세요'));
      else {
        if (px && px.lv === 'warn' && !px.set) add(i, k + 'pk', 'warn', '관종', lab + ' ' + px.m);
        var r = num(rf) || 0; if (tag === 'GRP' && px && px.outer && !r) add(i, k + 'rf', 'err', '외경', lab + ' “' + px.src + '” → GRP로 넣었어요. 외경을 넣어 주세요');
        if (tag === 'GRP' && !r && !(px && px.outer) && !/부관/.test(lab) && meta.grp === '없음') add(i, k + 'rf', 'warn', '외경', lab + '이 GRP인데 외경도 GRP관 종류도 없어요');
        if (r && d && (r <= d || r > d * 1.35)) add(i, k + 'rf', 'warn', '외경', lab + ' 외경 ' + r + '이 관경 ' + d + '에 맞지 않아 보여요');
        if (r && !/^GRP/.test(tag)) add(i, k + 'rf', 'warn', '외경', lab + '은 타관이라 두께보강을 비워 두는 게 보통이에요');
      }
      if (!isOut && dc > 0 && H && dc >= hm) add(i, k + 'dc', 'err', '단차', lab + ' 단차 ' + dc + 'm가 맨홀 높이(' + hm + 'm)보다 커요');
      else if (!isOut && H && d && dc > 0 && dc + d / 1000 > hm) add(i, k + 'dc', 'warn', '단차', lab + ' 단차 ' + dc + 'm에 관경을 더하면 맨홀 위로 나와요');
    };
    one('out.', 'OUT', oD, it.outAngle, it.outPkindCat, it.outReinforce, x.out, true, 0);
    ins.forEach(function (z) { var b = z.b, lab = (b.usageLabel || 'IN') + (ins.length > 1 ? ' ' + (z.s + 1) : ''); one('in' + z.s + '.', lab, num(b.dia) || 0, b.angle, b.pkindCategory || b.tagwanItem, b.reinforce, b.mhx, false, num(b.dancha) || 0);
      var d = num(b.dia) || 0; if (d && oD && d > oD && b.usageLabel !== '부관') add(i, 'in' + z.s + '.dia', 'warn', '관경', lab + ' ' + d + '이 OUT ' + oD + '보다 커요');
      ins.forEach(function (y) { if (y.s >= z.s || S(b.angle) === '' || S(y.b.angle) === '') return; var pair = (b.usageLabel === '부관') !== (y.b.usageLabel === '부관'); if (!pair && near(+b.angle, +y.b.angle) < 15 && Math.abs((num(b.dancha) || 0) - (num(y.b.dancha) || 0)) < d / 1000) add(i, 'in' + z.s + '.ang', 'warn', '각도', lab + ' 각도가 IN ' + (y.s + 1) + '과 겹쳐 보여요 (' + y.b.angle + '° / ' + b.angle + '°)'); });
      if (b.usageLabel === '부관' && !ins.some(function (y) { return y.b.usageLabel === 'IN' && near(+y.b.angle, +b.angle) < 2; })) add(i, 'in' + z.s + '.ang', 'warn', '부관', '부관과 같은 각도의 IN이 없어요');
    });
    if (S(it.ladderAngle) !== '') { var la = +it.ladderAngle; var hit = ins.filter(function (z) { return S(z.b.angle) !== '' && near(la, +z.b.angle) < 20; })[0]; if (hit) add(i, 'lad', 'warn', '사다리', '사다리 ' + la + '°가 ' + (hit.b.usageLabel || 'IN') + ' ' + hit.b.angle + '° 바로 위예요'); else if (near(la, 0) < 20) add(i, 'lad', 'warn', '사다리', '사다리가 OUT 바로 위예요'); }
    if (x.sorted) add(i, 'in0.ang', 'note', '순서', 'IN을 각도가 작은 것부터 놓았어요 (원본과 칸 순서가 달라요)');
  });
  var ns = items.reduce(function (n, it) { return n + ((it.inBranches || []).some(function (b) { return b && b.mhx && b.mhx.noStep && !(num(b.dancha) > 0); }) ? 1 : 0); }, 0);
  if (ns) { var f = -1, s = 0; items.some(function (it, i) { return (it.inBranches || []).some(function (b, j) { if (b && b.mhx && b.mhx.noStep && !(num(b.dancha) > 0)) { f = i; s = j; return true; } }); }); F.push({ i: f, k: 'in' + s + '.dc', lv: 'warn', g: '단차', all: 1, m: '단차가 안 적힌 맨홀이 ' + ns + '개라 0으로 넣었어요' }); }
  return F.filter(function (z) { var x = z.i >= 0 ? (items[z.i].mhx || {}) : (meta.ack ? { ack: meta.ack } : {}); z.id = z.k + '|' + z.m; return !(z.lv !== 'err' && x.ack && x.ack[z.id]); });
};

/* ============================================================================
   2부. 화면
   ============================================================================ */
if (typeof document === 'undefined') { if (typeof module !== 'undefined' && module.exports) module.exports = MHX; return; }

var st = MHX.st = { kind: '', files: '', sheets: [], cur: 0, pages: [], boxes: [], zoom: 1, flags: [], at: '', ack: {}, html: [], notes: '', mute: false };
var $ = function (id) { return document.getElementById(id); };
var esc = function (v) { return String(v === null || v === undefined ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
var items = function () { return root.portalManholeItems || []; };
var val = function (id) { var e = $(id); return e ? String(e.value || '').trim() : ''; };
var setv = function (id, v) { var e = $(id); if (e) e.value = v; };
var toast = function (m) { if (typeof root.showToast === 'function') root.showToast(m); };

var CSS = [
'#manholeOrderSection>div.mhx-wide{max-width:1480px !important}',
'#mhxWrap.on{display:flex;align-items:flex-start;gap:0}',
'#mhxForm{flex:1 1 0;min-width:0}',
'#mhxSrc{flex:0 0 var(--mhxw,42%);position:sticky;top:var(--mhxt,-8px);height:var(--mhxh,70vh);display:flex;flex-direction:column;background:#fff;border:1px solid #CBD5E1;border-radius:12px;overflow:hidden;min-width:0}',
'#mhxSrc[hidden],#mhxBarDrag[hidden],#mhxBar[hidden]{display:none !important}',
'#mhxBarDrag{flex:0 0 14px;align-self:stretch;cursor:col-resize;display:flex;justify-content:center;touch-action:none}#mhxBarDrag:before{content:"";width:4px;border-radius:4px;background:#CBD5E1;position:sticky;top:35vh;height:56px}',
'.mhx-sh{display:flex;gap:6px;align-items:center;padding:7px 10px;border-bottom:1px solid #E2E8F0;background:#F8FAFC;font-size:12.5px;font-weight:800;color:#0F172A}.mhx-sh b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'.mhx-sh button,.mhx-tabs button{border:1px solid #CBD5E1 !important;background:#fff;border-radius:7px !important;min-width:32px !important;height:30px !important;min-height:30px !important;padding:0 9px !important;font-size:13px !important;font-weight:800;color:#334155;cursor:pointer;white-space:nowrap}',
'.mhx-tabs{display:flex;gap:5px;padding:6px 10px;border-bottom:1px solid #E2E8F0;overflow-x:auto}.mhx-tabs button.cur{background:#1F5FD6;color:#fff;border-color:#1F5FD6}.mhx-tabs button.off{color:#94A3B8}',
'#mhxView{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;background:#E2E8F0;padding:8px}',
'#mhxView table{border-collapse:collapse;background:#fff;transform-origin:0 0;table-layout:fixed}#mhxView td{border:1px solid #D5DBE3;padding:1px 3px;font-size:12px;line-height:1.25;text-align:center;vertical-align:middle;color:#0F172A;white-space:pre-line;overflow:hidden;word-break:break-all}#mhxView td.used{background:#EAF2FF;font-weight:800;cursor:pointer}#mhxView td.hl{outline:3px solid #F97316;outline-offset:-2px;background:#FFEDD5}',
'.mhx-pg{position:relative;background:#fff;margin:0 auto 8px;box-shadow:0 1px 4px rgba(0,0,0,.15)}.mhx-pg canvas,.mhx-pg img{display:block;width:100%;height:auto}.mhx-bx{position:absolute;background:rgba(37,99,235,.10);border-radius:2px;cursor:pointer}.mhx-bx.hl{background:rgba(249,115,22,.22);outline:3px solid #F97316}',
'.mhx-head{width:100%;border-collapse:collapse;margin-bottom:10px;table-layout:fixed}.mhx-head th{width:88px;background:#F1F3F5;border:1px solid #CBD0D6;font-size:12.5px;font-weight:800;color:#111827;padding:4px 0;white-space:nowrap;letter-spacing:-.4px}.mhx-head td{border:1px solid #CBD0D6;padding:4px;background:#fff}',
'#mhxForm .mhx-head input,#mhxForm .mhx-head textarea,#mhxForm .mhx-all input,#mhxForm .mhx-all select{width:100%;box-sizing:border-box;border:1px solid #8A94A3 !important;border-radius:4px !important;background:#fff;color:#0F172A;font-size:13.5px !important;font-weight:600;padding:5px 7px !important;min-height:32px;height:auto;text-align:left;margin:0}#mhxForm .mhx-two input:first-child{flex:0 0 42%;width:42%}.mhx-head textarea{resize:vertical;line-height:1.45}.mhx-two{display:flex;gap:4px}',
'.mhx-all{border:1px solid #CBD5E1;border-radius:10px;background:#F8FAFC;padding:9px 10px;margin-bottom:12px}.mhx-all-t{font-size:13px;font-weight:900;color:#1E3A8A;margin-bottom:6px}.mhx-all-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:6px;margin-top:8px}.mhx-all-g label{font-size:11.5px;font-weight:800;color:#475569}',
'.mhx-dr{display:grid;grid-template-columns:64px minmax(0,1fr) 92px;gap:6px;align-items:center;margin-bottom:5px}.mhx-dr b{font-size:13.5px;color:#0F172A}.mhx-dr small{display:block;font-size:10.5px;color:#64748B;font-weight:700}.mhx-dr .ch{grid-column:2/4;display:flex;gap:5px;flex-wrap:wrap;font-size:11.5px;color:#64748B;align-items:center}.mhx-dr .ch button{border:1px solid #93C5FD;background:#EFF6FF;color:#1D4ED8;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:800;cursor:pointer}',
'.mhx-b{border:1px solid #9CA3AF;border-radius:6px;margin-bottom:12px;background:#fff;overflow-x:auto;scroll-margin:70px}.mhx-b table{border-collapse:collapse;width:100%;table-layout:fixed;min-width:var(--bw,600px)}.mhx-b th,.mhx-b td{border:1px solid #CBD0D6;padding:2px;text-align:center;font-size:12px;height:30px}.mhx-b th{background:#F1F3F5;font-weight:700;color:#111827;white-space:nowrap}.mhx-b th.no{font-size:14px;font-weight:900;color:#1E3A8A;background:#E8EEF9}',
'#mhxForm .mhx-b input,#mhxForm .mhx-b select{width:100%;box-sizing:border-box;height:27px;border:1px solid #8A94A3;border-radius:3px;background:#fff;color:#0F172A;font-size:12.5px;font-weight:700;text-align:center;padding:0 2px;min-width:0}#mhxForm .mhx-b select{text-align:left;padding-left:3px}.mhx-b td.e{background:#FAFAFA}.mhx-hw{display:flex;gap:2px}.mhx-hw select{flex:1.2}.mhx-hw input{flex:1}',
'#mhxForm.nar .mhx-b .pad{display:none}',
'.mhx-pk{position:relative;display:flex;align-items:center;min-height:27px;box-sizing:border-box;border:1px solid #8A94A3;border-radius:3px;background:#fff;padding:2px 12px 2px 4px;text-align:left;font-size:11.5px;font-weight:700;line-height:1.25;color:#0F172A;word-break:break-all}.mhx-pk:after{content:"▾";position:absolute;right:3px;top:50%;transform:translateY(-50%);font-size:10px;color:#475569}#mhxForm .mhx-b .mhx-pk select{position:absolute;inset:0;height:100%;opacity:0;cursor:pointer}#mhxForm .mhx-pk:has(select.mhx-now),#mhxForm .mhx-pk:has(select:focus){box-shadow:0 0 0 3px #F97316}',
'#mhxForm .mhx-b button{border:1px solid #CBD5E1 !important;background:#F8FAFC;border-radius:5px !important;font-size:12px !important;font-weight:800;color:#334155;flex:1 1 0;min-width:0 !important;width:auto;height:30px !important;min-height:30px !important;padding:0 !important;margin:0;cursor:pointer}#mhxForm .mhx-b button.del{color:#B91C1C}',
'#mhxForm .mhx-err{background:#FEE2E2 !important;border:2px solid #DC2626 !important;color:#7F1D1D !important}#mhxForm .mhx-warn{background:#FEF9C3 !important;border:2px solid #EAB308 !important}#mhxForm .mhx-now{box-shadow:0 0 0 3px #F97316 !important}',
'.mhx-msg{padding:6px 10px;font-size:12.5px;line-height:1.55;border-top:1px solid #E5E7EB}.mhx-msg div{display:flex;gap:6px;cursor:pointer}.mhx-msg .e{color:#B91C1C;font-weight:800}.mhx-msg .w{color:#854D0E}.mhx-msg .n{color:#64748B}',
'#mhxBar{position:sticky;bottom:0;z-index:6;background:#0F172A;color:#fff;border-radius:12px;padding:9px 12px;margin-top:8px;box-shadow:0 6px 20px rgba(15,23,42,.25)}#mhxBar .r{display:flex;gap:7px;align-items:center;flex-wrap:wrap}#mhxBar .m{font-size:13.5px;font-weight:800;line-height:1.45;margin-bottom:7px}#mhxBar .c{font-size:12.5px;font-weight:700;opacity:.92;flex:1;min-width:120px}#mhxBar button{border:none;border-radius:8px;height:36px;padding:0 13px;font-size:13.5px;font-weight:900;cursor:pointer;background:#334155;color:#fff}#mhxBar button.go{background:#2563EB}#mhxBar button.ok{background:#16A34A}#mhxBar.done{background:#14532D}',
'@media(max-width:899px){#mhxWrap.on{display:block}#mhxSrc{height:38vh;margin-bottom:10px;z-index:7;box-shadow:0 4px 14px rgba(15,23,42,.18)}#mhxSrc.min{height:auto}#mhxSrc.min #mhxView,#mhxSrc.min .mhx-tabs{display:none}#mhxBarDrag{display:none !important}.mhx-head th{width:66px;font-size:11.5px}#mhxForm .mhx-head input,#mhxForm .mhx-head textarea,#mhxForm .mhx-all input,#mhxForm .mhx-all select,#mhxForm .mhx-b input,#mhxForm .mhx-b select{font-size:16px !important}.mhx-head tr{display:flex;flex-wrap:wrap}.mhx-head th{flex:0 0 74px;box-sizing:border-box;display:flex;align-items:center;justify-content:center}.mhx-head td{flex:1 1 calc(100% - 74px);box-sizing:border-box;min-width:0}#mhxForm .mhx-b input,#mhxForm .mhx-b select{height:34px}}'
].join('\n');
(function () { var s = document.createElement('style'); s.id = 'mhxCss'; s.textContent = CSS; document.head.appendChild(s); })();

/* ---------- 관종 선택 목록 ---------- */
function pipeOptions(cur, dia, mixed) {
  var base = MHX.baseOf(cur, dia), known = /^(|GRP|GRP연결구|천공)$/.test(base), h = (mixed ? '<option value="*" selected>여러 가지</option>' : '') + '<option value=""' + (!mixed && !base ? ' selected' : '') + '>-----</option>';
  ['GRP', 'GRP연결구', '천공'].forEach(function (x) { h += '<option' + (!mixed && base === x ? ' selected' : '') + '>' + x + '</option>'; });
  MHX.GROUPS.forEach(function (g) { h += '<optgroup label="' + esc(g[0]) + '">'; g[1].forEach(function (p) { var on = !mixed && base === p[0]; if (on) known = true; h += '<option value="' + esc(p[0]) + '"' + (on ? ' selected' : '') + '>' + esc(p[0].replace('_', ' · ')) + '</option>'; }); h += '</optgroup>'; });
  if (!known && !mixed) h += '<option value="' + esc(base) + '" selected>' + esc(base.replace('_', ' · ')) + '</option>';
  return h + '<option value="+">＋ 다른 관종 적기…</option>';
}
function opts(list, cur) { var has = false, h = list.map(function (x) { var v = Array.isArray(x) ? x[0] : x, l = Array.isArray(x) ? x[1] : x, on = String(v) === String(cur); if (on) has = true; return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join(''); return (has ? '' : '<option value="' + esc(cur) + '" selected>' + esc(cur || '-----') + '</option>') + h; }
var DSEL = [['', '-----']].concat([50, 80, 100, 125, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 850, 900, 1000, 1050, 1100, 1200, 1300, 1350, 1400, 1500, 1600, 1650, 1700, 1800, 2000, 2200, 2250, 2400, 2500, 2600, 2700, 2800, 3000, 3300, 3330, 15, 20, 25, 40, 65, 90]);
function pkCell(i, k, cur, dia, f) { var b = MHX.baseOf(cur, dia), a = b.split('_'), c = f && f.lv !== 'note' ? ' mhx-' + f.lv : ''; return '<span class="mhx-pk' + c + '"' + (f ? ' title="' + esc(f.m) + '"' : '') + '><span>' + (b ? esc(a[0]) + (a[1] ? '<br>' + esc(a.slice(1).join('_')) : '') : '-----') + '</span><select data-k="' + i + '|' + k + '" aria-label="관종">' + pipeOptions(cur, dia) + '</select></span>'; }
var UD = []; (function () { for (var i = 10; i >= -10; i--) UD.push(String(i)); })();

/* ---------- 맨홀 한 칸 그리기 (스페이스프로 주문서와 같은 배치) ---------- */
function flagsAt(i) { var m = {}; st.flags.forEach(function (f) { if (f.i !== i) return; if (!m[f.k] || f.lv === 'err') m[f.k] = f; }); return m; }
function blockHtml(it, i) {
  var F = flagsAt(i), K = function (k) { var f = F[k]; return 'data-k="' + i + '|' + k + '"' + (f && f.lv !== 'note' ? ' class="mhx-' + f.lv + '" title="' + esc(f.m) + '"' : ''); };
  var inp = function (k, v, t) { return '<input ' + K(k) + ' type="' + (t || 'text') + '"' + (t ? '' : ' inputmode="text"') + ' value="' + esc(v) + '" autocomplete="off">'; }, sel = function (k, h) { return '<select ' + K(k) + '>' + h + '</select>'; };
  var ins = (it.inBranches || []).slice(0, 5), n = 1 + ins.filter(function (b) { return b && (b.usageLabel || b.dia); }).length, D = String(it.innerDia || '');
  while (ins.length < 5) ins.push({});
  var row = function (f, g) { return '<td>' + f() + '</td>' + ins.map(function (b, s) { return b && (b.usageLabel || b.dia) ? '<td>' + g(b, 'in' + s + '.') + '</td>' : '<td class="e pad"></td>'; }).join(''); };
  var H = it.hMissing || !Number(it.heightMm) ? '' : it.heightM;
  var w = 26 + 104 + 62 + n * 78 + 62 + 112;
  return '<table style="--bw:' + w + 'px"><colgroup><col style="width:26px"><col style="width:104px"><col style="width:62px"><col>' + ins.map(function (b) { var u = b && (b.usageLabel || b.dia); return '<col' + (u ? '' : ' class="pad" style="width:' + (n > 3 ? 10 : 22) + 'px"') + '>'; }).join('') + '<col style="width:62px"><col style="width:112px"></colgroup>' +
    '<tr><th rowspan="2">등록<br>번호</th><th>주관경</th><th>용 도</th>' + row(function () { return 'OUT'; }, function (b, p) { return sel(p + 'use', opts([['IN', 'IN'], ['OUT', 'OUT'], ['부관', '부관'], ['', '-----']], b.usageLabel || 'IN')); }) + '<th>사다리각도</th><td>' + inp('lad', it.ladderAngle) + '</td></tr>' +
    '<tr><td><span class="mhx-hw">' + sel('inner', opts([['', '-----'], ['600', '소형'], ['900', '1호'], ['1200', '2호'], ['1500', '3호'], ['1800', '4호'], ['2100', '5호'], ['기타', '기타']], it.hosuLabel === '기타' ? '기타' : D)) + inp('innerNum', D) + '</span></td><th>각 도</th>' + row(function () { return inp('out.ang', it.outAngle); }, function (b, p) { return inp(p + 'ang', b.angle); }) + '<th>맨홀NO</th><td>' + inp('mh', it.mhNo) + '</td></tr>' +
    '<tr><th class="no" rowspan="5">' + (i + 1) + '</th><td><span class="mhx-hw"><span style="align-self:center;font-size:11.5px;font-weight:700">높이(M)</span>' + inp('H', H) + '</span></td><th>관경(mm)</th>' + row(function () { return sel('out.dia', opts(DSEL, it.outDia || '')); }, function (b, p) { return sel(p + 'dia', opts(DSEL, b.dia || '')); }) + '<th>납기일자</th><td>' + inp('deliv', it.deliveryDate, 'date') + '</td></tr>' +
    '<tr><td><span class="mhx-hw"><span style="align-self:center;font-size:11.5px;font-weight:700">분기관수</span>' + sel('gu', opts(['1', '2', '3', '4', '5', '6'], String(n))) + '</span></td><th>관종</th>' + row(function () { return pkCell(i, 'out.pk', it.outPkindCat, it.outDia, F['out.pk']); }, function (b, p) { return pkCell(i, p + 'pk', b.pkindCategory || b.tagwanItem, b.dia, F[p + 'pk']); }) + '<th>하부타설</th><td>' + sel('bott', opts(['기본', '기본+1', '기본+2'], it.bottYn || '기본')) + '</td></tr>' +
    '<tr><th>TYPE</th><th>두께보강</th>' + row(function () { return inp('out.rf', it.outReinforce); }, function (b, p) { return inp(p + 'rf', b.reinforce); }) + '<th>상부타입</th><td>' + sel('topT', opts(['일반(A)', '내입(B)', '기타'], it.topType || '일반(A)')) + '</td></tr>' +
    '<tr><td>' + sel('type', opts([['A', '(A)연결구삽입'], ['B', '(B)부관'], ['C', '(C)연결구미삽입'], ['기타', '기타']], it.mhType)) + '</td><th>단차(M)</th>' + row(function () { return inp('out.dc', it.outDancha); }, function (b, p) { return inp(p + 'dc', b.dancha); }) + '<th>상부구분</th><td>' + sel('topD', opts(['Φ548', 'Φ648', 'Φ766', '기타'], it.topDiv || 'Φ648')) + '</td></tr>' +
    '<tr><td><span class="mhx-hw"><button type="button" data-a="copy" data-i="' + i + '">복사</button><button type="button" class="del" data-a="del" data-i="' + i + '">삭제</button></span></td><th>상하각도</th>' + row(function () { return sel('out.ud', opts(UD, it.upDownAngle === '' || it.upDownAngle === undefined ? '0' : it.upDownAngle)); }, function (b, p) { return sel(p + 'ud', opts(UD, b.upDownAngle === '' || b.upDownAngle === undefined ? '0' : b.upDownAngle)); }) + '<th>인버터</th><td>' + sel('inv', opts([['Y', '유'], ['N', '무']], it.inverYn === 'N' || it.inverYn === '무' ? 'N' : 'Y')) + '</td></tr></table>' +
    (function () { var l = st.flags.filter(function (f) { return f.i === i; }); return l.length ? '<div class="mhx-msg">' + l.map(function (f) { return '<div class="' + f.lv[0] + '" data-go="' + f.i + '|' + f.k + '"><span>' + (f.lv === 'err' ? '🔴' : f.lv === 'warn' ? '🟡' : '↻') + '</span><span>' + esc(f.m) + '</span></div>'; }).join('') + '</div>' : ''; })();
}
function metaNow() {
  var d = new Date(), t = '' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
  return { project: val('mhCommonProject'), company: val('mhCommonCompany'), contact: val('mhCommonContact'), phone: val('mhCommonPhone'), etc: val('mhCommonEtc'), deliv: val('mhCommonDeliv'), notes: st.notes, today: t, ack: st.ack, grp: val('portalMasterGrpKind'), coup: val('portalMasterOutCoupling') };
}
MHX.recheck = function () { if (st.mute) return; var L = items(); st.flags = L.length ? MHX.check(L, metaNow()).concat(aiFlags(L)) : []; paintMeta(); bar(); };
function aiFlags(L) { var o = []; L.forEach(function (it, i) { ((it.mhx || {}).ai || []).forEach(function (f) { var id = f.k + '|' + f.m; if (!((it.mhx.ack || {})[id])) o.push({ i: i, k: f.k, lv: 'warn', g: 'AI 대조', m: f.m, id: id }); }); }); return o; }
function paintMeta() {
  var F = flagsAt(-1); document.querySelectorAll('#mhxForm [data-k^="-1|"]').forEach(function (e) { var f = F[e.getAttribute('data-k').slice(3)]; e.classList.toggle('mhx-err', !!f && f.lv === 'err'); e.classList.toggle('mhx-warn', !!f && f.lv === 'warn'); e.title = f ? f.m : ''; });
}
MHX.errors = function () { return st.flags.filter(function (f) { return f.lv === 'err'; }); };

/* 바뀐 맨홀만 다시 그림 (쓰던 칸을 놓치지 않게) */
MHX.render = function (wrap) {
  if (!wrap) return; var L = items();
  st.flags = L.length ? MHX.check(L, metaNow()).concat(aiFlags(L)) : [];
  var act = document.activeElement, key = act && act.getAttribute ? act.getAttribute('data-k') : '';
  while (wrap.children.length > L.length) wrap.removeChild(wrap.lastChild);
  L.forEach(function (it, i) {
    var h = blockHtml(it, i), el = wrap.children[i];
    if (!el || !el.classList.contains('mhx-b')) { var d = document.createElement('div'); d.className = 'mhx-b'; if (el) wrap.replaceChild(d, el); else wrap.appendChild(d); el = d; st.html[i] = ''; }
    if (st.html[i] !== h) { el.innerHTML = h; st.html[i] = h; }
  });
  st.html.length = L.length;
  if (key && !document.activeElement.getAttribute('data-k')) { var e2 = wrap.querySelector('[data-k="' + key + '"]'); if (e2) { st.quiet = 1; e2.focus({ preventScroll: true }); st.quiet = 0; } }
  bulk(); paintMeta(); bar(); frame();
};

/* ---------- 한 번에 넣기: 관경별 관종·외경 ---------- */
function bulk() {
  var box = $('mhxDiaBox'); if (!box) return; var M = {}, L = items();
  L.forEach(function (it) { var a = function (d, tag, rf, out) { if (!d) return; var m = M[d] = M[d] || { n: 0, t: {}, r: {}, coup: 0 }; m.n++; if (out && tag === 'GRP연결구') { m.coup++; return; } m.t[MHX.baseOf(tag, d)] = 1; m.r[S(rf)] = 1; }; a(+it.outDia, it.outPkindCat, it.outReinforce, 1); (it.inBranches || []).forEach(function (b) { if (b && b.dia) a(+b.dia, b.pkindCategory || b.tagwanItem, b.reinforce); }); });
  var h = Object.keys(M).sort(function (a, b) { return a - b; }).map(function (d) { var m = M[d], t = Object.keys(m.t), r = Object.keys(m.r), one = t.length < 2, grp = one && t[0] === 'GRP';
    return '<div class="mhx-dr"><b>' + d + '<small>' + m.n + '곳</small></b><select data-d="' + d + '" data-f="pk">' + pipeOptions(one ? MHX.tagOf(t[0] || '', d) : '', d, !one) + '</select><input data-d="' + d + '" data-f="rf" inputmode="numeric" placeholder="외경" value="' + esc(r.length < 2 ? (r[0] || '') : '') + '">' +
      (grp && MHX.OUTER[d] ? '<span class="ch">예전에 넣으신 외경 ' + MHX.OUTER[d].map(function (x) { return '<button type="button" data-o="' + d + '|' + x + '">' + x + '</button>'; }).join('') + '</span>' : '') + '</div>'; }).join('');
  if (box.__h !== h) { var ac = document.activeElement, kk = ac && ac.getAttribute && ac.getAttribute('data-d') ? '[data-d="' + ac.getAttribute('data-d') + '"][data-f="' + ac.getAttribute('data-f') + '"]' : ''; box.innerHTML = h || '<div style="font-size:12.5px;color:#64748B">파일을 고르면 관경별로 관종과 외경을 한 번에 넣을 수 있어요.</div>'; box.__h = h; if (kk) { var e = box.querySelector(kk); if (e) e.focus({ preventScroll: true }); } }
}
function setAll(d, f, v) {
  if (v === '*') return;
  var L = items(); L.forEach(function (it, i) { var ch = false;
    if (String(it.outDia) === String(d) && !(it.outPkindCat === 'GRP연결구' && f === 'pk') && !(it.outPkindCat === 'GRP연결구' && f === 'rf')) { put(it, 'out.' + f, v); ch = true; }
    else if (String(it.outDia) === String(d) && f === 'pk' && it.mhx) it.mhx.outWas = MHX.tagOf(v, d);
    (it.inBranches || []).forEach(function (b, s) { if (b && String(b.dia) === String(d)) { put(it, 'in' + s + '.' + f, v); ch = true; } });
    if (ch) L[i] = root.buildPortalManholeRow(it); });
  redraw();
}
function redraw() { root.renderPortalManholeTable(); }

/* ---------- 칸 값 바꾸기 ---------- */
function put(c, k, v) {
  v = S(v); var m = k.match(/^(out|in(\d))\.(\w+)$/), x = c.mhx = c.mhx || { src: {}, ack: {} };
  if (m) {
    var isO = m[1] === 'out', b = isO ? null : (c.inBranches[+m[2]] = c.inBranches[+m[2]] || {}), px = isO ? (x.out = x.out || {}) : (b.mhx = b.mhx || {}), f = m[3];
    if (f === 'ang') { v = v.replace(/[^\d.]/g, ''); if (isO) c.outAngle = v || '0'; else b.angle = b.gakdo = v; }
    else if (f === 'dia') { v = v.replace(/\D/g, ''); var ob = isO ? c.outDia : b.dia, tg = isO ? c.outPkindCat : (b.pkindCategory || b.tagwanItem), nt = MHX.tagOf(MHX.baseOf(tg, ob), v); if (isO) { c.outDia = v; c.outPkindCat = c.tagwanItem = c.mainPkindCategory = nt; } else { b.dia = v; b.pkindCategory = b.tagwanItem = nt; if (v && !b.usageLabel) b.usageLabel = 'IN'; } }
    else if (f === 'pk') { var t = MHX.tagOf(v, isO ? c.outDia : b.dia); px.set = 1; if (isO) { c.outPkindCat = c.tagwanItem = c.mainPkindCategory = t; c.manualOutPkindOverride = true; } else { b.pkindCategory = b.tagwanItem = t; b.manualPkindOverride = true; } if (!/^GRP$/.test(t)) { if (isO) c.outReinforce = ''; else b.reinforce = ''; } if (!c.manualTypeOverride) c.mhType = ''; }
    else if (f === 'rf') { v = v.replace(/[^\d.]/g, ''); if (isO) { c.outReinforce = v; c.manualOutReinfOverride = true; } else { b.reinforce = v; b.manualReinfOverride = true; } }
    else if (f === 'dc') { v = v.replace(/[^\d.]/g, ''); if (num(v) >= 10) v = String(rnd(num(v) / 1000)); if (isO) c.outDancha = v || '0'; else { b.dancha = v || '0'; px.noStep = false; } }
    else if (f === 'ud') { if (isO) c.upDownAngle = v === '0' ? '' : v; else b.upDownAngle = v === '0' ? '' : v; }
    else if (f === 'use') { b.usageLabel = v; if (!v) { b.dia = b.angle = b.dancha = b.pkindCategory = b.tagwanItem = b.reinforce = b.upDownAngle = ''; c.inBranches = c.inBranches.filter(function (z) { return z && (z.usageLabel || z.dia); }); } if (!c.manualTypeOverride) c.mhType = ''; }
    return;
  }
  if (k === 'inner') { c.manualTopDivOverride = false; c.hosuLabel = v === '기타' ? '기타' : ''; if (v !== '기타') c.innerDia = v; c.topDiv = ''; }
  else if (k === 'innerNum') { c.innerDia = v.replace(/\D/g, ''); c.hosuLabel = c.innerDia && !HO[+c.innerDia] ? '기타' : ''; c.topDiv = ''; }
  else if (k === 'H') { var h = heightOf(v); c.heightMm = h.mm; c.heightM = h.mm ? h.mm / 1000 : ''; c.hMissing = !h.mm; x.conv = 0; }
  else if (k === 'gu') { var nIn = Math.max(0, (parseInt(v, 10) || 1) - 1), a = (c.inBranches || []).filter(function (z) { return z && (z.usageLabel || z.dia); }); while (a.length > nIn) a.pop(); while (a.length < nIn) a.push({ usageLabel: 'IN', angle: '', dia: '', dancha: '0', mhx: {} }); c.inBranches = a; x.gu = 0; if (!c.manualTypeOverride) c.mhType = ''; }
  else if (k === 'mh') { c.mhNo = v; x.autoNo = 0; }
  else if (k === 'lad') c.ladderAngle = v.replace(/[^\d.]/g, '');
  else if (k === 'deliv') c.deliveryDate = v;
  else if (k === 'bott') c.bottYn = v;
  else if (k === 'topT') { c.topType = v; c.manualTopTypeOverride = true; }
  else if (k === 'topD') { c.topDiv = v; c.manualTopDivOverride = true; }
  else if (k === 'type') { c.mhType = v; c.manualTypeOverride = true; }
  else if (k === 'inv') { c.inverYn = v; c.manualInverOverride = true; }
}
MHX.set = function (i, k, v) { var L = items(), c = L[i]; if (!c) return; put(c, k, v); var inB = (c.inBranches || []).filter(function (z) { return z && (z.usageLabel || z.dia); }); c.inBranches = inB; c.bgiCnt = String(1 + inB.length); c.bgiCntForce = false; L[i] = root.buildPortalManholeRow(c); redraw(); };
MHX.blank = function (no) { return { no: no, mhNo: '', innerDia: 0, heightMm: 0, hMissing: true, outAngle: '0', outDia: '', bgiCnt: 1, explicitInBranches: true, inBranches: [], deliveryDate: val('mhCommonDeliv'), mhx: { src: {}, ack: {}, out: {} } }; };

/* ---------- 읽은 것 → 화면 ---------- */
function toRow(it, i, coup) {
  var t = function (c) { return MHX.tagOf(c.pipe.base, c.dia); };
  var px = function (c) { return Object.assign({}, c.pipe, { src: c.pipe.src, ref: c.src, noStep: c.noStep }); };
  return root.buildPortalManholeRow({ no: i + 1, mhNo: it.mhNo || ('MH-' + (i + 1)), innerDia: it.innerDia || 0, heightMm: it.heightMm || 0, hMissing: !it.heightMm, ladderAngle: it.ladder, bgiCnt: 1 + it.ins.length, explicitInBranches: true,
    outAngle: it.out.angle, outDia: it.out.dia, outDancha: '0', outPkindCat: t(it.out), outReinforce: '', manualOutPkindOverride: !!it.out.pipe.base && !coup,
    inBranches: it.ins.map(function (c) { return { usageLabel: c.usageLabel, angle: c.angle, dia: c.dia, dancha: c.dancha, pkindCategory: t(c), tagwanItem: t(c), reinforce: '', manualPkindOverride: !!c.pipe.base, mhx: px(c) }; }),
    mhx: { src: it.src, srcH: it.srcH, gu: it.gu, qty: it.qty, conv: it.conv, autoNo: it.mhNo ? 0 : 1, sorted: it.sorted ? 1 : 0, out: px(it.out), ack: {} } });
}
function apply(list, meta, name) {
  st.ack = {}; st.html = []; st.at = '';
  setv('mhCommonProject', meta.project || ''); setv('mhCommonCompany', meta.company || ''); setv('mhCommonContact', meta.contact || ''); setv('mhCommonPhone', meta.phone || '');
  st.notes = (meta.notes || []).join(' / '); setv('mhPortalSpecialNote', st.notes); setv('mhCommonEtc', (meta.notes || []).join('\n'));
  var coup = /OUT\s*(분기관)?\s*연결구\s*삽입|연결구\s*삽입/i.test(st.notes), grp = ''; list.forEach(function (it) { [it.out].concat(it.ins).forEach(function (c) { if (c.pipe.grp) grp = c.pipe.grp; }); });
  setv('portalMasterGrpKind', grp || '없음'); setv('portalMasterTopType', '일반(A)'); setv('portalMasterInver', '유'); setv('portalMasterOutCoupling', 'X');
  root.portalManholeItems.length = 0; list.forEach(function (it, i) { root.portalManholeItems.push(toRow(it, i, coup)); });
  root.portalAutoMasterAfterLoad_(name); redraw();
}
function readFile(f, how) { return new Promise(function (ok, bad) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = bad; r[how || 'readAsArrayBuffer'](f); }); }
var say = function (t) { var e = $('mhPortalUploadStatus'); if (e) { e.style.display = t ? 'block' : 'none'; e.innerText = t || ''; } };
function badge(name, n) { root.portalLoadedFileName_ = name; var b = $('mhPortalLoadedBadge'); if (b) b.innerText = name + (n ? ' (' + n + '건)' : ''); }

function askSrv() { if (askSrv.on || !root.google || !google.script) return; askSrv.on = 1; try { google.script.run.withSuccessHandler(function (r) { if (r && r.codes) MHX.srv(r.codes); }).withFailureHandler(function () {}).getSpaceproPipeCodesBackend(); } catch (e) {} }
/* 파일 읽기. true를 돌려주면 처리한 것, false면 예전 방식으로 넘김 */
MHX.load = async function (files) {
  askSrv();
  var nm = files[0].name + (files.length > 1 ? ' 외 ' + (files.length - 1) + '건' : ''), low = function (f) { return String(f.name || '').toLowerCase(); };
  var xs = files.filter(function (f) { return /\.(xlsx?|csv)$/.test(low(f)); }), ps = files.filter(function (f) { return /\.pdf$/.test(low(f)) || f.type === 'application/pdf'; }), im = files.filter(function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|gif|bmp)$/.test(low(f)); });
  st.files = nm; st.zoom = 1; st.pages = []; st.boxes = []; st.sheets = []; st.cur = 0; st.photo = 0; say('⏳ 주문서를 읽고 있어요…');
  if (xs.length) {
    st.kind = 'xls'; for (var i = 0; i < xs.length; i++) { var wb = root.XLSX.read(new Uint8Array(await readFile(xs[i])), { type: 'array', cellStyles: false }); MHX.readBook(root.XLSX, wb).forEach(function (s) { if (!(s.skip === '숨김')) { s.label = xs.length > 1 ? xs[i].name.slice(0, 8) + '·' + s.name : s.name; s.id = st.sheets.length; st.sheets.push(s); } }); }
    var f0 = st.sheets.findIndex(function (s) { return s.on; }); st.cur = f0 < 0 ? 0 : f0; fromSheets(nm); show(); return true;
  }
  if (ps.length) {
    st.kind = 'pdf'; var toks = [], lines = [];
    for (i = 0; i < ps.length; i++) { var pdf = await root.pdfjsLib.getDocument({ data: new Uint8Array(await readFile(ps[i])) }).promise;
      for (var p = 1; p <= pdf.numPages; p++) { var pg = await pdf.getPage(p), v = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent(), no = st.pages.length + 1; st.pages.push({ pg: pg, w: v.width, h: v.height });
        tc.items.forEach(function (t) { if (!String(t.str).trim()) return; var m = root.pdfjsLib.Util.transform(v.transform, t.transform); toks.push({ p: no, x: m[4], y: m[5], w: t.width, h: t.height || 9, t: t.str }); });
        lines = lines.concat(root.buildOrderedLinesFromPdfTokensPortal(tc.items)); } }
    var r = MHX.readPdf(toks), list = r.blocks.map(MHX.itemOf).filter(Boolean); list.forEach(function (x, k) { x.srcH = (r.blocks[k] || {}).H; });
    try { var dual = root.parsePortalPdfLinesDual(lines, nm); if (dual.poItems && dual.poItems.length) root.poFromManhole_(dual.poItems, nm); } catch (e) {}
    badge(nm, list.length); apply(list, r.meta, nm); show();
    say(list.length ? '' : '글자를 찾지 못해 AI에게 읽어 달라고 했어요…'); ai(ps[0], lines, !list.length); return true;
  }
  if (im.length) { st.kind = 'img'; st.photo = 1; for (i = 0; i < im.length; i++) st.pages.push({ url: URL.createObjectURL(im[i]) }); badge(nm, 0); root.portalManholeItems.length = 0; show(); redraw(); say('📷 사진은 AI가 읽어요. 10~30초쯤 걸려요…'); ai(im[0], [], true); return true; }
  return false;
};
function fromSheets(nm) {
  var on = st.sheets.filter(function (s) { return s.on; }), list = [], meta = { notes: [] };
  on.forEach(function (s) { s.items.forEach(function (it) { it.srcH = (s.grid[(it.src.H || {}).r] || [])[(it.src.H || {}).c] ? s.grid[it.src.H.r][it.src.H.c].t : ''; list.push(it); }); ['project', 'company', 'contact', 'phone', 'address'].forEach(function (k) { if (!meta[k]) meta[k] = s.meta[k]; }); if (!meta.src) meta.src = Object.assign({}, s.meta.src, { s: s.name }); meta.notes = meta.notes.concat(s.meta.notes); });
  st.metaSrc = meta.src || {}; badge(nm || st.files, list.length); apply(list, meta, st.files);
  say(list.length ? '' : 'ℹ️ 이 파일에서 맨홀 칸을 찾지 못했어요. 위쪽 시트를 눌러 확인해 주세요.');
}

/* ---------- AI 대조 (PDF·사진) ---------- */
function ai(file, lines, fill) {
  if (!file || file.size > 15 * 1024 * 1024 || !root.google || !google.script) return; var nm = st.files;
  readFile(file, 'readAsDataURL').then(function (u) {
    google.script.run.withSuccessHandler(function (r) {
      if (nm !== st.files) return;
      if (!r || !r.success || !r.data) { if (fill) say('⚠️ AI가 읽지 못했어요. 원본을 보면서 직접 넣어 주세요.' + (r && r.error ? ' (' + r.error + ')' : '')); return; }
      var d = r.data, mk = (d.blocks || []).map(function (b) { var q = function (c, u2) { return { use: u2, ang: S(c && c.angle), dia: S(c && c.dia), h: S(c && c.dancha) }; }; return MHX.itemOf({ src: {}, hosu: String(b.innerDia || ''), H: b.heightMm ? String(b.heightMm / 1000) : '', mh: [S(b.mhNo)], pipe: S(b.pipe), lad: S(b.ladder), cols: [q(b.out || {}, 'OUT')].concat((b.ins || []).map(function (c) { return q(c, /부관/.test(S(c.usageLabel || c.role)) ? '부관' : 'IN'); })) }); }).filter(Boolean);
      if (fill && !items().length) { var c0 = contactOf('상호:' + S(d.company) + ' 담당:' + S(d.contact) + ' 연락처:' + S(d.phone)); badge(nm, mk.length); apply(mk, { project: S(d.project), company: c0.company, contact: c0.contact, phone: c0.phone, notes: S(d.notes) ? [S(d.notes)] : [] }, nm); say(mk.length ? '📷 AI가 맨홀 ' + mk.length + '개를 읽었어요. 사진은 틀릴 수 있으니 원본과 꼭 비교해 주세요.' : '⚠️ 맨홀을 찾지 못했어요.'); return; }
      var L = items(); L.forEach(function (it, i) { var b = mk[i], o = []; if (!b || !it.mhx) return; var df = function (k, lab, a, c, tol) { var x = num(a), y = num(c); if (x === null || y === null) return; if (Math.abs(x - y) > tol) o.push({ k: k, m: lab + ' — AI는 ' + a + ', 앱은 ' + c + '(으)로 읽었어요' }); };
        df('H', '높이', b.heightMm / 1000, Number(it.heightMm) / 1000, 0.005); df('out.dia', 'OUT 관경', b.out.dia, it.outDia, 0); var ib = (it.inBranches || []).filter(function (z) { return z && z.dia; }); if (ib.length === b.ins.length) ib.forEach(function (z, s) { df('in' + s + '.ang', 'IN 각도', b.ins[s].angle, z.angle, 0.5); df('in' + s + '.dia', 'IN 관경', b.ins[s].dia, z.dia, 0); df('in' + s + '.dc', 'IN 단차', b.ins[s].dancha, z.dancha, 0.005); }); it.mhx.ai = o; });
      st.aiDone = 1; redraw();
    }).withFailureHandler(function (e) { if (fill) say('⚠️ AI가 읽지 못했어요. 원본을 보면서 직접 넣어 주세요.'); }).aiManholeExtractBackend({ base64: String(u).split(',')[1] || '', mime: file.type || 'application/pdf', fileName: file.name, text: (lines || []).join('\n') });
  });
}

/* ---------- 왼쪽 원본 ---------- */
function show(keep) {
  var w = $('mhxWrap'), s = $('mhxSrc'), d = $('mhxBarDrag'); if (!w) return; w.classList.add('on'); s.hidden = false; d.hidden = false; s.classList.remove('min');
  var host = $('manholeOrderSection').firstElementChild; if (host) host.classList.add('mhx-wide');
  try { var r = localStorage.getItem('mhx_w'); if (r) w.style.setProperty('--mhxw', r); } catch (e) {}
  drawSrc(); frame();
  if (!keep) { st.lastPos = undefined; $('manholeOrderSection').scrollTop = 0; }
}
function hide() { $('mhxWrap').classList.remove('on'); $('mhxSrc').hidden = true; $('mhxBarDrag').hidden = true; var host = $('manholeOrderSection').firstElementChild; if (host) host.classList.remove('mhx-wide'); }
function frame() {
  var sec = $('manholeOrderSection'), w = $('mhxWrap'); if (!sec || !w || !sec.clientHeight) return;
  var nav = 0, sb = sec.getBoundingClientRect().bottom;
  [].forEach.call(document.elementsFromPoint(innerWidth * 0.12, innerHeight - 12), function (n) { if (sec.contains(n) || n === document.body || n === document.documentElement || n.contains(sec)) return; var b = n.getBoundingClientRect(); if (b.height > 30 && b.height < 130 && b.width > innerWidth * 0.5) nav = Math.max(nav, sb - b.top); });
  nav = Math.max(0, nav);
  var cs = getComputedStyle(sec), pb = parseFloat(cs.paddingBottom) || 0, pt = parseFloat(cs.paddingTop) || 0; st.nav = nav; $('mhxForm').classList.toggle('nar', $('mhxForm').clientWidth < 660);
  w.style.setProperty('--mhxh', Math.max(260, sec.clientHeight - nav - 20) + 'px'); w.style.setProperty('--mhxt', (8 - pt) + 'px');
  var b2 = $('mhxBar'); if (b2) b2.style.bottom = (nav + 24 - pb) + 'px';   // 아래 메뉴(가운데 마이크 단추 포함) 바로 위
}
function refsMap() { var m = {}; var add = function (r, k) { if (r) { var id = r.s !== undefined ? r.s + '|' + r.r + ',' + r.c : ''; if (id) { if (!m[id]) m[id] = k; } else st.boxes.push({ r: r, k: k }); } }; st.boxes = [];
  var ms = st.metaSrc || {}; if (st.kind === 'xls') { var sh = (st.sheets.filter(function (s) { return s.on; })[0] || {}).name; ['project', 'contact', 'notes'].forEach(function (k) { if (ms[k]) add({ s: sh, r: ms[k].r, c: ms[k].c }, '-1|' + (k === 'contact' ? 'company' : k === 'notes' ? 'etc' : k)); }); }
  items().forEach(function (it, i) { var x = it.mhx || {}, q = x.src || {}; add(q.inner, i + '|inner'); add(q.H, i + '|H'); add(q.gu, i + '|gu'); add(q.mh, i + '|mh'); add(q.pipe, i + '|out.pk'); add(q.lad, i + '|lad'); var c = function (ref, p) { ref = ref || {}; add(ref.ang, i + '|' + p + 'ang'); add(ref.dia, i + '|' + p + 'dia'); add(ref.h, i + '|' + p + 'dc'); }; c((x.out || {}).ref, 'out.'); (it.inBranches || []).forEach(function (b, s) { if (b && b.mhx) c(b.mhx.ref, 'in' + s + '.'); }); });
  return m; }
function refOf(key) {
  var a = key.split('|'), i = +a[0], k = a[1]; if (i < 0) { var ms = st.metaSrc || {}, z = k === 'project' ? ms.project : (k === 'etc' || k === 'coup') ? ms.notes : /company|contact|phone/.test(k) ? ms.contact : null; if (z && z.s === undefined && z.r !== undefined) z = { s: (st.sheets.filter(function (s) { return s.on; })[0] || {}).name, r: z.r, c: z.c }; return z; }
  var it = items()[i]; if (!it || !it.mhx) return null; var q = it.mhx.src || {}, m = k.match(/^(out|in(\d))\.(\w+)$/);
  if (m) { var px = m[1] === 'out' ? it.mhx.out : ((it.inBranches || [])[+m[2]] || {}).mhx, r = (px || {}).ref || {}; return { ang: r.ang, dia: r.dia, dc: r.h || r.dia, pk: q.pipe || r.dia, rf: q.pipe || r.dia, use: r.dia, ud: null }[m[3]] || r.dia || q.inner; }
  return { inner: q.inner, innerNum: q.inner, H: q.H || q.inner, gu: q.gu || q.inner, mh: q.mh || q.inner, lad: q.lad, type: q.inner }[k] || q.inner;
}
function drawSrc() {
  var s = $('mhxSrc'); if (!s || s.hidden) return;
  s.innerHTML = '<div class="mhx-sh"><b title="' + esc(st.files) + '">원본 · ' + esc(st.files) + '</b><button type="button" data-z="-">−</button><button type="button" data-z="+">＋</button><button type="button" data-z="0">맞춤</button><button type="button" data-z="x">접기</button></div>' +
    (st.kind === 'xls' && st.sheets.length > 1 ? '<div class="mhx-tabs">' + st.sheets.map(function (x, i) { return '<button type="button" data-t="' + i + '" class="' + (i === st.cur ? 'cur' : '') + (x.on ? '' : ' off') + '">' + (x.on ? '✓ ' : '') + esc(x.label || x.name) + (x.items.length ? ' ' + x.items.length : '') + '</button>'; }).join('') + '</div>' : '') +
    (st.kind === 'xls' && st.sheets[st.cur] && st.sheets[st.cur].items.length && !st.sheets[st.cur].on ? '<div class="mhx-tabs"><button type="button" data-use="' + st.cur + '">이 시트로 기입하기 (' + st.sheets[st.cur].items.length + '건)</button></div>' : '') + '<div id="mhxView"></div>';
  var v = $('mhxView'), map = refsMap();
  if (st.kind === 'xls') { var sh = st.sheets[st.cur]; if (!sh) return; v.innerHTML = sheetHtml(sh, map); fit(); }
  else { st.pages.forEach(function (p, i) { var d = document.createElement('div'); d.className = 'mhx-pg'; d.style.width = (st.zoom * 100) + '%'; v.appendChild(d);
      if (p.url) { var im = new Image(); im.src = p.url; d.appendChild(im); return; }
      var c = document.createElement('canvas'), sc = 2.2; c.width = p.w * sc; c.height = p.h * sc; d.appendChild(c); p.pg.render({ canvasContext: c.getContext('2d'), viewport: p.pg.getViewport({ scale: sc }) });
      st.boxes.forEach(function (b) { if (b.r.p !== i + 1) return; var e = document.createElement('div'); e.className = 'mhx-bx'; e.setAttribute('data-go', b.k); e.style.cssText = 'left:' + ((b.r.x - 2) / p.w * 100) + '%;top:' + ((b.r.y - 1) / p.h * 100) + '%;width:' + ((b.r.w + 4) / p.w * 100) + '%;height:' + ((b.r.h + 4) / p.h * 100) + '%'; d.appendChild(e); }); }); }
  if (st.at) hilite(st.at);
}
function sheetHtml(sh, map) {
  var g = sh.grid, R = 0, C = 0, skip = {}, span = {}; g.forEach(function (row, r) { row.forEach(function (x, c) { if (x && x.t) { R = Math.max(R, r); C = Math.max(C, c); } }); }); C = Math.min(C, 22);
  sh.merges.forEach(function (m) { if (m.s.r > R || m.s.c > C) return; var er = Math.min(m.e.r, R), ec = Math.min(m.e.c, C); span[m.s.r + ',' + m.s.c] = [er - m.s.r + 1, ec - m.s.c + 1]; for (var r = m.s.r; r <= er; r++) for (var c = m.s.c; c <= ec; c++) if (r !== m.s.r || c !== m.s.c) skip[r + ',' + c] = 1; });
  var W = 0, cols = ''; for (var c = 0; c <= C; c++) { var w = sh.colw[c] && (sh.colw[c].wpx || (sh.colw[c].wch ? sh.colw[c].wch * 7 : 0)); w = Math.max(22, Math.min(w || 56, 220)); if (sh.colw[c] && sh.colw[c].hidden) w = 0.1; W += w; cols += '<col style="width:' + w + 'px">'; }
  var h = '<table style="width:' + W + 'px" data-w="' + W + '"><colgroup>' + cols + '</colgroup>'; for (var r = 0; r <= R; r++) { h += '<tr style="height:19px">'; for (c = 0; c <= C; c++) { var k = r + ',' + c; if (skip[k]) continue; var x = g[r] && g[r][c], u = map[sh.name + '|' + k], sp = span[k]; h += '<td data-rc="' + k + '"' + (sp ? (sp[0] > 1 ? ' rowspan="' + sp[0] + '"' : '') + (sp[1] > 1 ? ' colspan="' + sp[1] + '"' : '') : '') + (u ? ' class="used" data-go="' + u + '"' : '') + '>' + esc(x ? x.t : '') + '</td>'; } h += '</tr>'; }
  return h + '</table>';
}
function fit() { var v = $('mhxView'), t = v && v.querySelector('table'); if (!t) return; var z = Math.max(0.45, Math.min(1.25, (v.clientWidth - 18) / +t.getAttribute('data-w'))) * st.zoom; t.style.zoom = z; }
function hilite(key) {
  var s = $('mhxSrc'); if (!s || s.hidden || s.classList.contains('min')) return; var v = $('mhxView'); if (!v) return; v.querySelectorAll('.hl').forEach(function (e) { e.classList.remove('hl'); });
  var r = refOf(key); if (!r) return; var el = null;
  if (r.s !== undefined) { if ((st.sheets[st.cur] || {}).name !== r.s) { var n = st.sheets.findIndex(function (x) { return x.name === r.s; }); if (n >= 0) { st.cur = n; st.at = key; drawSrc(); return; } } el = v.querySelector('td[data-rc="' + r.r + ',' + r.c + '"]'); }
  else el = [].filter.call(v.querySelectorAll('.mhx-bx'), function (e) { var b = st.boxes.filter(function (z) { return z.k === e.getAttribute('data-go'); })[0]; return b && b.r === r; })[0] || v.querySelector('.mhx-bx[data-go="' + key + '"]');
  if (!el) return; el.classList.add('hl'); var a = el.getBoundingClientRect(), b = v.getBoundingClientRect(); v.scrollTop += a.top - b.top - b.height * 0.4; if (a.left < b.left || a.right > b.right) v.scrollLeft += a.left - b.left - b.width * 0.4;
}

/* ---------- 아래 점검 줄 ---------- */
function bar() {
  var b = $('mhxBar'); if (!b) return; var L = items(); if (!L.length) { b.hidden = true; return; } b.hidden = false;
  var A = st.flags.filter(function (f) { return f.lv !== 'note'; }), E = A.filter(function (f) { return f.lv === 'err'; }), W = A.filter(function (f) { return f.lv === 'warn'; });
  b.classList.toggle('done', !A.length); if (!A.length) { b.innerHTML = '<div class="r"><span class="c">✅ 맨홀 ' + L.length + '개 확인 끝. 아래 3단계로 가세요.</span></div>'; return; }
  var sum = function (X) { var m = {}; X.forEach(function (f) { m[f.g] = (m[f.g] || 0) + 1; }); return Object.keys(m).map(function (k) { return k + ' ' + m[k]; }).join(' · '); };
  var cur = A.filter(function (f) { return f.i + '|' + f.k === st.at; }).sort(function (a, c) { return (a.lv === 'warn') - (c.lv === 'warn'); })[0], same = cur && cur.lv === 'warn' ? W.filter(function (f) { return f.g === cur.g; }).length : 0;
  // 외경·관종은 같은 관경을 여기서 한 번에
  var q = cur && cur.k.match(/^(out|in(\d))\.(rf|pk)$/), ex = '';
  if (q && cur.lv === 'err') { var it = L[cur.i] || {}, dd = +(q[1] === 'out' ? it.outDia : ((it.inBranches || [])[+q[2]] || {}).dia) || 0; if (q[3] === 'rf' && MHX.OUTER[dd]) ex = '<div class="r" style="margin-bottom:7px"><span style="font-size:12.5px;font-weight:700">관경 ' + dd + ' 모두</span>' + MHX.OUTER[dd].map(function (x) { return '<button type="button" data-o="' + dd + '|' + x + '">' + x + '</button>'; }).join('') + '</div>'; if (q[3] === 'pk') ex = '<div class="r" style="margin-bottom:7px"><button type="button" data-b="up">위에서 한 번에 고르기</button></div>'; }
  b.innerHTML = (cur ? '<div class="m">' + (cur.lv === 'err' ? '🔴 ' : '🟡 ') + (cur.i >= 0 ? (cur.i + 1) + '번 ' : '') + esc(cur.m) + '</div>' + ex : '') + '<div class="r"><span class="c">' + (E.length ? '🔴 ' + esc(sum(E)) + '　' : '') + (W.length ? '🟡 ' + esc(sum(W)) : '') + '</span>' +
    (cur && cur.lv === 'warn' ? '<button type="button" class="ok" data-b="ok">맞아요</button>' + (same > 1 ? '<button type="button" class="ok" data-b="okall">' + esc(cur.g) + ' ' + same + '개 모두 맞아요</button>' : '') : '') + '<button type="button" data-b="prev">◀</button><button type="button" class="go" data-b="next">' + (st.at ? '다음 ▶' : '확인 시작 ▶') + '</button></div>';
}
function ack(f) { if (f.i < 0) st.ack[f.id] = 1; else { var x = items()[f.i].mhx; if (x) { x.ack = x.ack || {}; x.ack[f.id] = 1; } } }
function order() { var P = ['inner', 'H', 'gu', 'mh', 'lad', 'type', 'deliv'], sc = function (k) { var m = k.match(/^(out|in(\d))\.(\w+)$/); return m ? 20 + (m[1] === 'out' ? 0 : 10 * (+m[2] + 1)) + ['ang', 'dia', 'pk', 'rf', 'dc'].indexOf(m[3]) : P.indexOf(k); }; return st.flags.filter(function (f) { return f.lv !== 'note'; }).slice().sort(function (a, b) { return a.i - b.i || sc(a.k) - sc(b.k); }); }
function goKey(key, noFocus) {
  st.at = key; document.querySelectorAll('#mhxForm .mhx-now').forEach(function (e) { e.classList.remove('mhx-now'); });
  var e = document.querySelector('#mhxForm [data-k="' + key + '"]'); if (e) { e.classList.add('mhx-now'); var sec = $('manholeOrderSection'), a = e.getBoundingClientRect(), b = sec.getBoundingClientRect(), ph = innerWidth < 900 && !$('mhxSrc').hidden && !$('mhxSrc').classList.contains('min') ? $('mhxSrc').offsetHeight : 0, y0 = b.top + ph + 20, y1 = b.bottom - (st.nav || 0) - ($('mhxBar').offsetHeight || 60) - 24; if (a.top < y0 || a.bottom > y1) sec.scrollTop += a.top - (y0 + (y1 - y0) * 0.35); var bx = e.closest('.mhx-b'); if (bx) { var c = bx.getBoundingClientRect(); if (a.left < c.left || a.right > c.right) bx.scrollLeft += a.left - c.left - 60; } if (!noFocus && innerWidth >= 900) { st.quiet = 1; try { e.focus({ preventScroll: true }); } catch (x) {} st.quiet = 0; } }
  hilite(key); bar();
}
function step(d) { var A = order(); if (!A.length) return; var keys = A.map(function (f) { return f.i + '|' + f.k; }).filter(function (k, i, a) { return a.indexOf(k) === i; }), p = keys.indexOf(st.at); if (p < 0) { p = st.lastPos !== undefined && d > 0 ? Math.min(st.lastPos, keys.length - 1) - 1 : -1; } var n = (p + d + keys.length) % keys.length; st.lastPos = n; goKey(keys[n]); }

/* ---------- 보내기 전 ---------- */
MHX.canGo = function () {
  MHX.recheck(); var E = MHX.errors(); if (E.length) { toast('🔴 먼저 채워야 할 칸이 ' + E.length + '곳 있어요'); goKey(E[0].i + '|' + E[0].k); return false; }
  var no = {}; items().forEach(function (it) { [[it.outPkindCat, it.outDia]].concat((it.inBranches || []).filter(function (b) { return b && b.dia; }).map(function (b) { return [b.pkindCategory, b.dia]; })).forEach(function (x) { if (!MHX.canSend(x[0], x[1])) no[MHX.baseOf(x[0], x[1])] = 1; }); });
  var n = Object.keys(no); if (n.length) { var bx = $('portalSpaceproAutoFillResultBox'), t = '이 관종은 아직 앱에서 바로 넣을 수 없어요: ' + n.join(', ') + '. 잘못된 자재로 들어가는 걸 막으려고 멈췄어요. 스페이스프로에서 직접 넣어 주세요.'; if (bx) { bx.style.display = 'block'; bx.innerHTML = '<div style="padding:12px;background:#FFFBEB;border:1.5px solid #F59E0B;border-radius:10px;color:#92400E;font-size:13px;font-weight:800;line-height:1.55">⚠️ ' + esc(t) + '</div>'; bx.scrollIntoView({ block: 'center' }); } toast('⚠️ 아직 바로 넣을 수 없는 관종이 있어요'); return false; }
  return true;
};

/* ---------- 누르기·고치기 ---------- */
function askPipe(t) { var n = root.prompt('관종을 스페이스프로에 적힌 그대로 써 주세요.\n예: 평화산업_내충격하수관(HI-VG1)', ''); n = S(n).replace(/\(\d{2,4}\)$/, ''); return n; }
document.addEventListener('change', function (e) {
  var t = e.target; if (!t || !t.closest || !t.closest('#mhxForm')) return; var k = t.getAttribute('data-k');
  if (t.tagName === 'SELECT' && t.value === '+') { var nm = askPipe(t); if (!nm) { st.html = []; var bx0 = $('mhxDiaBox'); if (bx0) bx0.__h = null; redraw(); return; } var op = document.createElement('option'); op.value = nm; op.textContent = nm; t.appendChild(op); t.value = nm; }
  if (t.getAttribute('data-d')) { var d = t.getAttribute('data-d'), f = t.getAttribute('data-f'), v = t.value; setTimeout(function () { setAll(d, f, v); }, 0); return; }
  if (!k || k.indexOf('-1|') === 0) { setTimeout(MHX.recheck, 0); return; } var p = k.split('|'), v2 = t.value; setTimeout(function () { MHX.set(+p[0], p[1], v2); }, 0);
});
document.addEventListener('keydown', function (e) { var t = e.target; if (e.key === 'Enter' && t && t.closest && t.closest('#mhxForm .mhx-b') && t.tagName === 'INPUT') { e.preventDefault(); t.blur(); } });
document.addEventListener('focusin', function (e) { var t = e.target, k = t && t.getAttribute && t.closest('#mhxForm') ? t.getAttribute('data-k') : ''; if (!k || st.quiet) return; st.at = k; document.querySelectorAll('#mhxForm .mhx-now').forEach(function (x) { x.classList.remove('mhx-now'); }); hilite(k); bar(); });
document.addEventListener('click', function (e) {
  var t = e.target; if (!t || !t.closest || !t.closest('#mhxWrap')) return; var x;
  if ((x = t.closest('[data-o]'))) { var o = x.getAttribute('data-o').split('|'); setAll(o[0], 'rf', o[1]); return; }
  if ((x = t.closest('[data-b]'))) { var b = x.getAttribute('data-b'); if (b === 'up') { var al = document.querySelector('.mhx-all'), se = $('manholeOrderSection'), ph2 = innerWidth < 900 && !$('mhxSrc').hidden ? $('mhxSrc').offsetHeight : 0; if (al) se.scrollTop += al.getBoundingClientRect().top - se.getBoundingClientRect().top - ph2 - 24; return; } if (b === 'next') step(1); else if (b === 'prev') step(-1); else { var c = st.flags.filter(function (f) { return f.i + '|' + f.k === st.at && f.lv === 'warn'; }); if (!c.length) return; (b === 'okall' ? st.flags.filter(function (f) { return f.lv === 'warn' && f.g === c[0].g; }) : c).forEach(ack); var was = st.at; redraw(); st.at = was; step(0) ; if (!order().some(function (f) { return f.i + '|' + f.k === was; })) { st.at = ''; step(1); } } return; }
  if ((x = t.closest('[data-a]'))) { var i = +x.getAttribute('data-i'), L = items(); if (x.getAttribute('data-a') === 'copy') { var cp = JSON.parse(JSON.stringify(L[i])); if (cp.mhx) { cp.mhx.ack = {}; cp.mhx.qty = 1; } if (L[i].mhx) L[i].mhx.qty = 1; L.splice(i + 1, 0, cp); redraw(); toast((i + 1) + '번을 복사했어요. 맨홀번호를 바꿔 주세요'); } else { var go = function () { L.splice(i, 1); st.html = []; redraw(); }; if (root.showCustomConfirm) root.showCustomConfirm((i + 1) + '번 맨홀' + (L[i].mhNo ? '(' + L[i].mhNo + ')' : '') + '을 지울까요?', go, '지우기'); else go(); } return; }
  if ((x = t.closest('[data-z]'))) { var z = x.getAttribute('data-z'); if (z === 'x') { if (innerWidth < 900) { var s = $('mhxSrc'); s.classList.toggle('min'); x.textContent = s.classList.contains('min') ? '펼치기' : '접기'; } else { hide(); reopenBtn(); } return; } st.zoom = z === '0' ? 1 : Math.max(0.5, Math.min(3, st.zoom * (z === '+' ? 1.25 : 0.8))); if (st.kind === 'xls') fit(); else document.querySelectorAll('.mhx-pg').forEach(function (p) { p.style.width = (st.zoom * 100) + '%'; }); return; }
  if ((x = t.closest('[data-t]'))) { st.cur = +x.getAttribute('data-t'); st.at = ''; drawSrc(); return; }
  if ((x = t.closest('[data-use]'))) { var u = +x.getAttribute('data-use'); st.sheets.forEach(function (s2, n) { s2.on = n === u; }); fromSheets(); drawSrc(); return; }
  if ((x = t.closest('[data-go]'))) goKey(x.getAttribute('data-go'));
});
function reopenBtn() { var h = $('mhPortalUploadStatus'); if (!h) return; h.style.display = 'block'; h.innerHTML = '<button type="button" id="mhxRe" style="margin-top:8px;border:1px solid #93C5FD;background:#EFF6FF;color:#1D4ED8;border-radius:8px;height:36px;padding:0 14px;font-weight:800;cursor:pointer">원본 다시 보기</button>'; $('mhxRe').onclick = function () { say(''); show(1); }; }
(function () { var d = $('mhxBarDrag'); if (!d) return; d.addEventListener('pointerdown', function (e) { e.preventDefault(); d.setPointerCapture(e.pointerId); var w = $('mhxWrap').getBoundingClientRect(); var mv = function (q) { var p = Math.max(22, Math.min(68, (q.clientX - w.left) / w.width * 100)); $('mhxWrap').style.setProperty('--mhxw', p.toFixed(1) + '%'); if (st.kind === 'xls') fit(); frame(); }; var up = function () { d.removeEventListener('pointermove', mv); d.removeEventListener('pointerup', up); try { localStorage.setItem('mhx_w', $('mhxWrap').style.getPropertyValue('--mhxw')); } catch (x) {} }; d.addEventListener('pointermove', mv); d.addEventListener('pointerup', up); }); })();
root.addEventListener('resize', function () { frame(); if (st.kind === 'xls') fit(); });
})(typeof window !== 'undefined' ? window : globalThis);
