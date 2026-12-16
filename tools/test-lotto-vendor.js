// ทดสอบป้าแดงแม่ค้าลอตเตอรี่ปั่นจักรยาน (สเปก lotto-cyclist): เดิน/หยุดคุย/ระยะ/ซื้อผ่านป้า/รับรางวัลที่ตู้: node tools/test-lotto-vendor.js
const assert = require('assert');
process.env.DATA_DIR = require('./testlib').tmpDataDir('mw-lotto-vendor-');
const { World } = require('../server.js'), S = require('../public/shared.js');
const TS = S.TS, V = S.LOTTO_VENDOR;

const w = new World('main');
const L = w.lotto;
const v = w.vendorOf();
assert.ok(v, 'ต้องมีป้าแดงในเมือง');
assert.ok(v.route.length >= 2, 'เส้นทางต้องมีอย่างน้อย 2 จุดที่เดินได้');
assert.ok(v.route.every(([x, y]) => w.npcWalkable(x, y)), 'ทุกจุดเส้นทางต้องเดินได้จริง');
assert.strictEqual(V.route.length, v.route.length, 'ไม่มีจุดเส้นทางถูกตัดทิ้ง');

const mk = (name, coin = 10000) => { const p = { name, key: name.toLowerCase(), id: name, x: 0, y: 0, ws: { readyState: 0, send() {} }, rec: { name, inv: { coin }, skills: { farm: 400, fish: 400, animal: 400, wood: 400, cook: 400 }, starter: { done: {}, final: true } } }; w.players.set(name, p); w.saved[p.key] = p.rec; return p; };
const at = (p, o) => { p.x = o.x; p.y = o.y; p.scene = ''; };
const near = (p) => at(p, { x: v.x + TS * 0.5, y: v.y });
const far = (p) => at(p, { x: v.x + TS * 20, y: v.y + TS * 20 });
const step = (sec) => { for (let i = 0; i < sec * 10; i++) w.vendorStep(v, 0.1, Date.now()); };

// ---- เดินวนเส้นทาง ----
{
  const x0 = v.x, y0 = v.y;
  step(5);
  assert.ok(Math.hypot(v.x - x0, v.y - y0) > TS, 'ป้าต้องเดินไปตามเส้นทางเมื่อไม่มีคนคุย');
  assert.ok(!v.talk, 'ไม่มีคนคุยต้องไม่ติดสถานะหยุด');
  console.log('  ป้าแดง: เดินวนเส้นทางเมื่อไม่มีคนคุย');
}

// ---- เส้นทางวงกลางเมือง: ทุกจุดต่อถึงกันได้ อยู่ในกรอบใจกลาง ไม่วนกองไฟ ไม่ทับวัตถุสำคัญ และเดินจริงหลายรอบไม่ชน ----
{
  const inBox = (x, y) => x >= 19 && x <= 45 && y >= 8 && y <= 30; // กรอบใจกลางเมืองถึงย่านกองไฟ (หน่วยช่อง)
  assert.ok(v.route.every(([x, y]) => inBox(x, y)), 'จุดเส้นทางต้องอยู่ในกรอบใจกลางเมือง');
  assert.ok(v.route.every(([x, y]) => Math.hypot(x - S.FIRE.x, y - S.FIRE.y) > 2), 'จุดเส้นทางห้ามทับกองไฟ');
  assert.ok(!v.route.some(([x, y]) => [S.LUCKY, S.ATM, S.BOARD, S.RANKBOARD, S.FLEA].some(o => o.x === x && o.y === y)), 'ห้ามทับตู้/ป้ายสำคัญ');
  let tiles = 0, nearFire = 0;
  for (let i = 0; i < v.route.length; i++) { const a = v.route[i], t = { x: (a[0] + 0.5) * TS, y: (a[1] + 0.5) * TS, path: [] }; assert.ok(w.npcPlan(t, v.route[(i + 1) % v.route.length]), 'เส้นทางต่อไม่ถึง ' + a); tiles += t.path.length; }
  assert.ok(tiles <= 100, 'วงต้องสั้นกระชับ (ช่อง ' + tiles + ')');
  const seen = new Set(); let blocked = 0, outside = 0; const sx = v.x, sy = v.y;
  for (let i = 0; i < 20 * 600; i++) { w.vendorStep(v, 0.1, Date.now()); if (S.blockedAt(w.map, v.x, v.y)) blocked++; const tx = Math.floor(v.x / TS), ty = Math.floor(v.y / TS); if (!inBox(tx, ty)) outside++; if (Math.hypot(tx - S.FIRE.x, ty - S.FIRE.y) <= 5) nearFire++; for (const [rx, ry] of v.route) if (Math.abs(tx - rx) <= 1 && Math.abs(ty - ry) <= 1) seen.add(rx + ',' + ry); }
  assert.strictEqual(blocked, 0, 'ป้าต้องไม่เดินชนสิ่งกีดขวาง');
  assert.ok(nearFire > 0, 'ป้าต้องผ่านย่านกองไฟ (ห่างไม่เกิน 5 ช่อง)');
  assert.strictEqual(outside, 0, 'ป้าต้องไม่ออกนอกกรอบใจกลางเมือง');
  assert.strictEqual(seen.size, v.route.length, 'เดินจริง 20 นาทีต้องผ่านครบทุกจุดของวง');
  v.x = sx; v.y = sy; v.path = []; v.ri = 0;
  console.log('  เส้นทาง: วงกลางเมือง ' + tiles + ' ช่อง ต่อถึงกัน ไม่ชน ไม่ออกกรอบ ผ่านย่านกองไฟ');
}

// ---- คุย: ต้องอยู่ในระยะ • ระหว่างคุยต้องหยุด ----
const a = mk('Ann', 10000), b = mk('Bob', 10000);
{
  far(a); w.lottoNpcMsg(a, { a: 'talk' });
  assert.ok(!v.talk, 'อยู่ไกลคุยไม่ได้');
  near(a); w.lottoNpcMsg(a, { a: 'talk' });
  assert.ok(v.talk && v.talk.key === 'ann', 'อยู่ใกล้ต้องเริ่มคุยได้');
  const px = v.x, py = v.y;
  step(3);
  assert.deepStrictEqual([v.x, v.y], [px, py], 'ระหว่างคุยป้าต้องหยุดนิ่ง');
  console.log('  คุย: ต้องอยู่ในระยะ และป้าหยุดนิ่งระหว่างคุย');
}

// ---- คนอื่นคุยพร้อมกันไม่ได้ ----
{
  near(b); w.lottoNpcMsg(b, { a: 'talk' });
  assert.strictEqual(v.talk.key, 'ann', 'คนที่สองต้องไม่แย่งการคุย');
  console.log('  คุยพร้อมกัน: คนที่สองแย่งไม่ได้');
}

// ---- ซื้อ: ต้องคุยอยู่และอยู่ในระยะซื้อ ----
{
  const coin0 = a.rec.inv.coin, tix0 = (L.tickets.ann || []).length;
  w.lottoNpcMsg(b, { a: 'buy', nums: ['777'] });
  assert.strictEqual(L.tickets.bob, undefined, 'คนที่ไม่ได้คุยซื้อไม่ได้');
  w.lottoNpcMsg(a, { a: 'buy', nums: ['123'] });
  assert.strictEqual((L.tickets.ann || []).length, tix0 + 1, 'ซื้อได้ขณะคุยและอยู่ในระยะ');
  assert.strictEqual(a.rec.inv.coin, coin0 - S.LOTTO.price, 'หักค่าตั๋วครั้งเดียว');
  console.log('  ซื้อ: ได้เฉพาะคนที่คุยอยู่และอยู่ในระยะ หักเงินครั้งเดียว');
}

// ---- เดินออกนอกระยะระหว่างคุย = ป้ากลับไปปั่น ----
{
  far(a); step(0.2);
  assert.ok(!v.talk, 'เดินออกระยะแล้วป้าต้องปล่อยการคุย');
  console.log('  เดินออกระยะ: ป้ากลับไปปั่น');
}

// ---- ปิดบทสนทนา / หมดเวลากันค้าง ----
{
  near(a); w.lottoNpcMsg(a, { a: 'talk' }); assert.ok(v.talk);
  w.lottoNpcMsg(a, { a: 'close' }); assert.ok(!v.talk, 'close ต้องปล่อยการคุย');
  near(a); w.lottoNpcMsg(a, { a: 'talk' }); v.talk.until = Date.now() - 1; step(0.2);
  assert.ok(!v.talk, 'ครบเวลากันค้างแล้วต้องปล่อย');
  console.log('  ปิด/หมดเวลา: ป้ากลับไปปั่น');
}

// ---- ออกเกม/เปลี่ยนฉาก ----
{
  near(a); w.lottoNpcMsg(a, { a: 'talk' }); a.scene = 'house:1'; step(0.2);
  assert.ok(!v.talk, 'เข้าบ้านระหว่างคุยต้องปล่อยการคุย');
  console.log('  เปลี่ยนฉาก: ป้าปล่อยการคุย');
}

// ---- ต้นทาง: ซื้อที่ตู้ไม่ได้ ไม่หักเงิน ----
{
  const c = mk('Cab', 10000); at(c, { x: (S.LUCKY.x + 0.5) * TS, y: (S.LUCKY.y + 0.5) * TS });
  w.lottoBuy(c, { nums: ['111'] });
  assert.strictEqual(L.tickets.cab, undefined, 'ซื้อผ่านตู้ไม่ได้แล้ว');
  assert.strictEqual(c.rec.inv.coin, 10000, 'ซื้อไม่สำเร็จต้องไม่หักเงิน');
  console.log('  ตู้ Lotto: ซื้อไม่ได้ ไม่หักเงิน');
}

// ---- รับรางวัลที่ตู้: ยอด/ชนิดรางวัลจากข้อมูลจริง กดซ้ำไม่จ่ายซ้ำ ----
{
  const r = mk('Rich', 0);
  r.rec.lottoPend = [[L.round, 1, 500, Date.now()], [L.round, 4, 200, Date.now()], [L.round, 1, 100, Date.now()]];
  at(r, { x: 0, y: 0 }); assert.strictEqual(w.lottoClaim(r), 0, 'อยู่ไกลตู้รับไม่ได้');
  near(r); r.x = (S.LUCKY.x + 0.5) * TS; r.y = (S.LUCKY.y + 0.5) * TS;
  const sum = w.lottoPendSummary(r.rec);
  assert.strictEqual(sum.total, 800, 'ยอดรวมต้องตรงกับรายการค้าง');
  assert.deepStrictEqual(sum.items.map(i => [i.k, i.amount]), [[1, 600], [4, 200]], 'แยกยอดตามชนิดรางวัล');
  assert.strictEqual(w.lottoClaim(r), 800, 'รับครั้งเดียวได้ยอดรวม');
  assert.strictEqual(r.rec.inv.coin, 800, 'เงินเข้าเท่ายอดค้าง');
  assert.strictEqual(w.lottoClaim(r), 0, 'กดซ้ำต้องไม่จ่ายซ้ำ');
  assert.strictEqual(r.rec.inv.coin, 800);
  console.log('  รับรางวัล: แสดงยอด/ชนิด จ่ายครั้งเดียว กดซ้ำได้ 0');
}

console.log('✓ ผ่าน: ป้าแดงแม่ค้าลอตเตอรี่ (เดิน/คุย/ระยะ/ซื้อผ่านป้า/รับที่ตู้)');
process.exit(0);
