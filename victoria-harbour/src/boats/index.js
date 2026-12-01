// 船只总装：天星小轮 ×7、张保仔号、鸭灵号、新渡轮 ×2、世星（维港游）、水上的士 ×2、水警巡逻艇 ×2、拖船 + 趸船、航标浮标 ×4。
// 导出 buildBoats(ctx) → { group, update(dt, t) }；每帧更新函数收集在 ctx.onUpdate。
import * as THREE from 'three';
import { U } from '../core/env.js';
import { BERTH, ferryTrack, wanchaiTrack, sunFerryRoute, JUNK_LOOP, WORLDSTAR_LOOP, TAXI_LOOP, POLICE_LOOP, TUG_LOOP, BUOYS, profile } from './tracks.js';
import { applyMotion, headingToYaw, updateNavLights, NL } from './lib.js';
import { buildStarFerry, starFerryLights } from './star-ferry.js';
import { buildJunk } from './junk.js';
import { buildSunFerry, buildWorldStar } from './ferries.js';
import { buildWaterTaxi, buildPolice, buildTug, buildBarge } from './small.js';
import { buildBuoys } from './buoys.js';

const SF_INFO = {
  'Day Star':      { cn: '晨星', year: '1964' }, 'Morning Star':  { cn: '晓星', year: '1965' }, 'Shining Star': { cn: '辉星', year: '1964' }, 'Night Star':   { cn: '夜星', year: '1963' },
  'Silver Star':   { cn: '银星', year: '1965' }, 'Meridian Star': { cn: '午星', year: '1958' }, 'Solar Star':   { cn: '日星', year: '1958' },
};
// 船只在移动：每帧把点击信息卡的定位点更新到当前位置（register 时按包围盒算的是原点处）
const setFocus = (model, x, z, y = 4) => { if (model.pick) model.pick.focus.set(x, y, z); };
const setNav = (nav, on) => { for (const k of ['red', 'green', 'white', 'stern']) for (const m of nav.meshes[k]) m.material = on ? NL[k === 'stern' ? 'white' : k] : NL.off; };
const _o = { x: 0, z: 0, h: 0, s: 0 }, _o2 = { x: 0, z: 0, h: 0, s: 0 };

function addModel(ctx, model, info) {
  ctx.root.add(model.group);
  ctx.register({ key: 'boat', name: info.name, nameEn: info.nameEn, desc: info.desc, lines: info.lines || [], group: model.group });
  model.pick = model.group.userData.pick;
}

// 往返航线（双头渡轮）：靠泊 dwell 秒 → 行程 → 靠泊 → 返回
function addShuttle(ctx, model, tr, { v, a, dwell, offset }) {
  const TO = tr.out, TI = tr.inn;   // 去程/回程分道（各靠右 40 m）
  const fwd = profile(TO, v, a), rev = profile(TI, v, a); const T = 2 * (dwell + fwd.T);
  ctx.onUpdate.push((dt, t) => {
    const ph = (((t + offset) % T) + T) % T; let s = 0, sp = 0, revDir = false;
    if (ph < dwell) { s = 0; } else if (ph < dwell + fwd.T) { s = fwd.at(ph - dwell); sp = fwd.vAt(ph - dwell); }
    else if (ph < 2 * dwell + fwd.T) { s = TI.len; revDir = true; } else { const tau = ph - 2 * dwell - fwd.T; s = TI.len - rev.at(tau); sp = rev.vAt(tau); revDir = true; }
    const p = (revDir ? TI : TO).at(s, _o); const h = revDir ? p.h + 180 : p.h;
    applyMotion(model.group, t, p.x, p.z, headingToYaw(h), sp, offset, 1.2); setFocus(model, p.x, p.z);
    model.wake.mat.opacity = Math.min(1, sp / 3.2) * (0.38 + 0.3 * U.uNight.value);
    starFerryLights(model.nav, sp > 0.15, 1);
  });
  return T;
}
// 环线匀速游弋
function addLoop(ctx, model, tr, { v, phase = 0, sizeK = 1, ropeTo = null }) {
  if (ropeTo) ctx.root.add(model.rope);
  ctx.onUpdate.push((dt, t) => {
    const s = (v * t + phase * tr.len) % tr.len; const p = tr.at(s, _o);
    applyMotion(model.group, t, p.x, p.z, headingToYaw(p.h), v, phase * 7, sizeK); setFocus(model, p.x, p.z, sizeK * 5);
    model.wake.mat.opacity = Math.min(1, v / 3.2) * (0.38 + 0.3 * U.uNight.value);
    setNav(model.nav, true);
    if (ropeTo) { // 拖缆：拖船艉部 → 趸船艏部
      const b = ropeTo.model; const bp = ropeTo.tr.at((s - ropeTo.gap + tr.len) % tr.len, _o2);
      applyMotion(b.group, t, bp.x, bp.z, headingToYaw(bp.h), v, phase * 7, sizeK); setNav(b.nav, true); setFocus(b, bp.x, bp.z, 4);
      const a = model.group.localToWorld(new THREE.Vector3(-11, 2.3, 0)); const c = b.group.localToWorld(new THREE.Vector3(15.2, 1.8, 0));
      const d = c.clone().sub(a); const len = d.length(); model.rope.visible = true; model.rope.scale.set(1, len, 1);
      model.rope.position.copy(a.clone().add(c).multiplyScalar(0.5)).sub(ctx.root.position); model.rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    }
  });
}
// 新渡轮：沿西航道到达 → 泊位外停船倒车入泊（船首朝外）→ 靠泊 → 前进离泊出景 → 循环
function addSunFerry(ctx, model, route, { offset, dwell = 120 }) {
  const arrive = profile(route.arrive, 9, 0.12), back = profile(route.back, 1.6, 0.25), depart = profile(route.depart, 9, 0.12);
  const gone = 60; const T = arrive.T + back.T + dwell + depart.T + gone;
  ctx.onUpdate.push((dt, t) => {
    const ph = (((t + offset) % T) + T) % T; let p, h = 0, sp = 0;
    if (ph < arrive.T) { const s = arrive.at(ph); sp = arrive.vAt(ph); p = route.arrive.at(s, _o); h = p.h; }
    else if (ph < arrive.T + back.T) { const tau = ph - arrive.T; const s = back.at(tau); sp = back.vAt(tau); p = route.back.at(s, _o); h = p.h + 180; }
    else if (ph < arrive.T + back.T + dwell) { p = route.back.at(route.back.len, _o); h = p.h + 180; }
    else if (ph < arrive.T + back.T + dwell + depart.T) { const tau = ph - arrive.T - back.T - dwell; const s = depart.at(tau); sp = depart.vAt(tau); p = route.depart.at(s, _o); h = p.h; }
    else { p = route.depart.at(route.depart.len, _o); h = p.h; }
    applyMotion(model.group, t, p.x, p.z, headingToYaw(h), sp, offset, 1.4); setFocus(model, p.x, p.z, 6);
    model.wake.mat.opacity = Math.min(1, sp / 4) * (0.38 + 0.3 * U.uNight.value);
    setNav(model.nav, sp > 0.2);
  });
  return T;
}

export function buildBoats(ctx) {
  const updaters = ctx.onUpdate;
  updaters.push((dt, t) => updateNavLights(U.uNight.value));
  const SF_DESC = (route, year) => `天星小轮现役传统双层双头渡轮之一，${year} 年由香港黄埔船坞建造，墨绿船身、白色上层客舱，载客约 576 人。${route}。`;
  const sfLines = (route) => [['类型', '双层双头渡轮（可往返行驶无需掉头）'], ['尺度', '约 39.7 m × 9.1 m，吃水约 1.6 m'], ['建造', '香港黄埔船坞，1958–1965 年'], ['航线', route], ['航速', '约 8–9 节（4–4.5 m/s）'], ['夜景', '上层客舱暖白灯、左红右绿航行灯、桅顶白灯、艉灯']];
  /* ---------- 天星小轮：尖沙咀 ↔ 中环（西北侧泊位，4 艘） */
  // 中环线 4 艘共用同一航道（中环 7 号码头东侧），按周期精确等间隔发船，保证去程/回程在尖沙咀出口窄段不会迎面相遇
  const trCen = ferryTrack(BERTH.tstC, BERTH.cen7E);
  const cenFerries = ['Day Star', 'Morning Star', 'Shining Star', 'Night Star'].map((n) => [n, trCen]);
  const Tc = 2 * (50 + profile(trCen.out, 4.3, 0.12).T);
  cenFerries.forEach(([n, tr], i) => {
    const m = buildStarFerry(n); const info = SF_INFO[n]; addModel(ctx, m, { name: `天星小轮「${info.cn}」`, nameEn: `Star Ferry "${n}"`, desc: SF_DESC('往返尖沙咀天星码头与中环 7 号码头（约 1 km，单程约 8–9 分钟）', info.year), lines: sfLines('尖沙咀天星码头 ↔ 中环天星码头（7 号码头）') });
    addShuttle(ctx, m, tr, { v: 4.3, a: 0.12, dwell: 50, offset: i * Tc / 4 });
  });
  /* ---------- 天星小轮：尖沙咀 ↔ 湾仔（东南侧泊位，3 艘） */
  const trWan = wanchaiTrack(BERTH.wanE);
  const Tw = 2 * (50 + profile(trWan.out, 4.3, 0.12).T);
  ['Silver Star', 'Meridian Star', 'Solar Star'].forEach((n, i) => {
    const m = buildStarFerry(n); const info = SF_INFO[n]; addModel(ctx, m, { name: `天星小轮「${info.cn}」`, nameEn: `Star Ferry "${n}"`, desc: SF_DESC('往返尖沙咀天星码头与湾仔天星码头（约 1.5 km，单程约 10 分钟）', info.year), lines: sfLines('尖沙咀天星码头 ↔ 湾仔天星码头') });
    addShuttle(ctx, m, trWan, { v: 4.3, a: 0.12, dwell: 50, offset: 10 + i * Tw / 3 });
  });
  /* ---------- 张保仔号 / 鸭灵号：维港中段环线游弋（约 2.5 m/s） */
  { const m = buildJunk('aqua'); addModel(ctx, m, { name: '张保仔号（红帆帆船）', nameEn: 'Aqua Luna (Cheung Po Tsai Junk)', desc: '2006 年以传统工艺建造的中式三桅红帆帆船，长 28 m，可载约 80 人，夜间亮起红灯笼并以射灯照亮红帆，在维多利亚港提供休闲游弋。', lines: [['类型', '中式三桅帆船（机动，帆为装饰）'], ['尺度', '约 28 m，三根桅杆，红色硬帆'], ['航线', '维港中段环线游弋（约 2.5 m/s）'], ['夜景', '檐下红灯笼、甲板暖光、船帆泛光、航行灯']] });
    addLoop(ctx, m, JUNK_LOOP, { v: 2.5, phase: 0.0, sizeK: 0.8 }); }
  { const m = buildJunk('dukling'); addModel(ctx, m, { name: '鸭灵号（传统帆船）', nameEn: 'Dukling', desc: '1955 年在澳门建造的传统三桅帆船，长约 70 英尺（约 21 m），曾在维港捕鱼捉虾，经修复后在维多利亚港提供帆船游览。', lines: [['类型', '传统三桅中式帆船（米色帆、黑色船身）'], ['尺度', '约 21 m'], ['航线', '维港中段环线游弋（约 2.5 m/s）'], ['夜景', '甲板暖光、船帆泛光、航行灯']] });
    addLoop(ctx, m, JUNK_LOOP, { v: 2.5, phase: 0.5, sizeK: 0.6 }); }
  /* ---------- 天星维港游 世星：渡轮航线以南水域环航 ---------- */
  { const m = buildWorldStar(); addModel(ctx, m, { name: '世星（天星维港游）', nameEn: 'World Star (Star Ferry Harbour Tour)', desc: '1989 年建造的观光渡轮，长 46 m、宽 9.3 m，柴电推进，烟囱仅为装饰以保留天星小轮的经典轮廓，载客约 408 人，用于天星维港游。', lines: [['类型', '观光渡轮（两层客舱 + 阳光甲板）'], ['尺度', '约 46 m × 9.3 m'], ['建造', '1989 年'], ['航线', '真实为尖沙咀↔中环↔湾仔环线；本场景在渡轮航线以南水域环航'], ['夜景', '客舱暖白灯、阳光甲板照明、航行灯']] });
    addLoop(ctx, m, WORLDSTAR_LOOP, { v: 4, phase: 0.2, sizeK: 1.4 }); }
  /* ---------- 新渡轮 三层普通渡轮：中环 6 号码头 ↔ 梅窝/坪洲方向（西航道出景） ---------- */
  { const r = sunFerryRoute('cen6E'); const m = buildSunFerry('新光'); addModel(ctx, m, { name: '新渡轮「新光」', nameEn: 'Sun Ferry "Xin Guang"', desc: '新渡轮（原新世界第一渡轮）三层普通渡轮，白色船身蓝色饰带，往来中环 6 号码头与梅窝、坪洲等离岛，分普通舱与豪华舱。（船长约 40 m 为估计值，未经核实；离泊后经西航道驶出场景再循环。）', lines: [['类型', '三层普通渡轮（单头）'], ['尺度', '约 40 m（估计，未核实）'], ['航线', '中环 6 号码头 ↔ 梅窝 / 坪洲方向（向西南出景后循环）'], ['夜景', '各层客舱灯光、航行灯、桅顶雷达']] });
    addSunFerry(ctx, m, r, { offset: 0 }); }
  { const r = sunFerryRoute('cen6W', { out: 150, R: 70 }); const m = buildSunFerry('新超'); addModel(ctx, m, { name: '新渡轮「新超」', nameEn: 'Sun Ferry "Xin Chao"', desc: '新渡轮三层普通渡轮，与「新光」等同型，白色船身蓝色饰带，航行中环至梅窝/坪洲等港外线路。（船长约 40 m 为估计值，未经核实。）', lines: [['类型', '三层普通渡轮（单头）'], ['尺度', '约 40 m（估计，未核实）'], ['航线', '中环 6 号码头 ↔ 梅窝 / 坪洲方向（向西南出景后循环）'], ['夜景', '各层客舱灯光、航行灯、桅顶雷达']] });
    addSunFerry(ctx, m, r, { offset: 460 }); }
  /* ---------- 水上的士 ×2：渡轮航线西北侧环线 ---------- */
  [0, 0.5].forEach((ph, i) => { const m = buildWaterTaxi(); addModel(ctx, m, { name: '水上的士（哗啦哗啦）', nameEn: 'Water Taxi (Walla-Walla)', desc: '「哗啦哗啦」是维港传统的机动小艇水上的士，因引擎声得名，木质船身、漆成蓝色，可载十余人，随叫随走。', lines: [['类型', '小型机动客艇'], ['尺度', '约 11 m'], ['航线', '维港中西部环线游弋'], ['夜景', '客舱暖灯、航行灯']] });
    addLoop(ctx, m, TAXI_LOOP, { v: 6, phase: ph, sizeK: 0.3 }); });
  /* ---------- 水警巡逻艇 ×2：尖东对开环线巡逻 ---------- */
  const police = [];
  [0, 0.5].forEach((ph) => { const m = buildPolice(); police.push(m); addModel(ctx, m, { name: '水警巡逻艇', nameEn: 'Marine Police Patrol Launch', desc: '香港水警的白色巡逻艇，船身蓝色条纹，顶置蓝色警灯，负责维多利亚港的巡逻、搜救与港口秩序。', lines: [['类型', '水警巡逻艇'], ['尺度', '约 22 m'], ['航线', '尖东对开水域环线巡逻'], ['夜景', '蓝色警灯闪烁、航行灯']] });
    addLoop(ctx, m, POLICE_LOOP, { v: 7, phase: ph, sizeK: 0.7 }); });
  updaters.push((dt, t) => { const on = (t % 1.0) < 0.35 || ((t + 0.5) % 1.0) < 0.18; for (const m of police) for (const b of m.beacons) b.material = on ? NL.blue : NL.off; });
  /* ---------- 拖船 + 趸船：红磡对开环线 ---------- */
  { const tug = buildTug(), barge = buildBarge();
    addModel(ctx, tug, { name: '拖船', nameEn: 'Harbour Tug', desc: '在维多利亚港作业的拖船，浅蓝船身、奶白船楼、红色船顶，船舷挂轮胎靠把，负责拖带趸船与驳船。', lines: [['类型', '港作拖船'], ['尺度', '约 22 m'], ['航线', '红磡对开水域拖带趸船环线航行'], ['夜景', '船楼灯、航行灯、桅顶灯']] });
    addModel(ctx, barge, { name: '趸船（驳船）', nameEn: 'Cargo Barge', desc: '由拖船拖带的钢质趸船/驳船，锈色船体、蓝色舷缘、满挂轮胎靠把，用于运载货物与物料。', lines: [['类型', '钢质驳船'], ['尺度', '约 30 m × 10 m'], ['状态', '由拖船拖带'], ['夜景', '四角白色锚灯']] });
    addLoop(ctx, tug, TUG_LOOP, { v: 3.5, phase: 0.3, sizeK: 0.7, ropeTo: { model: barge, tr: TUG_LOOP, gap: 58 } }); }
  /* ---------- 航标浮标 ---------- */
  buildBuoys(ctx, BUOYS);
  return { group: ctx.root, update(dt, t) { for (const u of updaters) u(dt, t); } };
}
