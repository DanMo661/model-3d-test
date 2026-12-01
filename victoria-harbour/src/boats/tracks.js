// 航迹工具：纯数学（不依赖 three），供各船只模块与离线校验脚本共用。
// 坐标：+x 东，+z 南（-z 北），单位米；罗盘方位角（度，北=0，顺时针）。

const D2R = Math.PI / 180;
export const dirOf = (b) => [Math.sin(b * D2R), -Math.cos(b * D2R)];          // 方位 → 单位向量
export const bearingOf = (dx, dz) => Math.atan2(dx, -dz) / D2R;              // 向量 → 方位
export const add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k];
export const normAng = (a) => { a %= 360; return a < 0 ? a + 360 : a; };
export const lerpAng = (a, b, t) => { let d = ((b - a + 540) % 360) - 180; return a + d * t; };

/** 圆弧点列：从点 p、航向 h0 起转 turn 度（右转为正、左转为负），半径 R。返回含起点的点列。 */
export function arc(p, h0, turn, R, stepDeg = 10) {
  const n = Math.max(2, Math.ceil(Math.abs(turn) / stepDeg)), s = Math.sign(turn) || 1;
  const cx = p[0] + R * Math.sin((h0 + s * 90) * D2R), cz = p[1] - R * Math.cos((h0 + s * 90) * D2R);
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = (h0 - s * 90 + (turn * i) / n) * D2R; pts.push([cx + R * Math.sin(a), cz - R * Math.cos(a)]); }
  return pts;
}
/** 圆弧终点：从 p、h0 转 turn 度、半径 R 后的位置与航向 */
export function arcEnd(p, h0, turn, R) { const pts = arc(p, h0, turn, R, 180); return { p: pts[pts.length - 1], h: normAng(h0 + turn) }; }

/** 向心 Catmull-Rom 样条（开放或闭合），端点采用反射虚点（端点切向沿首/末段）。返回按弧长近似均匀采样的折线。 */
export function catmull(ctrl, closed = false, step = 3) {
  const P = ctrl.map((q) => [q[0], q[1]]); const n = P.length; if (n < 2) return P;
  let get;
  if (closed) get = (i) => P[((i % n) + n) % n];
  else { const Q = [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1], ...P.flat(), 2 * P[n - 1][0] - P[n - 2][0], 2 * P[n - 1][1] - P[n - 2][1]]; get = (i) => [Q[(i + 1) * 2], Q[(i + 1) * 2 + 1]]; }
  const out = []; const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); const m = Math.max(4, Math.min(800, Math.ceil(dist / step)));
    const t0 = 0, t1 = t0 + Math.pow(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), 0.5), t2 = t1 + Math.pow(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), 0.5), t3 = t2 + Math.pow(Math.hypot(p3[0] - p2[0], p3[1] - p2[1]), 0.5);
    for (let k = (i === 0 ? 0 : 1); k <= m; k++) {
      const t = t1 + ((t2 - t1) * k) / m;
      const A1 = crLerp(p0, p1, t0, t1, t), A2 = crLerp(p1, p2, t1, t2, t), A3 = crLerp(p2, p3, t2, t3, t);
      const B1 = crLerp(A1, A2, t0, t2, t), B2 = crLerp(A2, A3, t1, t3, t);
      out.push(crLerp(B1, B2, t1, t2, t));
    }
  }
  if (closed) out.pop();
  return out;
}
const crLerp = (a, b, ta, tb, t) => { const w = tb === ta ? 0 : (t - ta) / (tb - ta); return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]; };

/** 椭圆点列：中心 c，长半轴 a 沿方位 axisDeg，短半轴 b；sign=1 逆时针，-1 顺时针。 */
export function ellipse(c, a, b, axisDeg, n = 160, sign = 1) {
  const u = dirOf(axisDeg), v = [-u[1] * sign, u[0] * sign]; const pts = [];
  for (let i = 0; i < n; i++) { const th = (2 * Math.PI * i) / n; const ca = Math.cos(th) * a, sb = Math.sin(th) * b; pts.push([c[0] + u[0] * ca + v[0] * sb, c[1] + u[1] * ca + v[1] * sb]); }
  return pts;
}

/** 折线 → 等距重采样（步长 step）的轨迹，带累计弧长与切向；at(s) → {x,z,h} */
export function track(pts, closed = false, step = 2) {
  const P = closed ? [...pts, pts[0]] : pts; const n = P.length;
  const cum = new Float64Array(n); for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const len = cum[n - 1]; const m = Math.max(2, Math.ceil(len / step)); const sp = len / m;
  const xs = new Float64Array(m + 1), zs = new Float64Array(m + 1), hs = new Float64Array(m + 1);
  let j = 0;
  for (let i = 0; i <= m; i++) {
    const s = Math.min(len, i * sp); while (j < n - 2 && cum[j + 1] < s) j++;
    const w = cum[j + 1] > cum[j] ? (s - cum[j]) / (cum[j + 1] - cum[j]) : 0;
    xs[i] = P[j][0] + (P[j + 1][0] - P[j][0]) * w; zs[i] = P[j][1] + (P[j + 1][1] - P[j][1]) * w;
  }
  // 切向用 ±4 个采样的弦方向估计（约 6–8 m 基线），抑制折线重采样带来的航向抖动
  for (let i = 0; i <= m; i++) { const a = Math.max(0, i - 4), b = Math.min(m, i + 4); hs[i] = bearingOf(xs[b] - xs[a], zs[b] - zs[a]); }
  if (closed) { hs[0] = hs[1]; hs[m] = hs[0]; }
  const at = (s, out) => { const o = out || { x: 0, z: 0, h: 0 }; let q = (s / len) * m; q = closed ? ((q % m) + m) % m : Math.max(0, Math.min(m, q)); const i = Math.min(m - 1, Math.floor(q)), f = q - i; o.x = xs[i] + (xs[i + 1] - xs[i]) * f; o.z = zs[i] + (zs[i + 1] - zs[i]) * f; o.h = lerpAng(hs[i], hs[i + 1], f); return o; };
  return { xs, zs, hs, m, len, closed, at };
}

/** 梯形速度剖面：沿轨迹从静止加速(a)到 v，再减速到静止；返回 { T, at(t) → s, vAt(t) } */
export function profile(tr, v, a, opts = {}) {
  const L = tr.len, dt = opts.dt ?? 0.1; const tt = [0], ss = [0]; let t = 0, s = 0, u = 0;
  const vlim = (x) => Math.min(v, Math.sqrt(2 * a * x) * 1.03, Math.sqrt(2 * a * (L - x)) * 1.03);
  let guard = 0;
  while (s < L && guard++ < 2e6) { u = Math.min(vlim(s), u + a * dt); u = Math.max(u, 0.05); s = Math.min(L, s + u * dt); t += dt; tt.push(t); ss.push(s); }
  if (Math.abs(ss[ss.length - 1] - L) > 1e-6) { tt.push(t); ss.push(L); }
  const find = (tm) => { let lo = 0, hi = tt.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (tt[mid] <= tm) lo = mid; else hi = mid; } return [lo, hi]; };
  return { T: t, tt, ss,
    at(tm) { if (tm <= 0) return 0; if (tm >= t) return L; const [lo, hi] = find(tm); const w = (tm - tt[lo]) / (tt[hi] - tt[lo] || 1); return ss[lo] + (ss[hi] - ss[lo]) * w; },
    vAt(tm) { if (tm <= 0 || tm >= t) return 0; const [lo, hi] = find(tm); return (ss[hi] - ss[lo]) / (tt[hi] - tt[lo] || 1); } };
}

// ---------------------------------------------------------------- 泊位（由 OSM 海岸线量取；尖沙咀码头两泊位分别位于码头南端的两长边）
// p = 船中心靠泊点；axis = 离泊方向（方位，度）
export const BERTH = {
  tstB:   { p: [493.2, -348.4], axis: 221.5 },   // 尖沙咀天星码头 东南侧泊位（湾仔航线）
  tstC:   { p: [465.4, -364.8], axis: 217.5 },   // 尖沙咀天星码头 西北侧泊位（中环航线）
  cen7E:  { p: [-267.1, 329.0], axis: 22.3 },    // 中环7号码头 东侧
  cen7W:  { p: [-306.9, 313.0], axis: 22.3 },    // 中环7号码头 西侧
  wanE:   { p: [1280.5, 731.3], axis: 354.3 },   // 湾仔天星码头 东侧
  wanW:   { p: [1238.0, 735.7], axis: 354.3 },   // 湾仔天星码头 西侧
  cen6E:  { p: [-361.9, 294.4], axis: 19.8 },    // 中环6号码头 东侧
  cen6W:  { p: [-400.1, 280.1], axis: 19.8 },    // 中环6号码头 西侧
};

// ---------------------------------------------------------------- 天星小轮：尖沙咀 ↔ 中环（西北侧泊位，出港即直指中环）
export function ferryTrack(a, b, outA = 70, outB = 70) {
  const da = dirOf(a.axis), db = dirOf(b.axis);
  const pts = [a.p, add(a.p, da, outA * 0.5), add(a.p, da, outA), add(a.p, da, outA * 1.6), add(b.p, db, outB * 1.6), add(b.p, db, outB), add(b.p, db, outB * 0.5), b.p];
  return lanePair(track(catmull(pts, false, 2), false, 1.5), 'cen');
}
// 尖沙咀 ↔ 湾仔（东南侧泊位）：沿泊位轴线向西南驶离 70 m，随即左转 R=100 转向东南，直驶湾仔
export function wanchaiTrack(b) {
  const a = BERTH.tstB, d = dirOf(a.axis);
  const P1 = add(a.p, d, 35), P2 = add(a.p, d, 70);
  const turn = arc(P2, a.axis, 131 - a.axis, 100, 8);
  const db = dirOf(b.axis);
  const pts = [a.p, add(a.p, d, 35), P1, P2, ...turn.slice(1), add(b.p, db, 200), add(b.p, db, 130), add(b.p, db, 60), add(b.p, db, 25), b.p];
  return lanePair(track(catmull(pts, false, 2), false, 1.5), 'wan');
}
// 平滑阶梯
export const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// 航道偏移：沿基准航迹（沿其行进方向的右侧为正）按 distFn(s) 偏移，生成新航迹
export function offsetTrack(tr, distFn) {
  const pts = []; const o = {}; const oA = { x: 0, z: 0, h: 0 }, oB = { x: 0, z: 0, h: 0 };
  for (let s = 0; s <= tr.len; s += 1.25) { tr.at(s, o); const d = distFn(s); const h = (Math.abs(d) < 1e-6 && Math.abs(distFn(Math.min(tr.len, s + 1.25))) < 1e-6) ? o.h : tangentAt(tr, s, 8, oA, oB); const hr = h * D2R; pts.push([o.x + Math.cos(hr) * d, o.z + Math.sin(hr) * d]); }
  tr.at(tr.len, o); pts.push([o.x, o.z]);
  return track(pts, false, 1.5);
}
// 基准航迹在 s 处的切向（±w 米弦方向），用于偏移方向
function tangentAt(tr, s, w, oA, oB) { tr.at(Math.max(0, s - w), oA); tr.at(Math.min(tr.len, s + w), oB); return bearingOf(oB.x - oA.x, oB.z - oA.z); }
// 天星小轮双向航道（往返分道，避免迎面相遇）。偏移量以基准航迹行进方向的右侧为正；横向偏移按 ≥4:1 的渐变长度过渡（40 m 偏移用 200 m）。
// 尖沙咀出口处中环线（码头南臂西北侧泊位）与湾仔线（东南侧泊位）的泊位轴线相距仅 20–33 m，前 100 m 不偏移（各自沿泊位轴线），
// 湾仔线出港 70 m 后左转向东南即离开走廊；两线各自离开尖沙咀 100 m 后再分道。
export function lanePair(base, kind = 'cen') {
  const L = base.len; const sm = smooth;
  if (kind === 'cen') {
    // 中环线：去程全程靠右 +50；回程在尖沙咀走廊外 100–250 m 先靠左 +20（避开湾仔线转弯外侧），离开走廊后回到右侧 -40
    const r = (s) => sm((s - 60) / 160) * sm((L - s - 60) / 160);
    const inC = (s) => (s < 100 ? 0 : s < 250 ? 20 * sm((s - 100) / 60) : s < 450 ? 20 - 60 * sm((s - 250) / 200) : -40) * sm((s - 60) / 160) * (1 - sm((s - (L - 100)) / 40));
    return { base, out: offsetTrack(base, (s) => 50 * sm((s - 60) / 140) * sm((L - s - 60) / 160)), inn: offsetTrack(base, inC) };
  }
  // 湾仔线：转弯段（离尖沙咀 70–230 m）去程靠弯道外侧 +15、回程靠内侧 -15（去程外侧自 100 m 后才展开，避开中环线）；东南直段 ±40；两端渐变为 0
  const outOff = (s) => (15 * sm((s - 90) / 80) + 25 * sm((s - 230) / 170)) * sm((L - s - 100) / 200);
  const inOff = (s) => -(15 * sm((s - 55) / 75) + 25 * sm((s - 250) / 200) * sm((s - 55) / 75)) * (1 - sm((s - (L - 300)) / 200));
  return { base, out: offsetTrack(base, outOff), inn: offsetTrack(base, inOff) };
}

// ---------------------------------------------------------------- 天星维港游（世星）：维港中段南水域环航（不靠泊）
// 真实航线为尖沙咀↔中环↔湾仔环形；本场景尖沙咀码头两泊位已由渡轮占用，故世星在渡轮航线以南的水域环航。
export const WORLDSTAR_LOOP = track(ellipse([650, 450], 180, 180, 0, 160, 1), true, 2);

// ---------------------------------------------------------------- 新渡轮（新光/新超）：中环6号码头 ↔ 西边界（梅窝/坪洲方向）
// 到达：沿西航道自西向东（105°），右转 95° 进入泊位轴线（约 200°），泊位外 100 m 停船，倒车入泊（船首朝外）。
// 离泊：前进 out 米 → 左转至 285° → 沿西航道向西出景。
export function sunFerryRoute(berth, opts = {}) {
  const B = BERTH[berth], d = dirOf(B.axis); const out = opts.out ?? 60, R = opts.R ?? 100, holdD = opts.hold ?? 100;
  const hold = add(B.p, d, holdD);
  const A1 = add(B.p, d, 250); const hArr = normAng(B.axis + 180);
  const cA = [A1[0] + 70 * Math.sin((hArr + 90) * D2R), A1[1] - 70 * Math.cos((hArr + 90) * D2R)];
  const sA = [cA[0] + 70 * Math.sin((105 - 90) * D2R), cA[1] - 70 * Math.cos((105 - 90) * D2R)];
  const arcA = arc(sA, 105, hArr - 105, 70, 6);
  const w = dirOf(105); const far = [sA[0] - w[0] * 2600, sA[1] - w[1] * 2600];
  const arrive = track([far, ...arcA, hold], false, 2);
  const p1 = add(B.p, d, out);
  const eD = arcEnd(p1, B.axis, 285 - B.axis - 360, R);           // 左转 B.axis → 285°
  const arcD = arc(p1, B.axis, 285 - B.axis - 360, R, 6);
  const dd = dirOf(285); const farD = [eD.p[0] + dd[0] * 2600, eD.p[1] + dd[1] * 2600];
  const depart = track([B.p, ...arcD.slice(1), farD], false, 2);
  const back = track([hold, B.p], false, 1);
  return { arrive, back, depart, hold, p1 };
}

// ---------------------------------------------------------------- 帆船（张保仔号/鸭灵号）游弋环线
export const JUNK_LOOP = track(ellipse([350, 240], 200, 80, 228, 200, 1), true, 2);

// ---------------------------------------------------------------- 其它船只环线（避免与渡轮航线交叉）
export const TAXI_LOOP = track(ellipse([50, -290], 200, 60, 228, 160, 1), true, 1.5);    // 水上的士：渡轮航线西北侧
export const POLICE_LOOP = track(ellipse([1050, -200], 250, 100, 90, 160, 1), true, 1.5); // 水警巡逻：尖东对开
export const TUG_LOOP = track(ellipse([1650, -220], 270, 100, 90, 160, -1), true, 1.5);   // 拖船+趸船：红磡对开

// ---------------------------------------------------------------- 航标（IALA A 区：进港方向自东向西，左红右绿）
export const BUOYS = [
  { p: [650, -250], col: 'green', name: '绿侧标' }, { p: [-100, -450], col: 'green', name: '绿侧标' },
  { p: [0, 620], col: 'red', name: '红侧标' }, { p: [650, 560], col: 'red', name: '红侧标' },
];
