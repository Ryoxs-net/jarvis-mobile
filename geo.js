// İki nöqtə arasındakı məsafə düsturunu kod özü hesablayır (model səhv edə bilər, kod etməz)

const POINT = /([A-ZƏÖÜÇŞĞİ])\s*\(\s*(-?\d+(?:[.,]\d+)?)\s*[;,]\s*(-?\d+(?:[.,]\d+)?)\s*\)/g;

export function findPoints(text) {
  const pts = [];
  const seen = {};
  let m;
  POINT.lastIndex = 0;
  while ((m = POINT.exec(String(text))) !== null) {
    const name = m[1];
    if (seen[name]) continue;
    seen[name] = true;
    pts.push({
      name,
      x: parseFloat(m[2].replace(',', '.')),
      y: parseFloat(m[3].replace(',', '.')),
    });
  }
  return pts;
}

const fmt = (n) => String(Math.round(n * 1e6) / 1e6);
const par = (n) => (n < 0 ? '(' + fmt(n) + ')' : fmt(n));

// √n sadələşdirilməsi (yalnız tam ədədlər üçün): 18 -> 3√2
function radical(n) {
  if (!Number.isInteger(n) || n < 0) return '√' + fmt(n);
  let out = 1;
  let rest = n;
  for (let k = 2; k * k <= rest; k++) {
    while (rest % (k * k) === 0) {
      rest /= k * k;
      out *= k;
    }
  }
  if (rest === 1) return String(out);
  return (out > 1 ? out : '') + '√' + rest;
}

function distLine(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const s = dx * dx + dy * dy;
  const name = a.name + b.name;
  const simple = radical(s);
  let line =
    name + ' = √((' + par(b.x) + '−' + par(a.x) + ')² + (' + par(b.y) + '−' + par(a.y) + ')²)' +
    ' = √(' + fmt(dx * dx) + ' + ' + fmt(dy * dy) + ') = √' + fmt(s);
  if (simple !== '√' + fmt(s)) line += ' = ' + simple;
  return { line, s };
}

export function solveDistances(pts) {
  if (pts.length < 2) return null;
  const pairs = [];
  if (pts.length === 3) {
    pairs.push([0, 1], [1, 2], [0, 2]);
  } else {
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) pairs.push([i, j]);
  }
  const lines = [];
  const sq = {};
  pairs.forEach(([i, j]) => {
    const r = distLine(pts[i], pts[j]);
    lines.push(r.line);
    sq[i + '-' + j] = r.s;
  });
  let out = lines.join('\n');

  if (pts.length === 3) {
    const [A, B, C] = pts;
    const cross = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
    if (Math.abs(cross) < 1e-9) {
      out += '\n\nBu üç nöqtə bir düz xətt üzərindədir.';
    } else {
      const sides = [
        { s: sq['0-1'], opp: C.name },
        { s: sq['1-2'], opp: A.name },
        { s: sq['0-2'], opp: B.name },
      ].sort((p, q) => p.s - q.s);
      const eps = 1e-9;
      const notes = [];
      if (Math.abs(sides[0].s + sides[1].s - sides[2].s) < eps) {
        notes.push('düzbucaqlı üçbucaqdır (düz bucaq ' + sides[2].opp + ' təpəsindədir)');
      }
      if (Math.abs(sides[0].s - sides[1].s) < eps || Math.abs(sides[1].s - sides[2].s) < eps) {
        notes.push('bərabəryanlıdır');
      }
      if (Math.abs(sides[0].s - sides[2].s) < eps) notes.push('bərabərtərəflidir');
      if (notes.length) out += '\n\n' + A.name + B.name + C.name + ' ' + notes.join(', ') + '.';
      out += '\nSahə = ' + fmt(Math.abs(cross) / 2);
    }
  }
  return out;
}

// text-də nöqtələr varsa onları, yoxsa "həll et" kimi qısa mesajda əvvəlki mesajdakı nöqtələri həll edir
export function solveGeometry(text, prevUserText) {
  const t = String(text);
  let pts = findPoints(t);
  if (pts.length >= 2) return solveDistances(pts);
  if (/h[əe]ll|hesabla|m[əe]sal[əe]/i.test(t) && prevUserText) {
    pts = findPoints(prevUserText);
    if (pts.length >= 2) return solveDistances(pts);
  }
  return null;
}
