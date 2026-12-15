// โค้ดที่ใช้ร่วมกันระหว่างเซิร์ฟเวอร์และเบราว์เซอร์ (แมพ, ข้อมูลพืช/ปลา/สัตว์/ร้าน, เลเวล, การชน)
(function (root) {
  const TS = 32, W = 64, H = 46;
  const T = { GRASS: 0, WATER: 1, TREE: 2, BUILD: 3, PATH: 4, FENCE: 5, SAND: 6, SHOP: 7, FLOOR: 8, FURN: 9, BRIDGE: 10, LANDMARK: 11, WALL: 12, VOID: 13, CLIFF: 14, STAIR: 15, CAVE: 16, ROCK: 17, ORE: 18, MOUTH: 19, DOWN: 20 };
  // ชนิดพื้นที่ผู้ดูแลวาดแก้แมพได้ (ไม่รวม FLOOR/FURN/WALL/VOID ของบ้าน)
  const MAP_PAINT = [
    { t: T.GRASS, name: 'หญ้า', col: '#7bc65a' }, { t: T.PATH, name: 'ทาง', col: '#dcbf82' },
    { t: T.WATER, name: 'น้ำ', col: '#4ab8cc' }, { t: T.SAND, name: 'ทราย', col: '#efdfa4' },
    { t: T.TREE, name: 'ต้นไม้', col: '#3f9a3a' }, { t: T.FENCE, name: 'รั้ว', col: '#8b5a2b' },
    { t: T.BUILD, name: 'สิ่งก่อสร้าง', col: '#a0692f' }, { t: T.SHOP, name: 'เคาน์เตอร์', col: '#c9894a' },
    { t: T.BRIDGE, name: 'สะพาน', col: '#b8956a' }, { t: T.LANDMARK, name: 'แลนด์มาร์ก', col: '#9b7bb8' },
    { t: T.CLIFF, name: 'หน้าผา', col: '#8a7a6a' }, { t: T.STAIR, name: 'บันได', col: '#c9a56a' },
  ];
  const MOCK_MAX = 120, MOCK_LABEL = 24;
  const sanitizeMocks = list => {
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const m of list.slice(0, MOCK_MAX)) {
      if (!m || typeof m !== 'object') continue;
      const x = Math.trunc(+m.x), y = Math.trunc(+m.y), w = Math.trunc(+m.w) || 1, h = Math.trunc(+m.h) || 1;
      if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x >= W || y >= H) continue;
      const ww = Math.max(1, Math.min(16, w)), hh = Math.max(1, Math.min(16, h));
      if (x + ww > W || y + hh > H) continue;
      const id = String(m.id || '').slice(0, 24) || ('m' + out.length);
      const label = String(m.label || 'Mock').slice(0, MOCK_LABEL);
      const color = /^#[0-9a-fA-F]{6}$/.test(m.color) ? m.color : '#ffd24a';
      out.push({ id, x, y, w: ww, h: hh, label, color });
    }
    return out;
  };
  const sanitizeMapOv = obj => {
    if (!obj || typeof obj !== 'object') return {};
    const out = {}, ok = new Set(MAP_PAINT.map(p => p.t));
    for (const [k, v] of Object.entries(obj)) {
      const [xs, ys] = String(k).split(','), x = +xs, y = +ys, t = Math.trunc(+v);
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= W || y >= H) continue;
      if (!ok.has(t)) continue;
      out[x + ',' + y] = t;
    }
    return out;
  };
  // บ้าน (ระบบเดิม): ที่ดิน 6 แปลงแถวบนสุดของแมพ ตอนนี้เลิกใช้แล้ว เหลือไว้ให้ server ย้ายข้อมูลเก่าเข้าบ้านหลังใหญ่ (ดู HOUSE ด้านล่าง)
  const HOUSING = { price: 400, refund: 0.7, y0: 2, y1: 5, w: 6, plots: [2, 9, 16, 23, 30, 37] };
  const plotAt = (tx, ty) => {
    if (ty < HOUSING.y0 || ty > HOUSING.y1) return -1;
    for (let i = 0; i < HOUSING.plots.length; i++) if (tx >= HOUSING.plots[i] && tx < HOUSING.plots[i] + HOUSING.w) return i;
    return -1;
  };
  // บ้านหลังใหญ่ของทุกคน: แมพแยก (ฉาก) ใช้พิกัดช่วงเดียวกับแมพเมือง กรอบนอกรวมผนัง: ผนังบน 2 แถว ผนังซ้าย/ขวา/ล่าง 1 ช่อง ประตูอยู่ผนังล่าง
  const HOUSE_DOOR = { x: 29, y: 15 };                          // ประตูบ้านหลังใหญ่ในเมือง: เดินเข้ามายืนที่ช่องนี้ = เลือกเข้าบ้านตัวเอง/บ้านเพื่อน
  const HOUSE_BLD = { x0: 26, y0: 11, x1: 32, y1: 14 };        // ตัวบ้านในเมือง (ช่องตัน) อยู่เหนือประตู
  const HOUSE = { x0: 20, y0: 14, x1: 43, y1: 31, door: [31, 32] };
  const houseInside = (x, y) => x > HOUSE.x0 && x < HOUSE.x1 && y >= HOUSE.y0 + 2 && y < HOUSE.y1; // ช่องพื้นที่วางของได้
  const houseKeep = (x, y) => y === HOUSE.y1 - 1 && HOUSE.door.includes(x); // ช่องหน้าประตู เว้นว่างไว้ ไม่ให้วางของปิดทางออก
  const HOUSE_SPAWN = { x: HOUSE.door[1] * 32, y: (HOUSE.y1 - 0.5) * 32 };  // จุดเกิดตอนเข้าบ้าน (กลางประตู ด้านใน)
  function makeHouseMap() {
    const m = Array.from({ length: H }, () => new Array(W).fill(T.VOID));
    for (let y = HOUSE.y0; y <= HOUSE.y1; y++) for (let x = HOUSE.x0; x <= HOUSE.x1; x++) m[y][x] = houseInside(x, y) ? T.FLOOR : T.WALL;
    for (const x of HOUSE.door) m[HOUSE.y1][x] = T.PATH; // ช่องประตู เดินออกได้
    return m;
  }
  const houseScore = items => { let value = 0, count = 0; for (const it of Object.values(items)) if (it && FURN[it.f]) { value += FURN[it.f].price; count++; } return { value, count }; }; // คะแนนลีดเดอร์บอร์ด: มูลค่า (ตามราคาร้าน) และจำนวนชิ้น
  // ตกแต่งอิสระ: ชิ้นหนึ่ง = { f, x, y, r, z, on, wl, u } พิกัด x,y เป็นหน่วยช่อง (จุดกึ่งกลางฐาน) r=1 หมุน (สลับกว้าง/ลึก) z=ความสูงที่วางบนของอื่น on=id ของที่รองรับ
  // ของติดผนัง: wl='n' (ผนังหลังขวา, y คงที่) หรือ 'w' (ผนังหลังซ้าย, x คงที่) u=ตำแหน่งตามแนวผนัง
  const HFLOOR = { x0: HOUSE.x0 + 1, y0: HOUSE.y0 + 2, x1: HOUSE.x1, y1: HOUSE.y1 };            // พื้นบ้านหน่วยช่อง [x0,x1) × [y0,y1)
  const HKEEP = { x0: HOUSE.door[0] - 0.25, y0: HOUSE.y1 - 1.5, x1: HOUSE.door[1] + 1.25, y1: HOUSE.y1 }; // หน้าประตู ห้ามวางของตัน
  const HOUSE_MAX_ITEMS = 300, SNAP = 4;                                                        // ชิ้นสูงสุดต่อบ้าน • ละเอียด 1/4 ช่อง
  const snapQ = v => Math.round(v * SNAP) / SNAP;
  const furnDims = (f, r) => { const d = FURN[f], w = d.w || 1, dd = d.d || 1; return r ? [dd, w] : [w, dd]; };
  // จุดนั่ง/นอนของเฟอร์นิเจอร์ (cap คน) เรียงตามแนวยาวของชิ้น: แนวเดียวกับตัวชิ้นเสมอ
  const seatSpots = it => { const [W, D] = furnDims(it.f, it.r), horiz = W >= D, L = horiz ? W : D, n = FURN[it.f].cap || 1; return Array.from({ length: n }, (_, k) => { const o = (k + 0.5) * L / n - L / 2; return { x: it.x + (horiz ? o : 0), y: it.y + (horiz ? 0 : o) }; }); };
  const furnRect = it => { const [w, d] = furnDims(it.f, it.r); return { x0: it.x - w / 2, y0: it.y - d / 2, x1: it.x + w / 2, y1: it.y + d / 2 }; };
  const rectOvl = (a, b, e = 0.04) => a.x0 < b.x1 - e && a.x1 > b.x0 + e && a.y0 < b.y1 - e && a.y1 > b.y0 + e;
  const rectHas = (r, x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
  const isFloorItem = it => { const d = FURN[it.f]; return !d.wall; };
  function houseSolidRects(items) { // กล่องชนของเฟอร์นิเจอร์ตัน (หน่วยพิกเซล) ไว้ใช้ตอนเดิน: เฉพาะชิ้นที่อยู่บนพื้น
    const out = [];
    for (const it of Object.values(items)) { const d = FURN[it.f]; if (!d || !d.solid || d.wall || d.flat || it.z > 0) continue; const r = furnRect(it); out.push({ x0: r.x0 * TS, y0: r.y0 * TS, x1: r.x1 * TS, y1: r.y1 * TS }); }
    return out;
  }
  function houseBlockedAt(map, rects, x, y, fx, fy) { // เดินชนผนัง/ขอบบ้าน หรือเฟอร์นิเจอร์ตัวไหนไหม (ตัวละครกว้าง 16 px) • fx,fy = ตำแหน่งก่อนเดิน: ถ้าเดิมอยู่ในกล่องของชิ้นนั้นอยู่แล้ว (เช่นเพิ่งลุกจากเก้าอี้) ให้เดินออกได้
    if (blockedAt(map, x, y)) return true;
    const r = 8, hit = (b, px, py) => px + r > b.x0 + 1 && px - r < b.x1 - 1 && py + r > b.y0 + 1 && py - r < b.y1 - 1;
    for (const b of rects) if (hit(b, x, y) && !(fx !== undefined && hit(b, fx, fy))) return true;
    return false;
  }
  function houseTopAt(items, x, y, selfId) { // ชิ้นที่วางของบนหลังได้ (top) และจุด x,y อยู่บนหลังมัน: เอาตัวที่สูงสุด
    let best = null;
    for (const [id, it] of Object.entries(items)) { if (+id === selfId) continue; const d = FURN[it.f]; if (!d || !d.top || it.z > 0) continue; if (rectHas(furnRect(it), x, y) && (!best || d.h > best.h)) best = { id: +id, h: d.h || 20 }; }
    return best;
  }
  // ตรวจว่าวางชิ้น f ที่ (x,y) ได้ไหม (ใช้ทั้งเซิร์ฟเวอร์และเว็บ) opts: selfId (ตอนย้าย) wl,u (ของติดผนัง) mates (ตัวละครที่ยืนอยู่ {x,y} พิกเซล)
  function houseCheck(items, f, x, y, r, opts = {}) {
    const d = FURN[f]; if (!d) return { ok: false, why: 'ไม่รู้จักของชิ้นนี้' };
    const self = opts.selfId;
    if (d.wall) {
      const wl = opts.wl === 'w' ? 'w' : 'n', u = Number(opts.u);
      if (!Number.isFinite(u)) return { ok: false, why: 'แตะที่ผนังเพื่อติดของ' };
      const half = (d.w || 1) / 2, lo = wl === 'n' ? HFLOOR.x0 : HFLOOR.y0, hi = wl === 'n' ? HFLOOR.x1 : HFLOOR.y1;
      if (u - half < lo - 1e-6 || u + half > hi + 1e-6) return { ok: false, why: 'ติดผนังตรงนี้ไม่ได้ (เกินขอบผนัง)' };
      for (const [id, it] of Object.entries(items)) { if (+id === self || !FURN[it.f].wall || it.wl !== wl) continue; if (Math.abs(it.u - u) < half + (FURN[it.f].w || 1) / 2 - 0.04) return { ok: false, why: 'มีของติดผนังอยู่แล้วตรงนี้' }; }
      return { ok: true, z: 0, on: null, wl, u, x: wl === 'n' ? u : HFLOOR.x0, y: wl === 'n' ? HFLOOR.y0 : u };
    }
    const [w, dd] = furnDims(f, r), rect = { x0: x - w / 2, y0: y - dd / 2, x1: x + w / 2, y1: y + dd / 2 };
    if (rect.x0 < HFLOOR.x0 - 1e-6 || rect.y0 < HFLOOR.y0 - 1e-6 || rect.x1 > HFLOOR.x1 + 1e-6 || rect.y1 > HFLOOR.y1 + 1e-6) return { ok: false, why: 'วางนอกพื้นบ้านไม่ได้' };
    if (d.flat) return { ok: true, z: 0, on: null };
    if (d.solid && rectOvl(rect, HKEEP, 0)) return { ok: false, why: 'เว้นทางหน้าประตูไว้ วางตรงนี้ไม่ได้' };
    let z = 0, on = null;
    if (d.small) { const t = houseTopAt(items, x, y, self); if (t) { z = t.h; on = t.id; } }
    if (d.solid && !on) {
      for (const [id, it] of Object.entries(items)) { if (+id === self) continue; const o = FURN[it.f]; if (!o.solid || o.wall || o.flat || it.z > 0) continue; if (rectOvl(rect, furnRect(it))) return { ok: false, why: 'ชนกับของอื่น วางตรงนี้ไม่ได้' }; }
      for (const m of opts.mates || []) if (m.x + 8 > rect.x0 * TS && m.x - 8 < rect.x1 * TS && m.y + 8 > rect.y0 * TS && m.y - 8 < rect.y1 * TS) return { ok: false, why: 'มีคนยืนอยู่ตรงนั้น วางไม่ได้' };
    }
    return { ok: true, z, on };
  }
  const plotSignAt = (tx, ty) => ty === HOUSING.y0 - 1 ? plotAt(tx, HOUSING.y0) : -1; // ป้ายหน้าที่ดิน (แถวเหนือพื้นไม้)
  // เฟอร์นิเจอร์: solid = เดินผ่านไม่ได้, seat = นั่งได้, bed = นอนพักได้ (เหมือนนั่งแต่ท่านอน), flat = พรมปูพื้น, light = ให้แสงตอนกลางคืน
  const FURN_SELL_CRAFT = 0.85; // 22 พ.ย. 2026: ร้านรับซื้อคืนเฉพาะเฟอร์นิเจอร์ที่ต้องประดิษฐ์เอง (noshop/craft ร้านไม่ขาย จึงไม่มีทางซื้อ→ขายคืนปั๊มเงิน) ของ rare ไม่รับซื้อ
  const FURN_SELL = 0.35; // ร้านเฟอร์นิเจอร์รับซื้อคืนกี่เปอร์เซ็นต์ของราคาซื้อ (ตั้งต่ำไว้ให้เป็นของตกแต่ง ไม่ใช่ช่องทางทำเงิน)
  const FURN = {
    rug:      { cat: 'decor', name: 'พรมปูพื้น',     emoji: '🟥', price: 150,  flat: true, w: 2, d: 2 },
    chair:    { cat: 'living', name: 'เก้าอี้',        emoji: '🪑', price: 120,  seat: true, solid: true, w: 0.75, d: 0.75, h: 26 },
    sofa:     { cat: 'living', name: 'โซฟา',         emoji: '🛋️', price: 400, seat: true, cap: 2, solid: true, w: 2, d: 1, h: 30 },
    table:    { cat: 'kitchen', name: 'โต๊ะอาหาร',     emoji: '🍽️', price: 250,  solid: true, w: 2, d: 1.25, h: 16, top: true },
    bed:      { cat: 'bedroom', name: 'เตียงนอน',      emoji: '🛏️', price: 600, solid: true, size: 30, w: 2, d: 3, h: 24, top: true, bed: true, cap: 2 },
    shelf:    { cat: 'study', name: 'ชั้นหนังสือ',    emoji: '📚', price: 350, solid: true, w: 1.5, d: 0.5, h: 42, top: true },
    tv:       { cat: 'living', name: 'ทีวี',          emoji: '📺', price: 700, solid: true, w: 1.5, d: 0.75, h: 34 },
    fridge:   { cat: 'kitchen', name: 'ตู้เย็น',        emoji: '🧊', price: 500, solid: true, w: 1, d: 1, h: 50 },
    plant:    { cat: 'decor', name: 'ต้นไม้ในกระถาง', emoji: '🪴', price: 90,  solid: true, w: 0.75, d: 0.75, h: 30, small: true },
    piano:    { cat: 'living', name: 'เปียโน',        emoji: '🎹', price: 1200, solid: true, w: 2, d: 1, h: 34, top: true },
    trophy:   { cat: 'study', name: 'ถ้วยรางวัล',    emoji: '🏆', price: 800, solid: true, w: 0.5, d: 0.5, h: 20, small: true },
    painting: { cat: 'decor', name: 'ภาพวาด',       emoji: '🖼️', price: 200, wall: true, w: 1.25, h: 34 },
    clock:    { cat: 'decor', name: 'นาฬิกาแขวนผนัง', emoji: '🕰️', price: 260, wall: true, w: 0.75, h: 30 },
    map:      { cat: 'decor', name: 'แผนที่โลก',     emoji: '🗺️', price: 220, wall: true, w: 1.5, h: 34 },
    records:  { cat: 'decor', name: 'แผ่นเสียงติดผนัง', emoji: '💿', price: 320, wall: true, w: 1.5, h: 34 },
    teddy:    { cat: 'decor', name: 'ตุ๊กตาหมี',      emoji: '🧸', price: 160, w: 0.5, d: 0.5, h: 16, small: true },
    statue:   { cat: 'rare', name: 'รูปปั้นหินประจำเมือง', emoji: '🗿', price: 1500, solid: true, rare: true, w: 1.5, d: 1.5, h: 56 },
    fountain: { cat: 'rare', name: 'น้ำพุ',               emoji: '⛲', price: 1500, solid: true, rare: true, w: 2, d: 2, h: 40 },
    cat:      { cat: 'rare', name: 'แมวเฝ้าบ้าน',          emoji: '🐈', price: 1500, rare: true, w: 0.5, d: 0.5, h: 16, small: true },
    flag:     { cat: 'rare', name: 'ธงหมู่บ้าน',           emoji: '🚩', price: 1500, rare: true, w: 0.5, d: 0.5, h: 52, small: true },
    // ของที่ช่างไม้ประดิษฐ์เองเท่านั้น (ไม่วางขายในร้าน)
    crate:    { cat: 'craft', name: 'ลังไม้',            emoji: '📦', price: 180,  solid: true, craft: true, w: 1, d: 1, h: 24, top: true },
    barrel:   { cat: 'craft', name: 'ถังไม้โอ๊ก',         emoji: '🛢️', price: 270,  solid: true, craft: true, w: 0.75, d: 0.75, h: 30 },
    signpost: { cat: 'craft', name: 'ป้ายชี้ทาง',         emoji: '🪧', price: 285,  craft: true, w: 0.5, d: 0.5, h: 44, small: true },
    mailbox:  { cat: 'craft', name: 'ตู้ไปรษณีย์',        emoji: '📮', price: 360, solid: true, craft: true, w: 0.5, d: 0.5, h: 40, small: true },
    toolbox:  { cat: 'craft', name: 'ตู้เครื่องมือช่าง',   emoji: '🧰', price: 465, solid: true, craft: true, w: 1, d: 0.6, h: 30, top: true },
    hut:      { cat: 'craft', name: 'กระท่อมไม้น้อย',     emoji: '🛖', price: 1400, solid: true, craft: true, size: 31, w: 2, d: 2, h: 60 },
    lantern:  { cat: 'decor', name: 'โคมไฟ (สว่างตอนกลางคืน)', emoji: '🏮', price: 350, light: true, w: 0.5, d: 0.5, h: 30, small: true },
    // ของใหม่ในร้านแต่ละหมวด (ราคาไล่ตามขนาด/ความยาก: ของเล็ก 60-300 • เครื่องเรือนหลัก 300-700 • ของใหญ่/หรู 900-1,100)
    armchair:   { cat: 'living', name: 'เก้าอี้พักผ่อน',   emoji: '💺', price: 220,  seat: true, solid: true, w: 1, d: 1, h: 28 },
    coffeetable:{ cat: 'living', name: 'โต๊ะกลางโซฟา',     emoji: '☕', price: 180,  solid: true, w: 1.5, d: 1, h: 14, top: true },
    stool:      { cat: 'living', name: 'สตูลไม้',          emoji: '🪑', price: 70,   seat: true, solid: true, w: 0.5, d: 0.5, h: 14 },
    fireplace:  { cat: 'living', name: 'เตาผิงอิฐ',        emoji: '🔥', price: 950,  solid: true, light: true, w: 2, d: 0.75, h: 50 },
    bedsingle:  { cat: 'bedroom', name: 'เตียงเดี่ยว',     emoji: '🛏️', price: 350,  solid: true, w: 1.5, d: 2.5, h: 20, top: true, bed: true },
    bedking:    { cat: 'bedroom', name: 'เตียงคิงไซส์',    emoji: '🛌', price: 1100, solid: true, w: 3, d: 3, h: 26, top: true, bed: true, cap: 2 },
    wardrobe:   { cat: 'bedroom', name: 'ตู้เสื้อผ้า',      emoji: '🚪', price: 550,  solid: true, w: 1.5, d: 0.75, h: 60 },
    nightstand: { cat: 'bedroom', name: 'ตู้ข้างเตียง',     emoji: '🗄️', price: 150,  solid: true, w: 0.75, d: 0.75, h: 16, top: true },
    dresser:    { cat: 'bedroom', name: 'ตู้ลิ้นชัก',       emoji: '🗃️', price: 420,  solid: true, w: 1.5, d: 0.75, h: 28, top: true },
    stove:      { cat: 'kitchen', name: 'เตาแก๊ส',         emoji: '🔥', price: 450,  solid: true, w: 1, d: 1, h: 30, top: true },
    counter:    { cat: 'kitchen', name: 'เคาน์เตอร์ครัว',   emoji: '🍽️', price: 320,  solid: true, w: 2, d: 1, h: 28, top: true },
    sink:       { cat: 'kitchen', name: 'อ่างล้างจาน',      emoji: '🚰', price: 400,  solid: true, w: 1.5, d: 1, h: 28, top: true },
    cupboard:   { cat: 'kitchen', name: 'ตู้เก็บของครัว',   emoji: '🗄️', price: 360,  solid: true, w: 1.5, d: 0.5, h: 52, top: true },
    desk:       { cat: 'study', name: 'โต๊ะทำงาน',        emoji: '🖥️', price: 380,  solid: true, w: 2, d: 1, h: 20, top: true },
    officechair:{ cat: 'study', name: 'เก้าอี้ทำงาน',      emoji: '💺', price: 180,  seat: true, solid: true, w: 0.75, d: 0.75, h: 30 },
    globe:      { cat: 'study', name: 'ลูกโลกจำลอง',      emoji: '🌐', price: 240,  solid: true, w: 0.5, d: 0.5, h: 22, small: true },
    computer:   { cat: 'study', name: 'คอมพิวเตอร์',      emoji: '💻', price: 900,  solid: true, w: 0.75, d: 0.5, h: 22, small: true },
    vase:       { cat: 'decor', name: 'แจกันดอกไม้',      emoji: '💐', price: 110,  w: 0.5, d: 0.5, h: 20, small: true },
    floorlamp:  { cat: 'decor', name: 'โคมไฟตั้งพื้น (สว่างตอนกลางคืน)', emoji: '💡', price: 300, light: true, solid: true, w: 0.5, d: 0.5, h: 50, small: true },
    roundrug:   { cat: 'decor', name: 'พรมกลม',          emoji: '🔵', price: 220,  flat: true, w: 2, d: 2 },
    aquarium:   { cat: 'decor', name: 'ตู้ปลา',           emoji: '🐠', price: 650,  solid: true, w: 1.5, d: 0.75, h: 32, top: true },
    mirror:     { cat: 'decor', name: 'กระจกเงา',         emoji: '🪞', price: 280,  wall: true, w: 1, h: 44 },
    poster:     { cat: 'decor', name: 'โปสเตอร์',         emoji: '📜', price: 140,  wall: true, w: 1, h: 34 },
    wreath:     { cat: 'decor', name: 'พวงหรีดประดับผนัง', emoji: '🌿', price: 130,  wall: true, w: 0.75, h: 26 },
    // ฉากกั้นห้อง: แผ่นบางตั้งพื้น (กว้าง 2 ช่อง หนา ¼ ช่อง) กั้นเป็นโซนในห้องได้ หมุนได้ เดินทะลุไม่ได้
    screen_wood:   { cat: 'divider', name: 'ฉากไม้พับ',        emoji: '🪟', price: 280, solid: true, w: 2, d: 0.25, h: 56 },
    screen_shoji:  { cat: 'divider', name: 'ฉากกระดาษชิโจ',    emoji: '📄', price: 340, solid: true, w: 2, d: 0.25, h: 56 },
    screen_lattice:{ cat: 'divider', name: 'ฉากระแนงไม้',      emoji: '🔳', price: 300, solid: true, w: 2, d: 0.25, h: 56 },
    screen_glass:  { cat: 'divider', name: 'ฉากกระจกฝ้า',      emoji: '🔲', price: 420, solid: true, w: 2, d: 0.25, h: 56 },
    screen_bamboo: { cat: 'divider', name: 'ฉากไม้ไผ่',        emoji: '🎍', price: 260, solid: true, w: 2, d: 0.25, h: 56 },
    lowwall:       { cat: 'divider', name: 'ผนังกั้นเตี้ย',     emoji: '🧱', price: 220, solid: true, w: 2, d: 0.25, h: 30, top: true },
  };
  // 2 พ.ย. 2026: เฟอร์นิเจอร์ไม้ต้องประดิษฐ์ที่โรงช่างไม้เท่านั้น (ร้านไม่ขาย ซื้อจากช่างไม้ผ่านแผงฝากขายได้) • legacy = เลิกขายแล้ว คนที่มีอยู่ใช้ต่อได้ ไม่นับในสมุดสะสม
  const FURN_CRAFT_ONLY = ['chair', 'table', 'shelf', 'bed', 'stool', 'armchair', 'wardrobe', 'dresser', 'bedking', 'screen_bamboo', 'bedsingle', 'nightstand', 'coffeetable', 'desk', 'cupboard', 'screen_wood'];
  const FURN_LEGACY = ['trophy', 'records', 'mirror', 'roundrug', 'map', 'wreath', 'screen_lattice', 'screen_glass'];
  for (const k of FURN_CRAFT_ONLY) FURN[k].noshop = true;
  for (const k of FURN_LEGACY) FURN[k].legacy = true;
  // พื้นบ้าน/วอลเปเปอร์: เลือกเปลี่ยนได้ฟรีไม่จำกัดครั้ง (เก็บ id ไว้ในข้อมูลบ้านเป็น fl / wp) เพิ่มแบบใหม่ได้ที่นี่ + ใส่ไว้ใน HOUSE_*_ORDER
  // kind: plank = ไม้กระดานเรียงยาว • tile = กระเบื้องสี่เหลี่ยม (c[0],c[1] สลับหมากรุก) • carpet = พรมปูทั้งห้อง | edge = [สีขอบพื้นด้านหน้า, ด้านขวา]
  const HOUSE_FLOORS = {
    oak:    { name: 'ไม้โอ๊ก',       emoji: '🟫', kind: 'plank',  c: ['#c98a56', '#be7f4b', '#d29560', '#b87846'], seam: 'rgba(70,35,15,.55)', edge: ['#8a5430', '#6b3f22'] },
    dark:   { name: 'ไม้เข้ม',       emoji: '🟤', kind: 'plank',  c: ['#8a5a36', '#7e4f2e', '#946240', '#74482a'], seam: 'rgba(30,15,5,.6)',   edge: ['#5a3820', '#44281a'] },
    birch:  { name: 'ไม้เบิร์ชอ่อน',  emoji: '🟨', kind: 'plank',  c: ['#e3c79a', '#d9bc8b', '#ecd2a6', '#d3b583'], seam: 'rgba(110,80,40,.45)', edge: ['#b69460', '#957749'] },
    check:  { name: 'กระเบื้องหมากรุก', emoji: '⬜', kind: 'tile',   c: ['#f1ead8', '#6b7f8a'], seam: 'rgba(40,40,40,.35)', edge: ['#8a9096', '#6c7278'] },
    stone:  { name: 'หินเทา',        emoji: '⬛', kind: 'tile',   c: ['#c9ccd2', '#bdc1c8'], seam: 'rgba(60,60,70,.4)',  edge: ['#8c9098', '#6f737b'] },
    carpetr:{ name: 'พรมแดง',        emoji: '🟥', kind: 'carpet', c: ['#a8322a', '#9b2c25'], seam: 'rgba(60,10,10,.25)', edge: ['#6e1f1a', '#521612'] },
    bamboo: { name: 'ไม้ไผ่',        emoji: '🎍', kind: 'plank',  c: ['#c9b458', '#bda84c', '#d4c066', '#b39e44'], seam: 'rgba(80,65,20,.5)',  edge: ['#8d7c34', '#6b5d24'] },
    pine:   { name: 'ไม้สนขาว',      emoji: '🤍', kind: 'plank',  c: ['#efe6d4', '#e6dcc6', '#f4ecdc', '#ddd1b8'], seam: 'rgba(120,100,70,.4)', edge: ['#bdb094', '#9a8e74'] },
    terra:  { name: 'กระเบื้องดินเผา', emoji: '🟧', kind: 'tile',   c: ['#c4673a', '#b85a30'], seam: 'rgba(70,25,10,.45)', edge: ['#8a4220', '#6a3118'] },
    tatami: { name: 'เสื่อทาทามิ',    emoji: '🌾', kind: 'carpet', c: ['#c8c58a', '#bdba7e'], seam: 'rgba(80,80,40,.25)', edge: ['#8e8c58', '#6c6a40'] },
    carpetg:{ name: 'พรมเขียวสนาม',  emoji: '🟢', kind: 'carpet', c: ['#5f9a4a', '#558f41'], seam: 'rgba(20,50,15,.25)', edge: ['#3e6a30', '#2e5024'] },
    carpetb:{ name: 'พรมฟ้า',        emoji: '🟦', kind: 'carpet', c: ['#4a78a8', '#416d9c'], seam: 'rgba(10,25,50,.25)', edge: ['#2f5073', '#233c57'] },
  };
  // วอลเปเปอร์: up = ผนังครึ่งบน (base + ลาย) • lo = แผ่นผนังครึ่งล่าง (base + ร่อง) • rail = ราวคาด • skirt = บัวพื้น | pat: stripe ลายขีด / plain เรียบ
  const HOUSE_WALLS = {
    cream:  { name: 'ครีมลายขีด',   emoji: '🟨', pat: 'stripe', up: ['#efe3c2', '#e2d1a4'], lo: ['#b9602f', '#8a4420'], rail: '#d98a4b', skirt: '#7a3f1d' },
    sky:    { name: 'ฟ้าอ่อน',      emoji: '🟦', pat: 'stripe', up: ['#cfe6f2', '#bcd9ea'], lo: ['#5c7fa8', '#46688f'], rail: '#8fb3d6', skirt: '#34506f' },
    pink:   { name: 'ชมพูหวาน',     emoji: '🟪', pat: 'stripe', up: ['#f8dfe4', '#f0cdd5'], lo: ['#b86a7a', '#965062'], rail: '#e49aab', skirt: '#7a3a4a' },
    mint:   { name: 'เขียวมินต์',    emoji: '🟩', pat: 'stripe', up: ['#dcefd9', '#c9e3c5'], lo: ['#5f8f63', '#487349'], rail: '#8cc291', skirt: '#35583a' },
    royal:  { name: 'ม่วงหรู',       emoji: '🟣', pat: 'stripe', up: ['#6d5a8a', '#5f4d7b'], lo: ['#3b2f52', '#2b2140'], rail: '#a88ccc', skirt: '#1f1730' },
    white:  { name: 'ขาวเรียบ',      emoji: '⬜', pat: 'plain',  up: ['#f4f1ea', '#f4f1ea'], lo: ['#cfc6b3', '#b3a98f'], rail: '#e2dccd', skirt: '#9d9378' },
    lemon:  { name: 'เหลืองเนย',     emoji: '🟨', pat: 'stripe', up: ['#faf0b8', '#f2e49c'], lo: ['#c8963a', '#a67a28'], rail: '#e8c060', skirt: '#7a5a1a' },
    lavender:{ name: 'ลาเวนเดอร์',   emoji: '🟪', pat: 'stripe', up: ['#e3d9f2', '#d3c6ea'], lo: ['#8a72b0', '#6f5a94'], rail: '#b8a4d8', skirt: '#4a3a6a' },
    peach:  { name: 'พีชอ่อน',       emoji: '🟧', pat: 'stripe', up: ['#fbdcc4', '#f4c9a8'], lo: ['#c8744a', '#a45a36'], rail: '#e8a070', skirt: '#6e3a20' },
    sage:   { name: 'เขียวเซจ',      emoji: '🟩', pat: 'plain',  up: ['#cfd8c0', '#cfd8c0'], lo: ['#6b7f5a', '#566846'], rail: '#9db08a', skirt: '#3a4a2c' },
    brick:  { name: 'ผนังอิฐแดง',    emoji: '🧱', pat: 'brick',  up: ['#b5573a', '#d8c0a8'], lo: ['#5a3a2a', '#3f281c'], rail: '#8a4a30', skirt: '#2e1c12' },
    wood:   { name: 'ผนังไม้',       emoji: '🟫', pat: 'stripe', up: ['#b9783f', '#a96a36'], lo: ['#8a5430', '#6b3f22'], rail: '#d29560', skirt: '#4a2a14' },
  };
  const HOUSE_FLOOR_ORDER = ['oak', 'dark', 'birch', 'pine', 'bamboo', 'check', 'stone', 'terra', 'tatami', 'carpetr', 'carpetb', 'carpetg'], HOUSE_WALL_ORDER = ['cream', 'sky', 'pink', 'mint', 'lemon', 'lavender', 'peach', 'sage', 'royal', 'white', 'brick', 'wood'];
  const HOUSE_STYLE_DEFAULT = { fl: 'oak', wp: 'cream' };
  const FARM = { x0: 3, y0: 11, x1: 18, y1: 20 };       // แปลงผัก (ช่องที่ขุดได้)
  // เล้า 6 เล้า ขนาดเท่ากัน (ภายใน 3×4 ช่อง) เรียง 2 แถวๆละ 3 เล้า มีรั้วล้อมรอบ 1 ช่อง • gate = ช่องประตู (ด้านซ้ายของเล้า) • sign = ป้ายประจำเล้า (ชื่อสัตว์อยู่บนป้าย)
  const PENS = {
    chicken: { x0: 47, y0: 10, x1: 49, y1: 13, gate: [[46, 11], [46, 12]], sign: [48, 8] },
    duck:    { x0: 53, y0: 10, x1: 55, y1: 13, gate: [[52, 11], [52, 12]], sign: [54, 8] },
    pig:     { x0: 59, y0: 10, x1: 61, y1: 13, gate: [[58, 11], [58, 12]], sign: [60, 8], edgeY: [11, 15] },
    cow:     { x0: 47, y0: 18, x1: 49, y1: 21, gate: [[46, 19], [46, 20]], sign: [48, 16] },
    sheep:   { x0: 53, y0: 18, x1: 55, y1: 21, gate: [[52, 19], [52, 20]], sign: [54, 16] },
    bee:     { x0: 59, y0: 18, x1: 61, y1: 21, gate: [[58, 19], [58, 20]], sign: [60, 16], edgeY: [16, 20] },
    alpaca:  { x0: 47, y0: 27, x1: 49, y1: 30, gate: [[46, 28], [46, 29]], sign: [48, 25] }, // แถวที่ 3 (เลเวล 11–20)
    horse:   { x0: 53, y0: 27, x1: 55, y1: 30, gate: [[52, 28], [52, 29]], sign: [54, 25] },
    boar:    { x0: 59, y0: 27, x1: 61, y1: 30, gate: [[58, 28], [58, 29]], sign: [60, 25], edgeY: [25, 29] },
    turkey:  { x0: 53, y0: 3, x1: 55, y1: 6, gate: [[52, 4], [52, 5]], sign: [54, 3] }, // แถวบนสุด (บนที่ราบเหนือ เหนือแถวไก่/เป็ด/หมู) ช่องกลาง • ช่องซ้าย x47–49 เว้นไว้ให้สัตว์ใหม่ • ป้ายอยู่แถวบนในเล้า (y1–2 โดนแถบ HUD บังตอนกล้องชนขอบบน)
    goat:    { x0: 59, y0: 3, x1: 61, y1: 6, gate: [[58, 4], [58, 5]], sign: [60, 3], edgeY: [4, 8] },  // แถวบนสุด ช่องขวา
  };
  for (const P of Object.values(PENS)) { P.gateR = P.gate.map(([, y]) => [P.x1 + 1, y]); P.edgeR = []; if (P.edgeY) for (let y = P.edgeY[0]; y <= P.edgeY[1]; y++) P.edgeR.push([W - 1, y]); } // ประตูฝั่งขวา (รั้วขวา x1+1 ช่องเดียวกับแถวประตูซ้าย) • เล้าคอลัมน์ขวาสุด (x1=61) ด้านนอกคือขอบแมพ x63: edgeY = ช่วงแถว y ของแถบทางเดินแคบที่ x63 จากประตูขวาไปต่อถนนเดิมที่วิ่งถึง x62 (เปิดหลังวาดต้นไม้ขอบ)
  // เล้าผึ้ง: ต้นไม้ถาวร 1 ต้น (ตัดไม่ได้) และรังผึ้ง (ลัง) 2 ลังเรียงแถวบนสุดติดต้นไม้ (เหลือพื้นเดินโล่ง 3x3 ไม่ขวางทางจากประตู) • ผึ้งบินวนรอบรัง
  const BEE = { trees: [[61, 18]], hives: [[59, 18], [60, 18]] };
  const SPAWN = { x: 33 * TS + 16, y: 22 * TS + 16 };     // หัวลานกลางเมือง ใกล้กองไฟ/กระดานข่าว/ATM
  const START_SPAWN = { x: 10 * TS, y: 16 * TS + 16 }; // ผู้เล่นที่เข้าเกมครั้งแรกเกิดในแปลงผัก ถือจอบพร้อมขุด (ข้อแรกของคู่มือ) คนเก่าอยู่ตรงที่ออกไว้
  const DAY_MS = 12 * 60 * 1000;                       // หน่วย "วัน" ของเศรษฐกิจ (ดอกเบี้ย ผักสุกค้าง สัตว์ป่วย ตลาด) = 12 นาที
  const ADMIN_COIN_STEP = 1000;                        // ปุ่มผู้ดูแลเพิ่มเหรียญทีละเท่านี้
  const ANIMAL_LOCK = { ownMs: DAY_MS, friendMs: 3 * 60 * 1000 }; // ผลผลิตสัตว์ล็อกให้ผู้ให้อาหาร: ให้อาหารสัตว์ตัวเอง = 1 วันเกม • ให้อาหารสัตว์เพื่อน = 3 นาทีจริง แล้วใครก็เก็บได้
  const animalLockMs = a => (a && a.feeder && a.feeder !== a.owner ? ANIMAL_LOCK.friendMs : ANIMAL_LOCK.ownMs);
  const FARM_REGROW_MS = DAY_MS;                       // แปลงที่ถางแล้วแต่ไม่มีใครปลูกหรือถางต่อเกินเวลานี้ (นับเฉพาะตอนมีคนออนไลน์) หญ้าขึ้นกลับเป็นเหมือนเดิม ต้องถางใหม่
  // แปลงเช่า (ขั้น 2 ใน ECONOMY-PLAN.md): 3 แถวบนของแปลงกลางแบ่งเป็น 4 แปลง แปลงละ 12 ช่อง เช่าได้คนละแปลง ราคา price ต่อ days วันในเกม (DAY_MS) ต่อเวลาล่วงหน้าได้ไม่เกิน maxAhead วันในเกม
  // แปลงที่มีคนเช่า: ขุด/ปลูกได้เฉพาะคนเช่า และต้นในแปลงตัวเองไม่นับเพดาน FARM_CAP • แปลงว่าง = ล็อกทั้งหมด
  const FARM_RENT = { price: 500, ms: 24 * 60 * 60 * 1000, /* 1 วันจริง */ plots: [{ id: 'A', x0: 3, y0: 11, x1: 6, y1: 13 }, { id: 'B', x0: 7, y0: 11, x1: 10, y1: 13 }, { id: 'C', x0: 11, y0: 11, x1: 14, y1: 13 }, { id: 'D', x0: 15, y0: 11, x1: 18, y1: 13 }] };
  const rentPlotAt = (x, y) => FARM_RENT.plots.find(q => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1) || null;
  const FARM_CAP = { base: 20, perLv: 2, max: 40 };       // เพดานจำนวนต้นที่ผู้เล่นหนึ่งคนปลูกค้างในแปลงกลางได้พร้อมกัน (ฐาน + เลเวลชาวนา×perLv) กันคนเดียวปลูกเต็มจนคนอื่นไม่มีที่ ช่องว่างหลังเก็บเกี่ยวนับคืนทันที
  // พืชชั้นสูงต้องมีบัวรดน้ำระดับสูงถึงปลูกได้: Lv6–7 บัวทองแดง • Lv8+ บัวทอง (ใช้เงินระหว่างทาง) • ลองให้พืชใหญ่กินโควตาแปลงมากกว่าแล้ว XP/ชม. ของ Lv9–10 ตกต่ำกว่า Lv7 จึงไม่ใช้
  const cropCan = c => (c.lv >= 8 ? 3 : c.lv >= 6 ? 2 : 1); // เลขนี้คือ "ระดับบัวรดน้ำเดิม" (can_2/can_3) ไม่ขยายไประดับ 4–10 • พืชชั้นสูงปลูกได้ด้วยบัวระดับ ≥ 3 เสมอ
  const CLOCK_MS = 24 * 60 * 1000;                     // 1 รอบกลางวัน-กลางคืนบนนาฬิกาเกม = 24 นาทีจริง (แยกจาก DAY_MS เพื่อไม่ให้เศรษฐกิจช้าลง)
  const TREE = { cap: 132, growMs: 20000, activeMs: 5 * 60 * 1000, maxCutters: 6, capPer: 66, minFells: 10 }; // เพดานต้นไม้ในแมพ (ตัดทั้งแมพก็ไม่ใช่ทางรวยสุด) + งอกใหม่ทุก growMs • WP-31: ช่างไม้ที่ล้มต้นไม้สำเร็จ ≥ minFells ต้นใน activeMs ล่าสุดนับเป็น 'ช่างไม้ที่ใช้งานอยู่' อัตรางอกคูณตามจำนวน (สูงสุด maxCutters คน) และเพดานเพิ่มคนละ capPer (คนเดียว = ค่าเดิมทุกอย่าง)
  const treeCutters = n => Math.max(1, Math.min(TREE.maxCutters, Math.floor(n) || 1)); // จำนวนช่างไม้ที่คิด (อย่างน้อย 1)
  const treeCapFor = n => TREE.cap + TREE.capPer * (treeCutters(n) - 1);  // เพดานต้นไม้ตามจำนวนช่างไม้
  const treeGrowMs = n => TREE.growMs / treeCutters(n);                    // คาบงอกตามจำนวนช่างไม้
  const WATER_MS = 90000;                              // ดินเปียกนานเท่าไร
  const MAX_LV = 20;                                   // เลเวลสูงสุดทุกอาชีพ (ขยายจาก 10 → 20 เมื่อ 29 ต.ค. 2026)
  const PERK_LV = 10;                                  // โบนัสผลผลิต/ความเร็วที่ผูกเลเวล (พืช ตกปลา ไม้ สัตว์) คิดสูงสุดที่ Lv10 เหมือนเดิม เลเวล 11–20 ให้ของใหม่แทน ไม่ให้เศรษฐกิจพอง
  const perkLv = lv => Math.min(lv, PERK_LV);

  // อาชีพ 4 สาย (ช่างไม้เพิ่งเริ่ม: ตัดไม้ขาย ยังไม่มีงานฝีมือ)
  const SKILLS = {
    farm:   { name: 'ชาวนา',     emoji: '🌾' },
    fish:   { name: 'ชาวประมง',  emoji: '🎣' },
    animal: { name: 'คนเลี้ยงสัตว์', emoji: '🐄' },
    wood:   { name: 'ช่างไม้',    emoji: '🪵' },
    cook:   { name: 'เชฟ',       emoji: '👨‍🍳' },
    mine:   { name: 'นักขุดแร่',   emoji: '⚒️' },
  };
  // XP สะสมที่ต้องใช้ถึงเลเวลนั้น (ช่อง = เลเวล) ตั้งตามเวลาเล่นเป้าหมายต่ออาชีพ: Lv2 ~5 นาที • Lv4 ~45 นาที • Lv5 ~1.5 ชม. • Lv7 ~5 ชม. • Lv10 ~18 ชม. (ดู ECONOMY-PLAN.md ขั้น 1B)
  const XP_TABLE_V2 = [0, 0, 150, 600, 1500, 3500, 8000, 14500, 24000, 36000, 64000, 95000, 130000, 169000, 213000, 262000, 317000, 379000, 448000, 525000, 612000]; // ตารางเดิม (ใช้ย้าย XP ผู้เล่นเก่า xpv 2 → 3)
  // 31 ต.ค. 2026 (xpv 3): ยืดเลเวลต้นให้อยู่นานขึ้น ชม.เล่นจริงต่อเลเวล (ชาวนา): Lv1→2 0.5 • 2→3 0.8 • 3→4 1.2 • 4→5 1.6 • 5→6 2.0 • 6→7 2.5 • 7→8 3.0 • 8→9 3.5 • 9→10 4.2 • Lv10 ขึ้นไปเท่าเดิม (ถึง Lv10 ≈ 19 ชม. Lv20 ≈ 114 ชม.)
  const XP_TABLE = [0, 0, 700, 2000, 4350, 7600, 12650, 20150, 31300, 43900, 63550, 91950, 126900, 165700, 209800, 259000, 314200, 380800, 449800, 526900, 613650]; // Lv11–20 ขั้นละ ×1.12 ของขั้นก่อน (ถึง Lv20 ≈ 100 ชม.เล่นจริง)
  // 6 พ.ย. 2026 (xpv 4): หลอดนักขุดแร่แยกตารางเอง (ถึง Lv20 ≈ 20 ชม.เล่นจริง XP แร่โตตามชั้นที่ลงลึกแทนตัวคูณเลเวล) อาชีพอื่นยังใช้ XP_TABLE
  const XP_TABLE_MINE = [0, 0, 250, 535, 959, 1442, 2158, 2976, 4189, 5573, 7627, 9970, 13447, 17415, 23301, 30018, 39983, 51355, 68225, 87477, 116038];
  // 6 พ.ย. 2026 (xpv 5): ตารางหลอดมาตรฐานรายเลเวล (Lv1→2 = 15 นาที ถึง Lv20 ≈ 20 ชม.เล่นจริง) ใช้กับชาวประมง • อาชีพต่อไปเพิ่มบรรทัดเดียวใน XP_TABLES + ชื่อใน STD_V5_SKILLS
  const XP_TABLE_STD = [0, 0, 250, 576, 1000, 1552, 2271, 3208, 4428, 6017, 8086, 10780, 14289, 18859, 24810, 32561, 42655, 55801, 72921, 95218, 124256];
  // 22 พ.ย. 2026 (ซิม tools/jungle-sim.js): หลอดนักสู้ = XP_TABLE_STD × 1.2 (ปัดสิบ) • เดิมใช้ XP_TABLE ท้ายสุด (Lv2 = 700 XP ≈ 88–146 ตัว ≈ 1–2.5 ชม. Lv10 ≈ 33 ชม. เพราะมอนสเตอร์ป่ามี 9 จุดเกิด 90 วิ = XP เพดาน 2,880/ชม. ไม่โตตามเลเวล)
  // ตอนนี้ Lv2 = 300 XP ≈ 38–63 ตัว (เฉลี่ย ~47) ≈ 10–25 นาที • Lv10 ≈ 5 ชม. Lv15 ≈ 16 ชม. (ฟาร์ม 9 จุดเต็ม ~1,900 XP/ชม.) • Lv16+ ต้องรอมอนสเตอร์/หอคอยที่ให้ XP มากกว่านี้
  const XP_TABLE_FIGHT = [0, 0, 300, 690, 1200, 1860, 2730, 3850, 5310, 7220, 9700, 12940, 17150, 22630, 29770, 39070, 51190, 66960, 87510, 114260, 149110];
  const XP_TABLES = { fight: XP_TABLE_FIGHT, mine: XP_TABLE_MINE, fish: XP_TABLE_STD, farm: XP_TABLE_STD, animal: XP_TABLE_STD, wood: XP_TABLE_STD, cook: XP_TABLE_STD }; // 13 พ.ย. 2026 (xpv 7, WP-20): ทุกอาชีพใช้หลอดมาตรฐาน • ไม่ส่ง skill = ตารางเดิม XP_TABLE (ใช้ย้ายเซฟ xpv ≤ 6 เท่านั้น)
  const xpTable = skill => XP_TABLES[skill] || XP_TABLE; // ไม่ส่ง skill = ตารางเดิม
  const xpFor = (lv, skill) => xpTable(skill)[Math.max(1, Math.min(MAX_LV, lv))];
  const levelOf = (xp, skill) => { const T = xpTable(skill); let lv = 1; while (lv < MAX_LV && (xp || 0) >= T[lv + 1]) lv++; return lv; };
  // ย้าย XP จากตาราง xpv 2 มาตารางใหม่: เลเวลเท่าเดิม ความคืบหน้าในเลเวลเป็นสัดส่วนเท่าเดิม (เลเวลสูงสุดเก็บส่วนเกินไว้)
  const xpFromV2 = xp => {
    xp = Math.max(0, xp || 0); let L = 1; while (L < MAX_LV && xp >= XP_TABLE_V2[L + 1]) L++;
    if (L >= MAX_LV) return XP_TABLE[MAX_LV] + Math.floor(xp - XP_TABLE_V2[MAX_LV]);
    return XP_TABLE[L] + Math.floor((xp - XP_TABLE_V2[L]) / (XP_TABLE_V2[L + 1] - XP_TABLE_V2[L]) * (XP_TABLE[L + 1] - XP_TABLE[L]));
  };
  // ย้าย XP ตามสูตรเดิม (30×(lv−1)², ใช้ถึง ต.ค. 2026) มาตารางใหม่: เลเวลเท่าเดิม และความคืบหน้าในเลเวลนั้นเป็นสัดส่วนเท่าเดิม
  const xpFromV1 = xp => {
    xp = Math.max(0, xp || 0); const old = lv => 30 * (lv - 1) * (lv - 1), L = Math.min(MAX_LV, Math.floor(Math.sqrt(xp / 30)) + 1);
    if (L >= MAX_LV) return XP_TABLE[MAX_LV] + Math.floor(xp - old(MAX_LV));
    return XP_TABLE[L] + Math.floor((xp - old(L)) / (old(L + 1) - old(L)) * (XP_TABLE[L + 1] - XP_TABLE[L]));
  };

  // เมล็ดพืช: lv = เลเวลชาวนาที่ปลดล็อก, time = เวลาโต (ms) เมื่อรดน้ำต่อเนื่อง, xp = XP ตอนเก็บเกี่ยว
  // ราคาเมล็ดลด 25% (25 ต.ค. 2026) ชาวนาเคยได้กำไรน้อยสุดในทุกอาชีพ (tools/econsim.js) เมล็ด ≈ 38–45% ของราคาขาย
  // เวลาโตผูกกำไร (sell−seed) ≈ 0.22 เหรียญ/วิ (ขั้นต่ำ 60 วิ สูงสุด 480 วิ) ให้พืชแพงไม่คุ้มเวลากว่าพืชกลาง — สลับชนิดแทนจ้องแต่ของแพง (พลังงานปิด)
  // 31 ต.ค. 2026: เหลือพืชที่ขายจริง 20 ชนิด เลเวลละ 1 ชนิด (เรียงตามราคา) • potato chili broccoli cherry olive = legacy: ซ่อนจากร้าน/สมุด/ฤดู แต่ยังเก็บเกี่ยวและขายของเดิมได้
  const CROPS = {
    carrot:     { name: 'แครอท',      emoji: '🥕', seed: 8, sell: 20,  time: 60000,  lv: 1, xp: 3 },
    cabbage:    { name: 'กะหล่ำปลี',   emoji: '🥬', seed: 11, sell: 28,  time: 77000,  lv: 2, xp: 4 },
    corn:       { name: 'ข้าวโพด',     emoji: '🌽', seed: 15, sell: 39,  time: 109000, lv: 3, xp: 5 },
    tomato:     { name: 'มะเขือเทศ',   emoji: '🍅', seed: 19, sell: 50,  time: 141000, lv: 4, xp: 7 },
    eggplant:   { name: 'มะเขือม่วง',  emoji: '🍆', seed: 26, sell: 67,  time: 186000, lv: 5, xp: 9 },
    strawberry: { name: 'สตรอว์เบอร์รี', emoji: '🍓', seed: 34, sell: 84,  time: 227000, lv: 6, xp: 12 },
    pumpkin:    { name: 'ฟักทอง',      emoji: '🎃', seed: 45, sell: 102, time: 259000, lv: 7, xp: 16 },
    potato:     { name: 'มันฝรั่ง',     emoji: '🥔', seed: 14,  sell: 35,  time: 95000,  lv: 1, legacy: true, xp: 10 },
    chili:      { name: 'พริก',        emoji: '🌶️', seed: 21,  sell: 55,  time: 155000, lv: 1, legacy: true, xp: 14 },
    broccoli:   { name: 'บรอกโคลี',     emoji: '🥦', seed: 28,  sell: 72,  time: 200000, lv: 1, legacy: true, xp: 18 },
    cherry:     { name: 'เชอร์รี',      emoji: '🍒', seed: 41,  sell: 99, time: 264000, lv: 1, legacy: true, xp: 22 },
    grape:      { name: 'องุ่น',        emoji: '🍇', seed: 52,  sell: 116, time: 291000, lv: 8, xp: 16 },
    pineapple:  { name: 'สับปะรด',      emoji: '🍍', seed: 64,  sell: 143, time: 359000, lv: 9, xp: 25 },
    mango:      { name: 'มะม่วง',       emoji: '🥭', seed: 82, sell: 188, time: 480000, lv: 11, xp: 26 },
    melon:      { name: 'แตงโม',       emoji: '🍉', seed: 68, sell: 150, time: 373000, lv: 10, xp: 26 },
    // เลเวล 11–20 (30 ต.ค. 2026): เมล็ด ≈ 43% ของราคาขาย เวลาโตตามกำไร (≈ 0.22 เหรียญ/วิ) สูงสุด 12 นาที
    peach: { name: 'พีช', emoji: '🍑', seed: 86, sell: 200, time: 518000, lv: 12, xp: 41 },
    kiwi: { name: 'กีวี', emoji: '🥝', seed: 90, sell: 210, time: 545000, lv: 13, xp: 49 },
    coconut: { name: 'มะพร้าวน้ำหอม', emoji: '🥥', seed: 95, sell: 222, time: 577000, lv: 14, xp: 61 },
    avocado: { name: 'อะโวคาโด', emoji: '🥑', seed: 101, sell: 234, time: 605000, lv: 15, xp: 65 },
    blueberry: { name: 'บลูเบอร์รี', emoji: '🫐', seed: 106, sell: 246, time: 636000, lv: 16, xp: 76 },
    olive: { name: 'มะกอก', emoji: '🫒', seed: 111, sell: 258, time: 668000, lv: 1, legacy: true, xp: 50 },
    beans: { name: 'เมล็ดโกโก้', emoji: '🫘', seed: 115, sell: 268, time: 695000, lv: 17, xp: 89 },
    mushroom: { name: 'เห็ดทรัฟเฟิลปลูก', emoji: '🍄', seed: 120, sell: 278, time: 718000, lv: 18, xp: 101 },
    sunflower: { name: 'ทานตะวันทอง', emoji: '🌻', seed: 124, sell: 288, time: 720000, lv: 19, xp: 115 },
    tulip: { name: 'ทิวลิปทอง', emoji: '🌷', seed: 128, sell: 298, time: 720000, lv: 20, xp: 135 },
  };
  // ฤดูกาล: ร้อน → ฝน → หนาว วนทุก days วันจริง นับจาก epoch • พืช lv ≤ freeLv ปลูกได้ทุกฤดูและไม่มีผลฤดูเลย • พืช lv > freeLv ปลูกได้เฉพาะฤดูของตัวเอง (crops) ในฤดู: ราคาเป้าตลาด ×inMul นอกฤดู ×outMul
  // lockCrops/lockTrees = สวิตช์ถอยด่วน (false = ไม่ล็อก) • trees = ต้นไม้ที่งอกใหม่เฉพาะฤดูนั้น (ชนิดที่ไม่อยู่ในฤดูไหนเลยงอกทุกฤดู) ต้นที่งอกอยู่แล้วคงอยู่และตัดได้
  const CROP_IDS = () => Object.keys(CROPS).filter(c => !CROPS[c].legacy).sort((a, b) => CROPS[a].lv - CROPS[b].lv || CROPS[a].sell - CROPS[b].sell); // พืชที่ขายอยู่จริง (ไม่รวม legacy)
  const SEASONS = { epoch: Date.parse('2026-11-01T00:00:00+07:00'), days: 1, inMul: 1.08, outMul: 1.0, freeLv: 5, lockCrops: false, lockTrees: true, list: [
    { id: 'hot',  name: 'ฤดูร้อน', emoji: '☀️', crops: ['strawberry', 'pineapple', 'peach', 'avocado', 'mushroom'], trees: ['coconut', 'gold', 'padauk'] },
    { id: 'rain', name: 'ฤดูฝน',  emoji: '🌧️', crops: ['pumpkin', 'melon', 'kiwi', 'blueberry', 'sunflower'], trees: ['bamboo', 'willow', 'raintree'] },
    { id: 'cool', name: 'ฤดูหนาว', emoji: '❄️', crops: ['grape', 'mango', 'coconut', 'beans', 'tulip'], trees: ['maple', 'ginkgo', 'sakura'] },
  ] };
  const seasonAt = t => { const L = SEASONS.days * 864e5, n = Math.floor((t - SEASONS.epoch) / L), i = ((n % 3) + 3) % 3; return { s: SEASONS.list[i], end: SEASONS.epoch + (n + 1) * L, on: t >= SEASONS.epoch }; };
  // ฝนสุ่มแบบกำหนดผลได้: แบ่งเวลาเป็นช่อง slotMs แต่ละช่องใช้ hash ของเลขช่อง (ไม่ใช้ Math.random) ตัดสินว่า ฝนตกไหม/นานเท่าไร/เริ่มตอนไหน ฝนไม่ข้ามช่อง • ตามฤดูของช่อง: null = ไม่ตก
  const RAIN = { afterMs: WATER_MS, slotMs: 30 * 60e3, season: { rain: { p: 0.7, minMs: 8 * 60e3, maxMs: 25 * 60e3 }, hot: { p: 0.12, minMs: 4 * 60e3, maxMs: 10 * 60e3 }, cool: null } };
  const rainHash = (n, salt) => { let h = (Math.imul(n | 0, 0x9E3779B1) ^ Math.imul((n / 4294967296) | 0, 0x85EBCA6B) ^ Math.imul(salt, 0xC2B2AE35)) | 0; h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B); h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const rainAt = (t, mode) => { // ฝนตกไหม: mode 'on' ตกตลอด • 'off' ไม่ตก • อื่นๆ = ฝนสุ่มตามช่องเวลาและฤดู (คำนวณตรงกันสองฝั่ง)
    if (mode === 'on') return true; if (mode === 'off') return false;
    if (!(t >= SEASONS.epoch)) return false;
    const n = Math.floor(t / RAIN.slotMs), start = n * RAIN.slotMs, cfg = RAIN.season[seasonAt(start).s.id];
    if (!cfg || rainHash(n, 1) >= cfg.p) return false;
    const dur = cfg.minMs + rainHash(n, 2) * (cfg.maxMs - cfg.minMs), off = rainHash(n, 3) * (RAIN.slotMs - dur), r = t - start;
    return r >= off && r < off + dur;
  };
  const cropSeason = (c, t) => { const se = seasonAt(t); if (!se.on || !CROPS[c] || CROPS[c].lv <= SEASONS.freeLv || !SEASONS.list.some(x => x.crops.includes(c))) return 0; return se.s.crops.includes(c) ? 1 : -1; }; // 1 ในฤดู • -1 นอกฤดู • 0 ไม่มีผล (lv ≤ freeLv / legacy)
  const seasonOf = (list, id) => SEASONS.list.find(x => x[list].includes(id)) || null; // ฤดูที่ชนิดนี้อยู่ (null = ทุกฤดู)
  // ปลูกนอกฤดู: ปลูกได้ (lockCrops false) แต่ต้นที่ปลูกนอกฤดูแต่ละต้นมีโอกาสติดผล chance ถ้าติด = ผลผลิตปกติ ถ้าไม่ติด = ได้เมล็ดชนิดเดิม seedMin–seedMax เม็ด (สุ่มเท่าๆ กัน) + XP เก็บเกี่ยว xpFail เท่าของปกติ (ขั้นต่ำ 1)
  // ผลผลิตคาดหวัง = chance = 40% (ช่วง 30–50%) • เมล็ดคืนเฉลี่ย (1-chance) × (min+max)/2 = 0.9 เม็ดต่อ 1 เม็ดที่ปลูก (< 1 ไม่ปั๊มเมล็ดฟรี) • เมล็ดขายไม่ได้
  const OFFSEASON = { chance: 0.4, seedMin: 1, seedMax: 2, xpFail: 0.25 };
  const inSeason = (c, t) => cropSeason(c, t) >= 0; // ปลูกแล้วได้ผลเต็มไหม (ในฤดู/ไม่มีผลฤดู) • canPlant = ปลูกได้ไหม (ตอนนี้ปลูกได้ตลอด)
  const canPlant = (c, t) => !SEASONS.lockCrops || cropSeason(c, t) >= 0; // ปลูกได้ตอนเวลา t ไหม (lockCrops true = นอกฤดูปลูกไม่ได้)
  const canSpawnTree = (k, t) => { if (!SEASONS.lockTrees) return true; const se = seasonAt(t), own = seasonOf('trees', k); return !se.on || !own || own.id === se.s.id; };
  // รอกี่ ms ถึงฤดู s (ฤดูตอนนี้ = 0) นับจากเวลา t
  const msToSeason = (s, t) => { const L = SEASONS.days * 864e5, n = Math.floor((t - SEASONS.epoch) / L), i = ((n % 3) + 3) % 3, j = SEASONS.list.indexOf(s), k = (j - i + 3) % 3; return k ? SEASONS.epoch + (n + k) * L - t : 0; };
  // รอปลูกพืช c → null ถ้าปลูกได้ตอนนี้ • ไม่งั้น { s: ฤดูที่ปลูกได้ (object ใน SEASONS.list), ms: เวลาที่ต้องรอ } (kind ไม่ใช้ เผื่อไว้)
  const plantWait = (c, kind, t) => { if (canPlant(c, t)) return null; const s = seasonOf('crops', c); return { s, ms: msToSeason(s, t) }; };
  const seasonWaitText = ms => { const m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mi = m % 60; return d ? `${d} วัน${h ? ' ' + h + ' ชม.' : ''}` : h ? `${h} ชม.${mi ? ' ' + mi + ' นาที' : ''}` : `${mi} นาที`; };
  // ความชำนาญหลัง Lv10: ดาว 1–max ต่ออาชีพ ดาวที่ n ต้องมี XP ≥ XP Lv10 + n × xpPer และจ่าย costBase × n เหรียญ (ใช้เงินระยะยาว ไม่เพิ่มพลังหรือรายได้) ครบ max ดาวได้ฉายา "ปรมาจารย์<อาชีพ>"
  const MASTERY = { xpPer: 25000, costBase: 2000, max: 5, xpPerSkill: { mine: 8000, fish: 8000, farm: 8000, animal: 8000, wood: 8000, cook: 8000 } }; // xpPerSkill = XP ต่อดาวของอาชีพที่หลอดเล็กกว่า (นักขุด 8,000 ≈ 28% ของหลอด Lv19→20 เท่าสัดส่วนอาชีพอื่น)
  const masteryXp = skill => MASTERY.xpPerSkill[skill] || MASTERY.xpPer;
  // ปลา: lv = เลเวลชาวประมงที่เริ่มตกได้, w = น้ำหนักความน่าจะเป็น (หายาก = ราคาแพง: ราคาแปรผันตามความหายาก)
  // 7 พ.ย. 2026 (ชาวประมงเส้น 20 ชม. รอบ 2: เจ้าของสั่ง "คงราคาปลาเดิม ปลาแพงตกยาก"): ปลา lv10–20 (ราคา ≥ 100) ราคา = เท่าเดิมก่อนปรับเป๊ะ ปลา lv1–9 (ราคา < 100) ปรับขึ้นเท่านั้น (ผู้เล่นถืออยู่ ห้ามลด) • XP ต่อปลา = fit ด้วย node tools/levelsim.js ให้ XP/ชม.จริง = 1,000×1.1412^(Lv−1) ±10% (ปลาแพงให้ XP สูงมาก เพราะติดพักรอบ ตกได้น้อย) ปลาทะเลคู่ XP เท่าน้ำจืดเลเวลเดียวกัน • เหรียญ/ชม. คุมด้วยพักรอบปลาหายากที่สั้นลงตามเลเวล (RARE_CD.endMul) ไม่ใช่ราคาปลา
  // 31 ต.ค. 2026: เหลือปลาที่ตกได้ 20 ชนิด (+รองเท้า) เลเวลละ 1 ชนิดเรียงตามราคา ปลา 12 ชนิดที่เลิกตก (LEGACY_FISH) ยังขาย/ดูในกระเป๋าได้
  const FISH = [
    { id: 'boot',    name: 'รองเท้าเก่า',  emoji: '👢', sell: 1,   xp: 1,  w: 8,  lv: 1 },
    { id: 'carp',    name: 'ปลาตะเพียน',  emoji: '🐟', sell: 14,  xp: 9,  w: 40, lv: 1 },
    { id: 'bass',    name: 'ปลากะพง',     emoji: '🐠', sell: 22,  xp: 12, w: 20, lv: 2 },
    { id: 'shrimp',  name: 'กุ้ง',        emoji: '🦐', sell: 33,  xp: 16, w: 15, lv: 3 },
    { id: 'crab',    name: 'ปู',          emoji: '🦀', sell: 41,  xp: 16, w: 12, lv: 4 },
    { id: 'koi',     name: 'ปลาคอยทอง',   emoji: '🎏', sell: 50,  xp: 16, w: 6,  lv: 5 },
    { id: 'lobster', name: 'กุ้งมังกร',    emoji: '🦞', sell: 60,  xp: 17, w: 5,  lv: 6 },
    { id: 'squid',   name: 'หมึก',        emoji: '🦑', sell: 65,  xp: 20, w: 4,  lv: 7 },
    { id: 'octopus', name: 'ปลาหมึกยักษ์', emoji: '🐙', sell: 75, xp: 23, w: 3,  lv: 8 },
    { id: 'shark',   name: 'ฉลามน้อย',    emoji: '🦈', sell: 90, xp: 27,  w: 1.3, lv: 9 },
    { id: 'dolphin', name: 'โลมา',         emoji: '🐬', sell: 140, xp: 61, w: 0.5, lv: 10 },
    { id: 'jelly', name: 'แมงกะพรุน', emoji: '🪼', sell: 210, xp: 138, w: 3, lv: 11, rod: 6 },
    { id: 'beaver', name: 'บีเวอร์', emoji: '🦫', sell: 250, xp: 310, w: 2, lv: 12, rod: 6 },
    { id: 'flamingo', name: 'ฟลามิงโก', emoji: '🦩', sell: 290, xp: 411, w: 1.6, lv: 13, rod: 7 },
    { id: 'coral', name: 'ปะการังแดง', emoji: '🪸', sell: 330, xp: 545, w: 1.4, lv: 14, rod: 7 },
    { id: 'swan', name: 'หงส์ดำ', emoji: '🦢', sell: 380, xp: 724, w: 1.1, lv: 15, rod: 8 },
    { id: 'mermaid', name: 'นางเงือกน้อย', emoji: '🧜', sell: 450, xp: 826, w: 0.8, lv: 16, rod: 8 },
    { id: 'dragon', name: 'มังกรน้ำ', emoji: '🐉', sell: 520, xp: 943, w: 0.6, lv: 17, rod: 9 },
    { id: 'sdragon', name: 'มังกรทะเล', emoji: '🐲', sell: 600, xp: 1076, w: 0.45, lv: 18, rod: 9 },
    { id: 'unicorn', name: 'ม้าน้ำวิเศษ', emoji: '🦄', sell: 700, xp: 1267, w: 0.3, lv: 19, rod: 10 },
    { id: 'star', name: 'ดาวทะเลทอง', emoji: '🌟', sell: 800, xp: 1491, w: 0.2, lv: 20, rod: 10 },
    // ปลาทะเล (sea: true) 20 ชนิด เป็นชุดแยกจากปลาน้ำจืด มีบันไดเลเวล/เบ็ด/ความหายากของตัวเอง (ตกได้เฉพาะตอนออกเรือ) ราคาเทียบเท่าปลาสระระดับเดียวกัน ไม่ให้ทะเลรวยกว่าสระ
    { id: 'sardine', name: 'ปลาซาร์ดีน', emoji: '🐟', sell: 15, xp: 9, w: 30, lv: 1, sea: true },
    { id: 'anchovy', name: 'ปลากะตัก', emoji: '🐟', sell: 23, xp: 12, w: 26, lv: 2, sea: true },
    { id: 'mackerel', name: 'ปลาทู', emoji: '🐟', sell: 34, xp: 16, w: 20, lv: 3, sea: true },
    { id: 'snapper', name: 'ปลากะพงแดง', emoji: '🐠', sell: 42, xp: 16, w: 14, lv: 4, sea: true },
    { id: 'seabass', name: 'ปลากะพงขาว', emoji: '🐠', sell: 52, xp: 16, w: 9, lv: 5, sea: true },
    { id: 'tuna', name: 'ปลาทูน่า', emoji: '🐟', sell: 62, xp: 17, w: 8, lv: 6, sea: true },
    { id: 'bonito', name: 'ปลาโอ', emoji: '🐟', sell: 68, xp: 20, w: 5, lv: 7, sea: true },
    { id: 'barracuda', name: 'ปลาสากทะเล', emoji: '🐟', sell: 78, xp: 23, w: 4, lv: 8, sea: true },
    { id: 'puffer', name: 'ปลาปักเป้า', emoji: '🐡', sell: 95, xp: 27, w: 2.5, lv: 9, sea: true },
    { id: 'sword', name: 'ปลากระโทงแทง', emoji: '🐟', sell: 145, xp: 61, w: 1.8, lv: 10, sea: true },
    { id: 'manta', name: 'ปลากระเบนราหู', emoji: '🐟', sell: 215, xp: 138, w: 1.6, lv: 11, rod: 6, sea: true },
    { id: 'hammer', name: 'ฉลามหัวค้อน', emoji: '🦈', sell: 245, xp: 310, w: 1.4, lv: 12, rod: 6, sea: true },
    { id: 'turtle', name: 'เต่าทะเล', emoji: '🐢', sell: 285, xp: 411, w: 1.2, lv: 13, rod: 7, sea: true },
    { id: 'seal', name: 'แมวน้ำ', emoji: '🦭', sell: 325, xp: 545, w: 1, lv: 14, rod: 7, sea: true },
    { id: 'orca', name: 'วาฬเพชฌฆาต', emoji: '🐳', sell: 380, xp: 724, w: 0.8, lv: 15, rod: 8, sea: true },
    { id: 'whaleshark', name: 'ฉลามวาฬ', emoji: '🦈', sell: 450, xp: 826, w: 0.65, lv: 16, rod: 8, sea: true },
    { id: 'bluewhale', name: 'วาฬสีน้ำเงิน', emoji: '🐋', sell: 560, xp: 943, w: 0.5, lv: 17, rod: 9, sea: true },
    { id: 'kraken', name: 'คราเคนน้อย', emoji: '🦑', sell: 620, xp: 1076, w: 0.4, lv: 18, rod: 9, sea: true },
    { id: 'angler', name: 'ปลาแองเกลอร์', emoji: '🐡', sell: 710, xp: 1267, w: 0.28, lv: 19, rod: 10, sea: true },
    { id: 'pearl', name: 'หอยมุกทอง', emoji: '🐚', sell: 820, xp: 1491, w: 0.18, lv: 20, rod: 10, sea: true },
  ];
  // สระ = ปลาที่ไม่ใช่ sea • ทะเล = ปลา sea เท่านั้น (ชุดแยกเด็ดขาด) • MARINE คือชื่อสัตว์ทะเลในสระที่ค้างไว้ก่อน (ย้ายออกในเฟส B)
  const MARINE = new Set(['shrimp', 'crab', 'lobster', 'squid', 'octopus', 'shark', 'dolphin', 'jelly', 'coral']);
  const fishPool = sea => FISH.filter(f => (sea ? !!f.sea : !f.sea));
  const LEGACY_FISH = [
    { id: 'catfish', name: 'ปลาดุก',      emoji: '🐡', sell: 16,  xp: 16,  w: 25, lv: 1 },
    { id: 'shell',   name: 'หอยเชลล์',     emoji: '🐚', sell: 18,  xp: 17,   w: 22, lv: 2 },
    { id: 'frog',    name: 'กบน้อย',      emoji: '🐸', sell: 24,  xp: 19,  w: 18, lv: 3 },
    { id: 'oyster',  name: 'หอยนางรม',    emoji: '🦪', sell: 36,  xp: 22,  w: 12, lv: 4 },
    { id: 'turtle',  name: 'เต่าน้อย',     emoji: '🐢', sell: 44,  xp: 23,  w: 6,  lv: 5 },
    { id: 'whale',   name: 'วาฬน้อย',     emoji: '🐳', sell: 120, xp: 34, w: 0.7, lv: 10 },
    { id: 'otter',   name: 'นากน้ำ',       emoji: '🦦', sell: 55,  xp: 25, w: 4,  lv: 6 },
    { id: 'croc',    name: 'จระเข้น้อย',    emoji: '🐊', sell: 85, xp: 30, w: 1.6, lv: 8 },
    { id: 'seal',    name: 'แมวน้ำ',       emoji: '🦭', sell: 105, xp: 32, w: 0.9, lv: 9 },
    { id: 'humpback', name: 'วาฬหลังค่อม', emoji: '🐋', sell: 190, xp: 40, w: 0.25, lv: 10 },
    { id: 'penguin', name: 'เพนกวิน', emoji: '🐧', sell: 230, xp: 42, w: 2.5, lv: 11, rod: 4 },
    { id: 'dino', name: 'ไดโนน้ำ', emoji: '🦕', sell: 310, xp: 47, w: 1.2, lv: 13, rod: 5 },
  ].map(f => ({ ...f, legacy: true }));
  const FISH_ALL = FISH.concat(LEGACY_FISH);
  // ช่างไม้: ตัดต้นไม้ด้วยขวาน (ขวานแรงกว่าตัดเร็วกว่า) ได้ไม้ท่อน หายากได้ไม้เนื้อแข็งราคาแพง
  const AXE_NAMES = ['', 'ขวานหิน', 'ขวานทองแดง', 'ขวานเหล็ก', 'ขวานเหล็กกล้า', 'ขวานเงิน', 'ขวานไทเทเนียม', 'ขวานทองคำ', 'ขวานมรกต', 'ขวานเพชร', 'ขวานมิทริล'], AXE_PRICE = [0, 50, 200, 500, 950, 1600, 2500, 3700, 5200, 7000, 9000]; // ขวาน 10 ระดับ (13 พ.ย. 2026 WP-10) ราคา/ทน/ซ่อมอยู่ TOOL_PRICE/DURABILITY
  const AXE_MAX = 10;
  const AXE_EMOJI = { 1: '🪓', 2: '🔪', 3: '🪚', 4: '🏏', 5: '🥍', 6: '🏑', 7: '🏒', 8: '🪄', 9: '🪡', 10: '🪢' }; // คีย์ไอคอนพิกเซลขวานแต่ละระดับ (วาดใน pixelui.js axe()) • ระดับ 1 คง 🪓 • 2–10 คีย์ใหม่ที่ไม่ซ้ำของอื่น (ห้ามใช้เป็นไอเทมอื่น)
  const AXES = {}; for (let t = 1; t <= AXE_MAX; t++) AXES[t] = { name: AXE_NAMES[t], price: AXE_PRICE[t], ...(t > 1 ? { lv: 2 * t - 1 } : {}), power: t }; // lv = เลเวลช่างไม้ที่ซื้อได้ 3,5,…,19 (ระดับ 1 ซื้อได้เลย) • power = เลขระดับ
  const axeTier = inv => { for (let t = AXE_MAX; t >= 1; t--) if (inv && inv['axe_' + t]) return t; return 0; }; // ระดับขวานสูงสุดที่มี (0 = ไม่มี)
  // ดาบ/ชุดเกราะไม้ (W1 wood-sword-armor): ซื้อครั้งเดียว ยังไม่มีผลต่อสู้/ความทน (รอป่าดงดิบ) • ขายคืน 70% ตาม SELLBACK
  const WEAPON = { sword: { 1: { name: 'ดาบไม้', price: 60 } } }, ARMOR = { 1: { name: 'ชุดเกราะไม้', price: 120 } };
  const SWORD_EMOJI = { 1: '🗡️' }, ARMOR_EMOJI = { 1: '🦺' };
  const swordTier = inv => { for (const t of Object.keys(WEAPON.sword).map(Number).sort((x, y) => y - x)) if (inv && inv['sword_' + t]) return t; return 0; };
  const armorTier = inv => { for (const t of Object.keys(ARMOR).map(Number).sort((x, y) => y - x)) if (inv && inv['armor_' + t]) return t; return 0; };
  const SWORD_IDLE_MS = 30000; // ฟันลมแล้วขึ้นข้อความ "ยังไม่มีอะไรให้ฟัน" ได้ไม่เกิน 1 ครั้งต่อกี่ ms
  const ACTION_TUNE = { wood: { swings: 5, perLv: 0.15 }, fish: 0.9, mine: 0.46 }; // ตัวคูณ "เวลาต่อการกระทำ" (31 ต.ค. 2026; ตัดไม้/ขุดแร่ปรับใหม่รอบสอง): ตัดไม้ = จำนวนครั้งที่ฟันต้นไม้ด้วยขวานขั้นต่ำที่ต้องใช้ (swings + perLv × (เลเวลที่ปลดล็อก−1)) แทนตัวคูณ HP, ตกปลารอปลากินเบ็ด ×1.15, ขุดแร่ HP ก้อนแร่ ×0.85 ให้สามอาชีพสมดุลกัน
  const TREE_HP = 4;                       // ต้องฟันกี่แต้มถึงล้ม (ขวานหิน = 4 ครั้ง, เหล็ก 2, เหล็กกล้า 2)
  const WOOD = { log: { sell: 18, xp: 8 }, hardwood: { sell: 66, xp: 34, chance: 0.22 }, xpPerLv: 0 }; // xpPerLv (0.15 → 0.1 เมื่อมีต้นไม้หลายชนิด 25 ต.ค. 2026): XP ช่างไม้ (โค่น+ประดิษฐ์) ×(1 + xpPerLv×(เลเวล−1)) เพราะต้นไม้ทั้งห้องงอกได้จำกัด ไม้จึงโตตามเลเวลด้วยตัวคูณแทนของแพงขึ้น
  const woodXp = (xp, lv) => Math.round(xp * (1 + WOOD.xpPerLv * (perkLv(lv) - 1)));
  // ของที่ได้จากต้นไม้ (ขายที่ร้านช่างไม้ หมวด "ไม้" ไม่เสื่อม) • xp = XP ช่างไม้ต่อชิ้นก่อนคูณเลเวล (≈ 0.3 XP ต่อเหรียญเหมือนไม้ท่อน)
  const WOOD_ITEMS = {
    log:       { name: 'ไม้ท่อน',      emoji: '🪵', sell: WOOD.log.sell,      xp: WOOD.log.xp },
    hardwood:  { name: 'ไม้เนื้อแข็ง',  emoji: '🟫', sell: WOOD.hardwood.sell, xp: WOOD.hardwood.xp },
    bamboo:    { name: 'ไม้ไผ่',       emoji: '🎋', sell: 9,   xp: 2 },
    shoot:     { name: 'หน่อไม้',      emoji: '🌱', sell: 12,  xp: 4 },
    pinewood:  { name: 'ไม้สน',        emoji: '🌲', sell: 18,  xp: 2 },
    resin:     { name: 'ยางสน',        emoji: '🍯', sell: 32,  xp: 3 },
    palmwood:  { name: 'ไม้มะพร้าว',    emoji: '🌴', sell: 20,  xp: 2 },
    coconut:   { name: 'ลูกมะพร้าว',    emoji: '🥥', sell: 30,  xp: 3 },
    teak:      { name: 'ไม้สัก',        emoji: '🍂', sell: 36,  xp: 4 },
    goldwood:  { name: 'ไม้ราชพฤกษ์',   emoji: '🌼', sell: 48,  xp: 5 },
    kunflower: { name: 'ดอกคูน',        emoji: '💛', sell: 28,  xp: 3 },
    rosewood:  { name: 'ไม้พะยูง',      emoji: '🟥', sell: 96, xp: 12 },
    // เลเวล 11–20 (30 ต.ค. 2026)
    maplewood: { name: 'ไม้เมเปิล',     emoji: '🍁', sell: 70,  xp: 148 },
    syrup:     { name: 'น้ำเชื่อมเมเปิล', emoji: '🫙', sell: 55,  xp: 104 },
    sakurawood: { name: 'ไม้ซากุระ',    emoji: '🌸', sell: 110, xp: 362 },
    petal:     { name: 'กลีบซากุระ',    emoji: '🪷', sell: 45,  xp: 151 },
    ebony:     { name: 'ไม้มะเกลือ',    emoji: '⬛', sell: 160, xp: 1258 },
    amber:     { name: 'อำพัน',        emoji: '🔶', sell: 120, xp: 908 },
    ancientwood: { name: 'ไม้พันปี',   emoji: '🎄', sell: 260, xp: 2662 },
    // 31 ต.ค. 2026: ต้นไม้ใหม่ 9 ชนิด รวมเป็น 20 ชนิด เลเวลละ 1 ชนิด
    padaukwood: { name: 'ไม้ประดู่',     emoji: '🧡', sell: 60,  xp: 6 },
    oakwood:   { name: 'ไม้โอ๊ก',       emoji: '🌰', sell: 66,  xp: 19 },
    acorn:     { name: 'ลูกโอ๊ก',       emoji: '🌰', sell: 38,  xp: 11 },
    willowwood: { name: 'ไม้หลิว',      emoji: '🌿', sell: 75,  xp: 52 },
    diptwood:  { name: 'ไม้ยางนา',      emoji: '🟤', sell: 84,  xp: 107 },
    takianwood: { name: 'ไม้ตะเคียนทอง', emoji: '🟠', sell: 100, xp: 213 },
    ginkgowood: { name: 'ไม้แปะก๊วย',   emoji: '🍃', sell: 118, xp: 283 },
    ginkgonut: { name: 'ผลแปะก๊วย',     emoji: '🥜', sell: 70,  xp: 181 },
    makhawood: { name: 'ไม้มะค่าโมง',   emoji: '🔸', sell: 132, xp: 649 },
    raintreewood: { name: 'ไม้จามจุรี', emoji: '🌳', sell: 145, xp: 847 },
    shingwood: { name: 'ไม้ชิงชัน',     emoji: '🟥', sell: 205, xp: 1761 },
  };
  // ต้นไม้หลายชนิด (B5 ใน ECONOMY-PLAN.md): lv/axe = เลเวลช่างไม้และระดับขวานที่ต้องมี • hp = แต้มฟัน (ขวานหิน 1/ครั้ง เหล็ก 2 เหล็กกล้า 3)
  // drop = ได้แน่ [ชิ้น, จำนวน] (ชิ้นแรกมีโอกาส +1 อีก 4%/เลเวล) • bonus = ลุ้น [ชิ้น, โอกาส] (+1%/เลเวล, +10% ช่วง Happy Village)
  // w = น้ำหนักตอนงอกใหม่ • where = ที่เกิดได้ (water ใกล้น้ำ ≤ 4 ช่อง • sand ใกล้ทราย ≤ 3 ช่อง • north แถว y < 14 • deep ห่างทาง/อาคาร 4 ช่อง)
  // pct = สัดส่วน % ของต้นไม้ทั้งแมพ (รวม 100) เรียงจากง่ายไปยาก มาก → น้อย • ไผ่/มะพร้าวถูกจำกัดด้วยที่เกิด (ริมน้ำ/ริมทราย) จึงได้น้อยกว่าลำดับ
  const TREE_KINDS = {
    // 31 ต.ค. 2026: 20 ชนิด เลเวลละ 1 ชนิด (pct = สัดส่วนต้นที่งอก รวม 100) ต้นแพงหายากกว่า ต้องขวานดีขึ้น
    broad:   { name: 'ต้นไม้ใบกว้าง', emoji: '🌳', lv: 1, axe: 1, hp: 4,  pct: 27.7, drop: [['log', 2]],                    bonus: [['hardwood', WOOD.hardwood.chance]] },
    bamboo:  { name: 'กอไผ่',        emoji: '🎋', lv: 2, axe: 1, hp: 3,  pct: 9, drop: [['bamboo', 2]],                 bonus: [['shoot', 0.15]], where: 'water' },
    pine:    { name: 'ต้นสน',        emoji: '🌲', lv: 3, axe: 1, hp: 5,  pct: 12, drop: [['pinewood', 2]],               bonus: [['resin', 0.12]], where: 'north' },
    coconut: { name: 'ต้นมะพร้าว',    emoji: '🌴', lv: 4, axe: 1, hp: 5,  pct: 9, drop: [['palmwood', 1], ['coconut', 1]], bonus: [['coconut', 0.5]], where: 'sand' },
    teak:    { name: 'ต้นสัก',        emoji: '🍂', lv: 5, axe: 2, hp: 8,  pct: 8, drop: [['teak', 1], ['log', 1]],       bonus: [['hardwood', 0.25]] },
    gold:    { name: 'ต้นราชพฤกษ์',   emoji: '🌼', lv: 6, axe: 3, hp: 8,  pct: 6,  drop: [['goldwood', 1]],               bonus: [['kunflower', 0.3]] },
    padauk:  { name: 'ต้นประดู่',      emoji: '🧡', lv: 7, axe: 3, hp: 11, pct: 5,  drop: [['padaukwood', 1]],             bonus: [['hardwood', 0.2]] },
    rose:    { name: 'ต้นพะยูง',      emoji: '🟥', lv: 8, axe: 3, hp: 14, pct: 4,  drop: [['rosewood', 1]],               bonus: [['rosewood', 0.1]], where: 'deep' },
    oak:     { name: 'ต้นโอ๊ก',       emoji: '🌰', lv: 9, axe: 3, hp: 12, pct: 4,  drop: [['oakwood', 1]],                bonus: [['acorn', 0.4]], where: 'north' },
    willow:  { name: 'ต้นหลิว',       emoji: '🌿', lv: 10, axe: 3, hp: 10, pct: 3,  drop: [['willowwood', 1]],             bonus: [['hardwood', 0.2]], where: 'water' },
    dipt:    { name: 'ต้นยางนา',      emoji: '🟤', lv: 11, axe: 4, hp: 14, pct: 2.5, drop: [['diptwood', 1]],              bonus: [['resin', 0.25]], where: 'deep' },
    // ต้นหายาก ต้องขวานทองคำ/เพชร
    maple:   { name: 'ต้นเมเปิล',     emoji: '🍁', lv: 12, axe: 4, hp: 14, pct: 2,   drop: [['maplewood', 1]],  bonus: [['syrup', 0.3]], where: 'north' },
    takian:  { name: 'ต้นตะเคียนทอง', emoji: '🟠', lv: 13, axe: 4, hp: 16, pct: 1.8,   drop: [['takianwood', 1]], bonus: [['resin', 0.2]], where: 'deep' },
    ginkgo:  { name: 'ต้นแปะก๊วย',    emoji: '🍃', lv: 14, axe: 4, hp: 18, pct: 1.5, drop: [['ginkgowood', 1]], bonus: [['ginkgonut', 0.4]] },
    sakura:  { name: 'ต้นซากุระ',     emoji: '🌸', lv: 15, axe: 5, hp: 20, pct: 1.2, drop: [['sakurawood', 1]], bonus: [['petal', 0.4]] },
    makha:   { name: 'ต้นมะค่าโมง',   emoji: '🔸', lv: 16, axe: 5, hp: 22, pct: 1,   drop: [['makhawood', 1]],  bonus: [['hardwood', 0.3]], where: 'deep' },
    raintree: { name: 'ต้นจามจุรี',   emoji: '🌳', lv: 17, axe: 5, hp: 24, pct: 0.8, drop: [['raintreewood', 1]], bonus: [['hardwood', 0.3]] },
    ebony:   { name: 'ต้นมะเกลือ',    emoji: '⬛', lv: 18, axe: 5, hp: 28, pct: 0.6, drop: [['ebony', 1]],      bonus: [['amber', 0.25]], where: 'deep' },
    shingchan: { name: 'ต้นชิงชัน',   emoji: '🟥', lv: 19, axe: 5, hp: 32, pct: 0.5, drop: [['shingwood', 1]],  bonus: [['rosewood', 0.2]], where: 'deep' },
    ancient: { name: 'ไม้พันปี',      emoji: '🎄', lv: 20, axe: 5, hp: 36, pct: 0.4,   drop: [['ancientwood', 1]], bonus: [['ebony', 0.3]], where: 'deep' },
  };
  // ต้นไม้มีระดับ ⌈เลเวล÷2⌉ (13 พ.ย. 2026 WP-10): ค่า axe/hp ที่เขียนในตารางด้านบนถูกทับด้วยสูตรนี้เสมอ • HP = hpPer × ระดับ
  // ขวาน: slow = ใช้ขวานต่ำกว่าระดับต้นไม้ (maxDown ระดับเป็นอย่างมาก) ดาเมจ ×dmg^ระดับที่ขาด สึก +wear ต่อระดับ • over = ขวานสูงกว่า: สึกลด 1/(1+wear×ระดับ) ได้ชิ้นหลักเพิ่ม bonus ต่อระดับ (เพดาน cap)
  const AXE_TUNE = { hpPer: 5, minHits: 3, maxDown: 1, slow: { dmg: 0.85, wear: 0.5 }, over: { bonus: 0.06, cap: 0.3, wear: 0.25 } };
  for (const k of Object.values(TREE_KINDS)) { k.axe = Math.ceil(k.lv / 2); k.hp = AXE_TUNE.hpPer * k.axe; }
  // ผลการฟัน 1 ครั้งกับต้นไม้ kindId (ผู้ฟันมีของในกระเป๋า inv) • null = ไม่มีขวาน • { blocked, need } = ขวานต่ำกว่าระดับต้นไม้เกิน maxDown • extra = โอกาสได้ชิ้นหลัก +1
  const chopHit = (inv, kindId) => {
    const K = TREE_KINDS[kindId], axe = axeTier(inv); if (!K || !axe) return null;
    const d = axe - K.axe; if (d < -AXE_TUNE.maxDown) return { blocked: true, need: K.axe - AXE_TUNE.maxDown };
    const raw = AXES[axe].power * (d < 0 ? Math.pow(AXE_TUNE.slow.dmg, -d) : 1), dmg = Math.min(raw, K.hp / AXE_TUNE.minHits);
    return { dmg, hits: Math.ceil(K.hp / dmg - 1e-9), slow: d < 0, down: Math.max(0, -d), over: Math.max(0, d), wear: d < 0 ? 1 + AXE_TUNE.slow.wear * -d : 1 / (1 + AXE_TUNE.over.wear * d), extra: Math.min(AXE_TUNE.over.cap, AXE_TUNE.over.bonus * Math.max(0, d)) };
  };
  // ขุดเหมือง (ถ้ำ 10 ชั้น): เดินเข้าปากถ้ำบนหน้าผาเหนือ ใช้อีเต้อขุดก้อนแร่ ลงบันไดไปชั้นลึกขึ้นเรื่อยๆ ยิ่งลึกยิ่งได้แร่แพง (แต่ละชั้นเป็นฉากร่วมของทั้งห้อง เห็นกันและแย่งแร่กัน)
  // อีเต้อ 10 ระดับ (12 พ.ย. 2026 ทุกระดับเป็นอีเต้อ ท่าขุดท่าเดียว ต่างกันที่วัสดุ/หน้าตา): ไม้→หิน→ทองแดง→เหล็ก→เหล็กกล้า→ไทเทเนียม→ทองคำ→มรกต→เพชร→มิทริล • power = แต้มต่อครั้ง lv = เลเวลนักขุดแร่ที่ซื้อได้ (ระดับแรกซื้อได้เลย)
  // ชุดอุปกรณ์ขุด 10 ชนิด (6 พ.ย. 2026) ชนิดละระดับ ตรงกับแร่ลำดับเดียวกัน (ORES[k].pick = 1..10) • คีย์ในเซฟ pick_1..10 • power = เลขระดับ • lv = เลเวลนักขุดที่ซื้อได้ (ตรงกับแร่ที่ปลด)
  const PICKS = {
    1:  { name: 'อีเต้อไม้', price: 60,    power: 1 },
    2:  { name: 'อีเต้อหิน', price: 260,   lv: 3,  power: 2 },
    3:  { name: 'อีเต้อทองแดง', price: 600,   lv: 5,  power: 3 },
    4:  { name: 'อีเต้อเหล็ก', price: 1100,  lv: 7,  power: 4 },
    5:  { name: 'อีเต้อเหล็กกล้า', price: 1900,  lv: 9,  power: 5 },
    6:  { name: 'อีเต้อไทเทเนียม', price: 3000,  lv: 11, power: 6 },
    7:  { name: 'อีเต้อทองคำ', price: 4500,  lv: 13, power: 7 },
    8:  { name: 'อีเต้อมรกต', price: 6500,  lv: 15, power: 8 },
    9:  { name: 'อีเต้อเพชร', price: 9000,  lv: 17, power: 9 },
    10: { name: 'อีเต้อมิทริล', price: 12500, lv: 19, power: 10 },
  };
  const PICK_MAX = 10;
  const PICK_EMOJI = { 1: '🪝', 2: '🧲', 3: '⚓', 4: '🔱', 5: '🏹', 6: '🪃', 7: '💨', 8: '🔌', 9: '🧨', 10: '💣' }; // คีย์ไอคอนพิกเซลแต่ละระดับ (วาดใน pixelui.js) • 1–6 คีย์เดิมแต่วาดใหม่เป็นถุงมือ..สว่านมือ • 7–10 คีย์ใหม่
  const pickTier = inv => { for (let t = PICK_MAX; t >= 1; t--) if (inv && inv['pick_' + t]) return t; return 0; }; // ระดับอุปกรณ์ขุดสูงสุดที่มี (0 = ไม่มี)
  // ย้ายเซฟนักขุดแร่ xpv 3 → 4 (6 พ.ย. 2026) ทำครั้งเดียวตอนโหลด: XP หลอดนักขุด → ตารางใหม่ (เลเวลและสัดส่วนความคืบหน้าเท่าเดิม) • อีเต้อ pick_1..6 → เลขใหม่ ความทนทานคงสัดส่วน • ถุงมือ/ค้อนที่เลิกขาย ลบแล้วคืนเหรียญเท่าราคาซื้อเดิม
  const MINE_MIG = { pick: { 1: 1, 2: 2, 3: 4, 4: 6, 5: 8, 6: 10 }, oldDur: [0, 100, 180, 400, 700, 1100, 1800], refund: { glove_1: 220, glove_2: 1200, glove_3: 4000, hammer_1: 600, hammer_2: 2500, hammer_3: 7000 } };
  const xpMineV4 = xp => { // pure: XP ตาราง XP_TABLE → XP_TABLE_MINE (เลเวลสูงสุดแปลงส่วนเกินตามสัดส่วนหลอดต่อดาว)
    xp = Math.max(0, +xp || 0); let L = 1; while (L < MAX_LV && xp >= XP_TABLE[L + 1]) L++;
    if (L >= MAX_LV) return XP_TABLE_MINE[MAX_LV] + Math.floor((xp - XP_TABLE[MAX_LV]) * masteryXp('mine') / MASTERY.xpPer);
    return XP_TABLE_MINE[L] + Math.floor((xp - XP_TABLE[L]) / (XP_TABLE[L + 1] - XP_TABLE[L]) * (XP_TABLE_MINE[L + 1] - XP_TABLE_MINE[L]));
  };
  const migrateMineV4 = rec => { // แก้ rec ตรงๆ (idempotent: rec.xpv >= 4 ข้าม) คืน { refund } หรือ null ถ้าไม่ได้ทำ • ผู้เรียกต้องแปลง xpv ถึง 3 ก่อน
    if (!rec || typeof rec !== 'object' || (rec.xpv | 0) >= 4) return null;
    if (rec.skills && Number.isFinite(rec.skills.mine)) rec.skills.mine = xpMineV4(rec.skills.mine);
    let refund = 0, oldTier = 0;
    if (rec.inv && typeof rec.inv === 'object') {
      const inv = rec.inv, had = [];
      for (let t = 1; t <= 6; t++) if (inv['pick_' + t] > 0) { had.push([t, inv['pick_' + t]]); oldTier = t; delete inv['pick_' + t]; }
      for (const [t, c] of had) inv['pick_' + MINE_MIG.pick[t]] = c;
      for (const [k, price] of Object.entries(MINE_MIG.refund)) { const c = Math.floor(+inv[k] || 0); if (c > 0) refund += price * c; delete inv[k]; }
      if (refund > 0) inv.coin = (inv.coin || 0) + refund;
    }
    if (oldTier && rec.dur && Number.isFinite(rec.dur.pick)) { // ความทนทานคงสัดส่วนของค่าสูงสุดตามจำนวนครั้งที่ซ่อม
      const fx = Math.max(0, Math.floor(+(rec.fix && rec.fix.pick) || 0)), oldMax = Math.max(1, Math.floor(MINE_MIG.oldDur[oldTier] * (1 - REPAIR.decay * Math.min(REPAIR.maxFixes, fx))));
      const ratio = Math.max(0, Math.min(1, rec.dur.pick / oldMax)), nm = durMax('pick', MINE_MIG.pick[oldTier], fx);
      rec.dur.pick = ratio > 0 ? Math.max(1, Math.round(ratio * nm)) : 0;
    }
    rec.xpv = 4; return { refund };
  };
  // ย้ายเซฟ xpv 4 → 5 (6 พ.ย. 2026): XP หลอดของอาชีพที่ใช้ XP_TABLE_STD → ตารางใหม่ (เลเวลและสัดส่วนความคืบหน้าเท่าเดิม) • อาชีพต่อไปใส่ชื่อใน STD_V5_SKILLS
  const STD_V5_SKILLS = ['fish'];
  // ตารางแปลงเซฟ xpv 5 → 6 (WP-10/11 ทางเลือก B ไม่มีใครเสียสิทธิ์) • map = ระดับเดิม → ระดับใหม่ (เปลี่ยนตารางได้โดยไม่แก้ตรรกะ) • oldMax/oldPrice = ความทน/ราคาเดิม ใช้คงสัดส่วนความทน (ฟังก์ชัน migrateToolsV6 อยู่ขั้น S3)
  const AXE_MIG6 = { map: { 1: 1, 2: 2, 3: 4, 4: 6, 5: 9 }, oldMax: [0, 90, 140, 220, 320, 450], oldPrice: [0, 50, 220, 700, 2000, 5500] };
  const ROD_MIG6 = { map: { 1: 1, 2: 2, 3: 4, 4: 6, 5: 8, 6: 9, 7: 10 }, oldMax: [0, 200, 370, 850, 1360, 2860, 5030, 5580] };
  const ROD_MIG = { oldDur: [0, 100, 140, 200, 280, 360, 450, 560] }; // ความทนทานสูงสุดเดิมของคันเบ็ดแต่ละระดับ (ก่อน xpv 5) ใช้คงสัดส่วนความทนทานตอนย้ายเซฟ
  const xpStdV5 = (xp, skill) => { // pure: XP ตาราง XP_TABLE → xpTable(skill) (เลเวลสูงสุดแปลงส่วนเกินตามสัดส่วนหลอดต่อดาว)
    const N = xpTable(skill); xp = Math.max(0, +xp || 0); let L = 1; while (L < MAX_LV && xp >= XP_TABLE[L + 1]) L++;
    if (L >= MAX_LV) return N[MAX_LV] + Math.floor((xp - XP_TABLE[MAX_LV]) * masteryXp(skill) / MASTERY.xpPer);
    return N[L] + Math.floor((xp - XP_TABLE[L]) / (XP_TABLE[L + 1] - XP_TABLE[L]) * (N[L + 1] - N[L]));
  };
  const migrateStdV5 = (rec, skills) => { // แก้ rec ตรงๆ (idempotent: rec.xpv >= 5 ข้าม) คืน true ถ้าได้ทำ • ผู้เรียกต้องแปลง xpv ถึง 4 ก่อน
    if (!rec || typeof rec !== 'object' || (rec.xpv | 0) >= 5) return false;
    if (rec.skills && typeof rec.skills === 'object') for (const k of (skills || STD_V5_SKILLS)) if (Number.isFinite(rec.skills[k])) rec.skills[k] = xpStdV5(rec.skills[k], k);
    if ((skills || STD_V5_SKILLS).includes('fish') && rec.dur && typeof rec.dur === 'object' && Number.isFinite(rec.dur.rod)) { // ความทนทานเบ็ดคงสัดส่วนของค่าสูงสุดตามจำนวนครั้งที่ซ่อม
      const tier = Math.min(ROD_MIG.oldDur.length - 1, rodTier(rec.inv)), fx = Math.max(0, Math.floor(+(rec.fix && rec.fix.rod) || 0));
      const oldMax = Math.max(1, Math.floor(ROD_MIG.oldDur[tier] * (1 - REPAIR.decay * Math.min(REPAIR.maxFixes, fx))));
      const ratio = Math.max(0, Math.min(1, rec.dur.rod / oldMax)), nm = Math.max(1, Math.floor(ROD_MIG6.oldMax[tier] * (1 - REPAIR.decay * Math.min(REPAIR.maxFixes, fx)))); // ใช้ตารางความทนยุค xpv 5 (ก่อนขยาย 10 ระดับ) เพราะ migrateToolsV6 จะแปลงต่ออีกขั้น
      rec.dur.rod = ratio > 0 ? Math.max(1, Math.round(ratio * nm)) : 0;
    }
    rec.xpv = 5; return true;
  };
  // ย้ายเซฟ xpv 6 → 7 (13 พ.ย. 2026, WP-20): XP หลอดของชาวนา/คนเลี้ยงสัตว์/ช่างไม้/เชฟ → XP_TABLE_STD (เลเวลไม่ตก สัดส่วนในเลเวลคงเดิม ส่วนเกินหลัง Lv20 แปลงตามสัดส่วนดาว) • ไม่แตะเหรียญ/ดาว/ความสำเร็จ (rec.stars เก็บเลขดาวที่ซื้อแล้ว)
  const STD_V7_SKILLS = ['farm', 'animal', 'wood', 'cook'];
  const migrateStdV7 = rec => { // แก้ rec ตรงๆ (idempotent: rec.xpv >= 7 ข้าม) คืน true ถ้าได้ทำ • ผู้เรียกต้องแปลง xpv ถึง 6 ก่อน
    if (!rec || typeof rec !== 'object' || (rec.xpv | 0) >= 7) return false;
    if (rec.skills && typeof rec.skills === 'object') for (const k of STD_V7_SKILLS) if (Number.isFinite(rec.skills[k])) rec.skills[k] = xpStdV5(rec.skills[k], k);
    rec.xpv = 7; return true;
  };
  const xpUnStdV7 = (xp, skill) => { // pure: ผกผันของ xpStdV5 (XP_TABLE_STD → XP_TABLE) เลเวลเท่าเดิม (ปัดเศษอาจคลาดไม่กี่ XP)
    const N = xpTable(skill); xp = Math.max(0, +xp || 0); let L = 1; while (L < MAX_LV && xp >= N[L + 1]) L++;
    if (L >= MAX_LV) return XP_TABLE[MAX_LV] + Math.floor((xp - N[MAX_LV]) * MASTERY.xpPer / masteryXp(skill));
    return XP_TABLE[L] + Math.floor((xp - N[L]) / (N[L + 1] - N[L]) * (XP_TABLE[L + 1] - XP_TABLE[L]));
  };
  const unmigrateStdV7 = rec => { // ถอยกลับ xpv 7 → 6 (tools/tools-unmigrate.js) คืน true ถ้าได้ทำ • แปลงกลับไม่เป๊ะ 1:1 (ปัดเศษ) แต่เลเวลเท่าเดิม
    if (!rec || typeof rec !== 'object' || (rec.xpv | 0) !== 7) return false;
    if (rec.skills && typeof rec.skills === 'object') for (const k of STD_V7_SKILLS) if (Number.isFinite(rec.skills[k])) rec.skills[k] = xpUnStdV7(rec.skills[k], k);
    rec.xpv = 6; return true;
  };
  // ย้ายเซฟ xpv 5 → 6 (13 พ.ย. 2026) ขวาน 5→10 ระดับ คัน 7→10 ระดับ: เพิ่มคีย์ระดับใหม่อย่างเดียว ไม่ลบ/ไม่แตะเหรียญ • คีย์เดิมที่ไม่อยู่ในชุดใหม่ = ของค้าง บันทึกใน rec.tmig (ขายคืนไม่ได้ ไม่แสดงในกระเป๋า)
  // rec.tmig = { add: [คีย์ที่เพิ่ม], left: { คีย์: จำนวน }, old: { axe, rod }, dur: { axe, rod ก่อนย้าย }, nd: { axe, rod หลังย้าย } } • ผู้เรียกต้องแปลง xpv ถึง 5 ก่อน
  const migrateToolsV6 = rec => { // แก้ rec ตรงๆ (idempotent: rec.xpv >= 6 ข้าม) คืน { axe: [เก่า,ใหม่], rod: [เก่า,ใหม่] } หรือ null ถ้าไม่ได้ทำ
    if (!rec || typeof rec !== 'object' || (rec.xpv | 0) >= 6) return null;
    const res = { axe: [0, 0], rod: [1, 1] }, tm = { add: [], left: {}, old: {}, dur: {}, nd: {} };
    const inv = rec.inv && typeof rec.inv === 'object' && !Array.isArray(rec.inv) ? rec.inv : null;
    for (const [tool, MIG, lo, hi] of [['axe', AXE_MIG6, 1, 5], ['rod', ROD_MIG6, 2, 7]]) {
      const held = []; // ระดับเดิมที่ถืออยู่ (ก่อนเพิ่มคีย์)
      if (inv) for (let t = lo; t <= hi; t++) if (Math.floor(+inv[tool + '_' + t]) > 0) held.push(t);
      const old = held.length ? held[held.length - 1] : tool === 'rod' ? 1 : 0;
      if (!old) continue;
      const nu = MIG.map[old]; res[tool] = [old, nu]; tm.old[tool] = old;
      if (inv) {
        const N = new Set(held.map(t => MIG.map[t]));
        for (const k of N) if (!(inv[tool + '_' + k] > 0)) { inv[tool + '_' + k] = 1; tm.add.push(tool + '_' + k); }
        for (const t of held) if (!N.has(t)) tm.left[tool + '_' + t] = Math.floor(+inv[tool + '_' + t]);
      }
      if (rec.dur && typeof rec.dur === 'object' && Number.isFinite(rec.dur[tool])) { // ความทนคงสัดส่วนของค่าสูงสุดใหม่ ตามจำนวนครั้งที่ซ่อม (rec.fix ไม่แตะ)
        const fx = Math.max(0, Math.floor(+(rec.fix && rec.fix[tool]) || 0)), oldMax = Math.max(1, Math.floor(MIG.oldMax[old] * (1 - REPAIR.decay * Math.min(REPAIR.maxFixes, fx))));
        const ratio = Math.max(0, Math.min(1, rec.dur[tool] / oldMax)), nm = durMax(tool, nu, fx);
        tm.dur[tool] = rec.dur[tool]; rec.dur[tool] = tm.nd[tool] = ratio > 0 ? Math.max(1, Math.round(ratio * nm)) : 0;
      }
    }
    if (tm.add.length || Object.keys(tm.left).length || Object.keys(tm.dur).length) rec.tmig = tm;
    rec.xpv = 6; return res;
  };
  const unmigrateToolsV6 = rec => { // ถอยกลับ xpv 6 → 5 (ใช้กับ tools/tools-unmigrate.js ก่อนสตาร์ตโค้ดเก่า) คืน true ถ้าได้ทำ • ลบคีย์ที่เพิ่ม คืนความทน
    if (!rec || typeof rec !== 'object' || (rec.xpv | 0) !== 6) return false;
    const tm = rec.tmig;
    if (tm && typeof tm === 'object') {
      const inv = rec.inv && typeof rec.inv === 'object' ? rec.inv : null;
      for (const [tool, MIG] of [['axe', AXE_MIG6], ['rod', ROD_MIG6]]) {
        const old = tm.old && tm.old[tool], hasD = tm.dur && Number.isFinite(tm.dur[tool]) && rec.dur && Number.isFinite(rec.dur[tool]);
        const still = inv && old && tm.add && (tool === 'axe' ? axeTier(inv) : rodTier(inv)) === MIG.map[old]; // ยังใช้ระดับที่แปลงมาอยู่ไหม
        if (hasD) {
          if (rec.dur[tool] === (tm.nd && tm.nd[tool])) rec.dur[tool] = tm.dur[tool];
          else if (still) { const fx = Math.max(0, Math.floor(+(rec.fix && rec.fix[tool]) || 0)), nm = durMax(tool, MIG.map[old], fx), om = Math.max(1, Math.floor(MIG.oldMax[old] * (1 - REPAIR.decay * Math.min(REPAIR.maxFixes, fx)))); rec.dur[tool] = Math.max(0, Math.min(om, Math.round(rec.dur[tool] / nm * om))); }
          else rec.dur[tool] = Math.min(rec.dur[tool], MIG.oldMax[Math.min(MIG.oldMax.length - 1, Math.max(1, tool === 'axe' ? axeTier(inv) : rodTier(inv)))]);
        }
      }
      if (inv && Array.isArray(tm.add)) for (const k of tm.add) if (typeof k === 'string' && /^(axe|rod)_\d+$/.test(k) && inv[k] > 0) { inv[k] -= 1; if (inv[k] <= 0) delete inv[k]; }
      delete rec.tmig;
    }
    rec.xpv = 5; return true;
  };
  // ย้ายเซฟ xpv 7 → 8 (14 พ.ย. 2026): ปรับตารางความทน rod/axe/pick ใหม่ → ย้าย rec.dur ตามสัดส่วนความสึก (ชิ้นเต็มยังเต็ม ครึ่งยังครึ่ง) ตามจำนวนครั้งซ่อม • oldMax = ตารางก่อนปรับ (ห้ามแก้) ตารางใหม่ใช้ DURABILITY จริง
  // อัปเกรดจาก xpv ≤ 6 (ผ่าน migrateToolsV6 ที่ใช้ตารางใหม่อยู่แล้ว) ส่ง noConvert=true = แค่ตั้ง xpv 8 ไม่คูณซ้ำ • tm.nd (ถ้ามี) อยู่สเกลเดียวกับ dur เสมอ จึงย้ายตามไปด้วย
  const DUR_MIG8 = { rod: [0, 160, 330, 560, 820, 1100, 1400, 1750, 2100, 2500, 2900], axe: [0, 120, 310, 580, 790, 1010, 1370, 1690, 2050, 2350, 2610], pick: [0, 115, 320, 460, 600, 800, 1000, 1300, 1650, 2100, 2600] };
  const durScale8 = (v, tool, tier, fx, up) => { // pure: up = เก่า→ใหม่ false = ใหม่→เก่า • ผลเป็นจำนวนเต็ม 0..max ปลายทาง
    const om = Math.max(1, Math.floor(DUR_MIG8[tool][tierN(tier)] * (1 - REPAIR.decay * Math.min(REPAIR.maxFixes, fx)))), nm = durMax(tool, tier, fx), from = up ? om : nm, to = up ? nm : om;
    const ratio = Math.max(0, Math.min(1, (+v || 0) / from)); return ratio > 0 ? Math.max(1, Math.min(to, Math.round(ratio * to))) : 0;
  };
  const DUR8_TIER = { rod: i => rodTier(i), axe: i => axeTier(i), pick: i => pickTier(i) }; // ห่อไว้ rodTier ประกาศทีหลัง
  const durRescale8 = (rec, up) => { // แก้ rec.dur (และ rec.tmig.nd) ทุกเครื่องมือที่ถืออยู่และมีค่า dur
    if (!rec.dur || typeof rec.dur !== 'object' || !rec.inv || typeof rec.inv !== 'object') return;
    for (const tool of Object.keys(DUR_MIG8)) {
      const tier = DUR8_TIER[tool](rec.inv); if (tier < 1 || !Number.isFinite(rec.dur[tool])) continue;
      const fx = Math.max(0, Math.floor(+(rec.fix && rec.fix[tool]) || 0)), tm = rec.tmig && typeof rec.tmig === 'object' ? rec.tmig : null;
      rec.dur[tool] = durScale8(rec.dur[tool], tool, tier, fx, up);
      if (tm && tm.nd && Number.isFinite(tm.nd[tool])) tm.nd[tool] = durScale8(tm.nd[tool], tool, tier, fx, up);
    }
  };
  const migrateDurV8 = (rec, noConvert) => { // แก้ rec ตรงๆ (idempotent: rec.xpv >= 8 ข้าม) คืน true ถ้าได้ทำ • ผู้เรียกต้องแปลง xpv ถึง 7 ก่อน
    if (!rec || typeof rec !== 'object' || (rec.xpv | 0) >= 8) return false;
    if (!noConvert) durRescale8(rec, true);
    rec.xpv = 8; return true;
  };
  const unmigrateDurV8 = rec => { // ถอยกลับ xpv 8 → 7 (tools/tools-unmigrate.js) คืนสัดส่วนเป็นตารางเก่า (ปัดเศษอาจคลาด ±1)
    if (!rec || typeof rec !== 'object' || (rec.xpv | 0) !== 8) return false;
    durRescale8(rec, false); rec.xpv = 7; return true;
  };
  // คีย์ที่ขายคืนไม่ได้: ของค้างตอนย้ายเซฟ + ชิ้นที่ระบบเพิ่มให้ (ไม่งั้นได้เหรียญฟรีจากราคาซื้อใหม่)
  const tmigLocked = (rec, key) => { const tm = rec && rec.tmig; if (!tm || typeof tm !== 'object') return 0; return (Math.floor(+(tm.left && tm.left[key])) || 0) + (Array.isArray(tm.add) && tm.add.includes(key) ? 1 : 0); };
  const invPub = rec => { // inv ที่ส่งให้เว็บ: ซ่อนของค้าง (tmig.left) ไม่ส่ง rec.tmig
    const tm = rec && rec.tmig; if (!tm || !tm.left) return rec.inv;
    const o = Object.assign({}, rec.inv); for (const [k, n] of Object.entries(tm.left)) if (o[k] > 0) { o[k] -= Math.floor(+n) || 0; if (o[k] <= 0) delete o[k]; }
    return o;
  };
  const SWING_MS = 570; // ความยาวท่าขุดแร่/ตัดไม้ (pixelaction.js 6 เฟรม × 95 ms) = ระยะห่างขั้นต่ำระหว่างการฟาด (levelsim คิด 0.7 วินาที/ครั้ง)
  const MINE = {
    floors: 10,                                    // จำนวนชั้นของถ้ำ (ชั้น f = แร่ระดับ f เป็นหลัก)
    mix: [70, 20, 10],                             // ชั้น f: แร่ระดับ f 70% / f+1 20% / f+2 10% (เกินชนิดสุดท้ายนับเป็นชนิดสุดท้าย → ชั้น 10 เป็นคริสตัลล้วน)
    mixLast: { mythril: 70, moonstone: 30 },     // ชั้นลึกสุด (ชั้น 10): มิทริล 70% + มูนสโตน 30% (เดิมมิทริลล้วน Lv19 เท่านั้น ผู้เล่น Lv17–18 ลงไปแล้วขุดไม่ได้เลย และเหมือนชั้น 9 มาก) ชั้น 9 = มูนสโตน 70 มิทริล 30 กลับกัน
    mix1: [80, 20],                                // ชั้น 1 (ผู้เล่นใหม่ Lv1–2 ขุดได้แค่หิน): หิน 80% / ทองแดง 20% ไม่มีเงิน (เงินต้อง Lv5) ขุดได้ 80% ของก้อน เดิม 70%
    fee: [0, 0, 650, 1000, 1450, 1850, 2350, 2750, 3150, 3500, 3750], // ตั๋วลงชั้น (ดัชนี = ชั้น) ≈ 10% ของเหรียญ/ชม. ที่ชั้นนั้นทำได้ • ซื้อที่ร้านช่างเหมือง ลงถึงเฉพาะชั้นที่เคยเดินลงถึงเอง (rec.deep) • เป็นเงินจมล้วน ลงเดินเองฟรี
    recall: { price: 450, minFloor: 2 },           // ตั๋ววาปกลับกองไฟ (ใช้ในถ้ำชั้น minFloor ขึ้นไป ใช้แล้วหมด) • เดินขึ้นจากชั้น 10 ≈ 115 วิ เสียรายได้ ≈ 1,200 เหรียญ ชั้น 6 ≈ 70 วิ ≈ 440 • ชั้น 5 ลงไปเดินขึ้นถูกกว่า (≤ 280 เหรียญ) จึงไม่ได้แทนการเดินเสมอ
    discover: 20,                                  // ขุดแร่ชนิดใหม่ครั้งแรก ได้ XP โบนัส = discover × XP ต่อชิ้นของแร่นั้น (ราว 1–3 นาทีของเวลาขุดที่เลเวลนั้น) ให้ความรู้สึกขึ้นขั้นตอนปลดแร่ใหม่
    minHits: [3, 4, 5],                            // ฟาดอย่างน้อยกี่ครั้งต่อก้อน (เล็ก/กลาง/ใหญ่) ต่อให้อีเต้อ/ค้อน/ถุงมือแรงแค่ไหนก็ไม่แตกครั้งเดียว
    slow: { dmg: 0.85, wear: 0.5 },                // อุปกรณ์ต่ำกว่าแร่ d ระดับ (กี่ระดับก็ขุดได้): ดาเมจ ×dmg^d สึก ×(1+wear×d) เช่นต่ำกว่า 3 ระดับ = ดาเมจ ×0.61 สึก ×2.5
    crit: { p: 0.10, mul: 3 },                     // ตีติด Critical: โอกาส p ดาเมจ ×mul (คูณหลังเพดาน minHits จึงก้อนเล็กอาจแตกครั้งเดียวได้) ไม่กระทบการสึกของอีเต้อ
    maxHits: 120,                                  // เพดานจำนวนฟาดต่อก้อน (≈ 70 วินาที) กันขุดช้าเกินเหตุเมื่ออุปกรณ์ต่ำกว่าแร่มาก
    over: { bonus: 0.06, cap: 0.3, wear: 0.25 },   // อุปกรณ์สูงกว่าแร่ d ระดับ: โอกาสได้ชิ้นเพิ่ม 6%×d (สูงสุด 30%) สึกช้าลง 1/(1+0.25d) และชิ้นเพิ่มได้ XP ด้วย
    maxOres: 60,                                    // ก้อนแร่สูงสุดต่อชั้น (ปกติราว 1 ก้อนต่อพื้น orePer ช่อง ≈ 50–63 ก้อน • ปรับจาก 45 เมื่อ 5 พ.ย. 2026: ผู้เล่นคนเดียวขุดเร็วกว่าแร่เกิดใหม่)
    orePer: 12,                                    // พื้นเดินได้กี่ช่องต่อแร่ 1 ก้อน (ยิ่งมาก แร่ยิ่งบาง ต้องเดินหา) • เพดานจริงอยู่ที่ oreGap
    oreGap: 2,                                     // ก้อนแร่ห่างกันอย่างน้อย 2 ช่อง (ไม่เกาะกันเป็นพืด) • เดิม 3 ทำให้ชั้นหนึ่งลงได้แค่ 31–38 ก้อน ต่อให้ลด orePer ก็ไม่เพิ่ม
    respawnMs: DAY_MS / 5,                         // ก้อนแร่ที่ขุดหมดเกิดใหม่หลัง 1/5 วันในเกม (2.4 นาที เดิม 4 นาที) ที่ช่องเดิม (ถ้าไม่ว่างสุ่มช่องใหม่) ในชั้นเดิม พร้อมสุ่มชนิด/ขนาดใหม่ตามชั้น
    hpBase: 15,                                    // HP ก้อนเล็ก = hpBase × ระดับอีเต้อขั้นต่ำของแร่ (ใช้อีเต้อที่พอดีกับแร่ ≈ 7 ครั้งต่อก้อนเล็ก ถ้าคริเฉลี่ยเหลือ ≈ 5.4) • 7 พ.ย. 2026 ปรับ 13 → 15 (HP ×1.15) ชดเชยคริ: คริ 15% ×3 ทำให้ขุดเร็วขึ้น ~30%
    lift: { x: 20, y: 8 },              // ลิฟต์เหมืองที่ปากถ้ำ (ช่องหน้าผาติดปากถ้ำ ยืนแถว y=9 ใต้มัน) ซื้อตั๋วลงเหมืองที่นี่ ต้องยืนช่องใต้ลิฟต์ตรงๆ
    door: [18], y: 8,                               // ปากถ้ำตีนภูเขาบนหน้าผา (แถว y=8 กว้าง 1 ช่อง) เดินเข้าจากด้านล่าง (y=9)
    hill: { x0: 16, x1: 19, peaks: [{ x: 40, y: 88, s: 0.9 }, { x: 14, y: 100, s: 0.8 }, { x: 56, y: 104, s: 0.8 }] }, // ภูเขาถ้ำเล็ก 4 ช่อง x16–19 (peaks = ยอด x, y พิกเซลภาพ, s = ความชัน ยอดหลักเหนือปากถ้ำ) เดินผ่านไม่ได้ วาดเป็นภาพเดียวใน game.js
  };
  // สัตว์ในถ้ำ (อุปสรรคเบาๆ ตอนขุดแร่ ดู docs/plans/cave-creatures.md): ไม่ตาย ไม่เสียของ โดนแล้วผลัก+สตัน+ความหิวลด • ตัวเลขเป็นค่าตั้งต้นรอซิม • on=false ปิดทั้งระบบ
  const CREATURES = {
    rat:    { name: 'หนูถ้ำ',       emoji: '🐀', lo: 1, hi: 3,  w: 5, spd: [0.50, 0.60], hp: [2, 3], stun: 0,   knock: 0.5, aggro: 3.0, wind: 500, reach: 1.1, mode: 'chase' },
    bat:    { name: 'ค้างคาว',      emoji: '🦇', lo: 2, hi: 5,  w: 4, spd: [0.70, 0.85], hp: [2, 3], stun: 300, knock: 1.0, aggro: 4.0, wind: 500, reach: 1.1, mode: 'dart' },
    spider: { name: 'แมงมุมถ้ำ',    emoji: '🕷️', lo: 4, hi: 7,  w: 3, spd: [0.55, 0.65], hp: [3, 5], stun: 0,   knock: 0,   aggro: 4.5, wind: 600, reach: 3.0, mode: 'web' },
    snake:  { name: 'งูหินปูน',     emoji: '🐍', lo: 6, hi: 8,  w: 3, spd: [0.60, 0.70], hp: [4, 5], stun: 600, knock: 1.5, aggro: 3.5, wind: 500, reach: 2.2, mode: 'lunge' },
    golem:  { name: 'ยักษ์หินกรวด', emoji: '🗿', lo: 8, hi: 10, w: 4, spd: [0.60, 0.80], hp: [5, 6], stun: 1000, knock: 2.0, aggro: 5.0, wind: 700, reach: 1.8, mode: 'smash' }
  };
  const CREATURE = { on: true, tickMs: 250, cap: [3, 1.5], safe: 5, respawnMs: DAY_MS / 10, invulnMs: 1500, faint: { hits: 4, ms: 30000, restMs: 3000 }, hungerBase: 1, webSlow: { mul: 0.5, ms: 3000 }, playerSpd: 110, maxTotal: 200 }; // cap = [ฐาน, ต่อชั้น] จำนวนสัตว์ต่อชั้น • safe = รัศมี (ช่อง) รอบบันได/จุดเกิดที่สัตว์ไม่เข้า • hunger ที่เสียต่อโดน = hungerBase + ชั้น
  Object.assign(CREATURE, { restMs: 1000, hitRestMs: 500, spawnGap: 8, emptyMs: 60000, strikeR: 0.8, strikeKnock: 1, webR: 1.0, lungeR: 0.9, dartMul: 0.5, wanderMul: 0.5, forget: 1.8, stepR: 6, strikeReach: 1.8, wanderIdleP: 0.4, wanderIdleMs: [500, 2000], wanderMoveMs: [800, 2500], spawnRetryMs: 5000, dartWobble: 0.8 }); // เพิ่มทีหลัง: restMs พักหลังโจมตี • hitRestMs พักหลังโดนฟาด • spawnGap ช่องห่างผู้เล่นตอนเกิด • emptyMs ชั้นว่างกี่ ms แล้วเคลียร์ • strikeR รัศมีฟาด (ช่อง) • strikeKnock ผลักสัตว์ตอนถูกฟาด (ช่อง) • webR รัศมีวงใย (ช่อง) • lungeR ความกว้างวงพุ่งของงู (ช่อง) • dartMul พุ่งของค้างคาว (× reach) • wanderMul ความเร็วเดินเล่น (× ความเร็วไล่) • forget เลิกไล่เมื่อไกลเกิน aggro × ค่านี้ • stepR รัศมีกล่องชนสัตว์ (พิกเซล) • strikeReach ผู้เล่นฟาดสัตว์ได้ไกลสุด (ช่อง) • wanderIdleP/IdleMs/MoveMs สุ่มเดินเล่น (โอกาสยืนนิ่ง ช่วง ms) • spawnRetryMs รอเกิดใหม่ซ้ำเมื่อหาที่ไม่ได้ • dartWobble ความส่ายของค้างคาว
  const creatureCap = f => Math.round(CREATURE.cap[0] + CREATURE.cap[1] * f); // ปัดเป็นจำนวนเต็ม (20 พ.ย. 2026 เพิ่มจาก 2+f เป็น 3+1.5f และเกิดใหม่ 2.4 นาที → 1.2 นาที ผู้เล่นบอกเกิดน้อยไป)
  const creatureKinds = f => Object.keys(CREATURES).filter(k => f >= CREATURES[k].lo && f <= CREATURES[k].hi);
  const creaturePick = (f, rnd = Math.random) => { const ks = creatureKinds(f), tot = ks.reduce((a, k) => a + CREATURES[k].w, 0); let r = rnd() * tot; for (const k of ks) { if ((r -= CREATURES[k].w) < 0) return k; } return ks[0]; };
  const creatureLerp = (a, f, k) => { const C = CREATURES[k], t = C.hi > C.lo ? Math.max(0, Math.min(1, (f - C.lo) / (C.hi - C.lo))) : 0; return a[0] + (a[1] - a[0]) * t; }; // ค่าไล่ตามชั้นภายในช่วงของสัตว์ชนิดนั้น
  const creatureHp = (k, f) => Math.max(1, Math.round(creatureLerp(CREATURES[k].hp, f, k)));
  const creatureSpeed = (k, f) => CREATURE.playerSpd * creatureLerp(CREATURES[k].spd, f, k); // พิกเซล/วินาที (ไม่เกินผู้เล่น)
  const creatureHunger = f => CREATURE.hungerBase + f;
  // แนวสันภูเขาถ้ำ: ax = พิกเซลภาพ (×2 = พิกเซลเกม) นับจากซ้ายของ MINE.hill 0..175 → y ภาพของขอบบน (ภาพสูง 144 = แถว 0–8) ยอดหลักอยู่เหนือปากถ้ำ
  const nearLift = (px, py) => Number.isFinite(px) && Number.isFinite(py) && Math.floor(px / TS) === MINE.lift.x && Math.floor(py / TS) === MINE.lift.y + 1; // pure: ยืน "หน้าลิฟต์" เท่านั้น = ช่องใต้ลิฟต์ตรงๆ (lift.x, lift.y+1) (15 พ.ย. 2026 เดิมรัศมี 110px ยืนห่างสามช่องก็กดได้)
  const hillTop = ax => { const w = (MINE.hill.x1 - MINE.hill.x0 + 1) * 16; return Math.min(124, Math.min(...MINE.hill.peaks.map(p => p.y + Math.abs(ax - p.x) * p.s)) + Math.max(0, 8 - ax) * 2.5 + Math.max(0, ax - (w - 9)) * 2.5); };
  const hillAt = (x, y) => x >= MINE.hill.x0 && x <= MINE.hill.x1 && y >= 1 && y <= 7 && hillTop((x - MINE.hill.x0) * 16 + 8) <= y * 16 + 8; // ช่องที่ภูเขาบัง
  // ขนาดก้อน: ไม่เท่ากัน สุ่มตอนเกิด w = น้ำหนักฐานของแมพ 50/40/10 (ชั้นจริงใช้ SIZE_MIX ด้านล่าง) hp = ตัวคูณ HP drop = ชิ้นที่ได้ [ต่ำสุด, สูงสุด] สุ่มทุกครั้งที่ขุดแตก
  const ORE_SIZES = [
    { id: 's', name: 'เล็ก',  w: 50, hp: 1,   drop: [1, 2] },
    { id: 'm', name: 'กลาง', w: 40, hp: 2,   drop: [2, 3] },
    { id: 'l', name: 'ใหญ่', w: 10, hp: 3.5, drop: [3, 5] },
  ];
  // แร่ 10 ระดับ (ขายที่ร้านช่างเหมือง หมวด "แร่" ไม่เสื่อม) • lv = เลเวลนักขุดแร่ที่ต้องมี • pick = ระดับอีเต้อต่ำสุด • sell/xp = ต่อ 1 ชิ้น (ปรับให้เหรียญและ XP ต่อชม. ใกล้ชาวนา ดู tools/levelsim.js)
  // 31 ต.ค. 2026: เหลือแร่ที่ขุดได้ 10 ชนิด = ถ้ำ 10 ชั้น (ชั้น f = แร่ลำดับ f เป็นหลัก) ปลดทุก 2 เลเวลนักขุดแร่ (Lv1,3,5,…,19) • ชั้นล่างขึ้นมาแทนที่ชั้นเก่า 2 ชั้นต่อ 1 ชั้น
  // แร่ที่เลิกขุด (legacy) ยังขายได้ที่ร้านช่างเหมือง แต่ไม่ปรากฏในถ้ำ hpm = ตัวคูณ HP ของแร่ตัวที่สองในคู่อีเต้อเดียวกัน
  // ICO = ตัวคั่นล่องหน (U+2063) ต่อท้ายอีโมจิของแร่/แท่งโลหะ = เครื่องหมายให้ pixelui.js เปลี่ยนเป็นไอคอน PNG ของไอเทมนั้น (/pack/items/*.png) • ผู้เล่นพิมพ์ 💜💙💚 ในแชทตามปกติจะไม่ถูกแทน • ไม่มีไฟล์ = ใช้อีโมจิเดิม
  const ICO = '\u2063';
  const ORES = {
    stone:     { name: 'หิน',       emoji: '🪨', lv: 1,  pick: 1, sell: 5, xp: 3.6 },
    copper:    { name: 'ทองแดง',    emoji: '🟠', lv: 3,  pick: 2, sell: 9, xp: 4.8 },
    silver:    { name: 'เงิน',       emoji: '🥈', lv: 5,  pick: 3, sell: 13, xp: 6.2 },
    amethyst:  { name: 'อเมทิสต์',   emoji: '🟣', lv: 7,  pick: 4, sell: 18, xp: 7.9 },
    emerald:   { name: 'มรกต',      emoji: '🟢', lv: 9,  pick: 5, sell: 24, xp: 10.2 },
    opal:      { name: 'โอปอล',      emoji: '🤍' + ICO, lv: 11, pick: 6, sell: 29, xp: 13.1 },
    sapphire:  { name: 'ไพลิน',      emoji: '🔵', lv: 13, pick: 7, sell: 33, xp: 16.9 },
    jade:      { name: 'หยก',        emoji: '🍀' + ICO, lv: 15, pick: 8, sell: 37, xp: 21.9 },
    moonstone: { name: 'มูนสโตน',    emoji: '🌙', lv: 17, pick: 9, sell: 39, xp: 28.2 },
    mythril:   { name: 'มิทริล',      emoji: '🔷', lv: 19, pick: 10, sell: 40, xp: 35.2 },
    // legacy (ไม่อยู่ในถ้ำแล้ว)
    coal:      { name: 'ถ่านหิน',    emoji: '⚫', lv: 2,  pick: 1, sell: 6,  xp: 5, legacy: true },
    iron:      { name: 'เหล็ก',      emoji: '🔩', lv: 4,  pick: 2, sell: 11, xp: 7, legacy: true },
    gold:      { name: 'ทองคำ',     emoji: '🥇', lv: 6,  pick: 4, sell: 17, xp: 8, legacy: true },
    ruby:      { name: 'ทับทิม',     emoji: '🔴', lv: 8,  pick: 6, sell: 21, xp: 9, legacy: true },
    crystal:   { name: 'คริสตัล',    emoji: '💎', lv: 10, pick: 10, sell: 27, xp: 10, legacy: true },
    topaz:     { name: 'โทแพซ',      emoji: '🟡', lv: 12, pick: 10, sell: 30, xp: 11, legacy: true },
    garnet:    { name: 'การ์เน็ต',    emoji: '🟤', lv: 14, pick: 10, sell: 32, xp: 12, legacy: true },
    obsidian:  { name: 'ออบซิเดียน',   emoji: '⬛', lv: 16, pick: 10, sell: 34, xp: 12, legacy: true },
    sunstone:  { name: 'ซันสโตน',    emoji: '🌞', lv: 18, pick: 10, sell: 36, xp: 13, legacy: true },
    starcore:  { name: 'แกนดวงดาว',  emoji: '⭐', lv: 20, pick: 10, sell: 38, xp: 14, legacy: true },
  };
  // สัดส่วนขนาดก้อน [เล็ก, กลาง, ใหญ่] % ต่อชั้น (ตารางปรับรายชั้นได้): ชั้นตื้นมีแต่ก้อนเล็กเป็นส่วนใหญ่ ชั้นลึกก้อนกลาง/ใหญ่มากขึ้น ชั้น 5–6 ≈ ฐาน 50/40/10
  const SIZE_MIX = [[60, 35, 5], [58, 36, 6], [56, 37, 7], [53, 38, 9], [51, 40, 9], [49, 41, 10], [46, 42, 12], [44, 43, 13], [42, 44, 14], [40, 45, 15], [39, 45, 16], [38, 45, 17], [37, 45, 18], [36, 45, 19], [35, 45, 20], [34, 45, 21], [33, 45, 22], [32, 45, 23], [31, 45, 24], [30, 45, 25]].filter((_, i) => i % 2 === 0); // ถ้ำ 10 ชั้น: ใช้แถวของเลเวล 1,3,5,…,19 ของตารางเดิม
  const ORE_ORDER = Object.keys(ORES).filter(k => !ORES[k].legacy); // แร่ในถ้ำตามลำดับชั้น
  for (const o of Object.values(ORES)) o.hp = Math.round(MINE.hpBase * ACTION_TUNE.mine * o.pick * (o.hpm || 1));
  // === WP-30 S1: วัสดุแปรรูป (bar_*) ===
  const BAR_TUNE = { ore: 3, feePct: 0.15, shopMul: 1.5, ms: 2000, xp: 0 }; // ore = แร่ต่อ 1 แท่ง • feePct = ค่าเตา/std • shopMul = ร้านเทียบ std
  const BAR_EMOJI = { stone: '💠' + ICO, copper: '🏺' + ICO, silver: '🩶' + ICO, amethyst: '💜' + ICO, emerald: '💚' + ICO, opal: '🫧' + ICO, sapphire: '💙' + ICO, jade: '🫛' + ICO, moonstone: '🌛' + ICO, mythril: '⚡' + ICO }; // ไม่ซ้ำ PICK/AXE/HOE/PAIL/PAN/ROD/CANS/ORE emoji
  const BAR_NAMES = { stone: 'อิฐหินขัด', copper: 'แท่งทองแดง', silver: 'แท่งเงิน', amethyst: 'อเมทิสต์เจียระไน', emerald: 'มรกตเจียระไน', opal: 'โอปอลเจียระไน', sapphire: 'ไพลินเจียระไน', jade: 'หยกขัดเงา', moonstone: 'มูนสโตนเจียระไน', mythril: 'แท่งมิทริล' };
  const BARS = {}; // สร้างจาก ORE_ORDER: { fee, std, shop, shape }
  for (const o of ORE_ORDER) {
    const fee = Math.round(BAR_TUNE.feePct * BAR_TUNE.ore * ORES[o].sell);
    const std = BAR_TUNE.ore * ORES[o].sell + fee;
    const shop = Math.round(std * BAR_TUNE.shopMul);
    const shape = o === 'stone' ? 'brick' : (o === 'copper' || o === 'silver' || o === 'mythril') ? 'bar' : 'gem';
    BARS[o] = { fee, std, shop, shape };
  }
  const oreXp = (xp, lv) => Math.round(xp); // เลิกตัวคูณเลเวล (6 พ.ย. 2026): XP โตตามชั้นที่ลงลึกผ่าน ORES[].xp (คงพารามิเตอร์ lv ไว้ให้ผู้เรียกเดิม)
  const oreHp = (kind, size) => Math.round(ORES[kind].hp * ORE_SIZES[size].hp);
  // ผลการฟาด 1 ครั้งกับก้อนแร่ (ผู้ขุดมีของในกระเป๋า inv) • null = ไม่มีอุปกรณ์ขุด (ต่ำกว่าแร่กี่ระดับก็ขุดได้ ช้าลงตาม down) • dmg = ดาเมจต่อครั้ง hits = ครั้งที่ต้องฟาดทั้งก้อน wear = ตัวคูณการสึกอีเต้อต่อก้อน extra = โอกาสได้ชิ้นเพิ่ม
  const mineHit = (inv, kind, size) => {
    const O = ORES[kind], pick = pickTier(inv), d = pick - O.pick; if (!pick) return null;
    const hp = oreHp(kind, size), raw = PICKS[pick].power * (d < 0 ? Math.pow(MINE.slow.dmg, -d) : 1);
    const dmg = Math.max(Math.min(raw, hp / MINE.minHits[size]), hp / MINE.maxHits); // ไม่แตกครั้งเดียว (minHits) และไม่ช้าเกินเพดาน (maxHits)
    return { dmg, hits: Math.ceil(hp / dmg - 1e-9), slow: d < 0, down: Math.max(0, -d), over: Math.max(0, d), wear: d < 0 ? 1 + MINE.slow.wear * -d : 1 / (1 + MINE.over.wear * d), extra: Math.min(MINE.over.cap, MINE.over.bonus * Math.max(0, d)) };
  };
  const floorMix = f => { if (f === MINE.floors) return Object.assign({}, MINE.mixLast); const d = {}; (f === 1 ? MINE.mix1 : MINE.mix).forEach((w, i) => { const k = ORE_ORDER[Math.min(ORE_ORDER.length, f + i) - 1]; d[k] = (d[k] || 0) + w; }); return d; }; // สัดส่วน % ของแร่แต่ละชนิดในชั้น f
  const rollOre = (f, R) => { let t = R() * 100, k = ORE_ORDER[ORE_ORDER.length - 1]; for (const [id, w] of Object.entries(floorMix(f))) { if ((t -= w) < 0) { k = id; break; } } return k; };
  // แร่เกิดใหม่แบบมีโควตาต่อชนิด (5 พ.ย. 2026): สุ่มเฉพาะชนิดที่ยังไม่ถึงโควตา = สัดส่วนของชั้น × จำนวนก้อนของชั้น • กันแร่ที่ผู้เล่นขุดไม่ได้ (เลเวล/อีเต้อไม่ถึง) สะสมจนเต็มชั้นแล้วแร่ที่ขุดได้ไม่เหลือ (เดิมชั้น 1 กลายเป็นทองแดงล้วนใน ~100 รอบขุด)
  const rollOreQuota = (f, R, counts, cap) => {
    const ent = Object.entries(floorMix(f)), under = ent.filter(([id, w]) => (counts[id] || 0) < Math.max(1, Math.ceil(w * cap / 100 - 1e-9))), pool = under.length ? under : ent;
    let t = R() * pool.reduce((a, [, w]) => a + w, 0); for (const [id, w] of pool) if ((t -= w) < 0) return id; return pool[pool.length - 1][0];
  };
  const sizeMix = f => SIZE_MIX[Math.max(1, Math.min(SIZE_MIX.length, f | 0)) - 1] || ORE_SIZES.map(z => z.w); // สัดส่วนขนาด % ของชั้น f (ไม่ระบุชั้น = ฐาน)
  const rollSize = (R, f) => { const mx = f ? sizeMix(f) : ORE_SIZES.map(z => z.w); let t = R() * 100; for (let i = 0; i < mx.length; i++) if ((t -= mx[i]) < 0) return i; return mx.length - 1; };
  const rollDrop = (size, R) => { const d = ORE_SIZES[size].drop; return d[0] + Math.floor(R() * (d[1] - d[0] + 1)); };
  const caveFloor = scene => { const m = typeof scene === 'string' && /^@cave(\d+)$/.exec(scene); return m ? +m[1] : 0; }; // p.scene ของถ้ำคือ '@cave<ชั้น>' (0 = ไม่ใช่ถ้ำ)
  // แผนที่ถ้ำ: ตารางขนาดเท่าแมพเมือง (นอกถ้ำเป็น VOID) ทางออก/บันไดขึ้นอยู่ล่างกลาง จุดเกิดหน้าทางออก บันไดลงอยู่ห้องไกลสุด • ทุกอย่างคำนวณแบบตายตัวจากเลขชั้น (เซิร์ฟเวอร์กับหน้าเว็บได้ผังเดียวกัน)
  const CAVE = { x0: 11, y0: 13, x1: 52, y1: 43, exit: [30, 31, 32], spawn: { x: 31.5 * TS, y: 40.5 * TS } }; // กรอบถ้ำ 42×31 (ครึ่งหนึ่งของแบบเดิม 60×42) วางกลางล่างของตาราง
  const caveOpen = t => t === T.CAVE || t === T.MOUTH || t === T.DOWN;
  function caveReach(m) { // จำนวนช่องเดินได้ที่ไปถึงจากหน้าทางออก (4 ทิศ ก้อนแร่/หินกั้น)
    const sx = 31, sy = CAVE.y1 - 1, seen = new Uint8Array(W * H), q = [sy * W + sx]; seen[q[0]] = 1; let n = 0;
    for (let i = 0; i < q.length; i++) { const c = q[i], x = c % W, y = (c / W) | 0; n++;
      for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, k = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[k] || !caveOpen(m[ny][nx])) continue; seen[k] = 1; q.push(k); } }
    return n;
  }
  // ผังถ้ำแบบธรรมชาติ: โถงโล่งขอบโค้งไม่เรียบ 7–8 โถง ต่อกันด้วยอุโมงค์คดเคี้ยวกว้าง ~3 ช่อง เกลาขอบด้วย cellular automata แล้ววางหินก้อนโดดๆ (ก้อนละ 1–3 ช่อง) ห่างกันเป็นสิ่งกีดขวางบางๆ
  function makeCaveMap(floor) {
    if (floor === SEA.floor) return makeSeaMap(); // ฉากทะเลใช้ระบบฉากเดียวกับถ้ำ
    if (floor === OCEAN.floor) return makeOceanMap();
    if (floor === JUNGLE.floor) return makeJungleMap(); // ป่าดงดิบ (ฉากพิเศษ 97)
    const f = Math.max(1, Math.min(MINE.floors, floor | 0 || 1)), R = rng(20261030 + f * 7919);
    const m = Array.from({ length: H }, () => new Array(W).fill(T.VOID));
    for (let y = CAVE.y0; y <= CAVE.y1; y++) for (let x = CAVE.x0; x <= CAVE.x1; x++) m[y][x] = T.ROCK;
    const inner = (x, y) => x > CAVE.x0 && x < CAVE.x1 && y > CAVE.y0 && y < CAVE.y1; // ขอบกรอบเป็นหินเสมอ
    const dig = (cx, cy, r) => { for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && inner(x, y)) m[y][x] = T.CAVE; };
    const halls = [{ x: 31, y: 38, r: 5 }], want = 7 + Math.floor(R() * 2); // โถงแรกอยู่หน้าทางออก
    for (let i = 0; i < 500 && halls.length < want; i++) {
      const h = { x: CAVE.x0 + 6 + R() * (CAVE.x1 - CAVE.x0 - 12), y: CAVE.y0 + 5 + R() * (CAVE.y1 - CAVE.y0 - 13), r: 4.5 + R() * 2.5 };
      if (halls.some(o => Math.hypot(o.x - h.x, o.y - h.y) < o.r + h.r)) continue;
      halls.push(h);
    }
    for (const h of halls) { dig(h.x, h.y, h.r); for (let k = 0; k < 5; k++) { const a = R() * Math.PI * 2, d = h.r * (0.4 + R() * 0.5); dig(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d * 0.8, h.r * (0.45 + R() * 0.35)); } } // วงกลมซ้อนกันให้ขอบโถงเป็นหยัก
    const tunnel = (a, b) => { let x = a.x, y = a.y; for (let i = 0; i < 200; i++) { const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy); if (d < 1.5) break; x += dx / d + (R() - 0.5) * 0.9; y += dy / d + (R() - 0.5) * 0.9; dig(x, y, 1.6 + R() * 0.8); } };
    for (let i = 1; i < halls.length; i++) { let best = 0, bd = 1e9; for (let j = 0; j < i; j++) { const d = Math.hypot(halls[i].x - halls[j].x, halls[i].y - halls[j].y); if (d < bd) { bd = d; best = j; } } tunnel(halls[best], halls[i]); }
    for (let i = 0; i < 2 && halls.length > 3; i++) { const a = 1 + Math.floor(R() * (halls.length - 1)), b = 1 + Math.floor(R() * (halls.length - 1)); if (a !== b) tunnel(halls[a], halls[b]); } // ทางวน
    for (let pass = 0; pass < 2; pass++) { // เกลาขอบ: ช่องที่รอบตัวเป็นหินเกินครึ่งกลายเป็นหิน หินที่โดดเดี่ยวกลายเป็นพื้น
      const n = m.map(r => r.slice());
      for (let y = CAVE.y0 + 1; y < CAVE.y1; y++) for (let x = CAVE.x0 + 1; x < CAVE.x1; x++) { let c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && m[y + dy][x + dx] === T.ROCK) c++; if (c > 4) n[y][x] = T.ROCK; else if (c < 4) n[y][x] = T.CAVE; }
      for (let y = CAVE.y0 + 1; y < CAVE.y1; y++) m[y] = n[y];
    }
    for (let y = CAVE.y1 - 3; y < CAVE.y1; y++) for (let x = 29; x <= 33; x++) m[y][x] = T.CAVE; // หน้าทางออกโล่งเสมอ
    for (const x of CAVE.exit) m[CAVE.y1][x] = T.MOUTH; // ทางออก/บันไดขึ้นกลางผนังล่าง
    { // ตัดพื้นที่ที่เดินไปไม่ถึงทิ้ง แล้วหาจุดไกลสุดจากทางออก (ไว้วางบันไดลง)
      const dist = new Map(), q = [[31, CAVE.y1 - 1]]; dist.set(q[0].join(), 0); let far = q[0];
      for (let i = 0; i < q.length; i++) { const [x, y] = q[i], d = dist.get(x + ',' + y); if (d > dist.get(far.join())) far = q[i]; for (const [dx, dy] of DIRS) { const k = (x + dx) + ',' + (y + dy); if (!dist.has(k) && m[y + dy][x + dx] === T.CAVE) { dist.set(k, d + 1); q.push([x + dx, y + dy]); } } }
      for (let y = CAVE.y0; y < CAVE.y1; y++) for (let x = CAVE.x0; x <= CAVE.x1; x++) if (m[y][x] === T.CAVE && !dist.has(x + ',' + y)) m[y][x] = T.ROCK;
      if (f < MINE.floors) { // บันไดลง 1 ช่องที่จุดไกลสุด (ชั้นสุดท้ายไม่มี) เปิดพื้นรอบบันได 5×3 ให้ยืนได้
        const cx = Math.max(CAVE.x0 + 3, Math.min(CAVE.x1 - 3, far[0])), cy = Math.max(CAVE.y0 + 2, Math.min(CAVE.y1 - 4, far[1]));
        for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 2; x <= cx + 2; x++) m[y][x] = T.CAVE;
        m[cy][cx] = T.DOWN;
      }
    }
    // หินก้อนโดดเป็นสิ่งกีดขวางบางๆ: วางกลางพื้นโล่ง (รอบตัวเป็นพื้นทั้งหมด) ห่างกัน ≥ 4 ช่อง ไม่ใกล้ทางออก/บันไดลง และพื้นที่ที่เหลือยังเดินถึงกันหมด
    let total = caveReach(m); const rocks = [], nearDown = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (m[y + dy] && m[y + dy][x + dx] === T.DOWN) return true; return false; };
    for (let i = 0, goal = 9 + Math.floor(R() * 6); i < 400 && rocks.length < goal; i++) {
      const x = CAVE.x0 + 2 + Math.floor(R() * (CAVE.x1 - CAVE.x0 - 3)), y = CAVE.y0 + 2 + Math.floor(R() * (CAVE.y1 - CAVE.y0 - 3));
      if (Math.hypot(x - 31, y - (CAVE.y1 - 1)) < 5 || nearDown(x, y) || rocks.some(([a, b]) => Math.abs(a - x) < 4 && Math.abs(b - y) < 4)) continue;
      const cells = [[x, y]]; if (R() < 0.5) cells.push(R() < 0.5 ? [x + 1, y] : [x, y + 1]); if (cells.length > 1 && R() < 0.4) cells.push([x + 1, y + 1]);
      const mine = (a, b) => cells.some(([c, d]) => c === a && d === b);
      if (!cells.every(([a, b]) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!mine(a + dx, b + dy) && m[b + dy][a + dx] !== T.CAVE) return false; return true; })) continue;
      for (const [a, b] of cells) m[b][a] = T.ROCK;
      if (caveReach(m) === total - cells.length) { total -= cells.length; rocks.push([x, y]); } else for (const [a, b] of cells) m[b][a] = T.CAVE;
    }
    return m;
  }
  // ตำแหน่งก้อนแร่ในชั้น f (ตายตัว): ราว 1 ก้อนต่อพื้น MINE.orePer ช่อง (ไม่เกิน MINE.maxOres) ห่างกันอย่างน้อย MINE.oreGap ช่อง ชอบเกาะผนังถ้ำมากกว่ากลางโถง
  // วางเมื่อพื้นที่เหลือยังเดินถึงกันหมด และทุกก้อนยังมีช่องว่างให้ยืนขุดอย่างน้อย 1 ด้าน • คืน [{x,y,k,s}] (ช่องยังเป็นพื้นถ้ำ ผู้เรียกใส่ ORE เอง)
  const oreNear = (m, x, y) => { for (let dy = -MINE.oreGap; dy <= MINE.oreGap; dy++) for (let dx = -MINE.oreGap; dx <= MINE.oreGap; dx++) if (m[y + dy] && m[y + dy][x + dx] === T.ORE) return true; return false; };
  function caveOreSpots(m, floor) {
    const f = Math.max(1, Math.min(MINE.floors, floor | 0 || 1)), R = rng(777 + f * 104729), cand = [];
    let total = 0;
    for (let y = CAVE.y0; y <= CAVE.y1; y++) for (let x = CAVE.x0; x <= CAVE.x1; x++) {
      if (caveOpen(m[y][x])) total++;
      if (y > CAVE.y0 && y < CAVE.y1 && x > CAVE.x0 && x < CAVE.x1 && m[y][x] === T.CAVE && Math.hypot(x - 31, y - (CAVE.y1 - 1)) >= 5 && ![-1, 0, 1].some(dy => [-1, 0, 1].some(dx => m[y + dy][x + dx] === T.DOWN))) {
        const wall = DIRS.some(([dx, dy]) => m[y + dy][x + dx] === T.ROCK); cand.push([x, y, R() * (wall ? 0.45 : 1)]);
      }
    }
    cand.sort((a, b) => a[2] - b[2]);
    const cap = Math.min(MINE.maxOres, Math.round(total / MINE.orePer)), out = [], free = (x, y) => DIRS.filter(([dx, dy]) => caveOpen(m[y + dy][x + dx])).length;
    for (const [x, y] of cand) {
      if (out.length >= cap) break;
      if (!free(x, y) || oreNear(m, x, y)) continue;
      m[y][x] = T.ORE;
      if (caveReach(m) !== total - out.length - 1) { m[y][x] = T.CAVE; continue; }
      out.push({ x, y, k: '', s: rollSize(R, f) });
    }
    const counts = {}; for (const o of out) { o.k = rollOreQuota(f, R, counts, out.length); counts[o.k] = (counts[o.k] || 0) + 1; } // ชนิดแร่เริ่มต้นก็ตามโควตา (ไม่เหวี่ยงตามดวงจนชนิดรองล้น)
    for (const o of out) m[o.y][o.x] = T.CAVE;
    return out;
  }
  const treeWhereOk = (m, x, y, where) => {
    if (!where) return true;
    if (where === 'north') return y < 14;
    // ต้นไม้ต้องห่างของที่ไม่ใช่หญ้า 2 ช่องอยู่แล้ว (treeSpotOk) ระยะที่หาน้ำ/ทรายจึงต้องเกิน 2
    const R = where === 'water' ? 4 : where === 'sand' ? 3 : 4, want = where === 'water' ? [T.WATER] : where === 'sand' ? [T.SAND] : null;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const t = m[y + dy] && m[y + dy][x + dx]; if (t === undefined) continue;
      if (want ? want.includes(t) : (t !== T.GRASS && t !== T.TREE)) return !!want; }
    return !want;
  };
  const pickTreeKind = (m, x, y, rnd) => { // สุ่มชนิดต้นไม้ที่ช่องนี้ตามที่เกิดได้และน้ำหนัก
    const ok = Object.entries(TREE_KINDS).filter(([, k]) => treeWhereOk(m, x, y, k.where)); let t = rnd() * ok.reduce((a, [, k]) => a + k.pct, 0);
    for (const [id, k] of ok) if ((t -= k.pct) < 0) return id; return 'broad';
  };
  // ต้นไม้งอกใหม่: สุ่มชนิดตามสัดส่วน % (pct) เฉพาะชนิดที่ตอนนี้มีช่องให้เกิด แล้วเลือกช่องที่ชนิดนั้นเกิดได้ • spots = [[x,y]] ช่องที่งอกได้ • คืน {x,y,k} หรือ null
  // (ชนิดที่ถูกตัดไปไม่ได้งอกคืนเร็วกว่าสัดส่วนของมัน ไม่ใช่ทางลัดฟาร์มไม้หายาก: อัตราที่ไม้หายากงอก = งอกรวม × pct ของมัน)
  // โควตาต่อชนิด = pct × เพดาน (อย่างน้อย 1 ต้น) • ชนิดที่ถึงโควตาแล้วไม่งอกเพิ่ม (กันต้นแพงที่คนเลเวลต่ำตัดไม่ได้สะสมจนเต็มเพดาน 132 แล้วไม่เหลือต้นให้มือใหม่ตัด • 5 พ.ย. 2026)
  const treeQuota = (id, cap, t) => { // ส่ง t = โควตาตามฤดู: ชนิดที่งอกได้ตอนนี้แบ่ง cap กันตามสัดส่วน pct (ผลรวม ≥ cap แมพเต็มถึงเพดาน) • ชนิดนอกฤดูใช้โควตาปกติ (ไม่ถูกถอนเพราะหมดฤดู)
    const pct = TREE_KINDS[id].pct; if (t != null && canSpawnTree(id, t)) { const tot = Object.keys(TREE_KINDS).filter(k => canSpawnTree(k, t)).reduce((a, k) => a + TREE_KINDS[k].pct, 0); return Math.max(1, Math.ceil(pct * cap / tot - 1e-9)); }
    return Math.max(1, Math.ceil(pct * cap / 100 - 1e-9));
  };
  // counts = { ชนิด: จำนวนต้นที่มีอยู่ } • สุ่มชนิดตาม pct เหมือนเดิม (อัตรางอกต่อชนิด = งอกรวม × pct ไม่ขึ้นกับว่าชนิดอื่นเต็ม) ถ้าสุ่มได้ชนิดที่เต็มโควตาแล้วคืน { skip: true } (รอบนี้ไม่งอก)
  function pickTreeSpawn(m, rnd, spots, counts, cap, now) { // now = เวลาปัจจุบัน (ไม่ส่ง = ไม่คิดฤดู)
    const kinds = Object.entries(TREE_KINDS).filter(([id]) => now == null || canSpawnTree(id, now)).map(([id, K]) => ({ id, pct: K.pct, ok: spots.filter(([x, y]) => treeWhereOk(m, x, y, K.where)) })).filter(o => o.ok.length);
    let t = rnd() * kinds.reduce((a, o) => a + o.pct, 0);
    for (const o of kinds) if ((t -= o.pct) < 0) { if (counts && (counts[o.id] || 0) >= treeQuota(o.id, cap, now)) return { skip: true }; const [x, y] = o.ok[Math.floor(rnd() * o.ok.length)]; return { x, y, k: o.id }; }
    return null;
  }
  // ต้นที่ควรถอน 1 ต้นเมื่อแมพเต็ม: ชนิดที่เกินโควตามากสุด (ok(x,y) = ช่องที่ถอนได้ เช่นไม่มีผู้เล่นอยู่ใกล้) คืน [x,y,ชนิด] หรือ null • list = [[x,y,ชนิด]]
  function pickTreeTrim(list, cap, rnd, ok, now) {
    const counts = {}; for (const t of list) counts[t[2]] = (counts[t[2]] || 0) + 1;
    const over = Object.keys(counts).filter(id => TREE_KINDS[id] && counts[id] > treeQuota(id, cap, now)).sort((a, b) => (counts[b] - treeQuota(b, cap, now)) - (counts[a] - treeQuota(a, cap, now)));
    for (const id of over) { const c = list.filter(t => t[2] === id && (!ok || ok(t[0], t[1]))); if (c.length) return c[Math.floor(rnd() * c.length)]; }
    return null;
  }
  // ปรับสัดส่วนชนิดต้นไม้ที่มีอยู่แล้วให้ได้ตามโควตา % (ใช้ครั้งเดียวตอนย้ายระบบ) • list = [[x,y]] • คืน { kinds: Map 'x,y' → ชนิด, add: [[x,y]] ต้องปลูกเพิ่ม, drop: [[x,y]] ต้องถอน } จำนวนต้นรวมเท่าเดิม
  // ไผ่/มะพร้าว/เมเปิล/สนเกิดได้เฉพาะริมน้ำ/ริมทราย/ทางเหนือ: ใช้ต้นเดิมที่อยู่ถูกที่ก่อน ขาดเท่าไรปลูกใหม่ในช่องที่เหมาะแล้วถอนต้นอื่นออกเท่ากัน • ที่เหลือแจกตามโควตา ต้นที่เกิดได้น้อยชนิดเลือกก่อน
  function planTreeMix(m, list, rnd) {
    const n = list.length, quota = id => TREE_KINDS[id].pct * n / 100, got = {}, kinds = new Map(), add = [], drop = [];
    const m2 = m.map(r => r.slice()); for (const [x, y] of list) m2[y][x] = T.GRASS;
    const live = new Map(list.map(([x, y]) => [x + ',' + y, [x, y]])), fresh = new Set();
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const elig = (x, y) => Object.entries(TREE_KINDS).filter(([, K]) => treeWhereOk(m2, x, y, K.where)).map(([id]) => id);
    const PLACED = ['bamboo', 'coconut', 'maple', 'pine']; // ชนิดที่เกิดได้เฉพาะที่ (ริมน้ำ ริมทราย ทางเหนือ) จัดก่อน ชนิดที่หายากกว่าก่อน
    for (const id of PLACED) {
      const K = TREE_KINDS[id]; let need = Math.round(quota(id));
      for (const [k, [x, y]] of shuffle([...live])) { if (!need) break; if (!kinds.has(k) && treeWhereOk(m2, x, y, K.where)) { kinds.set(k, id); got[id] = (got[id] || 0) + 1; need--; } }
      if (need > 0) {
        const free = []; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (!live.has(x + ',' + y) && treeSpotOk(m2, x, y) && treeWhereOk(m2, x, y, K.where)) free.push([x, y]);
        for (const [x, y] of shuffle(free)) {
          if (!need) break;
          const spare = [...live].filter(([k]) => !kinds.has(k)).sort((a, b) => elig(...b[1]).length - elig(...a[1]).length)[0]; if (!spare) break; // ถอนต้นที่เกิดได้หลายชนิดสุด (กระทบสัดส่วนน้อยสุด)
          if (fresh.has(spare[0])) { fresh.delete(spare[0]); const i = add.findIndex(q => q[0] + ',' + q[1] === spare[0]); if (i >= 0) add.splice(i, 1); } else drop.push(spare[1]);
          live.delete(spare[0]); const k = x + ',' + y; live.set(k, [x, y]); fresh.add(k); add.push([x, y]); kinds.set(k, id); got[id] = (got[id] || 0) + 1; need--;
        }
      }
    }
    const rest = [...live].filter(([k]) => !kinds.has(k)).map(([k, [x, y]]) => ({ k, ok: elig(x, y).filter(id => !PLACED.includes(id)), r: rnd() })).sort((a, b) => a.ok.length - b.ok.length || a.r - b.r);
    for (const it of rest) {
      let best = 'broad', bs = -1e9;
      for (const id of it.ok) { const sc = quota(id) - (got[id] || 0) + rnd() * 0.3; if (sc > bs) { bs = sc; best = id; } }
      got[best] = (got[best] || 0) + 1; kinds.set(it.k, best);
    }
    return { kinds, add, drop };
  }
  // สัตว์ป่วย: ป่วยได้พร้อมกันไม่เกิน max ตัว (รวมทุกชนิด) รักษาด้วยยาตัวเดียวกัน ป่วยแล้วถ้าไม่รักษาจะตายเร็วกว่าหิวปกติ
  const SICK = { max: 1, graceMs: 600000, checkMs: DAY_MS, chance: 0.15 }; // graceMs = เวลารักษาก่อนตาย 10 นาที (เดิม 2.5 นาที สั้นเกินกว่าจะเห็นข้อความ เดินไปซื้อยา แล้วกลับมา • 5 พ.ย. 2026) • สัตว์ป่วยทีละ 1 ตัวเท่านั้น สุ่มวันละครั้ง (1 วันในเกม = 12 นาทีที่มีคนออนไลน์) โอกาส 15% (เดิม 30% ป่วยบ่อยเกิน • 5 พ.ย. 2026) วันไหนไม่ป่วยก็ข้ามไปวันถัดไปเลย
  const SELLBACK = 0.7;                    // ขายของที่ซื้อมา (เสื้อผ้า คันเบ็ด ขวาน ตะเกียง) คืนร้านได้ 70% ของราคาซื้อ (หัก 30%)
  // เศรษฐกิจ: ตลาดรับซื้อมีราคาขึ้นลง (ขายเยอะราคาตก ปล่อยไว้ราคากลับมา) ค่าบริการตู้เกม 5% ของเงินรางวัลเป็นตัวดูดเหรียญออกจากระบบ
  // เหยื่อ 3 ระดับ: ยิ่งแพงยิ่งเจอปลาแพง (mul = ตัวคูณน้ำหนักสุ่มตามกลุ่มราคาปลา: <20 / <60 / <120 / 120+, boot = รองเท้าเก่า)
  const BAITS = {
    1: { id: 'bait',   name: 'ไส้เดือน',        emoji: '🪱', price: 2,  mul: [1, 1, 1, 1],           boot: 1 },
    2: { id: 'bait_2', name: 'กุ้งฝอยสด',       emoji: '🍤', price: 8,  lv: 4, mul: [0.4, 1.4, 3, 5], boot: 0.3 },
    3: { id: 'bait_3', name: 'ปลอมทองคำ', emoji: '✨', price: 25, lv: 6, mul: [0.03, 0.35, 5, 14],  boot: 0 },
  };
  const fishClass = f => (f.sell < 20 ? 0 : f.sell < 60 ? 1 : f.sell < 120 ? 2 : 3);
  const baitWeight = (f, tier) => { const b = BAITS[tier] || BAITS[1]; return f.id === 'boot' ? b.boot : b.mul[fishClass(f)]; };
  const BAIT_PRICE = 2;       // เหยื่อตกปลา: ใช้ 1 ชิ้นต่อการเหวี่ยง 1 ครั้ง
  const RAKE = 0.05;          // ค่าบริการตู้เกม (หักจากรางวัลของผู้ชนะที่มีเดิมพัน)
  // ตลาดมีลิมิต: ขายต่อเนื่องยิ่งขายเยอะ ราคาต่อชิ้นยิ่งถูกลงเรื่อยๆ (ชิ้นละ -4% ทบต่อกัน ต่ำสุด 20% ของราคาปกติ) และฟื้นตัวช้า
  const MARKET = { drop: 0.01, min: 0.2, max: 1.4, recover: 0.06 }; // drop = ราคาต่อชิ้นลดลงชิ้นละ 1 จุดเปอร์เซ็นต์ของราคาฐาน (เชิงเส้น: ชิ้นที่ N ได้ (101-N)% เมื่อราคาตั้งต้น 100%) • min = พื้นราคาต่อชิ้น = 20% ของราคาฐาน (ถึงพื้นที่ชิ้นที่ 81)
  // ตลาดแยกต่อคน: ราคาที่ผู้เล่นเห็น = ตลาดกลาง × ตลาดส่วนตัว × โบนัสความหลากหลาย ขายชนิดเดิมซ้ำๆ ตลาดส่วนตัวของคนนั้นตกหนัก (share = สัดส่วนที่ตกเป็นของส่วนตัว) และฟื้นช้า (recover ต่อ 1 นาทีที่ออนไลน์)
  const PMARKET = { share: 0.75, min: 0.25, recover: 0.03 };
  // ความทนทานเครื่องมือ: ใช้งานทุกครั้งสึกหรอ 1 หน่วย ใช้ครบแล้วใช้ไม่ได้จนกว่าจะซ่อมที่ร้านเสียเหรียญ (ค่าซ่อมคิดตามส่วนที่สึกหรอ) = รายจ่ายที่เกิดขึ้นสม่ำเสมอ
  // 14 พ.ย. 2026 สมดุลข้ามอาชีพ: ค่าสึกหรอ (ราคา÷ทน×1.82 ต่อครั้งใช้) ≈ 6% ของรายได้ขั้นต้นทุกเครื่องมือ (จอบ/ถัง/กระทะ ≈6.0 • เบ็ด 5.8 • ขวาน/อีเต้อ 6.3) ปรับ rod/axe/pick ด้วย tools/levelsim.js ห้ามเลื่อนตัวเดียวโดยไม่รันซิม (ดู docs/reports/durability-balance-2026-11-14.md)
  const DURABILITY = {
    hoe:   { max: [0, 120, 155, 230, 305, 325, 360, 420, 540, 615, 655], fix: [0, 24, 63, 150, 275, 425, 625, 875, 1150, 1475, 1850], shop: 'farm',   name: 'จอบ' }, // WP-23: 10 ระดับ ระดับ 1 = 120 เท่าเดิม (ล็อก) • fix = ค่าแสดงผล ≈ 25% ของราคา
    pail:  { max: [0, 65, 230, 440, 660, 860, 1155, 1480, 1765, 2160, 2550], fix: [0, 15, 75, 175, 300, 450, 650, 900, 1200, 1550, 1950], shop: 'animal', name: 'ตะกร้า/ถัง' },
    pan:   { max: [0, 200, 80, 120, 130, 170, 175, 215, 285, 305, 350], fix: [0, 20, 75, 175, 300, 450, 650, 900, 1200, 1550, 1950], shop: 'food',   name: 'กระทะ' },
    rod:   { max: [0, 165, 395, 630, 715, 960, 1215, 1540, 1845, 2110, 2325], fix: [0, 15, 63, 150, 300, 525, 825, 1225, 1700, 2250, 2875], shop: 'fish',   name: 'เบ็ดตกปลา' },
    axe:   { max: [0, 155, 390, 730, 1000, 1275, 1745, 2145, 2610, 2985, 3315], fix: [0, 13, 50, 125, 238, 400, 625, 925, 1300, 1750, 2250], shop: 'wood',   name: 'ขวาน' },
    pick:  { max: [0, 115, 410, 630, 795, 1000, 1275, 1645, 2075, 2670, 3335], fix: [0, 15, 65, 150, 275, 475, 750, 1125, 1625, 2250, 3125], shop: 'mine',  name: 'อีเต้อ' }, // ขุดแตก 1 ก้อน = สึก 1 ครั้ง (ไม่ใช่ทุกครั้งที่ฟาด) ตัวเลขเป็นจำนวนก้อน (6 พ.ย. 2026 ปรับให้ต้นทุนสึกหรอ ≈ 8% ของรายได้ทุกระดับ ตามซิม levelsim • 13 พ.ย. WP-22 ระดับ 1 140→115 ลดรายได้ Lv1 ให้ ≤ ~115% ของชาวนา)
  };
  // อัตราสึกหรอ: เกจเท่าเดิม แต่ใช้ 1 ครั้งสึก base หน่วย (เดิม 1) และ "ความร้อน" สะสมเมื่อใช้ถี่ๆ ต่อเนื่อง: ทุกครั้งที่ใช้ +1, เย็นลง cool ต่อวินาที
  // ตัวคูณการสึก = 1 + min(maxBonus, ความร้อน × perHeat) → ใช้ถี่และนานได้สูงสุด 2 เท่า (พักสักครู่ก็เย็นลง) เตือนเมื่อความร้อนถึง warnHeat
  const WEAR_RATE = { base: 1.35, cool: 0.2, perHeat: 0.01, maxBonus: 1, warnHeat: 35 };
  // ซ่อมได้จำกัด: ซ่อมแต่ละครั้งความทนทานสูงสุดลดลง decay ของค่าเดิม ค่าซ่อมแพงขึ้น growth ต่อครั้ง ซ่อมครบ maxFixes ครั้งแล้วซ่อมไม่ได้อีก ต้องซื้อใหม่ (ราคา TOOL_PRICE)
  // สมดุล: ค่าซ่อมเต็ม = pct × ราคาซื้อ × (1 + growth × ครั้งที่ซ่อมมาแล้ว) แต่ได้ความทนทานน้อยลงเรื่อยๆ → ซ่อมครั้งที่ ~4 ขึ้นไปต่อหน่วยการใช้งานแพงกว่าซื้อใหม่
  const REPAIR = { decay: 0.15, maxFixes: 3, growth: 0.5, pct: 0.25 };
  const TOOL_PRICE = { hoe: [0, 80, 250, 600, 1100, 1700, 2500, 3500, 4600, 5900, 7400], pail: [0, 60, 300, 700, 1200, 1800, 2600, 3600, 4800, 6200, 7800], pan: [0, 80, 300, 700, 1200, 1800, 2600, 3600, 4800, 6200, 7800], rod: [0, 60, 250, 600, 1200, 2100, 3300, 4900, 6800, 9000, 11500], axe: AXE_PRICE.slice(), pick: [0, 60, 260, 600, 1100, 1900, 3000, 4500, 6500, 9000, 12500] };
  const tierN = t => Math.max(1, Math.min(10, t || 1)); // คันเบ็ด/ขวาน/อุปกรณ์ขุด 10 ระดับ
  const durMax = (tool, tier, fixes) => Math.max(1, Math.floor(DURABILITY[tool].max[tierN(tier)] * (1 - REPAIR.decay * Math.min(REPAIR.maxFixes, fixes || 0))));
  const toolPrice = (tool, tier) => TOOL_PRICE[tool][tierN(tier)];
  // === WP-23 อุปกรณ์ 10 ระดับของชาวนา/คนเลี้ยงสัตว์/เชฟ (จอบ hoe • ตะกร้า-ถัง pail • กระทะ pan) ===
  // แบบติดตัว: ไม่ต้องถือ ทำงานเมื่อมีในกระเป๋าและความทน > 0 • ระดับ 1 แจกฟรี (ไม่มีคีย์ใน inv) • พังแล้วไม่บล็อกงาน แค่ไม่ได้โบนัส • ระดับ ≥ 2 ซื้อได้ที่ร้านสายตัวเอง ที่เลเวลอาชีพ 2t−1
  const GEAR_MAX = 10;
  const HOE_NAMES = ['', 'จอบเหล็กดำ', 'จอบทองแดง', 'จอบเหล็กกล้า', 'จอบสแตนเลส', 'จอบเงิน', 'จอบไทเทเนียม', 'จอบทองคำ', 'จอบมรกต', 'จอบเพชร', 'จอบมิทริล'];
  const PAIL_NAMES = ['', 'ตะกร้าสานใบตาล', 'ตะกร้าหวาย', 'ถังไม้สัก', 'ถังสังกะสี', 'ถังทองแดง', 'ถังเงิน', 'ถังทองคำ', 'ถังมรกต', 'ถังเพชร', 'ถังมิทริล'];
  const PAN_NAMES = ['', 'หม้อดินเผา', 'กระทะเหล็กดำ', 'กระทะเหล็กหล่อ', 'กระทะสแตนเลส', 'กระทะทองแดง', 'กระทะไทเทเนียม', 'กระทะทองคำ', 'กระทะมรกต', 'กระทะเพชร', 'กระทะมังกร'];
  // คีย์ไอคอนพิกเซลต่อระดับ (วาดใน pixelui.js) • ต้องเป็นอีโมจิเดี่ยว ไม่ซ้ำกันเองและไม่ซ้ำไอเทมอื่นในเกม (ระดับ 1 ของจอบคง ⛏ เดิม)
  const HOE_EMOJI = { 1: '⛏', 2: '🔬', 3: '🔭', 4: '🔮', 5: '🔯', 6: '🔰', 7: '🔹', 8: '🔺', 9: '🔻', 10: '🔽' };
  const PAIL_EMOJI = { 1: '🧺', 2: '🧳', 3: '🧴', 4: '🧷', 5: '🧻', 6: '🧼', 7: '🧽', 8: '🧯', 9: '🧪', 10: '🧫' };
  const PAN_EMOJI = { 1: '🥄', 2: '🥫', 3: '🥌', 4: '🥎', 5: '🥏', 6: '🥅', 7: '🥋', 8: '🥊', 9: '🥃', 10: '🥨' };
  const mkGear = (names, tool) => { const o = {}; for (let t = 1; t <= GEAR_MAX; t++) o[t] = t === 1 ? { name: names[1], price: TOOL_PRICE[tool][1], power: 1 } : { name: names[t], price: TOOL_PRICE[tool][t], lv: 2 * t - 1, power: t }; return o; }; // ระดับ 1 ไม่ขาย (price = ราคาซื้อใหม่ตอนของฟรีพัง ไว้คิดซ่อม) • lv = เลเวลที่ซื้อได้ 3,5,…,19
  const HOES = mkGear(HOE_NAMES, 'hoe'), PAILS = mkGear(PAIL_NAMES, 'pail'), PANS = mkGear(PAN_NAMES, 'pan');
  const gearTier = (inv, tool) => { for (let t = GEAR_MAX; t >= 2; t--) if (inv && inv[tool + '_' + t]) return t; return 1; }; // ไม่มีคีย์ = ระดับ 1 (ฟรี)
  const hoeTier = inv => gearTier(inv, 'hoe'), pailTier = inv => gearTier(inv, 'pail'), panTier = inv => gearTier(inv, 'pan');
  const cropTier = c => Math.ceil(((c && c.lv) || 1) / 2), animalTier = A => Math.ceil(((A && A.lv) || 1) / 2), cookTier = r => Math.ceil(((r && r.lv) || 1) / 2); // ระดับของไอเทม (ปลดทุก 2 เลเวล)
  // base = โบนัสเมื่อตรงระดับ • d<0 (อุปกรณ์ต่ำกว่าไอเทม): ×max(0,1+under×d) ทั้งโบนัสและการสึก (ปัจจุบัน under=1 ⇒ ต่ำกว่า 1 ระดับขึ้นไป = ไม่มีผล ไม่สึก (E1 จูน 13 พ.ย. 2026)) • d≥0: โบนัส +bonus×d ไม่เกิน cap, สึก ÷(1+wear×d)
  const GEAR_TUNE = {
    hoe: { base: 0.107, under: 1, over: { bonus: 0, cap: 0.107, wear: 0 } },  // โอกาสได้ผลผลิต +1 ตอนเก็บเกี่ยว
    pail: { base: 0.156, under: 1, over: { bonus: 0, cap: 0.156, wear: 0 }, max: 0.75 },  // บวกเพิ่มจาก ANIMAL_BONUS (รวมไม่เกิน max)
    pan: { base: 0.088, under: 1, over: { bonus: 0, cap: 0.088, wear: 0 }, minFee: 0.15 },  // ลดค่าเตา COOK_FEE (ไม่ต่ำกว่า minFee)
  };
  // คืน { d, bonus, wear } (wear = ตัวคูณการสึกต่อครั้งใช้ 0 = ไม่สึก) • กฎ: อัประดับแล้วกำไรสุทธิต้องไม่ลด และไม่ต่ำกว่าพื้น (ไม่มี/พัง = เกมเดิม)
  const gearHit = (tool, tier, itemTier) => {
    const G = GEAR_TUNE[tool], d = Math.floor(tier || 1) - Math.floor(itemTier || 1);
    if (d >= 0) return { d, bonus: Math.min(G.over.cap, G.base + G.over.bonus * d), wear: 1 / (1 + G.over.wear * d) };
    const k = Math.max(0, 1 + G.under * d); return { d, bonus: G.base * k, wear: k };
  };
  // ค่าซ่อมครั้งถัดไป (ซ่อมแล้วเต็มที่ความทนทานสูงสุดใหม่ที่ต่ำลง) เทียบกับความเสียหายของค่าสูงสุดปัจจุบัน
  const repairCost = (tool, tier, cur, fixes) => { const n = fixes || 0, mx = durMax(tool, tier, n); return Math.max(1, Math.ceil(toolPrice(tool, tier) * REPAIR.pct * (1 + REPAIR.growth * n) * Math.max(0, mx - cur) / mx)); };
  const canRepair = (tool, tier, cur, fixes) => (fixes || 0) < REPAIR.maxFixes && cur < durMax(tool, tier, (fixes || 0) + 1);
  // เทรดของระหว่างผู้เล่น: เทรดเหรียญไม่ได้ เทรดได้เฉพาะของที่ไม่ผูกกับตัว มูลค่ารวมฝั่งละไม่เกิน maxValue ต่อรอบ
  const TRADE = { maxValue: 1000, range: 8 };
  // แผงฝากขาย (ขั้น 3): วางของขายให้ผู้เล่นอื่นด้วยเหรียญ ราคาต่อชิ้นได้ min–max เท่าของมูลค่ามาตรฐาน (กันโอนเงินผ่านบัญชีสำรอง) • ภาษี tax หายจากระบบ
  // ต้องตั้ง PIN ทั้งคนขายและคนซื้อ • คนละไม่เกิน slots รายการ • ไม่มีคนซื้อภายใน days วัน ของคืนกระเป๋าคนขาย (อายุของ/ความสดติดไปด้วย)
  const STALL = { tax: 0.07, slots: 6, min: 0.5, max: 2, days: 3, maxN: 200, bidSlots: 4, maxAll: 300, bidDays: 3 };
  // ภาษีขาย (ขายให้ร้าน): ยอดขายสะสมของผู้เล่นค่อยๆ จางเป็นเส้นตรงจนหมดที่ fadeMs (นาฬิกาจริง) ภาษีขั้นบันไดคิดจากยอดสะสม ขายทีละชิ้นหรือรวดเดียวเสียเท่ากัน
  // brackets = [ยอดสะสมสูงสุดของขั้น, อัตราของส่วนในขั้นนั้น] • แผงฝากขายใช้ STALL.tax ตายตัว (ไม่ซ้อน) • ภาษีทั้งหมดเข้ากองกลางหวย (LOTTO)
  const TAX = { fadeMs: 24 * 3600e3, brackets: [[1000, 0], [5000, 0.02], [15000, 0.04], [40000, 0.06], [Infinity, 0.07]] };
  const taxCum = c => { let t = 0, prev = 0; for (const [lim, r] of TAX.brackets) { if (c > prev) t += (Math.min(c, lim) - prev) * r; prev = lim; } return t; };
  const heatOf = (sales, now) => (sales || []).reduce((h, [t, a]) => { const age = now - t; return age >= 0 && age < TAX.fadeMs ? h + a * (1 - age / TAX.fadeMs) : age < 0 ? h + a : h; }, 0); // sales = [[เวลา ms, ยอดขาย], …]
  const saleTax = (heat, price) => Math.max(0, Math.floor(taxCum(heat + price)) - Math.floor(taxCum(heat))); // ภาษีของการขาย price ตอนยอดสะสม heat (ผลต่างของยอดสะสม ไม่ปัดเศษทีละครั้ง)
  const taxRate = heat => { for (const [lim, r] of TAX.brackets) if (heat < lim) return r; return 0; }; // อัตราของเหรียญถัดไปที่ขาย
  // หวยประจำวัน (กองกลาง): ตั๋วเลข 3 หลัก (000–999) ออกทุกวัน revealAt:00 เวลาไทย • เลขชนะ 3 ชุด สุ่มและปิดผนึกไว้ก่อนเปิดขายตั๋วงวดนั้น
  // prize[k]: digits = ตรงกี่หลักท้ายของเลขชุด k • pct = สัดส่วนของกองตอนออก • cap = เพดานรางวัลรวมของรางวัลนั้น (หารเท่ากันทุกใบที่ถูก) • ไม่มีผู้ถูก = ทบในกอง
  // 12 พ.ย. 2026 (หวยรอบปรับสมดุล): ตั๋วใบละ 100 ซื้อได้ 10 ใบ/งวด • 7 รางวัล ออกแบบให้ทุกรางวัลคืนเงินเฉลี่ยต่อใบเท่ากัน (≈ 0.05% ของกองกลางต่อรางวัล = pct × โอกาส) ยิ่งถูกยากยิ่งได้สัดส่วนสูง
  // ลำดับ/เลขรางวัลห้ามสลับ (ประวัติงวดเก่าเก็บเลขรางวัล): 1 ตรง 3 หลัก • 2/3 ตรง 2 หลักท้ายของเลขชุดที่ 2/3 • 4 โต๊ด (เลขรางวัล 1 สลับที่) • 5 หน้า 2 ตัว • 6 ข้างเคียงรางวัล 1 (±1) • 7 เลขท้าย 1 หลัก (each = จ่ายทุกใบที่ถูก ไม่หาร ขั้นต่ำ min)
  const LOTTO = { price: 100, maxTickets: 10, ipMax: 10, revealHour: 21, closeMs: 60000, seed: 30000, minLv: 5, pendMax: 30, claimMs: 0, prize: [
    { name: 'ตรง 3 หลัก', e: '🥇', digits: 3, pct: 0.5, cap: 100000 },
    { name: 'ท้าย 2 หลัก', e: '🥈', digits: 2, pct: 0.05, cap: 10000 },
    { name: 'ท้าย 2 หลัก', e: '🥉', digits: 2, pct: 0.05, cap: 10000 },
    { name: 'โต๊ด 3 ตัว', e: '🎯', tote: true, pct: 0.12, cap: 25000 },
    { name: 'หน้า 2 ตัว', e: '🔢', front: 2, pct: 0.05, cap: 10000 },
    { name: 'ข้างเคียงรางวัล 1', e: '🔼', near: true, pct: 0.25, cap: 50000 },
    { name: 'เลขท้าย 1 หลัก', e: '🍀', last1: true, each: true, pct: 0.005, min: 100, cap: 1000 }] };
  // ใบงาน NPC (ขั้น 3): ทุกวันมีใบงานที่ต้องใช้ของ 2–3 หมวดในใบเดียว จ่าย pay เท่าของมูลค่ามาตรฐาน จำนวนใบ = perPlayer × คนที่เข้าเกมวันนี้ (minN–maxN) คนละไม่เกิน perDay ใบ/วัน
  const ORDERS = { pay: 1.2, perPlayer: 1, minN: 2, maxN: 8, perDay: 2, qty: [3, 6] };
  // โรงหนังกลางแปลง: ฉายวิดีโอเดียวกันให้ทุกคนที่เข้าไปดู (ได้ยินเสียงเฉพาะคนที่ดู) ตั๋วชิ้นละ TICKET เหรียญต่อการฉาย 1 รอบ
  const TICKET = 15;
  const MOVIES = [
    { id: 'bbb',    name: 'Big Buck Bunny',  emoji: '🐰', yt: 'aqz-KE-bpKQ', sec: 596 },
    { id: 'sintel', name: 'Sintel',          emoji: '🐉', yt: 'eRsGyueVLvQ', sec: 888 },
    { id: 'tos',    name: 'Tears of Steel',  emoji: '🤖', yt: 'R6MlUcmOul8', sec: 734 },
    { id: 'ed',     name: "Elephant's Dream", emoji: '🐘', yt: 'TLkA0RELQ1g', sec: 654 },
  ];
  // พลังงาน ⚡ และคูลดาวน์ปลาหายาก (Phase 2): งานหนักกินพลังงาน ฟื้นเองช้าๆ (แม้ออฟไลน์) นั่งพักที่ม้านั่งฟื้นไวกว่า กินอาหารฟื้นเพิ่มนิดหน่อย
  // **พลังงานที่เสียผูกกับรายได้ของงานนั้น**: ทุกงานแลกพลังงาน 1 หน่วย ต่อมูลค่าผลงาน coinsPerEnergy เหรียญ (ราคาฐานของของที่ได้) จึงทำเงินได้ไม่เกิน ~ (60000/regenMs × coinsPerEnergy) เหรียญฐาน/นาที ไม่ว่าทำงานอะไร
  //   ผักหนึ่งรอบ (ขุด+ปลูก+รดน้ำ+เก็บ) รวม = ราคาขาย/coinsPerEnergy (ขั้นต่ำ 4) • ปลา = ราคาปลาที่ได้ • ตัดไม้ = มูลค่าไม้ที่ได้
  // เกินพลังงานที่มี = ติด "หนี้พลังงาน" (ค่าติดลบ ต่ำสุด -max) ต้องพักจนถึง resume: งานแพงๆ จึงพักนานตามมูลค่า ไม่มีช่องโหว่ทำงานแพงตอนเหลือพลังงานนิดเดียว
  // regenMs = กี่ มิลลิวินาทีต่อ 1 หน่วย • rareCdMs = ตกปลาหายาก (ราคา ≥ RARE_SELL) ได้อีกครั้งหลังพักกี่มิลลิวินาที
  const ENERGY = { on: false, max: 100, regenMs: 4000, sitMul: 3, resume: 10, eatMul: 0.4, rareCdMs: 6 * 60 * 1000, coinsPerEnergy: 6, cost: { dig: 1, water: 1, plant: 1 },
    // ความล้างานซ้ำกลุ่มเดียว: ทำงานกลุ่มเดียวต่อเนื่อง (ไร่/ตกปลา/ตัดไม้) ต้นทุนพลังงานของกลุ่มนั้นแพงขึ้นสูงสุด +max (×1.5) สลับกลุ่มจึงทำเงินต่อพลังงานได้ดีกว่า
    // ความล้าของกลุ่ม += ต้นทุนฐานของงาน, เพิ่มต้นทุน = ความล้า/scale (เพดาน max), ลดครึ่งหนึ่งทุก halfLifeMs (นั่งที่ม้านั่งลดเร็วขึ้น sitMul เท่า, นับแม้ออฟไลน์ กันออกเกมเข้าใหม่เพื่อล้างค่า) • ใส่ var: null เพื่อปิด
    var: { scale: 50, max: 0.5, halfLifeMs: 120000, group: { dig: 'farm', water: 'farm', plant: 'farm', harvest: 'farm', fish: 'fish', chop: 'wood' } } };
  const energyCost = (kind, value) => ENERGY.cost[kind] !== undefined ? ENERGY.cost[kind]
    : Math.max(1, Math.round(value / ENERGY.coinsPerEnergy) - (kind === 'harvest' ? ENERGY.cost.dig + ENERGY.cost.plant + ENERGY.cost.water : 0)); // เก็บเกี่ยว = ส่วนที่เหลือของรอบ หลังหักขุด/ปลูก/รดน้ำ
  // ความอิ่มตัวของตลาดต่อ "หมวด" (ต่อผู้เล่น): เดิมแต่ละชนิดอิ่มตัวแยกกัน คนขายเยอะจึงสลับชนิดหนีได้ (ข้อมูลจริง: ขายทีละ ~4 ชิ้น หลายสิบชนิด ได้ราคา ~100% ของราคาฐาน)
  // ตอนนี้ขายของหมวดเดียวกันต่อเนื่อง ต่อให้สลับชนิด ราคาทั้งหมวดก็ลดลงด้วย (การลดต่อชิ้นแบ่งครึ่ง: ครึ่งหนึ่งเข้าตลาดของชนิดนั้น อีกครึ่งเข้าตลาดของหมวด) และฟื้นช้าๆ ตามเวลา (recover ของช่องว่างต่อนาที แม้ออฟไลน์) • ไม่มีเพดาน/ลิมิตรายวัน
  // ความอิ่มตัวของหมวด: ขายหมวดไหนเยอะ หมวดนั้นตกเร็ว (ตามปริมาณ) แต่หมวดอื่นฟื้นเร็วขึ้น spread ต่อชิ้น สูงสุด spreadMax
  // perCoin (B3 ใน ECONOMY-PLAN.md): ราคาต่อชิ้นในชุดลดลงตาม "มูลค่า" ของชิ้นนั้น = ราคาฐาน × perCoin (เดิมลดชิ้นละ MARKET.drop เท่ากันทุกชนิด) ของถูกลดน้อย ของแพงลดมาก ขายของแพงเป็นภูเขาโดนกดเร็วเท่าของถูกที่มูลค่าเท่ากัน
  //   0.00015 = ของราคา 67 ลดชิ้นละ 1% (เท่าเดิม) • แครอท 20 ลด 0.3% • มะม่วง 188 ลด 2.8% • ชุดเลี้ยงฉลอง 330 ลด 5% (ไม่เกิน dropMax) เลือกจาก tools/econsim.js (G2 ผ่าน Gini 0.37 ชาวนายังมีกำไร)
  const CATFAT = { min: 0.3, recover: 0.03, spread: 0.01, spreadMax: 0.25, perCoin: 0.00015, dropMax: 0.1 };
  const CAT_KEYS = ['fish', 'crop', 'animal', 'wood', 'ore', 'dish', 'other'];
  const sellCat = k => /^fish_/.test(k) ? 'fish' : /^crop_/.test(k) ? 'crop' : /^dish_/.test(k) ? 'dish' : ['egg', 'duck_egg', 'milk', 'wool', 'truffle', 'honey', 'alpaca_wool', 'horse_milk', 'chestnut', 'turkey_egg', 'goat_milk'].includes(k) ? 'animal' : (k === 'plank' || Object.hasOwn(WOOD_ITEMS, k)) ? 'wood' : Object.hasOwn(ORES, k) ? 'ore' : 'other';
  // ขายเป็นชุดใหญ่ (ถือของได้ไม่จำกัดจำนวน): คิดราคาทีละชิ้นตามชนิด ราคาต่อชิ้นลดลงเชิงเส้นชิ้นละ 1% ของราคาฐาน (MARKET.drop) จนถึงพื้น 20% แล้วคงที่
  // ตัวอย่างขาย 100 ชิ้นเมื่อราคาตั้งต้น 100%: ชิ้นที่ 1 = 100%, 2 = 99% … 80 = 21%, ชิ้นที่ 81-100 = 20% รวม 5,240 จากราคาฐาน 100/ชิ้น (กด "ขายทั้งหมด" คำนวณทั้งชุดให้เลย)
  // ตลาดจำการขายด้วยการลดเท่ากันทุกชิ้น (server แบ่งเข้าตลาดชนิด/ส่วนตัว/หมวด) ขายรวดหรือทยอยขายติดกันทีละชิ้นจึงได้เงินเท่ากัน ต่างกันเฉพาะ "รอให้ตลาดฟื้น" ที่ได้ราคาดีขึ้น
  const sellDrop = base => CATFAT.perCoin ? Math.min(CATFAT.dropMax, base * CATFAT.perCoin) : MARKET.drop; // ตัวคูณราคาที่ลดต่อชิ้น (ตามมูลค่า)
  function sellQuote(base, m, q, muls) { // ราคารวมเมื่อขาย q ชิ้นต่อเนื่อง และตัวคูณใหม่ • ราคาต่อชิ้นไม่ต่ำกว่า MARKET.min ของราคาฐาน • muls = ตัวคูณความสดต่อชิ้น (ไม่ใส่ = สดทุกชิ้น)
    let total = 0; const drop = sellDrop(base);
    for (let i = 0; i < q; i++) { total += Math.max(1, Math.round(base * (muls ? muls[i] : 1) * Math.max(MARKET.min, m))); m = Math.max(MARKET.min, m - drop); }
    return { total, m };
  }
  // ความสดของสินค้า (ขั้น 1 ใน ECONOMY-PLAN.md): ผัก ผลไม้ ปลา ไข่ นม อาหาร หน่อไม้ ราคาลดตามอายุในกระเป๋า สด < freshMs = 100% • ค้าง < staleMs = 70% • เก่า = 40% (ยังขาย/ทำอาหาร/กินได้)
  // ของคงทน (ไม้ ขนแกะ น้ำผึ้ง ทรัฟเฟิล มะพร้าว) ไม่เสื่อม • ใช้/ขาย/เทรด ของเก่าก่อนเสมอ (เทรดแล้วอายุติดไปด้วย) • มีตู้เย็นวางในบ้าน = อายุนับช้าลงครึ่งหนึ่ง
  // startAt: วันเริ่มระบบ ของที่ได้ก่อนวันนี้นับเป็นของสด ณ วันนั้น (ผู้เล่นมีเวลาขายของที่ตุนไว้ก่อน)
  const FRESH = { startAt: Date.parse('2026-11-01T00:00:00+07:00'), freshMs: 24 * 3600e3, staleMs: 72 * 3600e3, mul: [1, 0.7, 0.4], fridgeMul: 0.5, names: ['สด', 'ค้าง', 'เก่า'], emoji: ['🟢', '🟡', '🔴'] };
  const perishable = k => /^(crop_|fish_|dish_)/.test(k) || ['egg', 'duck_egg', 'milk', 'shoot', 'turkey_egg', 'goat_milk'].includes(k);
  const freshTier = (t, now, fridge) => { if (now < FRESH.startAt) return 0; const age = (now - Math.max(t, FRESH.startAt)) * (fridge ? FRESH.fridgeMul : 1); return age < FRESH.freshMs ? 0 : age < FRESH.staleMs ? 1 : 2; };
  const freshMuls = (lots, q, now, fridge) => { const out = []; for (const [t, n] of lots || []) for (let i = 0; i < n && out.length < q; i++) out.push(FRESH.mul[freshTier(t, now, fridge)]); while (out.length < q) out.push(1); return out; }; // ตัวคูณต่อชิ้น เรียงของเก่าก่อน
  const freshCount = (lots, now, fridge) => { const c = [0, 0, 0]; for (const [t, n] of lots || []) c[freshTier(t, now, fridge)] += n; return c; };
  // สัตว์ฟาร์ม: เป็นของคนซื้อ (owner) • cap = สูงสุดต่อชนิดต่อคน • โผล่ในเล้าเฉพาะตอนเจ้าของออนไลน์ (ออฟ = หายจากเล้า + แช่แข็งไม่หิว/ไม่ผลิต)
  // init ไม่ใช้แล้ว (เคยเป็นฝูงกลาง) • มือใหม่ได้ไก่ตัวแรกใน rec.herd • ตายแล้วจบ ไม่มีชุบจากกองกลาง
  const ANIMALS = {
    // starveMin = กี่นาที (เจ้าของออนไลน์และอยู่ในเมือง) ที่สัตว์หิวจากอิ่มเต็มจนหมด (ปรับขึ้น 5 พ.ย. 2026: ไก่/เป็ด 25→40 ผึ้ง 30→45 ตัวอื่น 35→50 ไม่กระทบรายได้ เพราะป้อนอาหารตามรอบผลิต ไม่ใช่ตามความหิว), หลังหมดแล้วเหลือเวลาอีก ANIMAL_GRACE_MS ก่อนจะตาย
    // WP-21 (13 พ.ย. 2026): รอบผลิตยาวขึ้น (ไก่ 30–50 วิ ตัวอื่น ~4–6 นาที) XP ต่อรอบสูงขึ้นชดเชย เหรียญ/ชม. ลดเหลือ ~85–120% ของชาวนา XP/ชม. เท่าเดิม ค่าเดิม: ไก่ 25–45 วัว 45–75 เป็ด 30–50 แกะ 50–80 หมู 60–90 วิ XP 2/2/1/5/6
    chicken: { name: 'ไก่', emoji: '🐔', product: 'egg',  feedItem: 'feed', price: 120, lv: 1, cap: 4, init: 0, time: [30000, 50000], xp: 3, starveMin: 40 },
    cow:     { name: 'วัว', emoji: '🐄', product: 'milk', feedItem: 'hay',  price: 600, lv: 3, cap: 4, init: 0, time: [230000, 385000], xp: 3, starveMin: 50 },
    duck:    { name: 'เป็ด', emoji: '🦆', product: 'duck_egg', feedItem: 'feed', price: 220, lv: 2, cap: 4, init: 0, time: [230000, 385000], xp: 2, starveMin: 40 },
    sheep:   { name: 'แกะ', emoji: '🐑', product: 'wool',     feedItem: 'hay',  price: 800, lv: 4, cap: 4, init: 0, time: [300000, 500000], xp: 7, starveMin: 50 },
    pig:     { name: 'หมู', emoji: '🐖', product: 'truffle', feedItem: 'slop', price: 1000, lv: 5, cap: 4, init: 0, time: [230000, 385000], xp: 6, starveMin: 50 },
    // เลเวล 11–20 (30 ต.ค. 2026): คอกแถวที่ 3 (PENS ด้านล่าง) ราคาสัตว์สูง ผลผลิตแพงตามเลเวล
    alpaca:  { name: 'อัลปากา', emoji: '🦙', product: 'alpaca_wool', feedItem: 'hay', price: 2400, lv: 12, cap: 4, init: 0, time: [200000, 330000], xp: 20, starveMin: 50 },
    horse:   { name: 'ม้าด่าง', emoji: '🐴', product: 'horse_milk', feedItem: 'hay', price: 3000, lv: 15, cap: 4, init: 0, time: [230000, 380000], xp: 30, starveMin: 50 },
    boar:    { name: 'หมูป่า', emoji: '🐗', product: 'chestnut', feedItem: 'slop', price: 3600, lv: 18, cap: 4, init: 0, time: [230000, 380000], xp: 45, starveMin: 50 },
    // WP-21 (13 พ.ย. 2026): สัตว์กลางเกม จูนแล้วโดย economy-designer (ค่าตั้งต้น: ไก่งวง time 65–95 วิ xp 8 / แพะ 70–100 วิ xp 12 • สัตว์เดิมระดับสูง: อัลปากา 70–100 xp 29 / ม้า 80–110 xp 56 / หมูป่า 90–120 xp 97)
    turkey:  { name: 'ไก่งวง', emoji: '🦃', product: 'turkey_egg', feedItem: 'feed', price: 1500, lv: 7, cap: 4, init: 0, time: [230000, 380000], xp: 5, starveMin: 50 },
    goat:    { name: 'แพะ', emoji: '🐐', product: 'goat_milk', feedItem: 'hay', price: 1900, lv: 9, cap: 4, init: 0, time: [230000, 380000], xp: 10, starveMin: 50 },
    bee:     { name: 'ผึ้ง', emoji: '🐝', product: 'honey', feedItem: 'nectar', price: 360, lv: 2, cap: 4, init: 0, time: [230000, 385000], xp: 2, starveMin: 45 },
  };
  // สัตว์เลี้ยงคู่ใจ (ซื้อที่ร้านสัตว์เลี้ยง): เดินตามเจ้าของ ทุกคนเห็น ไม่ต้องให้อาหาร • ซื้อได้หลายตัว แต่พาไปได้ทีละตัว (เลือกในร้าน)
  const COMPANIONS = {
    dog:  { name: 'ลูกสุนัข', emoji: '🐶', price: 500, kind: 'dog', v: 1, st: { spd: 3, luck: 2 }, say: 'โฮ่ง โฮ่ง! 🐶' },
    cat:  { name: 'ลูกแมว',  emoji: '🐱', price: 450, kind: 'cat', v: 0, st: { luck: 3, xp: 1 }, say: 'เหมียว~ 🐱' },
    bird: { name: 'นกน้อย',  emoji: '🐦', price: 300, kind: 'bird', v: 0, st: { xp: 3 }, say: 'จิ๊บ จิ๊บ 🐦' },
    monkey: { name: 'ลิงน้อย', emoji: '🐒', price: 700, kind: 'monkey', v: 0, st: { xp: 4, spd: 3 }, say: 'อุ๊ก อุ๊ก 🐒' },
    capybara: { name: 'คาปิบาร่า', emoji: '🦫', price: 900, kind: 'capy', v: 0, st: { spd: 4, xp: 3, luck: 2 }, say: 'ฟี้~ 🦫' },
  };
  const PETCARE = { food: 40, hungerTick: 1, sickBelow: 25, sickChance: 0.12, sickDieMs: DAY_MS }; // ป่วยแล้วไม่รักษาเกิน 1 วันในเกม (นับเฉพาะตอนมีคนออนไลน์) สัตว์เลี้ยงจะตาย ต้องซื้อใหม่ // อาหาร 1 ชิ้นเพิ่มความอิ่ม 40 • ความอิ่มลด 1 ทุก 15 วินาทีที่พาออกมา (เต็มอยู่ได้ ~25 นาที) ต่ำกว่า 25 มีโอกาสป่วยทุกรอบ
  // ค่าสถานะสัตว์เลี้ยง (Stat): แต้มรวมของแต่ละตัว ≈ ราคา ÷ 100 (นก 3 • แมว 4 • หมา 5 • ลิง 7 • คาปิบาร่า 9) 1 แต้ม = 2% • ได้ผลเฉพาะตอนพาออกมา ไม่ป่วย และอิ่มพอ (อิ่ม ≥ full ผลเต็ม • ≥ half ผลครึ่งเดียว • ต่ำกว่านั้นไม่มีผล) ปรับสมดุลที่นี่
  //   xp = 📚 ฉลาด: XP ทุกสายอาชีพเพิ่ม • spd = 🏃 ว่องไว: เดินเร็วขึ้น • luck = 🍀 โชค: โอกาสได้ผลผลิตเพิ่ม +1 ชิ้น (เก็บผัก ตกปลา ขุดแร่ ตัดไม้ เก็บผลผลิตสัตว์)
  const PETSTAT = { unit: 0.02, full: 50, half: 25, keys: [['xp', '📚', 'ฉลาด'], ['spd', '🏃', 'ว่องไว'], ['luck', '🍀', 'โชค']] };
  const petMood = (h, sick) => (sick ? 0 : h >= PETSTAT.full ? 1 : h >= PETSTAT.half ? 0.5 : 0);
  // ความผูกพัน (bond) 5 ระดับ: need = bond ที่ต้องมี • scale = ขยายตัววาด (เรือ/ไอโซจำกัดที่ seaMax) • statMul = คูณค่าสถานะ (ระดับ 5: 🏃8→12% 📚6→9% 🍀4→6%) • activeMs = เจ้าของมีกิจกรรมภายในกี่ ms ถึงสุ่มของขวัญ (ไม่มี bond จากการเดินออกและไม่มีเพดานรายวัน) • feed/pat = bond ตอนให้อาหาร/ลูบหัว • dayCap = bond สูงสุดต่อตัวต่อวัน • gift = ของขวัญต่อวันตามระดับ (ของซื้อจากร้าน มูลค่ารวมไม่เกิน ~30 เหรียญ/วัน)
  const PETLV = { need: [0, 150, 450, 1000, 2000], /* 20 พ.ย. 2026 ลดครึ่งหนึ่ง (เดิม 300/900/2000/4000) คนไม่ได้เล่นทั้งวัน อยากให้สัตว์โต */ scale: [1, 1.15, 1.3, 1.45, 1.6], seaMax: 1.2, statMul: [1, 1.1, 1.2, 1.3, 1.5], activeMs: 180000, walk: 0.5, feed: 6, pat: 8, patCdMs: 600000, patRange: 3, gift: { perDay: [0, 0, 1, 2, 3], chance: 0.03, table: [['petfood', 5], ['bait', 3]] } };
  const petLevel = b => { b = Number.isFinite(b) ? b : 0; let lv = 1; for (let i = 1; i < PETLV.need.length; i++) if (b >= PETLV.need[i]) lv = i + 1; return lv; };
  const petBonus = (id, h, sick, lv = 1) => { const C = COMPANIONS[id], m = petMood(h, sick), o = { xp: 0, spd: 0, luck: 0, mood: m }, sm = lv > 1 ? (PETLV.statMul[Math.min(lv, PETLV.statMul.length) - 1] || 1) : 1; if (C && C.st) for (const k of Object.keys(o)) if (C.st[k]) o[k] = C.st[k] * PETSTAT.unit * m * sm; return o; }; // คืนเป็นสัดส่วน (0.06 = 6%)
  const petStatText = id => { const C = COMPANIONS[id]; return C && C.st ? PETSTAT.keys.filter(([k]) => C.st[k]).map(([k, ic]) => ic + '+' + Math.round(C.st[k] * PETSTAT.unit * 100) + '%').join(' ') : ''; };
  const ANIMAL_XP = { from: 5, perLv: 0.17, feed: 2, cap: 20 }; // XP เลี้ยงสัตว์ ×(1 + perLv × (min(เลเวล, cap) − from)) เมื่อเลเวลเกิน from • WP-21: cap PERK_LV→20 (เดิมตันที่ Lv10 ทำให้ XP/ชม. ขั้นบันได) perLv 0.22→0.17 feed 3→2 (XP ให้อาหารต่อครั้ง)
  const animalXp = (xp, lv) => Math.round(xp * (1 + ANIMAL_XP.perLv * Math.max(0, Math.min(lv, ANIMAL_XP.cap) - ANIMAL_XP.from)));
  const ANIMAL_BONUS = 0.25; // โอกาสได้ผลผลิต ×2 เมื่อเก็บจากสัตว์ที่ตัวเองเลี้ยง (เดิม 0.5 ลดเมื่อ 25 ต.ค. 2026: เลี้ยงสัตว์ได้มากกว่าอาชีพอื่นใน tools/econsim.js)
  const ANIMAL_GRACE_MS = 8 * 60 * 1000;   // สัตว์ที่หิวจนหมดแล้ว ถ้าไม่มีใครให้อาหารภายใน 8 นาทีจะตาย (เดิม 4 นาที • 5 พ.ย. 2026)
  const PLAYER_HUNGER = { tickMs: 15000, start: 80, sitMs: 5000, sitGain: 1, workMul: 1.8, idleMul: 0.5, workMs: 20000 }; // ทำกิจกรรม (ตัดไม้/ตกปลา/ปลูก/ให้อาหารสัตว์ ฯลฯ ภายใน workMs) หิวเร็ว ×workMul • เดินเฉยๆ/ไม่ทำอะไร หิวช้า ×idleMul • // ผู้เล่นหิวลง 1 แต้มทุก 15 วินาที (เต็ม 100 อยู่ได้ ~25 นาที) ออฟไลน์ไม่ลด
  // บัวรดน้ำ 3 ระดับ: cap = ตักน้ำได้ครั้งละกี่ครั้งรด (หมดต้องกลับไปตักที่สระ), wet = ดินเปียกนานแค่ไหนหลังรด (ms), ต้องมีเลเวลชาวนาตามกำหนดถึงซื้อได้
  const CANS = { // WP-23: 10 ระดับ • คีย์ can_2/can_3 ความหมายเดิม (จุ/เปียก/ราคาไม่ต่ำกว่าเดิม) • ระดับ 4–10 เปียกคงที่ 180 วิ เพิ่มแค่ความจุ
    1: { name: 'บัวรดน้ำสังกะสี', emoji: '🫗', cap: 10, wet: 90000 },
    2: { name: 'บัวรดน้ำทองแดง', emoji: '🚿', price: 180, lv: 3, cap: 20, wet: 120000 },
    3: { name: 'บัวรดน้ำทองคำ', emoji: '🚰', price: 600, lv: 6, cap: 50, wet: 180000 }, // lv 6 เท่าเดิม (ถ้าปลดที่ Lv5 ดินเปียก 180 วิ ทำให้ชาวนา Lv5 รดน้ำน้อยลง รายได้ +30% XP +16% หลุดเป้า WP-20)
    4: { name: 'บัวรดน้ำหยก', emoji: '🔔', price: 900, lv: 7, cap: 70, wet: 180000 },
    5: { name: 'บัวรดน้ำคริสตัล', emoji: '🔕', price: 1300, lv: 9, cap: 90, wet: 180000 },
    6: { name: 'บัวรดน้ำไพลิน', emoji: '🔖', price: 1800, lv: 11, cap: 110, wet: 180000 },
    7: { name: 'บัวรดน้ำทับทิม', emoji: '🔘', price: 2300, lv: 13, cap: 130, wet: 180000 },
    8: { name: 'บัวรดน้ำมรกต', emoji: '🔙', price: 2800, lv: 15, cap: 150, wet: 180000 },
    9: { name: 'บัวรดน้ำเพชร', emoji: '🔚', price: 3300, lv: 17, cap: 175, wet: 180000 },
    10: { name: 'บัวรดน้ำสายรุ้ง', emoji: '🔛', price: 3800, lv: 19, cap: 200, wet: 180000 },
  };
  const canTier = inv => { for (let t = GEAR_MAX; t >= 2; t--) if (inv && inv['can_' + t]) return t; return 1; };
  // === WP-30 S1: วัสดุอุปกรณ์ระดับ 8–10 (GEAR_BARS) ===
  // share = สัดส่วนราคาที่ใช้เป็นวัสดุสูงสุด (H1: Math.floor กันปัด), tier 8/9/10 ใช้หยก/มรกต/มูน/ไพลิน/มิทริล/โอปอล
  const GEAR_BARS = { share: 0.25, 8: [['jade', 0.6], ['emerald', 0.4]], 9: [['moonstone', 0.6], ['sapphire', 0.4]], 10: [['mythril', 0.6], ['opal', 0.4]] };
  function gearBars(item) { // คืน [[oreId, qty], ...] หรือ null ถ้าไม่ต้องใช้วัสดุ
    const m = /^(pick|axe|rod|hoe|pail|pan|can)_(\d+)$/.exec(item); if (!m) return null;
    const [, tool, ts] = m, tier = +ts;
    if (tier < 8 || tier > 10) return null;
    const mix = GEAR_BARS[tier]; if (!mix) return null;
    const price = tool === 'can' ? (CANS[tier] && CANS[tier].price) : (TOOL_PRICE[tool] && TOOL_PRICE[tool][tier]);
    if (!price) return null;
    return mix.map(([oreId, frac]) => [oreId, Math.max(1, Math.floor(price * GEAR_BARS.share * frac / BARS[oreId].shop))]);
  }
  function gearCost(item, inv) { // คืน { coin, use: {bar_*:n}, fill: {bar_*:n} } — coin = เหรียญที่ต้องจ่ายหลังหักวัสดุในกระเป๋า
    const m = /^(pick|axe|rod|hoe|pail|pan|can)_(\d+)$/.exec(item); if (!m) return { coin: 0, use: {}, fill: {} };
    const [, tool, ts] = m, tier = +ts;
    const price = tool === 'can' ? ((CANS[tier] && CANS[tier].price) || 0) : ((TOOL_PRICE[tool] && TOOL_PRICE[tool][tier]) || 0);
    const need = gearBars(item);
    if (!need || !need.length) return { coin: price, use: {}, fill: {} };
    const use = {}, fill = {}; let discount = 0;
    for (const [oreId, qty] of need) {
      const barKey = 'bar_' + oreId, have = Math.min((inv && inv[barKey]) || 0, qty);
      if (have > 0) use[barKey] = have;
      if (qty - have > 0) fill[barKey] = qty - have;
      discount += have * BARS[oreId].shop;
    }
    return { coin: Math.max(0, price - discount), use, fill };
  }
  // มินิเกมเกจตอนปลากินเบ็ด: ตัวชี้วิ่ง 0→1→0 ไป-กลับ (per = เวลาวิ่งทางเดียว ms) กดตอนอยู่ในโซนกลาง |ตำแหน่ง-0.5| <= half ถึงจะได้ปลา
  const FISH_GAUGE = { per: 1000, perRod: 70, half: 0.10, halfRod: 0.018, window: 4200, lag: 60, // 5 พ.ย. 2026: โซนกว้างขึ้น (เดิม 0.07/0.015: คัน 1 โซนแค่ 140 ms โดนจริง ~50%) เพราะมีชักเย่อเป็นด่านที่สองแล้ว
    // สุ่มใหม่ทุกครั้งที่ปลากินเบ็ด: จุดกึ่งกลางโซน cMin–cMax, ความเร็วตัวชี้ ×perVar, ความกว้างโซน ×halfVar, จุดเริ่มของตัวชี้ (จับทางไม่ได้)
    // กดโดนกลางโซนจริงๆ (ในระยะ perfect × ครึ่งโซน) = ได้ปลาตามอัตราปกติเต็มที่ ถ้าโดนแค่ขอบโซนปลาแพงจะเจอยากลง (edgeMul ตามกลุ่มราคาปลา 0–3)
    cMin: 0.2, cMax: 0.8, perVar: [0.75, 1.2], halfVar: [0.85, 1.1], perfect: 0.45, edgeMul: [1, 0.85, 0.6, 0.25] };
  // ชักเย่อกับปลา (5 พ.ย. 2026): กดเกจโดน = ตั้งเบ็ดติด แล้วต่อสู้ต่อ • กดค้าง (Space/ปุ่ม A/แตะค้าง) = กรอสาย เสายตึง (ten) ขึ้น ปล่อย = สายหย่อนลง • กรอจนปลาเข้าฝั่ง (dist → 0) ชนะ • ตึงถึง 100 ค้าง snapMs = สายขาด • ปลาว่ายหนีสุด (dist → 100) = ปลาหลุด
  // ปลาจะ "กระชาก" (surge) เป็นช่วงๆ มีสัญญาณเตือนก่อน (warn) ช่วงกระชากสายตึงพุ่งเองและปลาว่ายหนี ต้องปล่อยหย่อนก่อนถึง • กระชากครบแล้วปลาอ่อนแรง (tired) กรอเร็วขึ้น • ปลายิ่งแพง (class 0–3) ยิ่งกระชากบ่อยและแรง • คันเบ็ด/เลเวลช่วยลดแรงกระชากและกรอเร็วขึ้น
  // ใช้ฟังก์ชันล้วนชุดเดียวกันทั้งเซิร์ฟเวอร์ (ตัดสินผล) และเว็บ (ทำนายล่วงหน้าให้ภาพลื่น) • dt เดินทีละ ≤ 25 ms ให้ผลตรงกัน
  const FIGHT = {
    start: { dist: 55, ten: 20 }, perfect: { dist: 38, ten: 28 },        // จุดเริ่ม (ตั้งเบ็ดเป๊ะ = ปลาเข้าใกล้กว่าและสายตึงพร้อมแล้ว)
    rise: 38, fall: 55, snapAt: 100, snapMs: 300, timeoutMs: 24000,        // ตึงขึ้น/วินาทีตอนกรอ • หย่อนลง/วินาทีตอนปล่อย • สายขาดเมื่อ ≥ snapAt ค้าง snapMs • เกินเวลา = ปลาหลุด
    speed: [40, 30, 24, 20], drift: 4, sweet: [40, 75], sweetMul: 1.3, tiredMul: 1.6, // กรอ dist/วินาที ตามกลุ่มปลา 0–3 • ปล่อยแล้วปลาว่ายหนี dist/วินาที • ช่วงตึงพอดี กรอเร็วขึ้น
    surges: [[0, 0], [1, 1], [1, 2], [2, 3]], str: [0, 62, 96, 90], run: [0, 16, 24, 26], // จำนวนครั้งกระชาก [ต่ำสุด, สูงสุด] • แรงกระชาก (ตึง/วินาที) • ปลาว่ายหนี (dist/วินาที) ระหว่างกระชาก
    xpMul: [1, 1, 1.15, 1.35], // XP ตามกลุ่มปลา: ปลาใหญ่ต้องสู้นานกว่า ได้ XP คูณเพิ่ม (เหรียญไม่เปลี่ยน) ชดเชยเวลาชักเย่อให้ XP/ชม. ชาวประมงอยู่ในเป้า (ดู tools/levelsim.js)
    rodScale: 2 / 3, // คันเบ็ด 10 ระดับ: ประสิทธิภาพ = 1+(ระดับ−1)×rodScale เท่ากับสเกลเดิม 7 ระดับ (คัน 10 = คันเดิม 7)
    cleanBelow: 88, cleanXp: 1.15, // ชักเย่อสะอาด (สายไม่เคยตึงถึง cleanBelow) ได้ XP เพิ่ม 15%
    warnMs: 600, surgeMs: [800, 1200], gapMs: [900, 1500], firstMs: 1100, // เตือนก่อนกระชาก • ความยาวกระชาก • ช่วงพักระหว่างกระชาก • กระชากครั้งแรกหลังเริ่ม
  };
  function fightNew(cls, rod, perk, perfect, rnd, down) { // cls = fishClass 0–3 • คืนสถานะการต่อสู้ (sched = ตารางกระชากทั้งหมด ส่งให้เว็บทำนาย)
    const F = FIGHT, c = Math.max(0, Math.min(3, cls | 0)), n = F.surges[c][0] + Math.floor(rnd() * (F.surges[c][1] - F.surges[c][0] + 1)), sched = [];
    let at = F.firstMs; for (let i = 0; i < n; i++) { const dur = F.surgeMs[0] + rnd() * (F.surgeMs[1] - F.surgeMs[0]); sched.push([Math.round(at), Math.round(dur)]); at += dur + F.gapMs[0] + rnd() * (F.gapMs[1] - F.gapMs[0]); }
    const st = perfect ? F.perfect : F.start, re = 1 + (Math.max(1, rod | 0) - 1) * F.rodScale, dn = Math.max(0, down | 0); // re = ระดับคันเทียบสเกลเดิม 7 ระดับ (คัน 10 = คันเดิมระดับ 7) • dn = คันต่ำกว่าระดับปลากี่ระดับ (ROD_TUNE.slowStr)
    return { cls: c, dist: st.dist, ten: st.ten, t: 0, snapT: 0, peak: st.ten, sched, str: F.str[c] * Math.max(0.5, 1 - 0.04 * (re - 1)) * (1 + ROD_TUNE.slowStr * dn), run: F.run[c], spd: F.speed[c] * (1 + 0.05 * (re - 1) + 0.01 * (perk - 1)), rise: F.rise * Math.max(0.6, 1 - 0.03 * (re - 1)), end: '' };
  }
  function fightPhase(f) { // 'calm' | 'warn' | 'surge' | 'tired'
    for (const [at, dur] of f.sched) { if (f.t >= at && f.t < at + dur) return 'surge'; if (f.t >= at - FIGHT.warnMs && f.t < at) return 'warn'; }
    const last = f.sched.length ? f.sched[f.sched.length - 1] : null; return !last || f.t >= last[0] + last[1] ? 'tired' : 'calm'; // ไม่มีกระชากเลย (ปลาเล็ก) นับเป็นอ่อนแรงตั้งแต่ต้น = กรอเร็ว
  }
  function fightStep(f, ms, reeling) { // เดินเวลา ms มิลลิวินาที (แบ่งก้าว ≤ 25 ms) reeling = กำลังกรอ (กดค้าง) • ตั้ง f.end เป็น 'win' | 'snap' | 'lost' เมื่อจบ
    const F = FIGHT; let left = ms;
    while (left > 0 && !f.end) {
      const d = Math.min(25, left), dt = d / 1000; left -= d; f.t += d; const ph = fightPhase(f);
      const sweet = f.ten >= F.sweet[0] && f.ten <= F.sweet[1];
      if (reeling) { f.dist -= f.spd * (ph === 'tired' ? F.tiredMul : 1) * (sweet ? F.sweetMul : 1) * dt; f.ten += f.rise * (ph === 'tired' ? 0.8 : 1) * dt; }
      else { f.dist += F.drift * dt; f.ten -= F.fall * dt; }
      if (ph === 'surge') { f.ten += f.str * dt; f.dist += f.run * dt; }
      f.ten = Math.max(0, Math.min(105, f.ten)); if (f.ten > f.peak) f.peak = f.ten;
      if (f.ten >= F.snapAt) f.snapT += d; else f.snapT = Math.max(0, f.snapT - d * 2);
      if (f.dist <= 0) { f.dist = 0; f.end = 'win'; } else if (f.snapT >= F.snapMs) f.end = 'snap'; else if (f.dist >= 100 || f.t >= F.timeoutMs) { f.dist = Math.min(100, f.dist); f.end = 'lost'; }
    }
    return f;
  }
  const gaugePos = (f, t) => { const ph = ((t - f.gt0) / f.per) % 2; return ph < 1 ? ph : 2 - ph; };
  // lag: ชดเชยเวลาส่งข้อมูล (เช็คทั้งตอนกดจริงและย้อนหลังเล็กน้อย) ให้คนเน็ตช้าไม่เสียเปรียบ
  const gaugeDist = (f, t) => { const c = f.c === undefined ? 0.5 : f.c; return Math.min(Math.abs(gaugePos(f, t) - c), Math.abs(gaugePos(f, t - FISH_GAUGE.lag) - c)); };
  const gaugeHit = (f, t) => gaugeDist(f, t) <= f.half;
  // "เป๊ะ" = ตำแหน่งตัวชี้ (ชดเชยหน่วง lag แบบเดียวกันทุกครั้ง ไม่ขยายโซนข้างเดียว) อยู่ในแกนกลางโซน
  const gaugeCore = (f, t) => Math.abs(gaugePos(f, t - FISH_GAUGE.lag / 2) - (f.c === undefined ? 0.5 : f.c)) <= f.half * FISH_GAUGE.perfect; // ชดเชยหน่วงครึ่งเดียว: คนเน็ตเร็ว/ช้าผิดพลาดไม่เกินครึ่งหนึ่งของแกนกลาง
  const ROD_NAMES = ['', 'คันเบ็ดไม้ไผ่', 'คันเบ็ดหวาย', 'คันเบ็ดไฟเบอร์', 'คันเบ็ดกราไฟต์', 'คันเบ็ดคาร์บอน', 'คันเบ็ดไทเทเนียม', 'คันเบ็ดทองคำ', 'คันเบ็ดมรกต', 'คันเบ็ดเพชร', 'คันเบ็ดมังกร'];
  const ROD_MAX = 10;
  const ROD_EMOJI = { 1: '🎣', 2: '🥢', 3: '🦯', 4: '🪈', 5: '🎺', 6: '🎸', 7: '🪕', 8: '🎷', 9: '🥁', 10: '🪘' }; // คีย์ไอคอนพิกเซลคันเบ็ดแต่ละระดับ (วาดใน pixelui.js rod()) • ระดับ 1 คง 🎣 • 2–10 คีย์ใหม่
  const RODS = {}; for (let t = 1; t <= ROD_MAX; t++) RODS[t] = t === 1 ? { name: ROD_NAMES[1] } : { name: ROD_NAMES[t], price: TOOL_PRICE.rod[t], lv: 2 * t - 1 }; // คัน 1 แจกฟรี (ไม่มีราคา) • lv = เลเวลชาวประมงที่ซื้อได้ 3,5,…,19 • ราคาอยู่ TOOL_PRICE.rod
  const rodTier = inv => { for (let t = ROD_MAX; t >= 2; t--) if (inv && inv['rod_' + t]) return t; return 1; }; // ระดับคันเบ็ดสูงสุดที่มี
  const fishTier = f => Math.ceil((f && f.lv || 1) / 2); // ระดับปลา = ⌈เลเวล÷2⌉ (ปลา Lv11+ ฟิลด์ rod = ค่านี้ ติดด่านแข็ง)
  // คันต่ำกว่าระดับปลา (เฉพาะปลา Lv1–10 ที่ไม่ติดด่าน rod): win = โอกาสชนะ ×win^down • wear = ตัวคูณสึกคัน (ต่ำกว่า +slow.wear/ระดับ สูงกว่า 1/(1+over.wear×ระดับ)) • slowStr = แรงปลาเพิ่ม/ระดับที่ขาด (ให้ fightNew ใช้ ตั๋ว S2/E1 จูน)
  const ROD_TUNE = { slow: { win: 0.85, wear: 0.5 }, over: { wear: 0.25 }, slowStr: 0.1 };
  const rodHit = (rod, f) => { const d = (rod | 0) - fishTier(f), down = Math.max(0, -d), over = Math.max(0, d); return { down, over, win: Math.pow(ROD_TUNE.slow.win, down), wear: d < 0 ? 1 + ROD_TUNE.slow.wear * down : 1 / (1 + ROD_TUNE.over.wear * over) }; };
  const ROD_WAIT = [0, 1, 0.88, 0.78, 0.69, 0.61, 0.54, 0.48, 0.43, 0.39, 0.35];   // ตัวคูณเวลารอปลากินเบ็ด (ตาราง WP-11 ลดลงเรื่อยๆ ต่อระดับ)
  const ROD_RARE = [0, 0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.55, 1.7];    // โบนัสความถี่ปลาราคา ≥ 100 ตามคันเบ็ด (เดิม 0.35×(ระดับ−1))
  // คันเบ็ดปลดความหายากเป็นขั้น (fishClass: 0 = ราคา < 20, 1 = < 60, 2 = < 120, 3 = 120+): ไม้ไผ่ตกได้ถึงกลุ่ม 1 • ไฟเบอร์ถึงกลุ่ม 2 • คาร์บอนขึ้นไปได้ทุกกลุ่ม
  // ปลาราคา ≥ 100 เจอบ่อยขึ้นตามเลเวล (+12%/เลเวล) และคันเบ็ด (+35%/ระดับ) • ปลากลุ่ม 3 ต้องกด "เป๊ะ" (FISH_GAUGE.edgeMul[3] = 0) • ตกปลา ≥ 100 ได้แล้วพักรอบ RARE_CD_MS
  const ROD_MAXCLASS = [0, 1, 2, 2, 3, 3, 3, 3, 3, 3, 3], RARE_CD_MS = 6 * 60 * 1000;
  // พักรอบปลาหายากตามเลเวลชาวประมง: ตัวคูณเริ่ม 1 ที่ Lv from ไล่เชิงเส้นถึง endMul ที่ Lv to (endMul 1 = ไม่ลด เท่า RARE_CD_MS ทุกเลเวล)
  const RARE_CD = { from: 10, to: 20, endMul: 0.5 };
  function rareCdMs(fl, cfg) { const c = cfg || RARE_CD, f = Number(fl), a = Number(c.from), b = Number(c.to), e = Number(c.endMul); if (!Number.isFinite(f) || !Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(e)) return RARE_CD_MS; const t = b > a ? Math.min(1, Math.max(0, (f - a) / (b - a))) : (f >= b ? 1 : 0); return Math.max(0, Math.round(RARE_CD_MS * (1 + (Math.max(0, e) - 1) * t))); }
  const RARE_SELL = 100; // ปลาราคา ≥ นี้ = ปลาหายาก ติดพักรอบ rareCdMs(เลเวล) (กลับเป็น 100 เท่าเกณฑ์เดิม 7 พ.ย. 2026 รอบ 2) • ปลาแพงยังตกยาก แต่ระยะพักสั้นลงตามเลเวลชาวประมง (6 นาที → 3 นาทีที่ Lv20) ให้ปลาหายาก/ชม. โต ~8 → ~19 ตัว
  const FISHPOOL = { keep: 2, decay: 0.75 }; // สระปลาเลื่อนตามเลเวล: ปลาเลเวลต่ำกว่าปลาใหม่สุดที่ตกได้เกิน keep ระดับ น้ำหนัก ×decay^(ส่วนที่เกิน)
  const fishNewestLv = (sea, fl, rod) => FISH.reduce((m, g) => (!!g.sea === !!sea && g.id !== 'boot' && g.lv <= fl && fishClass(g) <= ROD_MAXCLASS[rod] && rod >= (g.rod || 0) && g.lv > m ? g.lv : m), 0); // เลเวลปลาใหม่สุดที่ตกได้ (ชุดน้ำจืด/ทะเลเดียวกัน)
  const fishPoolMul = (f, fl, rod) => f.id === 'boot' ? 1 : Math.pow(FISHPOOL.decay, Math.max(0, fishNewestLv(f.sea, fl, rod) - f.lv - FISHPOOL.keep)); // ตัวลดน้ำหนักปลาเก่า (pure)
  const fishWeight = (f, fl, rod, bait) => fishClass(f) > ROD_MAXCLASS[rod] ? 0 : fishPoolMul(f, fl, rod) * (rod < (f.rod || 0) ? 0 : f.w * (f.sell >= 100 ? 1 + 0.12 * (perkLv(fl) - 1) + ROD_RARE[rod] : 1)) / (f.id === 'boot' ? 1 + rod : 1) * baitWeight(f, bait);

  // เสื้อผ้า: ซื้อแล้วสวมได้ (ราคา 0 = มีให้ฟรีตั้งแต่ต้น) สีของเสื้อ/กางเกง/หมวกเลือกเองได้ฟรีในแท็บ "ตัวละคร"
  const WEAR = {
    shirt: [
      { id: 'tee', name: 'เสื้อยืด', price: 0 }, { id: 'stripe', name: 'เสื้อลายทาง', price: 60 }, { id: 'dots', name: 'เสื้อลายจุด', price: 80 },
      { id: 'vest', name: 'เสื้อกั๊ก', price: 120 }, { id: 'hoodie', name: 'เสื้อฮู้ด', price: 180 }, { id: 'farmer', name: 'ชุดเอี๊ยมชาวนา', price: 250 },
      { id: 'royal', name: 'เสื้อราชาสีทอง', price: 700 },
      { id: 'sailor', name: 'เสื้อกะลาสี', price: 110 }, { id: 'jersey', name: 'เสื้อกีฬาเบอร์ 7', price: 120 }, { id: 'sweater', name: 'เสื้อไหมพรมถัก', price: 140 },
      { id: 'chef', name: 'ชุดเชฟ', price: 160 }, { id: 'jacket', name: 'แจ็กเก็ตยีนส์', price: 200 }, { id: 'kimono', name: 'กิโมโน', price: 260 },
    ],
    pants: [
      { id: 'jeans', name: 'กางเกงขายาว', price: 0 }, { id: 'shorts', name: 'กางเกงขาสั้น', price: 50 }, { id: 'cargo', name: 'กางเกงคาร์โก้', price: 90 },
      { id: 'skirt', name: 'กระโปรง', price: 90 }, { id: 'overall', name: 'กางเกงเอี๊ยม', price: 140 }, { id: 'royal', name: 'กางเกงสีทอง', price: 600 },
      { id: 'jogger', name: 'กางเกงวอร์ม', price: 80 }, { id: 'plaid', name: 'กระโปรงลายสก็อต', price: 110 }, { id: 'hakama', name: 'กางเกงฮากามะ', price: 150 },
    ],
    hat: [
      { id: 'straw', name: 'หมวกฟาง', price: 0 }, { id: 'none', name: 'ไม่สวมหมวก', price: 0 }, { id: 'cap', name: 'หมวกแก๊ป', price: 70 },
      { id: 'beanie', name: 'หมวกไหมพรม', price: 90 }, { id: 'party', name: 'หมวกปาร์ตี้', price: 100 }, { id: 'flower', name: 'มงกุฎดอกไม้', price: 120 },
      { id: 'cowboy', name: 'หมวกคาวบอย', price: 150 }, { id: 'crown', name: 'มงกุฎทองคำ', price: 900 },
      { id: 'headband', name: 'ที่คาดผม', price: 60 }, { id: 'chef', name: 'หมวกเชฟ', price: 100 }, { id: 'bunny', name: 'หูกระต่าย', price: 130 },
      { id: 'miner', name: 'หมวกนิรภัยมีไฟ', price: 180 }, { id: 'pirate', name: 'หมวกโจรสลัด', price: 220 }, { id: 'wizard', name: 'หมวกพ่อมด', price: 260 },
    ],
  };
  // อุปกรณ์เสริม (หมวดที่ 4): สีของชิ้นนี้ใช้สีเดียวกับ "สีหมวก" ในตู้เสื้อผ้า
  WEAR.acc = [
    { id: 'none', name: 'ไม่ใส่', price: 0 }, { id: 'glasses', name: 'แว่นตากลม', price: 60 }, { id: 'shades', name: 'แว่นกันแดด', price: 90 },
    { id: 'bowtie', name: 'โบว์ผูกคอ', price: 70 }, { id: 'scarf', name: 'ผ้าพันคอ', price: 80 }, { id: 'lei', name: 'สร้อยดอกไม้', price: 90 },
    { id: 'backpack', name: 'เป้สะพายหลัง', price: 120 }, { id: 'headphones', name: 'หูฟังครอบหู', price: 150 }, { id: 'cape', name: 'ผ้าคลุมฮีโร่', price: 250 }, { id: 'wings', name: 'ปีกนางฟ้า', price: 400 },
  ];
  const WEAR_CATS = { shirt: { name: 'เสื้อ', emoji: '👕' }, pants: { name: 'กางเกง', emoji: '👖' }, hat: { name: 'หมวก', emoji: '🎩' }, acc: { name: 'อุปกรณ์เสริม', emoji: '🕶️' } };
  const WEAR_DEFAULT = { shirt: 'tee', pants: 'jeans', hat: 'straw', acc: 'none' };
  const wearKey = (cat, id) => 'wear_' + cat + '_' + id;
  const PANTS_COLOR = '#5b4a8a';
  // อาหาร: กินแล้วหายหิว (ค่า = แต้มความอิ่มที่ได้ เต็ม 100) ของที่ผลิตเองกินได้ แต่อิ่มน้อยกว่าอาหารจากร้าน
  const MEALS = [
    { id: 'bread',    name: 'ขนมปัง',            emoji: '🍞', price: 6 },
    { id: 'sandwich', name: 'แซนด์วิช',          emoji: '🥪', price: 10 },
    { id: 'soup',     name: 'ซุปร้อน',           emoji: '🍲', price: 13 },
    { id: 'rice',     name: 'ข้าวผัดไข่',         emoji: '🍛', price: 16 },
  ];
  // ห้องครัวที่ร้านอาหาร: ทำอาหารจากวัตถุดิบข้ามสาย (ปลา + ผัก + ไข่/นม) ได้ราคาขายสูงกว่าขายของดิบแยกหลายเท่า
  // in: c = หมวด (fish = ปลาชนิดใดก็ได้ [ใช้ชนิดที่ถูกสุดก่อน], crop = ผัก, egg = ไข่ไก่/ไข่เป็ด) หรือ k = ไอเทมระบุชนิด
  const CRAFT_BATCH_MAX = 20; // ประดิษฐ์ที่ร้านช่างไม้ทีละหลายชิ้น: สูงสุดกี่ชิ้นต่อครั้ง
  const COOK_BATCH_MAX = 10; // ทำอาหารทีละหลายจาน: สูงสุดกี่จานต่อครั้ง (เตาพักรวม = เวลาทำ × จำนวนจาน)
  const COOK_FEE = 0.3; // ค่าเช่าเตา = สัดส่วนของราคาขายอาหาร จ่ายเป็นเหรียญทุกครั้งที่ทำ (0.2 → 0.3 เมื่อ 25 ต.ค. 2026: เชฟได้มากกว่าอาชีพอื่นใน tools/econsim.js)
  // ตัวห่ออุปกรณ์ WP-23 (ใช้ทั้งเซิร์ฟเวอร์และหน้าเว็บ) • ok=false (ไม่มี/ความทน 0) = เกมเดิม
  const hoeHit = (inv, crop) => gearHit('hoe', hoeTier(inv), cropTier(crop));
  const hoeBonus = (inv, crop) => hoeHit(inv, crop).bonus; // โอกาสได้พืช +1 ตอนเก็บเกี่ยว
  const pailHit = (inv, A) => gearHit('pail', pailTier(inv), animalTier(A));
  const pailChance = (inv, A) => Math.min(GEAR_TUNE.pail.max, ANIMAL_BONUS + pailHit(inv, A).bonus); // โอกาสผลผลิต ×2 (เฉพาะสัตว์ที่ตัวเองเลี้ยง)
  const panHit = (r, tier) => gearHit('pan', tier, cookTier(r));
  const panFee = (r, tier, ok) => ok === false ? COOK_FEE : Math.max(GEAR_TUNE.pan.minFee, COOK_FEE - panHit(r, tier).bonus); // สัดส่วนค่าเตา
  const COOK_CATS = { fish: { name: 'ปลา/สัตว์น้ำ', emoji: '🐟' }, crop: { name: 'ผัก/ผลไม้', emoji: '🥕' }, egg: { name: 'ไข่', emoji: '🥚' } };
  // เชฟ (อาชีพที่ 5): แต่ละสูตรปลดล็อกตามเลเวลเชฟ (lv) ได้ XP เชฟ (xp) และใช้เวลาทำ (time มิลลิวินาที = เตาต้องพักก่อนทำจานถัดไป)
  // XP สูตร = XP เดิม × (2.3 − 0.08×เลเวลสูตร) (ปรับ 25 ต.ค. 2026) ให้ XP/ชม. ของเชฟรวมเวลาหาวัตถุดิบใกล้ชาวนา ตรวจด้วย node tools/levelsim.js
  const COOK = [
    // เมนูง่ายทำกินเอง (2 พ.ย. 2026): ใช้ของที่ผลิตเองล้วน อิ่มกว่ากินดิบ • 22 พ.ย. 2026: ราคาขาย = เสมอตัวหลังค่าเตา (sell×0.7 ≥ มูลค่าวัตถุดิบดิบที่ถูกสุด) ไม่ขาดทุนเทียบขายของดิบ (docs/reports/economy-reprice.md)
    { id: 'dish_vegbowl',   name: 'ผัดผักรวม',   emoji: '🥬', sell: 58, food: 35, lv: 1, xp: 14, time: 2000, in: [{ c: 'crop', n: 2 }] },
    { id: 'dish_boiledegg', name: 'ไข่ต้ม',      emoji: '🥚', sell: 29, food: 25, lv: 1, xp: 4, time: 4000, in: [{ c: 'egg', n: 1 }] },
    { id: 'dish_saltfish',  name: 'ปลาเผาเกลือ', emoji: '🐟', sell: 20, food: 30, lv: 1, xp: 11, time: 2000, in: [{ c: 'fish', n: 1 }] },
    { id: 'dish_grill',   name: 'ปลาย่างผักสด',     emoji: '🍱', sell: 56,  food: 45,  lv: 1, xp: 16, time: 3000,  in: [{ c: 'fish', n: 1 }, { c: 'crop', n: 1 }] },
    { id: 'dish_omelet',  name: 'ไข่เจียวผักรวม',    emoji: '🍳', sell: 86,  food: 55,  lv: 3, xp: 18, time: 4000,  in: [{ c: 'egg', n: 2 }, { c: 'crop', n: 1 }] },
    { id: 'dish_seafood', name: 'ซีฟู้ดไข่นุ่ม',     emoji: '🍤', sell: 135, food: 70,  lv: 5, xp: 50, time: 6000,  in: [{ c: 'fish', n: 2 }, { c: 'egg', n: 1 }, { c: 'crop', n: 1 }] },
    { id: 'dish_feast',   name: 'ชุดเลี้ยงฉลอง',     emoji: '🍽️', sell: 290, food: 100, lv: 7, xp: 91, time: 9000,  in: [{ c: 'fish', n: 2 }, { c: 'crop', n: 2 }, { c: 'egg', n: 2 }, { k: 'milk', n: 1 }] },
    // เมนูปลา: ปลาทุกชนิดในกระเป๋า (ยกเว้นรองเท้าเก่า) ใช้ทำได้
    { id: 'dish_fishsoup', name: 'ต้มยำปลา',         emoji: '🍲', sell: 49,  food: 50,  lv: 2, xp: 21, time: 3500,  in: [{ c: 'fish', n: 1 }, { c: 'crop', n: 1 }] },
    { id: 'dish_sashimi',  name: 'ซาชิมิปลา',         emoji: '🍣', sell: 112, food: 55,  lv: 4, xp: 26, time: 4000,  in: [{ c: 'fish', n: 2 }] },
    { id: 'dish_fishburger', name: 'เบอร์เกอร์ปลา',   emoji: '🍔', sell: 119, food: 80,  lv: 6, xp: 35, time: 5000,  in: [{ c: 'fish', n: 1 }, { k: 'meal_bread', n: 1 }, { c: 'crop', n: 1 }] },
    { id: 'dish_fishpie',  name: 'พายปลาไข่',         emoji: '🥧', sell: 235, food: 90,  lv: 8, xp: 79, time: 7000,  in: [{ c: 'fish', n: 2 }, { c: 'egg', n: 1 }, { c: 'crop', n: 1 }] },
    // เมนูปลารวม: u = ปลาต้องเป็นคนละชนิดกัน (ชนิดละ 1 ตัว) ปลาชนิดเดียวกันหลายตัวใช้ทำไม่ได้
    { id: 'dish_fishmix',  name: 'ปลารวมทอดกรอบ',    emoji: '🥘', sell: 96, food: 65,  lv: 3, xp: 34, time: 4000,  in: [{ c: 'fish', n: 2, u: true }, { c: 'crop', n: 1 }] },
    { id: 'dish_fishstew', name: 'แกงปลารวมหม้อใหญ่', emoji: '🫕', sell: 209, food: 85,  lv: 6, xp: 67, time: 7000,  in: [{ c: 'fish', n: 3, u: true }, { c: 'crop', n: 1 }] },
    { id: 'dish_platter',  name: 'จานปลาทะเลรวม',    emoji: '🥡', sell: 329, food: 105, lv: 8, xp: 99, time: 10000, in: [{ c: 'fish', n: 4, u: true }, { c: 'egg', n: 1 }] },
    // เลเวล 11–20 (30 ต.ค. 2026)
    { id: 'dish_curry', name: 'แกงเขียวหวานปลา', emoji: '🍛', sell: 403, food: 105, lv: 11, xp: 132, time: 10000, in: [{ c: 'fish', n: 2 }, { c: 'crop', n: 2 }] },
    { id: 'dish_salad', name: 'สลัดผักผลไม้รวม', emoji: '🥗', sell: 441, food: 105, lv: 12, xp: 145, time: 10000, in: [{ c: 'crop', n: 4, u: true }] },
    { id: 'dish_noodle', name: 'ก๋วยเตี๋ยวทะเลรวม', emoji: '🍜', sell: 480, food: 105, lv: 13, xp: 187, time: 11000, in: [{ c: 'fish', n: 3, u: true }, { c: 'crop', n: 1 }, { c: 'egg', n: 1 }] },
    { id: 'dish_pizza', name: 'พิซซ่าซีฟู้ด', emoji: '🍕', sell: 473, food: 105, lv: 14, xp: 223, time: 11000, in: [{ c: 'fish', n: 2 }, { c: 'egg', n: 2 }, { c: 'crop', n: 2 }] },
    { id: 'dish_pasta', name: 'สปาเกตตีกุ้งซอสครีม', emoji: '🍝', sell: 480, food: 105, lv: 15, xp: 244, time: 12000, in: [{ c: 'fish', n: 2, u: true }, { c: 'egg', n: 1 }, { c: 'crop', n: 2 }] },
    { id: 'dish_pie', name: 'พายผลไม้อบร้อน', emoji: '🥮', sell: 485, food: 105, lv: 16, xp: 238, time: 12000, in: [{ c: 'egg', n: 2 }, { c: 'crop', n: 3, u: true }] },
    { id: 'dish_cake', name: 'เค้กไข่สตรอว์เบอร์รี', emoji: '🍰', sell: 550, food: 105, lv: 17, xp: 294, time: 13000, in: [{ c: 'egg', n: 3 }, { c: 'crop', n: 3 }] },
    { id: 'dish_sharksoup', name: 'ซุปปลารวมมหาสมุทร', emoji: '🥣', sell: 623, food: 105, lv: 18, xp: 450, time: 14000, in: [{ c: 'fish', n: 5, u: true }, { c: 'egg', n: 1 }] },
    { id: 'dish_party', name: 'เค้กฉลองงานเมือง', emoji: '🎂', sell: 640, food: 105, lv: 19, xp: 518, time: 14000, in: [{ c: 'egg', n: 4 }, { c: 'crop', n: 4 }] },
    { id: 'dish_banquet', name: 'โต๊ะจีนมหาราช', emoji: '🥂', sell: 720, food: 105, lv: 20, xp: 925, time: 16000, in: [{ c: 'fish', n: 6, u: true }, { c: 'crop', n: 3 }, { c: 'egg', n: 3 }] },
    // เมนูเจาะจงวัตถุดิบ (11 พ.ย. 2026, docs/plans/cooking-rework.md ระยะ 2): ระบุชนิดปลา/ผัก/ไข่/นมตรงตัว (in.k) ไม่กินของชนิดอื่นแทน • ใช้เฉพาะของที่หาได้จริง (ไม่ใช้ปลา legacy/พืช legacy) • ราคาขาย ≈ มูลค่าวัตถุดิบ ×1.9–2.3 ใกล้เคียงสูตรเดิมเลเวลเดียวกัน หลังค่าเตา 30% เหลือราว 1.16–1.30 เท่าของมูลค่าวัตถุดิบดิบ (WP-22 ลดราคา sardinecarrot/bassgreen/mackegg เหลือ ~1.16 เท่า; omelet/fishsoup ที่ซื้อวัตถุดิบตลาดเสมอตัว ~1.0 ถือเป็นเมนูฝึก)
    { id: 'dish_sardinecarrot', name: 'ซาร์ดีนย่างแครอท', emoji: '🐟', sell: 58, food: 55, lv: 1, xp: 16, time: 3000, in: [{ k: 'fish_sardine', n: 1 }, { k: 'crop_carrot', n: 1 }] },
    { id: 'dish_bassgreen', name: 'ปลากะพงทอดกะหล่ำ', emoji: '🐠', sell: 83, food: 55, lv: 2, xp: 26, time: 3500, in: [{ k: 'fish_bass', n: 1 }, { k: 'crop_cabbage', n: 1 }] },
    { id: 'dish_mackegg', name: 'ปลาทูทอดไข่ดาว', emoji: '🍳', sell: 90, food: 60, lv: 3, xp: 34, time: 4000, in: [{ k: 'fish_mackerel', n: 1 }, { k: 'egg', n: 1 }] },
    { id: 'dish_shrimptomyum', name: 'ต้มยำกุ้งมะเขือเทศ', emoji: '🍲', sell: 143, food: 65, lv: 4, xp: 59, time: 5000, in: [{ k: 'fish_shrimp', n: 1 }, { k: 'crop_tomato', n: 1 }] },
    { id: 'dish_crabcurry', name: 'ปูผัดผงกะหรี่ไข่', emoji: '🦀', sell: 145, food: 65, lv: 5, xp: 54, time: 5000, in: [{ k: 'fish_crab', n: 1 }, { k: 'egg', n: 2 }] },
    { id: 'dish_seabassegg', name: 'ปลากะพงขาวทอดน้ำปลา', emoji: '🐠', sell: 140, food: 65, lv: 5, xp: 60, time: 4500, in: [{ k: 'fish_seabass', n: 1 }, { k: 'egg', n: 1 }] },
    { id: 'dish_duckomelet', name: 'ไข่เจียวเป็ดมะเขือม่วง', emoji: '🍳', sell: 220, food: 80, lv: 6, xp: 66, time: 6500, in: [{ k: 'duck_egg', n: 2 }, { k: 'crop_eggplant', n: 1 }] },
    { id: 'dish_tunasalad', name: 'สลัดทูน่าข้าวโพดมะเขือเทศ', emoji: '🥗', sell: 280, food: 85, lv: 6, xp: 131, time: 7500, in: [{ k: 'fish_tuna', n: 1 }, { k: 'crop_corn', n: 1 }, { k: 'crop_tomato', n: 1 }] },
    { id: 'dish_pumpkinmilk', name: 'ฟักทองนึ่งนมสด', emoji: '🎃', sell: 295, food: 90, lv: 7, xp: 94, time: 8500, in: [{ k: 'crop_pumpkin', n: 1 }, { k: 'milk', n: 1 }] },
    { id: 'dish_bonitoveg', name: 'ปลาโอเผาผักรวม', emoji: '🔥', sell: 305, food: 85, lv: 7, xp: 130, time: 7000, in: [{ k: 'fish_bonito', n: 1 }, { k: 'crop_carrot', n: 1 }, { k: 'crop_cabbage', n: 1 }] },
    { id: 'dish_squidegg', name: 'หมึกย่างซอสมะเขือเทศไข่', emoji: '🦑', sell: 300, food: 85, lv: 8, xp: 149, time: 7500, in: [{ k: 'fish_squid', n: 1 }, { k: 'egg', n: 1 }, { k: 'crop_tomato', n: 1 }] },
    { id: 'dish_pufferegg', name: 'ปลาปักเป้าซาชิมิไข่', emoji: '🐡', sell: 300, food: 85, lv: 9, xp: 157, time: 7500, in: [{ k: 'fish_puffer', n: 1 }, { k: 'egg', n: 1 }] },
    { id: 'dish_melonmilk', name: 'สมูทตี้แตงโมนมสด', emoji: '🍉', sell: 441, food: 100, lv: 10, xp: 194, time: 9500, in: [{ k: 'crop_melon', n: 1 }, { k: 'milk', n: 1 }] },
    { id: 'dish_mangocake', name: 'เค้กไข่มะม่วง', emoji: '🥭', sell: 440, food: 105, lv: 11, xp: 280, time: 10500, in: [{ k: 'crop_mango', n: 1 }, { k: 'egg', n: 2 }] },
    { id: 'dish_peachmilk', name: 'พีชอบนมสด', emoji: '🍑', sell: 500, food: 105, lv: 12, xp: 329, time: 11500, in: [{ k: 'crop_peach', n: 1 }, { k: 'milk', n: 1 }] },
    { id: 'dish_kiwiegg', name: 'พุดดิ้งกีวีไข่', emoji: '🥝', sell: 490, food: 105, lv: 13, xp: 392, time: 11500, in: [{ k: 'crop_kiwi', n: 1 }, { k: 'egg', n: 1 }] },
    { id: 'dish_lobstercoco', name: 'ซุปมะพร้าวกุ้งมังกร', emoji: '🥥', sell: 540, food: 105, lv: 14, xp: 632, time: 12500, in: [{ k: 'fish_lobster', n: 1 }, { k: 'crop_coconut', n: 1 }] },
    { id: 'dish_avoshrimp', name: 'สลัดอะโวคาโดกุ้ง', emoji: '🥑', sell: 540, food: 105, lv: 15, xp: 658, time: 12500, in: [{ k: 'fish_shrimp', n: 1 }, { k: 'crop_avocado', n: 1 }] },
    { id: 'dish_blueegg', name: 'ทาร์ตบลูเบอร์รีไข่', emoji: '🫐', sell: 560, food: 105, lv: 16, xp: 673, time: 12500, in: [{ k: 'crop_blueberry', n: 1 }, { k: 'egg', n: 1 }] },
    { id: 'dish_cocoacake', name: 'เค้กโกโก้เข้มข้น', emoji: '🍫', sell: 600, food: 105, lv: 17, xp: 832, time: 13500, in: [{ k: 'crop_beans', n: 1 }, { k: 'egg', n: 1 }] },
    { id: 'dish_truffleomelet', name: 'ไข่เจียวทรัฟเฟิล', emoji: '🍄', sell: 650, food: 105, lv: 18, xp: 1009, time: 14500, in: [{ k: 'crop_mushroom', n: 1 }, { k: 'egg', n: 2 }] },
    { id: 'dish_trufflesoup', name: 'ซุปทรัฟเฟิลนมสด', emoji: '🥣', sell: 700, food: 105, lv: 19, xp: 1133, time: 15500, in: [{ k: 'crop_mushroom', n: 1 }, { k: 'milk', n: 1 }] },
    { id: 'dish_lobstermilk', name: 'กุ้งมังกรอบมะพร้าวนม', emoji: '🦞', sell: 740, food: 105, lv: 20, xp: 1353, time: 16000, in: [{ k: 'fish_lobster', n: 1 }, { k: 'crop_coconut', n: 1 }, { k: 'milk', n: 1 }] },
  ];
  const cookCat = (c, k) => c === 'fish' ? /^fish_/.test(k) && k !== 'fish_boot' : c === 'crop' ? /^crop_/.test(k) : c === 'egg' ? (k === 'egg' || k === 'duck_egg') : false;
  // วัตถุดิบทางเลือก: ไอเทมในสูตร (k) ใช้ของอื่นแทนได้ตามอัตรา (ไม่ผูกกับสูตรใดสูตรหนึ่ง) • เห็ดทรัฟเฟิลปลูก ×1 = เห็ดทรัฟเฟิลป่า (ผลผลิตหมู) ×1 (เจ้าของสั่งให้ใช้แทนกันตรงๆ กันผู้เล่นสับสน)
  // กติกา: ใช้ของหลัก (k) ที่มีก่อน ขาดหน่วยไหนค่อยใช้ของทางเลือกแทนหน่วยนั้น (ผสมกันได้ เช่น ต้องการ 2 มีหลัก 1 + ป่า 3 = ได้)
  const COOK_ALT = { crop_mushroom: [{ k: 'truffle', n: 1 }] };
  // คำนวณของที่ใช้ทำสูตร r จากคลัง inv (ไม่แก้คลัง) • คืน { ok, use: { ไอเทม: จำนวนที่หัก }, rows: [{ need, ok, picks: [{k,n}], alt }], bad } • picks = ของที่จะใช้จริงของแถวนั้น, alt = true ถ้าใช้ของทางเลือก (ให้ UI โชว์ชิป/ข้อความ) • bad = 'u' (ปลาไม่ครบชนิด) | 'basic' (ของไม่พอ) | ''
  // เซิร์ฟเวอร์ใช้ตัวนี้ตัดสินและหักของ เว็บเรียกตัวเดียวกันเพื่อแสดง "มีพอไหม/ใช้ตัวไหน" ให้ตรงกัน
  const COOK_FRESH_MAX = 0; // ทำอาหารใช้ได้เฉพาะวัตถุดิบ "สด" (ระดับความสด ≤ ค่านี้ • 0 = สด, 1 = ค้าง, 2 = เก่า) • 22 พ.ย. 2026 เจ้าของเกมสั่ง วัตถุดิบไม่สดทำอาหารไม่ได้
  const cookInv = (inv, lots, now) => { // กระเป๋าสมมติที่นับเฉพาะวัตถุดิบเน่าได้ที่ยังสด (ใช้กับ cookUse) • ไม่มีข้อมูล lot ของชนิดนั้น = นับเป็นของใหม่ (ตรงกับ lotsOf ฝั่งเซิร์ฟเวอร์)
    const o = Object.assign({}, inv);
    for (const k of Object.keys(o)) { if (!perishable(k) || !(o[k] > 0)) continue; const L = lots && lots[k]; if (!L || !L.length) continue; let c = 0; for (const [tv, n] of L) if (freshTier(tv, now, false) <= COOK_FRESH_MAX) c += n; o[k] = Math.min(o[k], c); }
    return o;
  };
  const cookUse = (inv, r, pick) => { // pick (ไม่บังคับ) = { [ดัชนีแถว r.in]: 'คีย์ไอเท็ม' } เลือกวัตถุดิบเองเฉพาะแถวหมวด (c ไม่ใช่ k/u) ใช้ชนิดที่เลือกก่อนเท่าที่มี ขาดเติมถูกสุดเหมือนเดิม • row.chosen = true ถ้าชนิดที่เลือกพอครบ
    const use = {}, rows = []; let bad = '';
    const left = k => (inv[k] || 0) - (use[k] || 0);
    for (let ri = 0; ri < r.in.length; ri++) {
      const need = r.in[ri], row = { need, ok: true, picks: [], alt: false };
      if (need.k) {
        const alts = COOK_ALT[need.k] || []; let n = need.n; const take = (k, c) => { if (c > 0) { use[k] = (use[k] || 0) + c; row.picks.push({ k, n: c }); } };
        const own = Math.max(0, Math.min(n, left(need.k))); take(need.k, own); n -= own;
        for (const a of alts) { if (!n) break; const c = Math.min(n, Math.floor(Math.max(0, left(a.k)) / a.n)); if (c > 0) { take(a.k, c * a.n); n -= c; row.alt = true; } }
        if (n) { row.ok = false; bad = bad || 'basic'; }
      } else if (need.u) { // ต้องเป็นปลาคนละชนิดกัน ชนิดละ 1 ตัว เริ่มจากชนิดที่ถูกที่สุด
        const kinds = Object.keys(inv).filter(k => left(k) > 0 && cookCat(need.c, k)).sort((x, y) => itemInfo(x).sell - itemInfo(y).sell);
        if (kinds.length < need.n) { row.ok = false; bad = bad || 'u'; } else for (const k of kinds.slice(0, need.n)) { use[k] = (use[k] || 0) + 1; row.picks.push({ k, n: 1 }); }
      } else { // ตามหมวด (ผัก/ไข่ ฯลฯ) ใช้ชนิดที่ถูกที่สุดก่อน
        let own = Object.keys(inv).filter(k => inv[k] > 0 && cookCat(need.c, k)).sort((x, y) => itemInfo(x).sell - itemInfo(y).sell); let n = need.n;
        const pk = pick && typeof pick === 'object' && !Array.isArray(pick) && Object.hasOwn(pick, ri) ? pick[ri] : null; // ชนิดที่ผู้เล่นเลือก (ต้องเป็นหมวดนี้จริง) ขึ้นหน้าสุด
        if (typeof pk === 'string' && own.includes(pk)) { own = [pk].concat(own.filter(k => k !== pk)); row.chosen = left(pk) >= n; }
        for (const k of own) { const t = Math.min(n, left(k)); if (t > 0) { use[k] = (use[k] || 0) + t; row.picks.push({ k, n: t }); n -= t; } if (!n) break; }
        if (n) { row.ok = false; bad = bad || 'basic'; }
      }
      rows.push(row);
    }
    return { ok: !bad, use, rows, bad };
  };
  // ----- ราคาอาหารตามวัตถุดิบที่ใช้ (B′, 22 พ.ย. 2026: docs/reports/economy-reprice.md ข้อ 3.1) -----
  // สูตรหมวดกว้าง (in: {c:..}) ใช้ปลา/ผัก/ไข่ชนิดไหนก็ได้ อาหารที่ได้ผูกกับ "มูลค่าวัตถุดิบ" ที่ใช้จริง: ขายได้ sell_ฐาน + ส่วนเกิน (R − R_ถูกสุดของสูตร)/(1 − COOK_FEE) ปัดขึ้นเป็น "ระดับ"
  // คีย์ในกระเป๋า: dish_<ชื่อ> = ระดับ 0 (ราคาฐาน เซฟเก่าใช้ได้เลย) • dish_<ชื่อ>_q1.. = ระดับที่แพงขึ้น (ห้ามใช้ ':' ใน key) • ส่วนต่างของระดับ t = ceil(base × mul^(t−1)) ปัดขึ้นเสมอ = ไม่มีระดับไหนขาดทุน (เกินได้ไม่เกิน ~mul−1 ของส่วนเกิน)
  // food (ความอิ่ม) เท่าเดิมทุกระดับ • สูตรเจาะจงชนิด (k ล้วน) ไม่มีระดับ • ตลาดแต่ละระดับใช้ราคาตลาด/ความอิ่มตัวของอาหารชนิดฐานเดียวกัน (mktKey)
  const COOK_TIER = { base: 5, mul: 1.25 };
  const cookTierD = t => t > 0 ? Math.ceil(COOK_TIER.base * Math.pow(COOK_TIER.mul, t - 1) - 1e-9) : 0;
  const cookTierOf = d => { if (!(d > 0)) return 0; let t = Math.max(1, Math.ceil(Math.log(d / COOK_TIER.base) / Math.log(COOK_TIER.mul)) + 1); while (t > 1 && cookTierD(t - 1) >= d) t--; while (cookTierD(t) < d) t++; return t; };
  const _cookRg = {};
  const cookRange = r => { // { min, max } มูลค่าขายดิบรวมของช่องหมวดกว้างทุกช่อง (ถูกสุด/แพงสุดที่สูตรนี้รับได้) • null = สูตรเจาะจงชนิด ไม่มีระดับ
    if (!r || !r.in) return null; if (Object.hasOwn(_cookRg, r.id)) return _cookRg[r.id];
    let min = 0, max = 0, any = false;
    for (const need of r.in) if (need.c) {
      any = true; const ks = need.c === 'fish' ? FISH_ALL.filter(f => f.id !== 'boot').map(f => 'fish_' + f.id) : need.c === 'crop' ? Object.keys(CROPS).map(c => 'crop_' + c) : need.c === 'egg' ? ['egg', 'duck_egg'] : [];
      const v = ks.map(k => itemInfo(k).sell).sort((a, b) => a - b); if (!v.length) continue;
      if (need.u) { for (const x of v.slice(0, need.n)) min += x; for (const x of v.slice(-need.n)) max += x; } else { min += v[0] * need.n; max += v[v.length - 1] * need.n; }
    }
    return _cookRg[r.id] = any ? { min, max, maxQ: cookTierOf((max - min) / (1 - COOK_FEE)) } : null;
  };
  const dishParse = k => { // 'dish_saltfish_q3' → { r: สูตร, q: 3 } • คีย์ที่ไม่ใช่อาหาร/ระดับเกินจริง = null
    if (typeof k !== 'string') return null; const m = /^(dish_\w+?)(?:_q(\d+))?$/.exec(k); if (!m) return null;
    const r = COOK.find(x => x.id === m[1]); if (!r) return null;
    if (m[2] === undefined) return { r, q: 0 }; const q = +m[2]; if (String(q) !== m[2] || q < 1) return null;
    const rg = cookRange(r); return rg && q <= rg.maxQ ? { r, q } : null;
  };
  const dishBase = k => { const d = dishParse(k); return d ? d.r.id : k; };
  const mktKey = dishBase; // คีย์ตลาด (ราคาตลาดกลาง/ส่วนตัว) = อาหารชนิดฐาน ทุกระดับใช้ตลาดเดียวกัน
  const cookSell = (r, q) => r.sell + cookTierD(q); // ราคาขายฐานของอาหารสูตร r ระดับ q
  const cookQuote = (r, cu) => { // ระดับ/ราคา/คีย์ที่จะได้จากของที่ cookUse เลือกไว้ (cu = ผล cookUse ที่ ok) • คืน { q, key, sell, R }
    const rg = cookRange(r); let R = 0; if (rg) for (const row of cu.rows) if (row.need.c) for (const pk of row.picks) R += pk.n * itemInfo(pk.k).sell;
    const q = rg ? Math.min(rg.maxQ, cookTierOf((R - rg.min) / (1 - COOK_FEE))) : 0;
    return { q, key: q ? r.id + '_q' + q : r.id, sell: cookSell(r, q), R };
  };
  // โครงการพัฒนาเมือง: ที่เก็บเงินขนาดใหญ่ ทุกคนลงขันที่ตู้เซฟกองกลาง ปลดล็อกตามลำดับ ครบเป้าแล้วขึ้นข่าวและประกาศชื่อผู้ร่วมสร้าง
  const PROJECTS = [
    { id: 'bridge',   name: 'สะพานไม้ข้ามสระ',     emoji: '🌉', goal: 5000 },
    { id: 'lighthouse', name: 'ประภาคารริมน้ำ',    emoji: '🗼', goal: 12000 },
    { id: 'island',   name: 'เกาะตกปลาลับ',        emoji: '🏝️', goal: 25000 },
  ];
  // ประมูลประจำสัปดาห์: ของหายากหมุนตามสัปดาห์ ราคาเริ่ม start ต้องสูงกว่าเดิม step (5%) เงินผู้ชนะหายจากระบบ คนที่ถูกประมูลแซงได้เงินคืนทันที
  const FOOD = {
    meal_bread: 15, meal_sandwich: 25, meal_soup: 32, meal_rice: 40, // อาหารร้าน ฟื้นความอิ่มน้อยกว่าเมนูที่ทำเองทุกสูตร (ต่ำสุดของเมนูทำเองคือ 45)
    crop_carrot: 6, crop_cabbage: 8, crop_corn: 12, crop_tomato: 8, crop_eggplant: 10, crop_strawberry: 10, crop_pumpkin: 15, crop_melon: 15,
    crop_potato: 12, crop_chili: 6, crop_broccoli: 10, crop_cherry: 10, crop_grape: 12, crop_pineapple: 15, crop_mango: 18, shoot: 6, coconut: 20,
    egg: 8, milk: 15, truffle: 5, duck_egg: 8,
    dish_vegbowl: 35, dish_boiledegg: 25, dish_saltfish: 30,
    dish_grill: 45, dish_omelet: 55, dish_seafood: 70, dish_feast: 100,
    dish_fishsoup: 50, dish_sashimi: 55, dish_fishburger: 80, dish_fishpie: 90,
    dish_fishmix: 65, dish_fishstew: 85, dish_platter: 105,
    dish_sardinecarrot: 55, dish_bassgreen: 55, dish_mackegg: 60, dish_shrimptomyum: 65, dish_crabcurry: 65, dish_seabassegg: 65, dish_duckomelet: 80, dish_tunasalad: 85, dish_pumpkinmilk: 90, dish_bonitoveg: 85, dish_squidegg: 85, dish_pufferegg: 85, dish_melonmilk: 100, dish_mangocake: 105, dish_peachmilk: 105, dish_kiwiegg: 105, dish_lobstercoco: 105, dish_avoshrimp: 105, dish_blueegg: 105, dish_cocoacake: 105, dish_truffleomelet: 105, dish_trufflesoup: 105, dish_lobstermilk: 105, // เมนูเจาะจงวัตถุดิบ
  };

  // อาคาร: counter = ช่อง "ประตูร้าน" (1 ช่อง แถวล่างของอาคาร) กดที่ประตูหรือยืนหน้าประตูเพื่อเปิดร้าน ไม่มีเคาน์เตอร์ตั้งหน้าร้านแล้ว
  // ผังเมือง v3 (30 ต.ค. 2026): ร้านอยู่ติดย่านงานของตัวเอง • ย่านร้านค้าขวาถนนสายกลาง 2 แถว (ประตูหันลงทาง) • บ้านหลังใหญ่ซ้ายถนนสายกลาง มีลานหน้าบ้าน • ร้านสัตว์ข้างเล้า • ร้านตกปลาริมสระ • ร้านช่างไม้ชายป่า • ร้านช่างเหมืองหน้าถ้ำ
  const BUILDINGS = [
    { kind: 'farm',   x0: 21, y0: 16, x1: 23, y1: 17, counter: [[22, 17]], name: 'ร้านเมล็ดพันธุ์', sign: '🌱', roof: '#3a8f3a', wall: '#f0dcae' },
    { kind: 'fish',   x0: 36, y0: 31, x1: 38, y1: 32, counter: [[37, 32]], name: 'ร้านตกปลา',      sign: '🎣', roof: '#2e7bb5', wall: '#e6d9b5' },
    { kind: 'animal', x0: 42, y0: 22, x1: 44, y1: 23, counter: [[43, 23]], name: 'ร้านปศุสัตว์',    sign: '🐄', roof: '#a8552f', wall: '#f0dcae' },
    { kind: 'pet',    x0: 42, y0: 27, x1: 44, y1: 28, counter: [[43, 28]], name: 'ร้านสัตว์เลี้ยง',  sign: '🐾', roof: '#e0748a', wall: '#fdeef0' },
    { kind: 'cloth',  x0: 40, y0: 16, x1: 42, y1: 17, counter: [[41, 17]], name: 'ร้านเสื้อผ้า',    sign: '👕', roof: '#d6559a', wall: '#f7e1ee' },
    { kind: 'food',   x0: 36, y0: 16, x1: 38, y1: 17, counter: [[37, 17]], name: 'ร้านอาหาร',      sign: '🍜', roof: '#e08a1e', wall: '#fdeccb' },
    { kind: 'wood',   x0: 21, y0: 27, x1: 23, y1: 28, counter: [[22, 28]], name: 'ร้านช่างไม้',     sign: '🪓', roof: '#8a5a2b', wall: '#f3e2c3' },
    { kind: 'vehicle', x0: 40, y0: 12, x1: 42, y1: 13, counter: [[41, 13]], name: 'ร้านยานพาหนะ',   sign: '🚲', roof: '#3b6ea5', wall: '#e4ecf5' },
    { kind: 'furn',   x0: 36, y0: 12, x1: 38, y1: 13, counter: [[37, 13]], name: 'ร้านเฟอร์นิเจอร์', sign: '🛋️', roof: '#7b4fa3', wall: '#efe4f7' },
    { kind: 'mine',   x0: 21, y0: 10, x1: 23, y1: 11, counter: [[22, 11]], name: 'ร้านช่างเหมือง',  sign: '⚒️', roof: '#5a6470', wall: '#e2dcd0' },
    // ร้านที่ 11: ร้านอาวุธ (ขายดาบไม้ • กลไก closed ยังอยู่ ใส่ closed:'ข้อความ' ให้ร้านไหนก็ปิดชั่วคราวได้)
    { kind: 'weapon', x0: 26, y0: 17, x1: 28, y1: 18, counter: [[27, 18]], name: 'ร้านอาวุธ',        sign: '⚔️', roof: '#8e2f2f', wall: '#f5e8c8' },
    // ร้านที่ 12: ร้านชุดเกราะ (ขายชุดเกราะไม้ ยังไม่มีผลต่อสู้) ข้างขวาร้านอาวุธ
    { kind: 'armor',  x0: 30, y0: 17, x1: 32, y1: 18, counter: [[31, 18]], name: 'ร้านชุดเกราะ',     sign: '🛡️', roof: '#4a6a96', wall: '#e6ebf2' },
    // ป้ายลานตู้เกม (ไม่ใช่อาคาร): ตู้เกมวางอยู่ด้านล่างป้าย
    { kind: 'sign',   x0: 30, y0: 1, x1: 33, y1: 1, counter: [],                  name: 'Arcade Hub',     sign: '🎮', roof: '#6a3fb5', wall: '#8b5a2b' },
  ];
  // พื้นปูหิน (ลานหน้าร้าน ลานกองไฟ ลานตู้เกม ลานหนัง ทางเข้าบ้าน) ต่างจากถนนดิน ให้ผังเมืองอ่านง่าย: ถนน = ดิน • ลาน = ปูหิน (ใช้ตอนวาดพื้นใน pixelart.js)
  const PAVED_RECTS = [{ x0: 24, y0: 1, x1: 41, y1: 7 }, { x0: 24, y0: 15, x1: 32, y1: 15 }, { x0: 36, y0: 14, x1: 38, y1: 14 }, { x0: 26, y0: 21, x1: 40, y1: 30 }]; // [ลานตู้เกม, ทางหน้าบ้านใหญ่, หน้าร้านเฟอร์นิเจอร์, ลานกองไฟ] (ลำดับใช้ใน applyLayout)
  const pavedSet = new Set();
  const rebuildPaved = () => { pavedSet.clear();
    const add = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) pavedSet.add(y * 1000 + x); };
    for (const r of PAVED_RECTS) add(r.x0, r.y0, r.x1, r.y1);
    for (const b of BUILDINGS) if (b.counter.length) add(b.x0, b.y1 + 1, b.x1, b.y1 + 1); }; // แถวยืนหน้าประตูทุกร้าน
  rebuildPaved();
  const isPaved = (x, y) => pavedSet.has(y * 1000 + x);
  // ตู้เกม 2 แถว แถวละ 4 ตู้ วางสลับฟันปลาเว้นห่างตู้ละ 1 ช่อง (ไม่ชิดกัน) เดินในแถวกลาง (y=16) ใช้ได้ทั้งสองแถว
  // game = null คือยังไม่เปิด เพิ่มเกมใหม่โดยใส่ game และเขียนกติกาฝั่งเซิร์ฟเวอร์
  const CABINETS = [
    { x: 28, y: 3, game: 'rps',   name: 'เป่ายิ้งฉุบ',      label: 'RPS', emoji: '✊' },
    { x: 30, y: 3, game: 'xo',    name: 'XO',             label: 'XO',  emoji: '❌⭕' },
    { x: 32, y: 3, game: 'uno',   name: 'UNO',            label: 'UNO', emoji: '🃏' },
    { x: 34, y: 3, game: 'react', name: 'ใครกดเร็วกว่า',    label: 'GO!', emoji: '⚡' },
    { x: 29, y: 5, game: 'pok',   name: 'ไพ่ป๊อก',         label: 'POK', emoji: '🎴' },
    { x: 33, y: 5, game: 'c4',    name: 'Connect 4',      label: 'C4',  emoji: '🔴' },
    { x: 31, y: 5, game: 'snake', name: 'เกมงู',           label: 'SNK', emoji: '🐍' }, // เล่นคนเดียว เก็บคะแนนสูงสุดจัดอันดับ
  ];
  const GAME_TITLES = { xo: '❌⭕ XO', uno: '🃏 UNO', rps: '✊ เป่ายิ้งฉุบ', react: '⚡ ใครกดเร็วกว่า', pok: '🎴 ไพ่ป๊อก', c4: '🔴 Connect 4', snake: '🐍 เกมงู' };
  // ลานพักผ่อนกลางหมู่บ้าน: กองไฟตรงกลาง รอบๆ มีม้านั่ง กองฟาง และเก้าอี้ให้นั่งเล่น (กดที่ที่นั่งเพื่อนั่ง) กลางคืนสว่างเฉพาะรอบกองไฟ
  const PLAZA = { x0: 26, y0: 21, x1: 40, y1: 30 };
  const FIRE = { x: 33, y: 26 };
  const SEATS = [
    { x: 32, y: 23, kind: 'bench', face: 0 }, { x: 34, y: 23, kind: 'bench', face: 0 },
    { x: 32, y: 29, kind: 'bench', face: 1 }, { x: 34, y: 29, kind: 'bench', face: 1 },
    { x: 30, y: 25, kind: 'hay',   face: 3 }, { x: 30, y: 27, kind: 'hay',   face: 3 },
    { x: 36, y: 25, kind: 'chair', face: 2 }, { x: 36, y: 27, kind: 'chair', face: 2 },
  ];
  // กระดานข่าว (log ของโลก) และตู้เซฟกองกลาง อยู่ขอบเหนือของลานกองไฟ (ช่องเดินผ่านไม่ได้ กดจากช่องติดกัน)
  // ป้าแดงแม่ค้าลอตเตอรี่ปั่นจักรยาน (สเปก lotto-cyclist): วนเส้นทางบนถนนกลางเมือง (พิกัด tile ที่เดินได้) • ระยะ/ความเร็วใช้ร่วมกันทั้งเซิร์ฟเวอร์และเว็บ
  const LOTTO_VENDOR = { name: 'ป้าแดง', title: '🚲 แม่ค้าลอตเตอรี่', speed: 40, route: [[1, 19], [32, 19], [58, 19], [58, 12], [60, 5], [32, 5], [20, 5], [20, 9], [1, 9], [1, 24], [2, 33], [5, 43], [40, 43], [60, 43], [60, 33], [58, 25], [32, 25]], talkRange: 2.5, buyRange: 3, talkBreakDist: 3.5, pauseMs: 90000, busy: '🚲 ป้ากำลังคุยกับลูกค้าอยู่ รอสักครู่นะลูก', greet: ['ซื้อหวยไหมลูก งวดนี้มีโอกาสนะ 🎟️', 'ลอตเตอรี่ใบละร้อย มาลองดวงกันจ้ะ 🍀', 'ปั่นมาทั้งเมืองแล้ว ขอพักคุยกับลูกค้าหน่อยนะ 😊'] }; // จุดเสียบชีตจริง: My_Art (รอ asset) ตอนนี้ใช้ตัว NPC เดิม + ไอคอน 🚲
  const BOARD = { x: 30, y: 21 }, RANKBOARD = { x: 32, y: 21 }, ATM = { x: 34, y: 21 }, LUCKY = { x: 36, y: 21 }, FLEA = { x: 38, y: 21 }; // LUCKY = ตู้ Lucky Lotto • FLEA = ป้ายตลาดนัด (เสนอซื้อ/ขายของให้กัน)
  const TOWN = { logMax: 30, revive: 0.5 }; // ข่าวเมืองเก็บ 30 ข่าว (เดิม 15 ถูกคนเข้า-ออกดันข่าวสำคัญหายเร็ว)
  // ป้ายอันดับกลางเมือง: top = จำนวนแถวต่อแท็บ, cacheMs = อายุแคชผลคำนวณ, minXp = XP รวมขั้นต่ำถึงจะนับเป็นผู้เล่นจริง (เกณฑ์เดียวกับ tools/realplayers.js)
  const RANK = { top: 10, cacheMs: 45000, minXp: 150, onlineCreditMs: 10000, onlineCreditMax: 30000, activeMs: 180000 }; // activeMs = นับเวลาออนไลน์เฉพาะตอน p.activeAt ไม่เกินนี้ (เท่า PETLV.activeMs กันทิ้งแท็บ) • onlineCredit* = นับเวลาออนไลน์ทุกกี่ ms (เพดานต่อครั้ง กันนาฬิกากระโดด) • ประเภท 'ออนไลน์สัปดาห์นี้'
  // สัปดาห์ของอันดับเวลาออนไลน์: เริ่มวันจันทร์ 00:00 เวลาไทย (+07) ไม่ขึ้นกับ TZ ของเครื่อง • 1 ม.ค. 1970 เป็นวันพฤหัส จันทร์แรก = 5 ม.ค. (4 วันหลังจุดเริ่ม)
  const thaiWeek = t => Math.floor((t + 7 * 3600e3 - 4 * 86400e3) / (7 * 86400e3));
  const townAt = (tx, ty) => (tx === BOARD.x && ty === BOARD.y ? 'board' : tx === RANKBOARD.x && ty === RANKBOARD.y ? 'rank' : tx === ATM.x && ty === ATM.y ? 'atm' : tx === LUCKY.x && ty === LUCKY.y ? 'lotto' : tx === FLEA.x && ty === FLEA.y ? 'flea' : tx === SEA.dock.x && ty === SEA.dock.y ? 'sea' : null);
  const reviveCost = type => Math.round(ANIMALS[type].price * TOWN.revive); // เลิกใช้ใน UI แล้ว
  // เควสประจำวัน (วันตามปฏิทินของเซิร์ฟเวอร์): แต่ละคนได้ 3 เควสจาก 3 สายอาชีพที่ต่างกัน ทำเสร็จได้ XP + เหรียญทันที ยิ่งทำสะสมยิ่งได้ฉายา
  // ev = เหตุการณ์ที่นับ, distinct = นับเฉพาะชนิดที่ยังไม่เคยทำวันนี้, min = เฉพาะปลาที่ราคาขายตั้งแต่นี้ขึ้นไป
  const QUESTS = { // cat = หมวดสำหรับสุ่มให้ครบหลายสาย • adv = ข้อที่ยากกว่า/ต้องลุ้น (ผู้เล่นใหม่ยังไม่โดนสุ่มให้) • emoji = ไอคอนเฉพาะข้อ (ไม่ใส่ = ใช้ของสาย skill) • เป้าหมายตั้งให้ทำจบได้ใน 5–10 นาที
    dig4:     { cat: 'farm',   skill: 'farm',   ev: 'dig',     goal: 4, text: 'ขุดดินเตรียมแปลงผัก',            xp: 25, coin: 20 },
    plant5:   { cat: 'farm',   skill: 'farm',   ev: 'plant',   goal: 5, text: 'ปลูกเมล็ดพันธุ์',                xp: 30, coin: 25 },
    water6:   { cat: 'farm',   skill: 'farm',   ev: 'water',   goal: 6, text: 'รดน้ำพืชที่แห้ง',               xp: 30, coin: 25 },
    harvest4: { cat: 'farm',   skill: 'farm',   ev: 'harvest', goal: 4, text: 'เก็บเกี่ยวผลผลิต',               xp: 40, coin: 30 },
    harvest10:{ cat: 'farm',   skill: 'farm',   ev: 'harvest', goal: 10, adv: true, text: 'เก็บเกี่ยวผลผลิตให้ได้ 10 ต้น', xp: 70, coin: 55 },
    kinds2:   { cat: 'farm',   skill: 'farm',   ev: 'harvest', goal: 2, distinct: true, adv: true, text: 'เก็บเกี่ยวพืช 2 ชนิดที่ต่างกัน', xp: 45, coin: 35 },
    fish3:    { cat: 'fish',   skill: 'fish',   ev: 'fish',    goal: 3, text: 'ตกปลา',                         xp: 40, coin: 30 },
    fish6:    { cat: 'fish',   skill: 'fish',   ev: 'fish',    goal: 6, adv: true, text: 'ตกปลาให้ได้ 6 ตัว',        xp: 65, coin: 50 },
    fishbig:  { cat: 'fish',   skill: 'fish',   ev: 'fish',    goal: 1, min: 40, adv: true, text: 'ตกปลามีค่า (ขายได้ 40 ขึ้นไป)', xp: 55, coin: 45 },
    chop3:    { cat: 'wood',   skill: 'wood',   ev: 'chop',    goal: 3, text: 'โค่นต้นไม้',                    xp: 40, coin: 30 },
    chop6:    { cat: 'wood',   skill: 'wood',   ev: 'chop',    goal: 6, adv: true, text: 'โค่นต้นไม้ 6 ต้น',         xp: 65, coin: 50 },
    craft1:   { cat: 'wood',   skill: 'wood',   ev: 'craft',   goal: 1, adv: true, text: 'ประดิษฐ์ของที่โรงช่างไม้',   xp: 45, coin: 35 },
    hard1:    { cat: 'wood',   skill: 'wood',   ev: 'hardwood', goal: 1, adv: true, text: 'หาไม้เนื้อแข็งให้ได้',    xp: 50, coin: 40 },
    feed3:    { cat: 'animal', skill: 'animal', ev: 'feed',    goal: 3, text: 'ให้อาหารสัตว์',                  xp: 35, coin: 25 },
    collect3: { cat: 'animal', skill: 'animal', ev: 'collect', goal: 3, text: 'เก็บไข่/นม/เห็ดจากสัตว์',        xp: 40, coin: 30 },
    collect6: { cat: 'animal', skill: 'animal', ev: 'collect', goal: 6, adv: true, text: 'เก็บผลผลิตสัตว์ 6 ครั้ง',  xp: 70, coin: 55 },
    sellprod2:{ cat: 'animal', skill: 'animal', ev: 'sellproduct', goal: 2, text: 'ขายไข่/นม/ขนแกะที่ร้านปศุสัตว์', xp: 35, coin: 30 },
    cook1:    { cat: 'cook',   skill: 'cook',   ev: 'cook',    goal: 1, adv: true, text: 'ทำอาหารที่ห้องครัวร้านอาหาร', xp: 50, coin: 40 },
    cook3:    { cat: 'cook',   skill: 'cook',   ev: 'cook',    goal: 3, adv: true, text: 'ทำอาหาร 3 จาน',            xp: 90, coin: 70 },
    eat1:     { cat: 'life',   skill: 'cook',   emoji: '🍜', ev: 'eat',  goal: 1, text: 'กินอาหารให้อิ่ม (ผลผลิตของตัวเองหรือซื้อจากร้านอาหาร)', xp: 20, coin: 15 },
    sell3:    { cat: 'life',   skill: 'farm',   emoji: '🪙', ev: 'sell', goal: 3, text: 'ขายของที่ร้านค้า 3 ครั้ง',  xp: 30, coin: 30 },
    help2:    { cat: 'help',   skill: 'animal', emoji: '🤝', ev: 'help', goal: 2, adv: true, text: 'ช่วยเพื่อนหรือเมือง 2 ครั้ง (รดน้ำ/ให้อาหาร/รักษาของเพื่อน หรือลงขันตู้เซฟ)', xp: 30, coin: 20 },
    sit1:     { cat: 'life',   skill: 'animal', emoji: '🪑', ev: 'sit',  goal: 1, text: 'นั่งพักที่ม้านั่งลานกองไฟ', xp: 15, coin: 10 },
  };
  const QUEST_NEWBIE = 5; // เควสสำเร็จสะสมน้อยกว่านี้ = มือใหม่: สุ่มเฉพาะสายฟาร์ม/ตกปลา/(ไม้ถ้ามีขวาน) และเฉพาะข้อง่าย
  const QUEST_PER_DAY = 6;                  // เควสประจำวัน 6 ข้อ (สุ่มให้ครบหลายหมวด) ครบทุกข้อได้โบนัสเพิ่ม
  const QUEST_ALL = { coin: 80 };             // โบนัสทำเควสวันนี้ครบทุกข้อ
  const TITLES = [[1, 'หน้าใหม่ใจสู้'], [5, 'ชาวเมืองขยัน'], [15, 'ผู้ช่วยแห่งหมู่บ้าน'], [40, 'ปรมาจารย์ฟาร์ม'], [100, 'ตำนานแห่งเมือง']]; // [จำนวนเควสที่ทำสำเร็จสะสม, ฉายา]
  const titleFor = n => { let t = ''; for (const [c, name] of TITLES) if ((n || 0) >= c) t = name; return t; };
  // แต้มความดี: ได้จากการช่วยงานที่จำเป็นจริง (ให้อาหารสัตว์ที่หิว รักษาสัตว์ป่วย รดน้ำพืชที่แห้ง ลงขันตู้เซฟ) จำกัดต่อวัน ใช้แลกบัฟส่วนตัวชั่วคราว
  const POINTS = { dailyCap: 30 };
  const ARCPTS = { play: 2, win: 5, dailyCap: 60 }; // dailyCap: แต้มสูงสุดต่อวันต่อคน (กันจับคู่เล่นปั่นแต้ม)
  // เกมงู (ตู้เกมเล่นคนเดียว): เซิร์ฟเวอร์จำลองเกมเองทุกก้าว (server-authoritative) ฝั่งเว็บส่งแค่ทิศ • คะแนน = ไข่ที่กินได้ × food • จัดอันดับคะแนนสูงสุด (ตลอดกาล + สัปดาห์นี้)
  // ง่ายไปยาก: เริ่มช้า (180 มิลลิวินาที/ก้าว) เร็วขึ้นทุก 5 ไข่ จนถึง 90 • ทะลุขอบออกอีกฝั่งได้ (ไม่มีกำแพง) ชนตัวเอง = จบ • แต้มตู้เกม: กินไข่ครบ minFoods ถึงได้ (กันตายเร็วปั่นแต้ม) แล้วนับรวมเพดานรายวัน ARCPTS.dailyCap
  const SNAKE = { w: 16, h: 16, food: 10, baseMs: 180, minMs: 90, speedEvery: 5, speedStep: 10, lead: 700, minFoods: 3, ptsPer: 5, ptsMax: 8, cooldownMs: 1500, top: 10 };
  const SNAKE_DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 0 ขึ้น 1 ขวา 2 ลง 3 ซ้าย
  const snakeFood = (body, rnd) => { const used = new Set(body.map(([x, y]) => y * SNAKE.w + x)), free = []; for (let i = 0; i < SNAKE.w * SNAKE.h; i++) if (!used.has(i)) free.push(i); if (!free.length) return null; const i = free[Math.floor(rnd() * free.length)]; return [i % SNAKE.w, Math.floor(i / SNAKE.w)]; };
  const snakeNew = rnd => { const body = [[8, 8], [7, 8], [6, 8]]; return { body, dir: 1, q: [], food: snakeFood(body, rnd), foods: 0, score: 0, over: false, win: false }; };
  const snakeMs = r => Math.max(SNAKE.minMs, SNAKE.baseMs - Math.floor(r.foods / SNAKE.speedEvery) * SNAKE.speedStep);
  const snakeTurn = (r, d) => { if (!Number.isInteger(d) || d < 0 || d > 3 || r.q.length >= 2) return false; const last = r.q.length ? r.q[r.q.length - 1] : r.dir; if (d === last || d === (last + 2) % 4) return false; r.q.push(d); return true; }; // เลี้ยวสะสมได้ 2 ทิศ ย้อนกลับ 180° ไม่ได้
  const snakeStep = (r, rnd) => {
    if (r.over) return r;
    if (r.q.length) r.dir = r.q.shift();
    const [dx, dy] = SNAKE_DIRS[r.dir], nx = (r.body[0][0] + dx + SNAKE.w) % SNAKE.w, ny = (r.body[0][1] + dy + SNAKE.h) % SNAKE.h, eat = !!r.food && nx === r.food[0] && ny === r.food[1];
    const solid = eat ? r.body : r.body.slice(0, -1); // ไม่กินไข่ หางขยับหนีพอดี เลยเข้าช่องหางเดิมได้
    if (solid.some(([x, y]) => x === nx && y === ny)) { r.over = true; return r; }
    r.body.unshift([nx, ny]); if (!eat) r.body.pop();
    else { r.foods++; r.score += SNAKE.food; r.food = snakeFood(r.body, rnd); if (!r.food) { r.over = true; r.win = true; } }
    return r;
  };
  // ร้านรางวัลแต้มตู้เกม (สกุลแยกจากเหรียญ แลกข้ามไม่ได้): ของหายาก + ฉายาเฉพาะ • title = ฉายาที่ได้ (เลือกใช้ได้ภายหลังในร้านเดียวกัน)
  const ARC_SHOP = [
    { id: 'furn_cat', pts: 300 }, { id: 'furn_flag', pts: 300 }, { id: 'furn_statue', pts: 450 }, { id: 'furn_fountain', pts: 450 },
    { id: 't_lucky', pts: 150, title: 'มือขึ้นประจำลาน', emoji: '🍀' }, { id: 't_pro', pts: 350, title: 'นักกีฬาตู้เกม', emoji: '🕹️' }, { id: 't_king', pts: 800, title: 'ราชาตู้เกม', emoji: '👑' },
  ]; // แต้มตู้เกม: เล่นจบได้ +play, ชนะคนจริงได้ +win เพิ่ม (ไม่ได้จากบอท/คาสิโน) — ใช้แลกของโชว์ในร้านรางวัล + จัดอันดับ Leaderboard
  const BUFFS = {
    speed:  { name: 'เท้าเบา',  emoji: '🏃', desc: 'เดินเร็วขึ้น 10%',             cost: 10, ms: 15 * 60000 },
    hunger: { name: 'อิ่มทน',   emoji: '🍖', desc: 'ความหิวลดช้าลงครึ่งหนึ่ง',      cost: 8,  ms: 15 * 60000 },
    bigcan: { name: 'ถังน้ำใจ', emoji: '🪣', desc: 'บัวรดน้ำจุน้ำได้มากขึ้น 50% (ตักใหม่ที่สระ)', cost: 10, ms: 15 * 60000, capMul: 1.5 },
  };
  const FAME = { harvest: ['🌾', 'นักเก็บเกี่ยว'], water: ['💧', 'ผู้ขยันรดน้ำ'], feed: ['🥣', 'พ่อบ้านใส่ใจสัตว์'], fish: ['🎣', 'เซียนตกปลา'], chop: ['🪓', 'นักโค่นไม้'], collect: ['🥚', 'ผู้เก็บผลผลิต'], craft: ['🔨', 'ช่างฝีมือ'], mine: ['⚒️', 'นักขุดเหมือง'] };
  // ตู้ ATM: ที่เก็บเหรียญอย่างเดียว (ไม่มีดอกเบี้ย: คนมีเงินต้องไม่ได้เงินเพิ่มจากการฝากเฉยๆ เราอยากให้ออกมาเล่น) มีเพดานเงินฝาก
  const BANK = { cap: 100000, amts: [100, 1000, 10000] };
  // Happy Village: ทั้งเมืองช่วยกันทำงานสะสมครบเป้าของวัน (เป้า = base + per × จำนวนคนออนไลน์สูงสุดของวัน) → ทุกคนได้บัฟร่วม ms มิลลิวินาที
  // fullMin = ช่วยงานเมืองวันนี้ ≥ เท่านี้ครั้งได้บัฟเต็ม ms • คนที่ยังไม่ถึงได้แค่ shortMs แรกหลังครบเป้า (ช่วยเพิ่มทีหลังก็ได้เต็มตามเวลาที่เหลือ) • ช่วงเทศกาลทุกคนได้เต็ม
  const THEME_RAIN = ['auto', 'on', 'off']; // โหมดฝน: auto = ฝนสุ่มตามเวลา ฤดูฝนตกบ่อยสุด หนาวไม่ตก (ดินเปียกเอง) / on = ตกตลอด / off = ไม่ตก — ผู้ดูแลตั้ง
  const THEME_SNOW = ['auto', 'on', 'off']; // โหมดหิมะตก (ภาพอย่างเดียว): auto = ตามฤดูหนาวของเกม (ค่าเริ่มต้น) / on = ตกตลอด / off = ไม่ตก — ผู้ดูแลตั้ง
  const VILLAGE = { maxShare: 0.5, base: 30, per: 20, ms: 20 * 60000, fishMul: 0.75, hardBonus: 0.1, fullMin: 3, shortMs: 5 * 60000 };
  // เดิมพันกับบอท: เงินเดิมพันฝั่งบอทมาจากบ้าน (สร้างเหรียญใหม่) จึงจำกัดวงเงินต่อครั้ง และกำไรสุทธิจากบอทต่อวันไม่เกิน dailyWinCap (ขาดทุนไม่จำกัด)
  const BOTBET = { bets: [0], dailyWinCap: 0 }; // ปิดการจ่ายเหรียญจากบอท (ซ้อมฟรีเท่านั้น) จนกว่าจะมีแต้มตู้เกม เดิมคือ bets [0,10,50,100,200,300] และ dailyWinCap 500
  const LEGACY_SKILLS = 5; // อาชีพที่มีมาตั้งแต่ต้น (นักขุดแร่เพิ่มทีหลัง): หักเลเวลตั้งต้นของอาชีพใหม่ออก เกณฑ์มือใหม่/เงินช่วยเหลือที่ตั้งไว้ตามช่วง 5–50 จะได้ไม่เลื่อน
  const playLevel = skills => Object.keys(SKILLS).reduce((n, k) => n + levelOf(skills && skills[k], k), 0) - (Object.keys(SKILLS).length - LEGACY_SKILLS);
  const NPC = { sayMin: 45000, sayMax: 110000, gap: 12000, speed: 50,
    fish: { chance: 0.3, minMs: 10000, maxMs: 30000, biteMs: 1500, restMin: 4, restMax: 10, reach: 3, scan: { x0: 28, x1: 58, y0: 30, y1: 46 } } }; // ลุงสมชายตกปลาประกอบฉาก (ภาพอย่างเดียว): chance = โอกาสไปตกปลาแทนเดินเล่นทุกครั้งที่เลือกจุดหมาย • scan = กรอบค้นช่องริมสระใหญ่ (ผูกกับพิกัดสระใน makeMap ถ้าย้ายสระต้องย้ายตาม เทสต์ test-npc-fish จะเตือน) // ชาวเมือง NPC: พิมพ์ข้อความทุก sayMin-sayMax ms, เดินด้วยความเร็ว speed px/วินาที
  // คู่มือเริ่มต้น 6 ข้อ (เดิม 12: ข้อสัตว์/เควส/นั่ง ผ่านแค่ 13–25% ตัดออก 25 ต.ค. 2026 จะย้ายไปภารกิจวันที่ 2 ใน GROWTH-PLAN N2): ทำครบทุกข้อ (ลำดับไหนก็ได้) ได้ของรางวัลเล็กทีละข้อ + รางวัลใหญ่ตอนจบ ปุ่มช่วยบนจอบอก "ข้อถัดไป" ให้เสมอ
  // how = วิธีกดทีละขั้น (แสดงในเมนู 📋 เควส → เริ่มต้น) • ตัวเลข 1–7 = ช่องเครื่องมือด้านล่างจอ (กดเลขบนคีย์บอร์ด หรือแตะที่ช่องบนมือถือ)
  const STARTER = [
    { id: 'dig',     ev: 'dig',       hint: 'ขุดดินในรั้วแปลงผัก ⛏️',     text: 'ขุดดินในรั้วแปลงผัก', coin: 15,
      how: ['กดช่อง 1 (เลข 1 หรือแตะช่องแรกด้านล่างจอ) แล้วเลือก ⛏️ จอบ จากเมนูที่เด้งขึ้น (หรือกด Q สลับเครื่องมือ)', 'ตามลูกศรสีเหลืองไปที่แปลงผักที่ล้อมรั้ว', 'คลิก/แตะที่พื้นหญ้า "ใต้เส้นประ" ลงมา (แถวบน 3 แถวที่มีเส้นประเป็นแปลงเช่า ต้องจ่าย 🪙500 มือใหม่ขุดฟรีที่แถวล่าง) ตัวละครจะเดินไปขุดให้เอง'] },
    { id: 'plant',   ev: 'plant',     hint: 'ปลูกเมล็ดลงดินที่ขุด 🥕',    text: 'ปลูกเมล็ดพันธุ์', coin: 15,
      how: ['กดช่อง 2 (เลข 2) 🥕 แล้วเลือกชนิดเมล็ดจากเมนู', 'คลิก/แตะที่ดินที่ขุดไว้ (ดินสีน้ำตาลเข้ม)'] },
    { id: 'water',   ev: 'water',     hint: 'รดน้ำต้นพืช 💧',            text: 'รดน้ำต้นพืช', coin: 15,
      how: ['กดช่อง 1 แล้วเลือก 🫗 บัวรดน้ำ', 'ถ้าน้ำหมด: ถือบัวแล้วคลิก/แตะที่สระน้ำเพื่อตักน้ำ', 'คลิก/แตะที่ต้นพืช (พืชโตเฉพาะตอนดินเปียก)'] },
    { id: 'harvest', ev: 'harvest',   hint: 'เก็บเกี่ยวผลผลิตที่โตแล้ว 🌽', text: 'เก็บเกี่ยวผลผลิตเมื่อโตเต็มที่', coin: 20,
      how: ['รอจนต้นโตเต็มที่ (มีผลให้เห็น)', 'คลิก/แตะที่ต้นนั้น (ใช้ ✋ มือเปล่าหรือเครื่องมืออะไรก็ได้)', 'ผักเป็นของคนปลูก ถ้าไม่มาเก็บภายใน 1 วันในเกม คนอื่นเก็บได้'] },
    { id: 'sell',    ev: 'sell',      hint: 'ขายของที่ร้านเมล็ดพันธุ์ 🪙', text: 'ขายผลผลิตที่ร้านเมล็ดพันธุ์', coin: 20,
      how: ['เดินไปที่ร้านเมล็ดพันธุ์ 🌱 (ลูกศรชี้ทาง)', 'คลิก/แตะที่เคาน์เตอร์ร้านใต้หลังคาเขียว', 'ในหน้าร้าน เลื่อนลงไปที่ "ขาย" แล้วกดปุ่ม ขาย / ทั้งหมด'] },
    { id: 'fish',    ev: 'fish',      hint: 'ตกปลาริมสระ 🎣',            text: 'ตกปลา 1 ตัว', coin: 20,
      how: ['ซื้อเหยื่อที่ร้านตกปลา 🎣 (ไส้เดือนราคาถูก) แล้วกดช่อง 1 เลือก 🎣 เบ็ด (เมนูเดียวกันมีแถวให้เลือกเหยื่อ)', 'ยืนริมสระ คลิก/แตะที่น้ำเพื่อเหวี่ยงเบ็ด', 'พอขึ้น ❗ ให้กดตอนตัวชี้อยู่ในโซนเขียวของเกจ'] },
  ];
  // จุดหมายของลูกศรนำทางแต่ละข้อ (ช่อง x,y) • null = ไม่มีลูกศร
  const STARTER_GO = { dig: [10, 16], plant: [10, 16], water: [10, 16], harvest: [10, 16], sell: [22, 18], fish: [10, 22], buyfeed: [43, 24], feed: [48, 11], collect: [48, 11], sellprod: [43, 24], quest: null, sit: [32, 24] };
  // ความสำเร็จ (Achievement): stat = ตัวนับสะสมของผู้เล่น (นับจากเหตุการณ์ในเกม) • ได้เหรียญรางวัล และบางข้อปลดล็อกฉายาให้เลือกใช้ (title) • tier ใช้จัดกลุ่ม/ความเท่
  const ACH = [
    { id: 'harvest1',   e: '🌾', name: 'ต้นแรกของฉัน',     desc: 'เก็บเกี่ยวผลผลิตครั้งแรก',            stat: 'harvest', goal: 1,   coin: 10 },
    { id: 'harvest50',  e: '🌾', name: 'ชาวไร่มือทอง',      desc: 'เก็บเกี่ยวผลผลิต 50 ครั้ง',           stat: 'harvest', goal: 50,  coin: 60,   title: 'ชาวไร่มือทอง' },
    { id: 'harvest300', e: '🌽', name: 'เจ้าพ่อไร่นา',      desc: 'เก็บเกี่ยวผลผลิต 300 ครั้ง',          stat: 'harvest', goal: 300, coin: 300,  title: 'เจ้าพ่อไร่นา' },
    { id: 'fish1',      e: '🎣', name: 'ปลาตัวแรก',        desc: 'ตกปลาได้ครั้งแรก',                    stat: 'fish',    goal: 1,   coin: 10 },
    { id: 'fish40',     e: '🐟', name: 'ขาประจำริมสระ',     desc: 'ตกปลา 40 ตัว',                        stat: 'fish',    goal: 40,  coin: 70,   title: 'ขาประจำริมสระ' },
    { id: 'fish250',    e: '🐋', name: 'เซียนเบ็ดทอง',      desc: 'ตกปลา 250 ตัว',                       stat: 'fish',    goal: 250, coin: 350,  title: 'เซียนเบ็ดทอง' },
    { id: 'fishbig1',   e: '🦈', name: 'โชคดีได้ปลาใหญ่',   desc: 'ตกปลามีค่า (ขายได้ 55 ขึ้นไป) 1 ตัว',  stat: 'fishbig', goal: 1,   coin: 40 },
    { id: 'fishbig20',  e: '🐬', name: 'นักล่าปลายักษ์',    desc: 'ตกปลามีค่า 20 ตัว',                   stat: 'fishbig', goal: 20,  coin: 250,  title: 'นักล่าปลายักษ์' },
    { id: 'chop1',      e: '🪓', name: 'ขวานเล่มแรก',      desc: 'โค่นต้นไม้ครั้งแรก',                  stat: 'chop',    goal: 1,   coin: 10 },
    { id: 'chop40',     e: '🪵', name: 'ช่างตัดไม้',        desc: 'โค่นต้นไม้ 40 ต้น',                   stat: 'chop',    goal: 40,  coin: 80,   title: 'ช่างตัดไม้' },
    { id: 'mine1',      e: '⚒️', name: 'ก้าวแรกในถ้ำ',     desc: 'ขุดก้อนแร่ครั้งแรก',                  stat: 'mine',    goal: 1,   coin: 10 },
    { id: 'mine50',     e: '⛏️', name: 'นักขุดมือใหม่',    desc: 'ขุดก้อนแร่ 50 ก้อน',                  stat: 'mine',    goal: 50,  coin: 90,   title: 'นักขุดมือใหม่' },
    { id: 'mine300',    e: '💎', name: 'จอมเหมือง',        desc: 'ขุดก้อนแร่ 300 ก้อน',                 stat: 'mine',    goal: 300, coin: 400,  title: 'จอมเหมือง' },
    { id: 'chop200',    e: '🌲', name: 'จอมขวานแห่งป่า',    desc: 'โค่นต้นไม้ 200 ต้น',                  stat: 'chop',    goal: 200, coin: 350,  title: 'จอมขวานแห่งป่า' },
    { id: 'hard1',      e: '🟫', name: 'ไม้เนื้อแข็ง',       desc: 'หาไม้เนื้อแข็งได้ครั้งแรก',            stat: 'hardwood', goal: 1,  coin: 40 },
    { id: 'collect1',   e: '🥚', name: 'ไข่ใบแรก',          desc: 'เก็บผลผลิตจากสัตว์ครั้งแรก',           stat: 'collect', goal: 1,   coin: 10 },
    { id: 'collect40',  e: '🐔', name: 'พ่อบ้านฟาร์ม',      desc: 'เก็บผลผลิตสัตว์ 40 ครั้ง',             stat: 'collect', goal: 40,  coin: 80,   title: 'พ่อบ้านฟาร์ม' },
    { id: 'collect200', e: '🐄', name: 'ราชาปศุสัตว์',      desc: 'เก็บผลผลิตสัตว์ 200 ครั้ง',            stat: 'collect', goal: 200, coin: 350,  title: 'ราชาปศุสัตว์' },
    { id: 'feed30',     e: '🌾', name: 'ใจดีต่อสัตว์',       desc: 'ให้อาหารสัตว์ 30 ครั้ง',               stat: 'feed',    goal: 30,  coin: 60 },
    { id: 'cook1',      e: '🍳', name: 'เชฟมือใหม่',        desc: 'ทำอาหารจานแรก',                       stat: 'cook',    goal: 1,   coin: 20 },
    { id: 'cook25',     e: '👨‍🍳', name: 'เชฟประจำเมือง',     desc: 'ทำอาหาร 25 จาน',                      stat: 'cook',    goal: 25,  coin: 200,  title: 'เชฟประจำเมือง' },
    { id: 'sell10',     e: '🪙', name: 'พ่อค้าแม่ค้า',       desc: 'ขายของ 10 ครั้ง',                     stat: 'sell',    goal: 10,  coin: 30 },
    { id: 'sell150',    e: '💰', name: 'เจ้าสัวตลาดสด',     desc: 'ขายของ 150 ครั้ง',                    stat: 'sell',    goal: 150, coin: 300,  title: 'เจ้าสัวตลาดสด' },
    { id: 'allq1',      e: '📋', name: 'เควสครบวัน',        desc: 'ทำเควสประจำวันครบทุกข้อใน 1 วัน',      stat: 'allq',    goal: 1,   coin: 60 },
    { id: 'allq10',     e: '⭐', name: 'ขยันไม่มีวันหยุด',   desc: 'ทำเควสประจำวันครบทุกข้อ 10 วัน',       stat: 'allq',    goal: 10,  coin: 400,  title: 'ขยันไม่มีวันหยุด' },
    { id: 'arcplay5',   e: '🎮', name: 'นักเล่นตู้เกม',      desc: 'เล่นตู้เกมกับคนจริงจบ 5 เกม',          stat: 'arcplay', goal: 5,   coin: 40 },
    { id: 'arcwin5',    e: '🏆', name: 'เซียนตู้เกม',        desc: 'ชนะตู้เกมกับคนจริง 5 ครั้ง',           stat: 'arcwin',  goal: 5,   coin: 100,  title: 'เซียนตู้เกม' },
    { id: 'arcwin30',   e: '👑', name: 'แชมป์อาร์เคด',       desc: 'ชนะตู้เกมกับคนจริง 30 ครั้ง',          stat: 'arcwin',  goal: 30,  coin: 500,  title: 'แชมป์อาร์เคด' },
    { id: 'mentor3',    e: '🤗', name: 'พี่เลี้ยงใจดี',       desc: 'ทักคนใหม่แล้วเขาผ่านคู่มือเริ่มต้น 3 คน',  stat: 'mentor',  goal: 3,   coin: 100,  title: 'พี่เลี้ยงใจดี' },
    // ผู้อุปถัมภ์เมือง (2 พ.ย. 2026): ยอดลงขันตู้เซฟ + โครงการ/เทศกาลสะสม ให้ฉายาอย่างเดียว (coin 0 = ไม่สร้างเหรียญคืน) เป็นที่ใช้เงินเชิงสถานะของคนมีเงิน
    { id: 'give2k',     e: '🏛️', name: 'ผู้อุปถัมภ์เมือง',    desc: 'ลงขันให้เมืองรวม 2,000 เหรียญ (ยกเลิกตู้เซฟแล้ว ผ่านให้ทุกคน)', stat: 'give', goal: 2000,  coin: 0, title: 'ผู้อุปถัมภ์เมือง' },
    { id: 'give10k',    e: '🏛️', name: 'คหบดีใจบุญ',         desc: 'ลงขันให้เมืองรวม 10,000 เหรียญ (ยกเลิกตู้เซฟแล้ว ผ่านให้ทุกคน)',        stat: 'give', goal: 10000, coin: 0, title: 'คหบดีใจบุญ' },
    { id: 'give30k',    e: '🏛️', name: 'เสาหลักของเมือง',     desc: 'ลงขันให้เมืองรวม 30,000 เหรียญ (ยกเลิกตู้เซฟแล้ว ผ่านให้ทุกคน)',        stat: 'give', goal: 30000, coin: 0, title: 'เสาหลักของเมือง' },
    { id: 'trade1',     e: '🤝', name: 'พ่อค้าแลกเปลี่ยน',   desc: 'เทรดของกับผู้เล่นอื่นสำเร็จ',          stat: 'trade',   goal: 1,   coin: 30 },
    { id: 'sit1',       e: '🪑', name: 'พักผ่อนบ้าง',        desc: 'นั่งพักที่ลานกองไฟ',                  stat: 'sit',     goal: 1,   coin: 10 },
    { id: 'streak3',    e: '🔥', name: 'มาทุกวัน',          desc: 'เข้าเกมติดต่อกัน 3 วัน',               stat: 'streak',  goal: 3,   coin: 50 },
    { id: 'streak7',    e: '🌟', name: 'ชาวเมืองตัวจริง',    desc: 'เข้าเกมติดต่อกัน 7 วัน',               stat: 'streak',  goal: 7,   coin: 200,  title: 'ชาวเมืองตัวจริง' },
    { id: 'rich1k',     e: '💵', name: 'เศรษฐีน้อย',         desc: 'มีเหรียญในกระเป๋าถึง 1,000',          stat: 'wealth',  goal: 1000, coin: 50 },
    { id: 'rich10k',    e: '💎', name: 'เศรษฐีเมือง',        desc: 'มีเหรียญในกระเป๋าถึง 10,000',         stat: 'wealth',  goal: 10000, coin: 500, title: 'เศรษฐีเมือง' },
  ];
  // ภารกิจสัปดาห์แรก (GROWTH-PLAN N2): ข้อที่ d ปลดล็อกในวันที่ d นับจากวันแรกที่เข้าเกม (ทำย้อนหลังได้) • ข้อละ coin • ครบ 7 ข้อได้ฉายา + ของหายาก
  // ใช้กับบัญชีที่สร้างตั้งแต่ since เท่านั้น (คนเก่าเล่นผ่านมาแล้ว)
  const WEEK1 = { since: Date.parse('2026-10-25T00:00:00+07:00'), coin: 40, final: { coin: 150, item: 'furn_flag', title: 'ชาวเมืองรุ่นบุกเบิก' }, list: [
    { d: 1, ev: 'harvest', goal: 3, emoji: '🌾', text: 'เก็บเกี่ยวผัก 3 ครั้ง' },
    { d: 2, ev: 'collect', goal: 2, emoji: '🐔', text: 'ให้อาหารสัตว์แล้วเก็บไข่/นม 2 ครั้ง (อาหารสัตว์ที่ร้านปศุสัตว์)' },
    { d: 3, ev: 'chop', goal: 2, emoji: '🪓', text: 'โค่นต้นไม้ 2 ต้น (ขวานที่ร้านช่างไม้)' },
    { d: 4, ev: 'cook', goal: 1, emoji: '🍳', text: 'ทำอาหารที่ร้านอาหาร 1 จาน' },
    { d: 5, ev: 'hplace', goal: 3, emoji: '🏠', text: 'วางของแต่งบ้าน 3 ชิ้น (ปุ่ม 🏠 บ้านฉัน)' },
    { d: 6, ev: 'arcplay', goal: 1, emoji: '🎮', text: 'เล่นตู้เกมกับคนจริงจนจบ 1 ตา' },
    { d: 7, ev: 'help', goal: 3, emoji: '💛', text: 'ช่วยงานเมือง 3 ครั้ง (รดน้ำพืชที่แห้ง ให้อาหารสัตว์ที่หิว รักษาสัตว์ป่วย)' },
  ] };
  // อีเวนต์ประจำสัปดาห์ (GROWTH-PLAN N4) ช่วงที่คนเข้าเยอะ: dow = วัน (0 อาทิตย์ … 5 ศุกร์ 6 เสาร์) เวลาเริ่ม hour:min ยาว mins นาที
  // score: max = ค่าสูงสุดครั้งเดียว (ราคาปลาตัวใหญ่สุด) • distinct = จำนวนชนิดที่ต่างกัน • count = จำนวนครั้ง (เสมอกันดูจำนวนครั้ง) • แยกอันดับมือใหม่ (ระดับการเล่น < newbieLv)
  // รางวัล: ที่ 1 ของแต่ละกลุ่มได้ถ้วยรางวัล + แต้มตู้เกม • ที่ 2–3 ได้แต้มตู้เกม (ของโชว์/แต้ม ไม่ใช่เหรียญ)
  const EVENTS = { newbieLv: 15, prize: { item: 'furn_trophy', pts: [30, 15, 10] }, list: [
    { id: 'derby',   name: 'ดาร์บี้ตกปลา',  emoji: '🎣', dow: 5, hour: 21, min: 0, mins: 30, ev: 'fish',    score: 'max',      unit: 'ราคาปลาตัวใหญ่สุด' },
    { id: 'harvest', name: 'ไร่ใครขยัน',    emoji: '🌾', dow: 6, hour: 21, min: 0, mins: 60, ev: 'harvest', score: 'distinct', unit: 'ชนิดผักที่เก็บ' },
    { id: 'arcade',  name: 'ศึกตู้เกม',     emoji: '🎮', dow: 0, hour: 21, min: 0, mins: 60, ev: 'arcwin',  score: 'count',    unit: 'ครั้งที่ชนะคนจริง' },
  ] };
  // คู่มือบทที่ 2 "รู้จักอาชีพอื่น" (ต่อจากคู่มือ 6 ข้อ แยกสถานะ starter.c2 ไม่กระทบเกณฑ์ผ่านคู่มือเดิม): ตัดไม้ ขุดแร่ เลี้ยงสัตว์ ทำอาหาร • ทำข้อไหนก่อนก็ได้ ซ่อนป้ายได้ • การซื้อของ (ขวาน/อีเต้อ/อาหารสัตว์) รวมอยู่ในข้อ ลูกศรชี้ร้านก่อนแล้วค่อยชี้ที่ทำงาน (ดู guideGo ใน game.js)
  const STARTER2 = [
    { id: 'chop', ev: 'chop', hint: 'โค่นต้นไม้ 1 ต้น 🪓', text: 'ซื้อขวานแล้วโค่นต้นไม้ 1 ต้น', coin: 20,
      how: ['เดินไปร้านช่างไม้ 🪵 คลิก/แตะที่เคาน์เตอร์ แท็บ "อุปกรณ์" ซื้อ 🪓 ขวานหิน (🪙50)', 'กดช่องเครื่องมือด้านล่างจอ เลือก 🪓 ขวาน', 'คลิก/แตะที่ต้นไม้ (ลูกศรชี้ต้นที่ใกล้สุด) ตัวละครจะเดินไปฟันเอง ฟันหลายทีต้นถึงล้ม ได้ท่อนไม้ไปขายที่ร้านช่างไม้'] },
    { id: 'mine', ev: 'mine', hint: 'เข้าถ้ำขุดแร่ 1 ก้อน ⛏️', text: 'ซื้ออีเต้อแล้วขุดแร่ 1 ก้อน', coin: 25,
      how: ['เดินไปร้านช่างเหมือง ⚒️ คลิก/แตะที่เคาน์เตอร์ แท็บ "อุปกรณ์" ซื้ออีเต้อไม้ (🪙60)', 'เดินเข้าปากถ้ำตรงตีนภูเขาด้านบนซ้ายของแมพ (ลูกศรชี้ทาง) จะเข้าถ้ำชั้น 1', 'เลือกอีเต้อที่ช่องเครื่องมือ แล้วคลิก/แตะที่ก้อนแร่ 🪨 ขุดหลายทีจนแตก ได้หินไปขายที่ร้านช่างเหมือง (ออกจากถ้ำด้วยทางออกกลางผนังล่าง)'] },
    { id: 'feed', ev: 'feed', hint: 'ให้อาหารไก่ที่เล้า 🐔', text: 'ซื้ออาหารสัตว์แล้วให้อาหารไก่', coin: 15,
      how: ['เมืองมอบไก่ให้คุณ 1 ตัวแล้ว เดินไปร้านปศุสัตว์ 🐄 ซื้อ 🌾 อาหารสัตว์ (แท็บ "อุปกรณ์" อาหารไก่ 🪙5)', 'เลือกช่องอาหารด้านล่างจอ แล้วเดินเข้าเล้าไก่ (รั้วขวาบนของแมพ) คลิก/แตะที่ตัวไก่'] },
    { id: 'collect', ev: 'collect', hint: 'เก็บไข่จากไก่ 🥚', text: 'เก็บไข่/นมจากสัตว์', coin: 15,
      how: ['หลังให้อาหาร ไก่จะออกไข่ใน 25–45 วินาที (มี 🥚 ลอยเหนือหัว)', 'คลิก/แตะที่ไก่ตัวนั้นด้วยมือเปล่า ต้องเก็บภายใน 1 วันในเกม ไม่งั้นคนอื่นมาเก็บแทนได้'] },
    { id: 'cook', ev: 'cook', hint: 'ทำอาหาร 1 จานที่ร้านอาหาร 🍳', text: 'ทำอาหาร 1 จาน', coin: 15,
      how: ['เดินไปร้านอาหาร 🍜 คลิก/แตะที่เคาน์เตอร์ แท็บ "ทำอาหาร"', 'เลือกเมนูง่ายๆ เช่น 🥚 ไข่ต้ม (ใช้ไข่ 1 ฟอง) หรือ 🐟 ปลาเผาเกลือ (ใช้ปลา 1 ตัว) ค่าเตาเล็กน้อย กินเพิ่มความอิ่มหรือขายก็ได้'] },
  ];
  const STARTER2_FINAL = { coin: 100 }; // ครบบท 2 รับเหรียญ (ผู้เล่นระดับการเล่น ≥ 8 ข้ามบทนี้)
  const STARTER_FINAL = { coin: 150, items: ['furn_chair', 'furn_plant', 'lamp'] }; // 150 (เดิม 100 ตอนคู่มือมี 12 ข้อ) เงินช่วงแรกรวมใกล้เดิม
  // 60 วินาทีแรกของคนใหม่ (docs/plans/GROWTH-PLAN.md N1): กล่องของขวัญสุ่มของแต่งตัว 1 ชิ้น • เมล็ดเร่งโตสำหรับการปลูก quickSeeds ครั้งแรก (โตเร็ว ×quickMul) • ปลาตัวแรกในชีวิตเป็น firstFish
  // ต้อนรับจากเมือง: คนที่ออนไลน์ทักคนใหม่ได้ภายใน greetMs หลังเข้าเกมครั้งแรก (ไม่มีของ/เงิน ผู้ทักได้แต้มความดี greetPts)
  const NEWBIE = { gift: [...WEAR.hat, ...WEAR.acc].filter(i => i.price >= 60 && i.price <= 150).map(i => wearKey(WEAR.hat.includes(i) ? 'hat' : 'acc', i.id)), quickSeeds: 3, quickMul: 3, firstFish: 'koi', greetMs: 10 * 60 * 1000, greetPts: 1 };
  // สมุดสะสม: ได้ครบทุกชนิดในหมวดไหนรับรางวัลหมวดนั้น (ชนิดใหม่แต่ละชนิดได้ BOOK_ENTRY_COIN) rare = เฟอร์นิเจอร์หายากที่เป็นรางวัล
  const BOOK_ENTRY_COIN = 8;
  const BOOK = {
    fish: { name: 'ปลา',        emoji: '🐟', ids: FISH.filter(f => f.id !== 'boot').map(f => f.id), coin: 300, rare: 'statue' },
    crop: { name: 'พืชผล',      emoji: '🥬', ids: CROP_IDS(),                               coin: 250, rare: 'fountain' },
    furn: { name: 'เฟอร์นิเจอร์', emoji: '🛋️', ids: Object.keys(FURN).filter(k => !FURN[k].rare && !FURN[k].legacy),      coin: 400, rare: 'cat' },
    meal: { name: 'อาหาร',      emoji: '🍜', ids: MEALS.map(m => m.id),                              coin: 100, rare: 'flag' },
    ore:  { name: 'แร่',        emoji: '⛏️', ids: ORE_ORDER,                                    coin: 350 }, // 6 พ.ย. 2026: ครั้งแรกที่ขุดแร่แต่ละชนิด ได้ XP โบนัส (MINE.discover × XP แร่) + เหรียญสมุด ครบ 10 ชนิดได้รางวัลหมวด
    wood: { name: 'ไม้และของจากป่า', emoji: '🌳', ids: Object.keys(WOOD_ITEMS),                       coin: 300 }, // ไม่มีของหายาก (rare) ได้แค่เหรียญ
  };
  const bookInfo = (cat, id) => {
    if (cat === 'fish') { const f = FISH_ALL.find(x => x.id === id); return { emoji: f.emoji, name: f.name }; }
    if (cat === 'crop') return { emoji: CROPS[id].emoji, name: CROPS[id].name };
    if (cat === 'furn') return { emoji: FURN[id].emoji, name: FURN[id].name };
    if (cat === 'wood') return { emoji: WOOD_ITEMS[id].emoji, name: WOOD_ITEMS[id].name };
    if (cat === 'ore') return { emoji: ORES[id].emoji, name: ORES[id].name };
    const m = MEALS.find(x => x.id === id); return { emoji: m.emoji, name: m.name };
  };
  // เป้าหมายรายสัปดาห์ของเมือง: งานรวมของทุกคน (นับเหมือน Happy Village) ถึงเป้า base + per × จำนวนคนที่ลงมือสัปดาห์นี้ → คนที่มีส่วนร่วมอย่างน้อย minShare ครั้งรับรางวัลได้ (ไม่ให้รอรับฟรี)
  const WEEKLY = { maxShare: 0.5, base: 150, per: 100, minShare: 10, coin: 120 };
  const RARE = ['statue', 'fountain', 'cat', 'flag']; // วนเป็นรางวัลประจำสัปดาห์ / ครบ 7 วันติดต่อกัน
  // โรงงานช่างไม้ (ร้านช่างไม้): แปรรูปไม้ท่อนเป็นไม้กระดาน และประดิษฐ์เฟอร์นิเจอร์เอง (ถูกกว่าซื้อ + ได้ XP ช่างไม้) ของที่ทำได้แค่ช่างไม้: ลังไม้ ถังไม้ ป้ายชี้ทาง ตู้ไปรษณีย์ ตู้เครื่องมือ กระท่อมไม้
  // id = ไอเทมที่ได้ (1 ชิ้น), in = วัตถุดิบ, lv = เลเวลช่างไม้ที่ต้องมี
  const CRAFT = [
    { id: 'plank',         in: { log: 2 },                   lv: 1, xp: 4 },
    { id: 'furn_chair',    in: { log: 4 },                   lv: 1, xp: 7 }, // 2 พ.ย. 2026: ลดวัตถุดิบ ~ครึ่ง (เดิมแพงกว่าราคาของ) XP ลดตามสัดส่วน XP ต่อไม้เท่าเดิม
    { id: 'furn_crate',    in: { plank: 2 },                 lv: 1, xp: 9 }, // 22 พ.ย. 2026: สูตรประดิษฐ์ (ร้านไม่ขาย) (ซื้อถูกกว่าทำ) ลดวัตถุดิบเหลือ ~0.5–0.6 ของราคาร้าน XP ตามสัดส่วน
    { id: 'furn_table',    in: { log: 8 },                   lv: 2, xp: 14 },
    { id: 'furn_barrel',   in: { plank: 3 },                 lv: 2, xp: 13 },
    { id: 'furn_signpost', in: { plank: 2, log: 4 },         lv: 2, xp: 14 },
    { id: 'furn_shelf',    in: { log: 11 },                  lv: 3, xp: 18 },
    { id: 'furn_mailbox',  in: { plank: 5 },                 lv: 3, xp: 23 },
    { id: 'furn_toolbox',  in: { plank: 3, hardwood: 2 },    lv: 4, xp: 25 },
    { id: 'furn_bed',      in: { log: 12, hardwood: 2 },     lv: 5, xp: 28 },
    { id: 'furn_hut',      in: { plank: 9, hardwood: 6 },    lv: 6, xp: 60 },
    // จากไม้ชนิดใหม่ (B5): XP ≈ 0.27 ต่อเหรียญของวัตถุดิบ เท่ากับลังไม้
    { id: 'furn_screen_bamboo', in: { bamboo: 16 },            lv: 2, xp: 40 },
    { id: 'furn_stool',    in: { pinewood: 2 },               lv: 3, xp: 12 }, // lv ตามต้นที่ให้ไม้ (สน Lv3)
    { id: 'furn_armchair', in: { palmwood: 4, plank: 1 },     lv: 4, xp: 32 }, // มะพร้าว Lv4
    { id: 'furn_wardrobe', in: { teak: 6, plank: 2 },         lv: 5, xp: 85 }, // สัก Lv5
    { id: 'furn_dresser',  in: { goldwood: 5 },               lv: 6, xp: 81 },
    { id: 'furn_bedking',  in: { rosewood: 5, teak: 3 },      lv: 8, xp: 200 },
    // 2 พ.ย. 2026: เฟอร์นิเจอร์ที่เลิกขายในร้าน วัตถุดิบ ≈ 45–60% ของราคา XP ≈ 0.27 ต่อเหรียญของวัตถุดิบ
    { id: 'furn_nightstand',  in: { log: 5 },                   lv: 1, xp: 24 },
    { id: 'furn_screen_wood', in: { plank: 3, log: 2 },         lv: 1, xp: 56 },
    { id: 'furn_coffeetable', in: { bamboo: 7, log: 2 },        lv: 2, xp: 26 },
    { id: 'furn_bedsingle',   in: { pinewood: 8, plank: 1 },    lv: 3, xp: 56 },
    { id: 'furn_cupboard',    in: { palmwood: 6, plank: 2 },    lv: 4, xp: 64 },
    { id: 'furn_desk',        in: { teak: 5, plank: 1 },        lv: 5, xp: 66 },
  ];
  const furnCraftOnly = f => !!(f && !f.rare && (f.noshop || f.craft)); // เฟอร์นิเจอร์ที่ร้านไม่ขาย (ได้จากโรงช่างไม้เท่านั้น)
  const furnSell = k => { const f = FURN[k]; return !f || f.rare ? undefined : Math.floor(f.price * (furnCraftOnly(f) ? FURN_SELL_CRAFT : FURN_SELL)); }; // ราคาขายคืนระบบ
  const stallMin = k => { const f = /^furn_(\w+)$/.exec(k), b = tradeValue(k); return Math.max(1, Math.ceil(b * STALL.min), f && furnCraftOnly(FURN[f[1]]) ? furnSell(f[1]) : 0); }; // ราคาต่ำสุดที่แผง/เสนอซื้อ (ของประดิษฐ์เอง ห้ามต่ำกว่าราคาขายคืนระบบ กันซื้อถูกแล้วขายคืนปั๊มเงิน)
  const CRAFT_FEE = 0.2; // ค่าใช้โรงช่างไม้ = สัดส่วนของราคาเฟอร์นิเจอร์ที่ร้านเลิกขาย (FURN_CRAFT_ONLY) ครึ่งหนึ่งหายจากระบบ อีกครึ่งเข้ากองกลาง เหมือนค่าเตา
  const craftFee = id => { const m = /^furn_(\w+)$/.exec(id), f = m && FURN[m[1]]; return f ? Math.round(f.price * CRAFT_FEE) : 0; };
  // === WP-30 S1: โต๊ะแปรรูป (WORKSHOP) ===
  // maxN = ทำได้สูงสุดครั้งละกี่ชุด • st = สถานีและร้านที่ต้องอยู่ใกล้ • recipes = สูตรแปรรูปทั้งหมด
  const WORKSHOP = { maxN: 10, st: { forge: { shop: 'mine' }, bale: { shop: 'farm' } }, recipes: {} };
  for (const o of ORE_ORDER) { // สูตรหลอมแร่ 10 ชนิด
    WORKSHOP.recipes['forge_' + o] = { st: 'forge', skill: 'mine', lv: ORES[o].lv, in: { [o]: 3 }, out: { ['bar_' + o]: 1 }, fee: BARS[o].fee, ms: 2000, xp: 0 };
  }
  WORKSHOP.recipes['bale_carrot'] = { st: 'bale', skill: 'farm', lv: 1, in: { crop_carrot: 1 }, out: { hay: 1 }, fee: 0, ms: 1000, xp: 0, fresh: true };  // สูตรอัดแครอทเป็นหญ้าแห้ง
  WORKSHOP.recipes['bale_corn']   = { st: 'bale', skill: 'farm', lv: 3, in: { crop_corn: 1 },   out: { hay: 2 }, fee: 0, ms: 1000, xp: 0, fresh: true };  // สูตรอัดข้าวโพดเป็นหญ้าแห้ง
  function makeCheck(r, inv, n) { // ตรวจก่อนทำ: null = ผ่าน, string = ข้อความข้อผิดพลาด (ไม่ตรวจร้าน/คูลดาวน์)
    if (!Number.isInteger(n) || n < 1 || n > WORKSHOP.maxN) return `จำนวนต้องเป็น 1–${WORKSHOP.maxN}`;
    for (const [k, need] of Object.entries(r.in)) {
      const have = (inv && inv[k]) || 0;
      if (have < need * n) return `วัตถุดิบ ${k} ไม่พอ (มี ${have} ต้องการ ${need * n})`;
    }
    if (r.fee > 0 && ((inv && inv.coin) || 0) < r.fee * n) return `เหรียญไม่พอสำหรับค่าเตา (ต้องการ ${r.fee * n})`;
    return null;
  }
  const seatAt = (tx, ty) => SEATS.find(s => s.x === tx && s.y === ty) || null;
  const cinemaAt = () => false; // เลิกมีโรงหนังกลางแปลงแล้ว (ผังเมืองใหม่) ระบบฉายหนังเดิมยังค้างในโค้ด ไม่มีทางเข้า
  const CINEMA_CENTER = { x: 17 * TS, y: 35 * TS };
  const ARC_RANGE = 3.5;              // ระยะ (ช่อง) ที่ต้องอยู่ใกล้ตู้เกมถึงจะเปิด/นั่งเล่นได้ เดินห่างเกิน 3 ช่องจะถูกพาออกจากโต๊ะ
  const BETS = [0, 10, 50, 100, 500]; // ยอดเดิมพันที่เลือกได้ในตู้เกม
  const cabinetAt = (tx, ty) => { for (let i = 0; i < CABINETS.length; i++) if (CABINETS[i].x === tx && CABINETS[i].y === ty) return Object.assign({ idx: i }, CABINETS[i]); return null; };
  // ยานพาหนะ: ซื้อครั้งเดียว ขี่/ลงได้ที่ร้านยานพาหนะหรือกด V • speed = ตัวคูณความเร็วเดิน (เฉพาะในเมือง ในบ้านลงเดิน) • ขายคืนได้ 70%
  const HORN = { minGapMs: 60, perSec: 15, maxMs: 6000, tapMs: 350 }; // แตรกดค้าง: เว้นขั้นต่ำระหว่างข้อความแตรของคนเดียวกัน / เพดานข้อความต่อวินาที (เกินทิ้งเงียบ) / ดังต่อเนื่องสูงสุดต่อการกดครั้งเดียว / กดครั้งเดียวแบบไม่มี on ดังกี่ ms (เซิร์ฟเวอร์ตรวจ)
  const VEHICLES = { bike: { name: 'จักรยาน', emoji: '🚲', price: 300, speed: 1.2 }, scooter: { name: 'มอเตอร์ไซค์', emoji: '🛵', price: 1500, speed: 1.4 }, car: { name: 'รถยนต์', emoji: '🚗', price: 6000, speed: 1.6 } };
  const BOAT = { price: 3000, hull: { len: 96, wid: 44, r: 22, helm: { u: 0, v: 0 }, seats: [{ u: 34, v: 0 }, { u: -28, v: -12 }, { u: -28, v: 12 }], mast: { u: -6, v: 0, h: 38 } } }; // เรือ: ซื้อครั้งเดียวที่ร้านยานพาหนะ (itemInfo 'boat') ใช้ออกทะเลฟรี ขายคืนได้ 70% เหมือนของชิ้นเดียวอื่นๆ
  const WISH_EXTRA = Object.values(VEHICLES).map(v => ({ k: 'veh', p: v.price })).concat([{ k: 'boat', p: BOAT.price }]); // ที่ใช้เงินแบบซื้อครั้งเดียวที่เพิ่มในขั้น 2 (tools/econsim.js ใช้ทำรายการของที่อยากได้)
  // ร้านแต่ละสาย: buy = สินค้าที่ขาย, sell = คำนำหน้าไอเทมที่ร้านรับซื้อ
  const SHOPS = {
    farm:   { name: '🌱 ร้านเมล็ดพันธุ์', skill: 'farm',   buy: CROP_IDS().map(c => 'seed_' + c).concat(Object.keys(CANS).filter(t => CANS[t].price).map(t => 'can_' + t), Object.keys(HOES).filter(t => HOES[t].lv).map(t => 'hoe_' + t)), sell: ['crop_'] },
    fish:   { name: '🎣 ร้านตกปลา',      skill: 'fish',   buy: ['bait', 'bait_2', 'bait_3'].concat(Object.keys(RODS).filter(t => RODS[t].price).map(t => 'rod_' + t)),                sell: ['fish_'] },
    animal: { name: '🐄 ร้านปศุสัตว์',    skill: 'animal', buy: ['feed', 'hay', 'slop', 'nectar', 'medicine', 'animal_chicken', 'animal_duck', 'animal_cow', 'animal_sheep', 'animal_pig', 'animal_bee', 'animal_alpaca', 'animal_horse', 'animal_boar', 'animal_turkey', 'animal_goat'].concat(Object.keys(PAILS).filter(t => PAILS[t].lv).map(t => 'pail_' + t)), sell: ['egg', 'duck_egg', 'milk', 'wool', 'truffle', 'honey', 'alpaca_wool', 'horse_milk', 'chestnut', 'turkey_egg', 'goat_milk'] },
    pet:    { name: '🐾 ร้านสัตว์เลี้ยง', skill: null,     buy: Object.keys(COMPANIONS).map(c => 'pet_' + c).concat(['petfood', 'medicine']), sell: [] }, // ซื้อแล้วพาติดตัวไปไหนก็ได้ ขายคืนได้ 70%
    mine:   { name: '⚒️ ร้านช่างเหมือง', skill: 'mine',   buy: ['pick_1', 'pick_2', 'pick_3', 'pick_4', 'pick_5', 'pick_6', 'pick_7', 'pick_8', 'pick_9', 'pick_10', 'lamp', 'recall', ...ORE_ORDER.map(o => 'bar_' + o)], sell: Object.keys(ORES) }, // รับซื้อแร่ทุกชนิด; bar_* = วัสดุแปรรูปขายที่ร้านนี้
    wood:   { name: '🪓 ร้านช่างไม้',     skill: 'wood',   buy: Object.keys(AXES).map(t => 'axe_' + t), sell: [...Object.keys(WOOD_ITEMS), 'plank'] }, // รับซื้อของจากต้นไม้ทุกชนิด
    // ร้านยานพาหนะ (ขั้น 2 ใน ECONOMY-PLAN.md): ซื้อแล้วขี่ได้ในเมือง เดินเร็วขึ้นตาม VEHICLES.speed • เรือ ⛵ (BOAT) ซื้อครั้งเดียว ไม่ได้ขี่บนบก มีเรือ = ออกทะเลฟรีทุกเที่ยว (ไม่มี = จ่าย SEA.fee)
    vehicle: { name: '🚲 ร้านยานพาหนะ',  skill: null,     buy: Object.keys(VEHICLES).map(v => 'veh_' + v).concat(['boat']), sell: [] },
    weapon: { name: '⚔️ ร้านอาวุธ',      skill: null,     buy: Object.keys(WEAPON.sword).map(t => 'sword_' + t), sell: [] },
    armor:  { name: '🛡️ ร้านชุดเกราะ',   skill: null,     buy: Object.keys(ARMOR).map(t => 'armor_' + t), sell: [] },
    cloth:  { name: '👕 ร้านเสื้อผ้า',    skill: null,     buy: Object.keys(WEAR).flatMap(c => WEAR[c].filter(i => i.price > 0).map(i => wearKey(c, i.id))), sell: [] },
    food:   { name: '🍜 ร้านอาหาร',      skill: null,     buy: ['meal_bread'].concat(Object.keys(PANS).filter(t => PANS[t].lv).map(t => 'pan_' + t)), // 2 พ.ย. 2026: ขายแค่ขนมปัง (อาหารฉุกเฉิน + วัตถุดิบเบอร์เกอร์ปลา) อาหารอื่นทำเองที่ครัว เมนูอื่นใน MEALS ยังกินได้และยังแจกจากกองกลาง
                                                        sell: ['dish_'] },
    furn:   { name: '🛋️ ร้านเฟอร์นิเจอร์', skill: null,     buy: Object.keys(FURN).filter(f => !FURN[f].rare && !FURN[f].craft && !FURN[f].noshop && !FURN[f].legacy).map(f => 'furn_' + f), sell: ['furn_'] }, // รับซื้อเฟอร์นิเจอร์ในกระเป๋า (ที่ยังไม่ได้วาง) คืนที่ SELLBACK ของราคา
  };

  // ข้อมูลของแต่ละไอเทม: buy/sell = ราคา, lv + skill = เงื่อนไขเลเวลตอนซื้อ
  function itemInfo(k) { const i = itemInfo0(k), fk = dishBase(k); if (i && FOOD[fk]) i.food = FOOD[fk]; return i; }
  function itemInfo0(k) {
    let wm = /^wear_(shirt|pants|hat|acc)_(\w+)$/.exec(k);
    if (wm) { const it = WEAR[wm[1]].find(x => x.id === wm[2]); return it ? { name: it.name, emoji: WEAR_CATS[wm[1]].emoji, buy: it.price, once: true, cat: 'wear', wear: { cat: wm[1], id: it.id } } : null; }
    wm = /^meal_(\w+)$/.exec(k);
    if (wm) { const ml = MEALS.find(x => x.id === wm[1]); return ml ? { name: ml.name, emoji: ml.emoji, buy: ml.price, cat: 'food' } : null; }
    if (k.startsWith('dish_')) { const d = dishParse(k); return d ? { name: d.q ? `${d.r.name} ✦${d.q}` : d.r.name, emoji: d.r.emoji, sell: cookSell(d.r, d.q), cat: 'food', dishQ: d.q } : null; } // ✦N = ระดับวัตถุดิบ (ใช้ของแพงขึ้น ขายแพงขึ้น)
    if (WOOD_ITEMS[k]) { const w = WOOD_ITEMS[k]; return { name: w.name, emoji: w.emoji, sell: w.sell, cat: 'wood' }; }
    if (ORES[k]) { const o = ORES[k]; return { name: o.name, emoji: o.emoji, sell: o.sell, cat: 'ore' }; }
    { const bm = /^bar_(.+)$/.exec(k); if (bm && BARS[bm[1]]) { const o = bm[1], B = BARS[o]; return { name: BAR_NAMES[o], emoji: BAR_EMOJI[o], buy: B.shop, std: B.std, cat: 'bar', ore: o }; } } // WP-30: วัสดุแปรรูป — ไม่มี sell (ขายระบบไม่ได้)
    const pm = /^pick_(\d+)$/.exec(k);
    if (pm && PICKS[pm[1]]) return { name: PICKS[pm[1]].name, emoji: PICK_EMOJI[pm[1]], buy: PICKS[pm[1]].price, lv: PICKS[pm[1]].lv, skill: 'mine', once: true, cat: 'gear', pick: +pm[1] };
    if (Object.hasOwn(JM_ITEMS, k)) return { name: JM_ITEMS[k].name, emoji: JM_ITEMS[k].emoji, once: true, cat: 'mat' }; // ของป่า ไม่ขาย/ไม่เทรด
    if (k === 'plank') return { name: 'ไม้กระดาน', emoji: '🟧', sell: 44, cat: 'wood' }; // 22 พ.ย. 2026: 58→44 (ไม้ท่อน 2 ท่อน = 36 ขายแปรรูปได้ +22% ไม่ใช่ +61% และไม่มีค่าโรงช่าง)
    if (k === 'recall') return { name: `ตั๋ววาปกลับกองไฟ (ใช้ในถ้ำชั้น ${MINE.recall.minFloor} ขึ้นไป วาปกลับเมืองทันที ใช้แล้วหมด 1 ใบ/ครั้ง)`, emoji: '🎫', buy: MINE.recall.price, cat: 'tool' };
    if (k === 'lamp') return { name: 'ตะเกียง/ไฟฉาย (สว่างรอบตัว 5 ช่อง)', emoji: '🔦', buy: 120, once: true, cat: 'gear' }; // ซื้อได้ที่ร้านช่างเหมือง (ใช้ส่องถ้ำ) หรือได้จากรางวัลคู่มือเริ่มต้น • ขายต่อไม่ได้
    if (k === 'medicine') return { name: 'ยารักษาสัตว์', emoji: '💊', buy: 20, cat: 'feed' };
    const fm = /^furn_(\w+)$/.exec(k);
    if (fm) return FURN[fm[1]] ? { name: FURN[fm[1]].name, emoji: FURN[fm[1]].emoji, buy: FURN[fm[1]].price, sell: furnSell(fm[1]), std: furnCraftOnly(FURN[fm[1]]) ? FURN[fm[1]].price : undefined, cat: 'furn', furn: fm[1] } : null; // std = ราคามาตรฐานที่แผงฝากขาย (ของทำเองอย่างเดียว ใช้ราคาเต็ม ช่างไม้จึงขายได้กำไร)
    const cm = /^can_(\d+)$/.exec(k);
    if (cm && CANS[cm[1]] && CANS[cm[1]].price) { const c = CANS[cm[1]]; return { name: `${c.name} (น้ำ ${c.cap} ครั้ง • ดินเปียก ${c.wet / 1000} วิ)`, emoji: c.emoji, buy: c.price, lv: c.lv, skill: 'farm', once: true, cat: 'gear', can: +cm[1] }; }
    const gm = /^(hoe|pail|pan)_(\d+)$/.exec(k); // WP-23
    if (gm) { const G = { hoe: [HOES, HOE_EMOJI, 'farm'], pail: [PAILS, PAIL_EMOJI, 'animal'], pan: [PANS, PAN_EMOJI, 'cook'] }[gm[1]], g = G[0][gm[2]]; if (g && g.lv) return { name: g.name, emoji: G[1][gm[2]], buy: g.price, lv: g.lv, skill: G[2], once: true, cat: 'gear', [gm[1]]: +gm[2] }; }
    let am = /^axe_(\d+)$/.exec(k);
    if (am && AXES[am[1]]) return { name: AXES[am[1]].name, emoji: AXE_EMOJI[am[1]], buy: AXES[am[1]].price, lv: AXES[am[1]].lv, skill: 'wood', once: true, cat: 'gear', axe: +am[1] };
    const swm = /^sword_(\d+)$/.exec(k);
    if (swm && WEAPON.sword[swm[1]]) return { name: WEAPON.sword[swm[1]].name + ' (ใช้ฟันมอนสเตอร์ในป่าดงดิบ)', emoji: SWORD_EMOJI[swm[1]], buy: WEAPON.sword[swm[1]].price, once: true, cat: 'gear', sword: +swm[1] };
    const arm = /^armor_(\d+)$/.exec(k);
    if (arm && ARMOR[arm[1]]) return { name: ARMOR[arm[1]].name + ' (ยังไม่ลดดาเมจ)', emoji: ARMOR_EMOJI[arm[1]], buy: ARMOR[arm[1]].price, once: true, cat: 'gear', armor: +arm[1] };
    if (k === 'egg')  return { name: 'ไข่ไก่', emoji: '🥚', sell: 20, cat: 'animal' };
    if (k === 'duck_egg') return { name: 'ไข่เป็ด', emoji: '🥚', sell: 30, cat: 'animal' };
    if (k === 'wool') return { name: 'ขนแกะ', emoji: '🧶', sell: 60, cat: 'animal' };
    if (k === 'milk') return { name: 'นมวัว', emoji: '🥛', sell: 55, cat: 'animal' };
    if (k === 'feed') return { name: 'อาหารไก่', emoji: '🌾', buy: 11, cat: 'feed' }; // WP-21: ราคาอาหารเดิม 5/12/15/10 (ไก่/หญ้า/หมู/ผึ้ง) → 11/24/30/20 เป็นตัวลดกำไรต่อรอบ (ราคาผลผลิตไข่/นมเดิมคงไว้ เชฟใช้)
    if (k === 'hay')  return { name: 'หญ้าแห้ง (อาหารวัว)', emoji: '🌿', buy: 24, std: 44, cat: 'feed' }; // std = มูลค่ามาตรฐานแผง (E0 H2) ร้านยังขาย 24
    if (k === 'slop') return { name: 'อาหารหมู', emoji: '🥣', buy: 30, cat: 'feed' };
    if (k === 'nectar') return { name: 'น้ำหวานดอกไม้ (อาหารผึ้ง)', emoji: '🌼', buy: 20, cat: 'feed' };
    if (k === 'honey') return { name: 'น้ำผึ้ง', emoji: '🍯', sell: 35, cat: 'animal' }; // WP-21: เดิม 80 (สูงกว่านมวัวที่ปลดทีหลัง ทำให้ผึ้ง Lv2 ได้เกินชาวนาหลายเท่า)
    if (k === 'truffle') return { name: 'เห็ดทรัฟเฟิลป่า', emoji: '🍄', sell: 85, cat: 'animal' }; // เดิม 110
    if (k === 'alpaca_wool') return { name: 'ขนอัลปากา', emoji: '🧵', sell: 150, cat: 'animal' }; // เดิม 95
    if (k === 'horse_milk') return { name: 'นมม้า', emoji: '🍼', sell: 175, cat: 'animal' }; // เดิม 110
    if (k === 'turkey_egg') return { name: 'ไข่ไก่งวง', emoji: '🪺', sell: 110, cat: 'animal' }; // ตั้งต้น 120
    if (k === 'goat_milk') return { name: 'นมแพะ', emoji: '🧉', sell: 135, cat: 'animal' }; // ตั้งต้น 150
    if (k === 'chestnut') return { name: 'เกาลัดป่า', emoji: '🌰', sell: 200, cat: 'animal' };
    if (k === 'bait') return { name: 'เหยื่อตกปลา (ไส้เดือน)', emoji: '🪱', buy: BAIT_PRICE, cat: 'tool', bait: 1 };
    const bm = /^bait_(\d)$/.exec(k);
    if (bm && BAITS[bm[1]]) { const b = BAITS[bm[1]]; return { name: `เหยื่อ${b.name} (ปลาแพงขึ้น)`, emoji: b.emoji, buy: b.price, lv: b.lv, skill: 'fish', cat: 'tool', bait: +bm[1] }; }
    let m = /^rod_(\d+)$/.exec(k);
    if (m && RODS[m[1]] && RODS[m[1]].price) return { name: RODS[m[1]].name, emoji: ROD_EMOJI[m[1]], buy: RODS[m[1]].price, lv: RODS[m[1]].lv, skill: 'fish', once: true, cat: 'gear' };
    if (k === 'petfood') return { name: 'อาหารสัตว์เลี้ยง (+' + PETCARE.food + ' อิ่ม)', emoji: '🦴', buy: 8, cat: 'feed' };
    if (k === 'boat') return { name: 'เรือ (ขับออกทะเลใหญ่ ฟรี)', emoji: '⛵', buy: BOAT.price, once: true, cat: 'gear' };
    m = /^veh_(\w+)$/.exec(k);
    if (m && VEHICLES[m[1]]) { const v = VEHICLES[m[1]]; return { name: `${v.name} (เร็วขึ้น ${Math.round((v.speed - 1) * 100)}%)`, emoji: v.emoji, buy: v.price, once: true, cat: 'gear', veh: m[1] }; }
    m = /^pet_(\w+)$/.exec(k);
    if (m && COMPANIONS[m[1]]) { const c = COMPANIONS[m[1]]; return { name: c.name + ' ' + petStatText(m[1]), emoji: c.emoji, buy: c.price, once: true, cat: 'pet', pet: m[1] }; }
    m = /^animal_(\w+)$/.exec(k);
    if (m && ANIMALS[m[1]]) { const a = ANIMALS[m[1]]; return { name: 'ซื้อ' + a.name + 'เพิ่ม', emoji: a.emoji, buy: a.price, lv: a.lv, skill: 'animal', animal: m[1], cat: 'animalbuy' }; }
    const i = k.indexOf('_'), a = k.slice(0, i), b = k.slice(i + 1);
    if (a === 'seed' && CROPS[b]) return { name: 'เมล็ด' + CROPS[b].name, emoji: CROPS[b].emoji, buy: CROPS[b].seed, lv: CROPS[b].lv, skill: 'farm', cat: 'seed' };
    if (a === 'crop' && CROPS[b]) return { name: CROPS[b].name, emoji: CROPS[b].emoji, sell: CROPS[b].sell, cat: 'crop' };
    if (a === 'fish') { const f = FISH_ALL.find(f => f.id === b); if (f) return { name: f.name, emoji: f.emoji, sell: f.sell, cat: 'fish' }; }
    return null;
  }
  // ขายของที่ซื้อมาคืนร้านได้ในราคา 70% ของราคาซื้อ (เฉพาะของชิ้นเดียวที่ซื้อครั้งเดียว: เสื้อผ้า คันเบ็ด ขวาน ตะเกียง)
  // frac = สัดส่วนความทนที่เหลือของอุปกรณ์ (ทนเหลือ ÷ ทนเต็มของระดับนั้น) ไม่ใส่ = 1 (ราคาเต็ม 70%) • ต่ำสุด SELLBACK_MIN_FRAC กันขายคืนของพังแล้วซื้อใหม่ถูกกว่าซ่อม
  const SELLBACK_MIN_FRAC = 0.1;
  const sellbackValue = (k, frac) => { const i = itemInfo(k); if (!(i && i.once && i.buy)) return 0; const f = Number.isFinite(frac) ? Math.max(SELLBACK_MIN_FRAC, Math.min(1, frac)) : 1; return Math.floor(i.buy * SELLBACK * f); };
  // ของที่เทรดได้: ไม่ใช่เหรียญ ไม่ใช่ของชิ้นเดียวที่ผูกกับตัว (เสื้อผ้า คันเบ็ด ขวาน ตะเกียง) ไม่ใช่สัตว์ที่ซื้อ
  const tradeValue = k => { const i = itemInfo(k); return i ? (i.std || i.sell || i.buy || 0) : 0; };
  // มูลค่าสินทรัพย์ในกระเป๋า (ไม่นับเหรียญ) สำหรับป้ายอันดับเศรษฐี: เฟอร์นิเจอร์ = ราคาร้านเต็ม (เท่า houseScore) • อุปกรณ์/ยานพาหนะ/สัตว์เลี้ยง/เสื้อผ้า (ของชิ้นเดียว) = ราคาซื้อเต็ม • ของขายได้ (ปลา แร่ ผลผลิต อาหาร) = ราคาขายฐาน • ของที่ขายคืนไม่ได้ (เมล็ด เหยื่อ อาหารสัตว์) ไม่นับ
  const holdingsValue = inv => { let v = 0; for (const [k, n] of Object.entries(inv || {})) { if (k === 'coin' || !(n > 0)) continue; const i = itemInfo(k); if (!i) continue; const f = /^furn_(\w+)$/.exec(k); v += n * (f && FURN[f[1]] ? FURN[f[1]].price : i.once && i.buy ? i.buy : i.sell || 0); } return v; };
  // ----- ที่เก็บของในบ้าน (HOME.store): คลังรวมต่อชนิดตู้ ไม่ผูกกับตู้แต่ละใบ • cold = ตู้เย็น (เฉพาะของเสียได้ อายุเดิน ×mul) • box = ลัง/ตู้ (ของไม่เสียที่ไม่ใช่ once) • ตัวเลขทั้งหมดแก้ที่นี่ที่เดียว
  const HOME = {
    store: {
      // 21 พ.ย. 2026 (tools/homesim.js, docs/reports/home-storage-sim.md): เดิม mul 0.25 × 60 × สูงสุด 4 ใบ (240 ชิ้น) ซิมแล้วกำไรสุทธิ/ชม.จากการตุนรอตลาดฟื้นเพิ่มชาวนา +50% (ถึง +61%) เฉลี่ยทุกอาชีพ +21% และดัน G2 (240÷60 นาที/วัน) เป็น 2.54 เกินกรอบ 2.5 • ตอนนี้ 0.4 × สูงสุด 2 ใบ (120 ชิ้น): ชาวนา +29% เฉลี่ยทุกอาชีพ +12% ≈ ตู้เย็นเดิม (ชะลอทั้งกระเป๋า ×0.5 ไม่จำกัดจำนวน +11%) G2 2.45–2.51 • ผลหลักมาจาก "ความจุ" มากกว่า mul (ตลาดฟื้นเฉพาะตอนออนไลน์ ตุนได้เกิน 1 รอบวันก็พอ) จึงจำกัดที่จำนวนใบ ไม่ใช่ปรับ mul อย่างเดียว
      cold: { furn: { fridge: 60 }, max: 2, mul: 0.4, accept: 'fresh', name: 'ตู้เย็น', emoji: '❄️' },
      box: { furn: { crate: 80, cupboard: 60, dresser: 60, toolbox: 60, barrel: 40, nightstand: 20 }, max: 6, accept: 'dry', name: 'คลังของ', emoji: '📦' },
    },
    near: 4,            // เปิดคลังได้เมื่อยืนห่างตู้ไม่เกินกี่ช่อง
    openMs: 150,        // เว้นระยะระหว่างคำสั่งเปิดคลัง
    // ความสบายของบ้าน (ไม่ให้เหรียญ/XP/ราคา): คิดจากเฟอร์นิเจอร์ "ชนิดไม่ซ้ำ" ที่วาง ชิ้นละ pts แล้วตัดเพดานต่อหมวด FURN.cat (วางต้นไม้ 300 ต้นก็ได้ 1) • ขั้นตามเกณฑ์ tiers • sitMul = คูณอัตราอิ่มตอนนั่ง/นอนในบ้าน (ขั้น 0 = ×1 เท่าเดิม)
    comfort: {
      pts: { def: 1, lux: 2, luxPrice: 900, rare: 3 },
      cap: { living: 6, bedroom: 6, kitchen: 6, decor: 6, study: 4, craft: 4, rare: 4, divider: 2 },
      tiers: [0, 6, 14, 24], names: ['โล่ง', 'อยู่สบาย', 'อบอุ่น', 'บ้านในฝัน'], emoji: '🏠', sitMul: [1, 1.5, 2, 2.5],
    },
    // บัฟ 😴 หลับสบาย: นอนเตียงบ้านตัวเองต่อเนื่อง lieMs → ความหิวลดช้าลง (คูณ mul) นาน mins[ขั้น] นาที (ต่อเวลาได้ ไม่สะสม ไม่ซ้อนกับ BUFFS.hunger)
    rest: { lieMs: 60000, mul: 0.75, mins: [0, 15, 25, 35], name: 'หลับสบาย', emoji: '😴' },
    // ชุดห้อง: slots = ต้องมีเฟอร์นิเจอร์อย่างน้อย 1 ชนิดจากแต่ละช่อง (any) • ครบ = ได้ผล: eatMul กินในบ้านอิ่มเพิ่ม • restMul บัฟหลับสบายนานขึ้น • sitTier นั่ง(ไม่ใช่นอน)นับเป็นขั้นสูงขึ้น • comfort บวกคะแนนความสบาย
    sets: {
      kitchen: { name: 'ครัว', emoji: '🍳', desc: 'กินในบ้านอิ่มเพิ่ม 20%', eatMul: 1.2, slots: [{ any: ['fridge'] }, { any: ['stove'] }, { any: ['counter', 'sink'] }] },
      bedroom: { name: 'ห้องนอน', emoji: '🛏️', desc: 'บัฟหลับสบายนานขึ้น 1.5 เท่า', restMul: 1.5, slots: [{ any: ['bed', 'bedsingle', 'bedking'], label: 'เตียง' }, { any: ['nightstand', 'dresser', 'wardrobe'] }, { any: ['lantern', 'floorlamp'], label: 'โคมไฟ' }] },
      living: { name: 'นั่งเล่น', emoji: '🛋️', desc: 'นั่งพักฟื้นไวขึ้นอีกขั้น', sitTier: 1, slots: [{ any: ['chair', 'sofa', 'armchair', 'stool'], label: 'ที่นั่ง' }, { any: ['coffeetable', 'table'] }, { any: ['tv', 'fireplace', 'piano'] }] },
      study: { name: 'มุมอ่านหนังสือ', emoji: '📚', desc: 'ความสบาย +2', comfort: 2, slots: [{ any: ['desk'] }, { any: ['officechair'] }, { any: ['shelf', 'computer', 'globe'] }] },
    },
    migrate: { ageMul: 0.5 }, // ย้ายตู้เย็นเดิม: อายุของในกระเป๋าคูณเท่านี้ครั้งเดียว (ความสดที่เห็นไม่กระโดด)
    msg: {
      far: 'ไกลเกินไป เดินเข้าไปใกล้ตู้ก่อนนะ', mine: 'เปิดคลังได้เฉพาะในบ้านของตัวเองนะ', full: 'ตู้เต็มแล้ว หยิบออกหรือวางตู้เพิ่มก่อนนะ',
      rested: (min) => `😴 หลับสบาย! ความหิวลดช้าลงไป ${min} นาที`,
      no: 'ของชิ้นนี้เก็บในตู้นี้ไม่ได้นะ', blocked: n => `ตู้ยังมีของ ${n} ชิ้น หยิบออกก่อนหรือวางตู้เพิ่มนะ`,
      migrated: '🧊 ตู้เย็นเก็บของได้จริงแล้ว! กด Space/A ที่ตู้เย็นในบ้านเพื่อเก็บของสด ในตู้จะสดนานกว่าเดิมมาก (ส่วนของในกระเป๋าเสื่อมปกติ เราปรับอายุให้ครั้งเดียวแล้วนะ)',
    },
  };
  // ของที่เก็บในคลัง pool ได้ไหม: cold = ของเสียได้ • box = ของไม่เสีย ไม่ใช่ coin/once/สัตว์/สัตว์ที่ซื้อ
  const storeAccepts = (pool, k) => {
    if (typeof pool !== 'string' || !Object.prototype.hasOwnProperty.call(HOME.store, pool) || typeof k !== 'string' || !/^[a-z0-9_]{1,48}$/.test(k) || k === 'coin') return false;
    const i = itemInfo(k); if (!i || typeof i !== 'object' || !i.name) return false;
    if (HOME.store[pool].accept === 'fresh') return perishable(k);
    return !perishable(k) && !i.once && !i.animal && i.cat !== 'pet' && i.cat !== 'animalbuy' && i.cat !== 'wear';
  };
  // ความจุของ pool จากเฟอร์นิเจอร์ที่วางอยู่ (items = houses[key].items): ตู้ชนิดนั้นนับสูงสุด max ใบ (เอาใบจุมากสุดก่อน)
  const storeCap = (items, pool) => {
    const d = HOME.store[pool]; if (!d) return 0;
    const caps = []; for (const it of Object.values(items || {})) if (it && d.furn[it.f] > 0) caps.push(d.furn[it.f]);
    caps.sort((a, b) => b - a); return caps.slice(0, d.max).reduce((a, b) => a + b, 0);
  };
  // อายุจริงของกองในคลังเย็น (มิลลิวินาที) = (at−tv) + (now−at)×r ไม่คิดย้อนหลังเมื่ออัตราเปลี่ยน (ไม่ติดลบ)
  const storeAge = (tv, pool, now) => Math.max(0, (pool.at - tv) + (now - pool.at) * pool.r);
  const storeValue = store => { let v = 0; if (store && typeof store === 'object') for (const n of Object.keys(HOME.store)) if (store[n] && typeof store[n].inv === 'object') v += holdingsValue(store[n].inv); return v; };
  // ความสบายของบ้านจากเฟอร์นิเจอร์ที่วาง (items = houses[key].items) → { v, tier, sets:[{id,have,need,done,miss[],txt}], eatMul, restMul, sitTier }
  const houseComfort = items => {
    const C = HOME.comfort, seen = new Set(), by = {}, has = new Set();
    for (const it of Object.values(items || {})) {
      if (!it || !FURN[it.f]) continue; has.add(it.f); if (seen.has(it.f)) continue; seen.add(it.f);
      const d = FURN[it.f], pts = (d.rare || d.cat === 'rare') ? C.pts.rare : d.price >= C.pts.luxPrice ? C.pts.lux : C.pts.def;
      by[d.cat] = (by[d.cat] || 0) + pts;
    }
    let v = 0; for (const c of Object.keys(by)) v += Math.min(by[c], C.cap[c] || 0);
    const sets = []; let eatMul = 1, restMul = 1, sitTier = 0;
    for (const id of Object.keys(HOME.sets)) {
      const D = HOME.sets[id], miss = []; let have = 0;
      for (const sl of D.slots) { if (sl.any.some(f => has.has(f))) have++; else miss.push(sl.label || sl.any.map(f => FURN[f].name).join('/')); }
      const done = miss.length === 0, o = { id, have, need: D.slots.length, done, miss };
      o.txt = `${D.emoji} ${D.name} ${have}/${o.need}` + (done ? ` ครบแล้ว (${D.desc})` : ` ขาด${miss.join(', ')}`);
      sets.push(o);
      if (done) { if (D.eatMul) eatMul = Math.max(eatMul, D.eatMul); if (D.restMul) restMul = Math.max(restMul, D.restMul); if (D.sitTier) sitTier = Math.max(sitTier, D.sitTier); if (D.comfort) v += D.comfort; }
    }
    let tier = 0; for (let i = 0; i < C.tiers.length; i++) if (v >= C.tiers[i]) tier = i;
    return { v, tier, sets, eatMul, restMul, sitTier };
  };
  // คูณอัตราอิ่มตอนนั่ง/นอนในบ้านตามขั้นความสบาย (นั่งได้ขั้นเพิ่มจากชุดนั่งเล่น นอนไม่ได้)
  const sitMulOf = (cm, lie) => HOME.comfort.sitMul[Math.min(HOME.comfort.sitMul.length - 1, (cm ? cm.tier : 0) + (cm && !lie ? cm.sitTier : 0))] || 1;
  // นาทีของบัฟหลับสบายที่จะได้ตอนนอนในบ้านนี้ (ขั้นความสบาย × restMul ของชุดห้องนอน)
  const restMinutes = cm => Math.round((HOME.rest.mins[cm ? cm.tier : 0] || 0) * (cm ? cm.restMul : 1));
  // หมวดของ (ชุดเดียวใช้ทั้งกระเป๋า/ที่เก็บ/ร้าน): คำนวณจาก cat + perishable ไม่แก้ cat เดิม
  const KINDS = [
    { id: 'fresh', emoji: '🥬', name: 'ของสด' }, { id: 'food', emoji: '🍱', name: 'อาหาร' }, { id: 'material', emoji: '🪵', name: 'วัตถุดิบ' },
    { id: 'farm', emoji: '🌱', name: 'ของใช้ฟาร์ม' }, { id: 'supply', emoji: '🎣', name: 'ของใช้สิ้นเปลือง' }, { id: 'tool', emoji: '🧰', name: 'เครื่องมือ' },
    { id: 'wear', emoji: '👕', name: 'เสื้อผ้า' }, { id: 'furn', emoji: '🛋️', name: 'เฟอร์นิเจอร์' }, { id: 'other', emoji: '🎒', name: 'อื่นๆ' },
  ];
  const kindOf = k => {
    const i = typeof k === 'string' ? itemInfo(k) : null, c = i && i.name && i.cat; if (!c) return 'other'; // i.name กัน key แปลก (เช่น __proto__)
    if (c === 'food') return 'food';
    if (perishable(k)) return 'fresh';
    if (c === 'wood' || c === 'ore' || c === 'bar' || c === 'animal') return 'material';
    if (c === 'seed' || c === 'feed') return 'farm';
    if (c === 'tool') return 'supply';
    if (c === 'gear') return 'tool';
    if (c === 'wear') return 'wear';
    if (c === 'furn') return 'furn';
    return 'other'; // pet animalbuy crop ที่ไม่เสีย ฯลฯ
  };
  // กลุ่มตามอาชีพ (ย้ายตัวเนื้อจาก fleaGrpOf ใน game.js ผลเท่าเดิมทุก key): farm animal fish wood ore chef other
  const jobOf = k => {
    const i = itemInfo(k), c = i && i.cat;
    if (c === 'crop' || c === 'seed') return 'farm';
    if (c === 'animal' || c === 'feed') return 'animal';
    if (c === 'fish' || (i && i.bait)) return 'fish';
    if (c === 'wood' || /^furn_/.test(k)) return 'wood';
    if (c === 'ore') return 'ore';
    if (c === 'food') return 'chef';
    return 'other';
  };
  const isTradable = k => { if (typeof k !== 'string' || k === 'coin') return false; const i = itemInfo(k); return !!(i && !i.once && !i.animal && tradeValue(k) > 0); };
  const shopSells = (kind, key) => !!SHOPS[kind] && SHOPS[kind].sell.some(p => key === p || (p.endsWith('_') && key.startsWith(p)));
  const shopAt = (tx, ty) => { for (const b of BUILDINGS) if (b.counter.length && tx >= b.x0 && tx <= b.x1 && ty >= b.y0 && ty <= b.y1) return b.kind; return null; }; // กดที่ไหนก็ได้บนตัวอาคารร้าน (ประตูคือจุดที่ใช้วัดระยะ)

  function cropStage(tile) {
    const c = CROPS[tile.c]; if (!c) return 0;
    return tile.g >= c.time ? 3 : Math.floor(tile.g / c.time * 3);
  }

  // เฟรมภาพ 8 ระยะ (0–6: เพาะ→พร้อมเก็บ) ตามสัดส่วนเวลาโต 0/8/20/40/60/80/100% • ระยะ 0–3 ที่ใช้ตัดสินกติกา (cropStage) ไม่เปลี่ยน
  const CROP_FRAME_AT = [0, 0.08, 0.2, 0.4, 0.6, 0.8, 1];
  function cropFrame(tile) {
    const c = CROPS[tile.c]; if (!c) return 0;
    const r = Math.min(1, (tile.g || 0) / c.time); let f = 0;
    for (let i = 0; i < CROP_FRAME_AT.length; i++) if (r >= CROP_FRAME_AT[i]) f = i;
    return f;
  }

  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function makeMap(opts) { // opts.bare = ภูมิประเทศล้วน ไม่วางร้าน/ตู้/ต้นไม้ลาน (ใช้ตรวจว่าตำแหน่งใหม่ซ้อนน้ำ รั้ว ผา ฯลฯ ไหม)
    const bare = !!(opts && opts.bare);
    const m = Array.from({ length: H }, () => new Array(W).fill(T.GRASS));
    const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) m[y][x] = v; };
    const setIfGrass = (x, y, v) => { if (m[y] && m[y][x] === T.GRASS) m[y][x] = v; };
    const road = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) setIfGrass(x, y, T.PATH); };
    const fence = (x0, y0, x1, y1) => {
      for (let x = x0; x <= x1; x++) { set(x, y0, T.FENCE); set(x, y1, T.FENCE); }
      for (let y = y0; y <= y1; y++) { set(x0, y, T.FENCE); set(x1, y, T.FENCE); }
    };
    // สระน้ำใหญ่ + ชายหาด
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x - 43) / 12, dy = (y - 38) / 5, d = dx * dx + dy * dy;
      if (d < 1) m[y][x] = T.WATER; else if (d < 1.45) m[y][x] = T.SAND;
    }
    // บ่อน้ำ (well) ใต้แปลงผัก: ตักน้ำรดผักได้ ไม่ต้องเดินไปสระใหญ่
    for (let x = 8; x <= 13; x++) { set(x, 23, T.WATER); set(x, 24, T.WATER); }
    for (let x = 7; x <= 14; x++) { set(x, 22, T.SAND); set(x, 25, T.SAND); }
    for (let y = 23; y <= 24; y++) { set(7, y, T.SAND); set(14, y, T.SAND); }
    // ถนน / ลานปูหิน (ผังเมือง v3): ถนนหลักรูปกากบาท ตัดกันที่ลานกองไฟ • เหนือ = ที่ราบ Arcade/เทศกาล (ขึ้นบันได) • ตะวันตก = แปลงผัก+บ่อ
    // • ตะวันออก = เล้าสัตว์ 3 แถว • ใต้ = สระใหญ่ • ตะวันตกเฉียงใต้ = ป่า (ร้านช่างไม้) • เหนือถนนหลัก = แถวร้าน + บ้านหลังใหญ่ + ร้านช่างเหมือง
    road(24, 1, 41, 7);                                       // ลานตู้เกม (Arcade Hub) บนที่ราบเหนือ
    road(16, 9, 45, 9);                                       // ทางเลียบหน้าผา: ปากถ้ำ → บันได → เล้าสัตว์
    road(33, 9, 34, 33);                                      // ถนนสายกลาง เหนือ→ใต้ (บันได → ลานกองไฟ → ชายสระ)
    road(19, 19, 45, 20);                                     // ถนนหลักตะวันออก–ตะวันตก (ประตูแปลงผัก → เล้าสัตว์)
    road(24, 9, 24, 15); road(24, 15, 32, 15);                // ทางหน้าร้านช่างเหมือง + ทางหน้าบ้านหลังใหญ่
    road(35, 14, 44, 14);                                     // ซอยร้านค้า (ร้านเฟอร์นิเจอร์/ยานพาหนะ) ออกถนนสายกลางและทางเล้าสัตว์
    road(26, 21, 40, 30);                                     // ลานกองไฟกลางเมือง
    road(41, 21, 41, 32); road(39, 31, 45, 32);               // ทางข้างลานไปร้านปศุสัตว์/สัตว์เลี้ยง และลงสะพานริมสระ
    road(12, 29, 25, 30);                                     // ทางเข้าป่า (ร้านช่างไม้) จากลานกองไฟ
    road(45, 9, 45, 31);                                      // ทางเลียบเล้าสัตว์ฝั่งตะวันตก
    road(45, 8, 62, 8);                                       // ทางเดินระหว่างแถวบนสุด (ไก่งวง/แพะ) กับแถวไก่/เป็ด/หมู แทนหน้าผาช่วงเหนือเล้า
    road(46, 15, 62, 16); road(46, 24, 62, 25);               // ทางเดินระหว่างเล้า 3 แถว
    // หน้าผาเหนือ (บันได x32–35) แบ่งที่ราบ Arcade ออกจากตัวเมือง • เลิกใช้หน้าผาตะวันออก (เล้าสัตว์อยู่ระดับเดียวกับเมือง เดินถึงง่าย)
    for (let x = 0; x < 45; x++) set(x, 8, (x >= 32 && x <= 35) ? T.STAIR : T.CLIFF); // x45 ขึ้นไปไม่มีหน้าผา: เล้าขยายขึ้นที่ราบเหนือ (เดินจากเล้าขึ้นที่ราบได้)
    for (let y = 1; y <= 7; y++) for (let x = MINE.hill.x0; x <= MINE.hill.x1; x++) if (hillAt(x, y)) set(x, y, T.CLIFF); // ภูเขาถ้ำบนที่ราบเหนือ
    for (const x of MINE.door) set(x, MINE.y, T.MOUTH);       // ปากถ้ำเหมืองตีนภูเขา (เดินเข้า = เข้าถ้ำ)
    // รั้ว + ประตู
    fence(FARM.x0 - 1, FARM.y0 - 1, FARM.x1 + 1, FARM.y1 + 1); set(10, FARM.y1 + 1, T.PATH); set(11, FARM.y1 + 1, T.PATH); set(FARM.x1 + 1, 19, T.PATH); set(FARM.x1 + 1, 20, T.PATH); // ประตูสวน: กลางล่าง (ไปบ่อน้ำ) + ขวาล่าง (ไปถนนหลัก)
    for (const P of Object.values(PENS)) { fence(P.x0 - 1, P.y0 - 1, P.x1 + 1, P.y1 + 1); for (const [x, y] of P.gate.concat(P.gateR)) set(x, y, T.PATH); }
    for (const [x, y] of BEE.trees) set(x, y, T.TREE);
    for (const [x, y] of BEE.hives) set(x, y, T.BUILD); // รังผึ้ง (ลัง) เดินผ่านไม่ได้
    for (let y = HOUSE_BLD.y0; y <= HOUSE_BLD.y1; y++) for (let x = HOUSE_BLD.x0; x <= HOUSE_BLD.x1; x++) set(x, y, T.BUILD); // บ้านหลังใหญ่ + ขั้นหน้าประตู
    for (const x of [HOUSE_DOOR.x - 1, HOUSE_DOOR.x, HOUSE_DOOR.x + 1]) set(x, HOUSE_DOOR.y, T.PATH);
    // อาคารและเคาน์เตอร์
    if (!bare) for (const b of BUILDINGS) {
      if (b.kind !== 'sign') for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) set(x, y, T.BUILD); // ป้าย Arcade เป็นป้ายลอย เดินผ่านได้ (แตะได้จากพื้นที่ป้าย)
      for (const [x, y] of b.counter) set(x, y, T.SHOP);
    }
    // แถวยืนหน้าประตูปูทางทุกร้าน ให้ต่อกับถนน ร้านจะได้ไม่ลอยอยู่กลางหญ้า
    if (!bare) for (const b of BUILDINGS) if (b.counter.length) for (let x = b.x0; x <= b.x1; x++) setIfGrass(x, b.y1 + 1, T.PATH);
    if (!bare) for (const c of CABINETS) set(c.x, c.y, T.SHOP); // ตู้เกมเป็นช่องที่เดินผ่านไม่ได้ แต่ใช้งานได้จากช่องติดกัน
    if (!bare) { set(ATM.x, ATM.y, T.SHOP); set(RANKBOARD.x, RANKBOARD.y, T.SHOP); set(BOARD.x, BOARD.y, T.SHOP); set(LUCKY.x, LUCKY.y, T.SHOP); set(FLEA.x, FLEA.y, T.SHOP); } // กระดานข่าว + ตู้เซฟกองกลาง
    if (!bare) set(FIRE.x, FIRE.y, T.BUILD);                    // กองไฟ (เดินผ่านไม่ได้)
    // ต้นไม้ขอบแมพ + กระจายในที่ว่าง
    for (let x = 0; x < W; x++) { set(x, 0, T.TREE); set(x, H - 1, T.TREE); }
    for (let y = 0; y < H; y++) { set(0, y, T.TREE); set(W - 1, y, T.TREE); }
    for (const P of Object.values(PENS)) for (const [x, y] of P.edgeR) set(x, y, T.PATH); // แถบทางเดินแคบที่ขอบ x63 ต่อประตูขวาของเล้าคอลัมน์ขวาสุดเข้าถนน (ทับต้นไม้ขอบ)
    if (!bare) { for (let y = JGATE.y0; y <= JGATE.y1; y++) for (let x = JGATE.x0; x <= JGATE.x1; x++) set(x, y, T.LANDMARK); for (let y = JGATE.y0; y <= JGATE.y1; y++) for (let x = JGATE.door[0]; x <= JGATE.door[2]; x++) set(x, y, T.PATH); } // ซุ้มประตูป่าดงดิบที่ขอบล่าง: เสา 2 ข้างทึบ ช่องกลางเดินลอดลงไปทับแนวต้นไม้ขอบ (เดินทับช่อง door = เข้าป่า)
    const r = rng(11);
    const reserved = [[2, 9, 20, 26], [19, 9, 34, 33], [35, 9, 46, 34], [21, 0, 63, 8], [29, 30, 57, 45], [44, 8, 63, 46], [10, 27, 26, 31]]; // ที่โล่งของเมือง (ต้นไม้ขึ้นได้ที่ป่าตะวันตกเฉียงใต้ ที่ราบเหนือฝั่งซ้าย และมุมตะวันออกเฉียงใต้)
    for (let i = 0; i < 330; i++) {
      const x = 1 + Math.floor(r() * (W - 2)), y = 1 + Math.floor(r() * (H - 2));
      if (reserved.some(b => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3])) continue;
      setIfGrass(x, y, T.TREE);
    }
    if (!bare) for (let y = GROVE.glade.y1 + 1; y <= GROVE.glade.y1 + 2; y++) for (let x = GROVE.glade.door[0]; x <= GROVE.glade.door[2]; x++) if (m[y][x] === T.TREE) m[y][x] = T.GRASS; // เปิดทางเดินหน้าประตูหอ (ต้นไม้สุ่มเดิมที่ทับอยู่ถอนออก)
    if (!bare) for (let x = GROVE.glade.x0 - 2; x <= GROVE.glade.x1 + 3; x++) if (m[GROVE.glade.y1 + 3][x] === T.TREE) m[GROVE.glade.y1 + 3][x] = T.GRASS; // ถอนต้นไม้สุ่มบนแถวใต้ป่า (y7) ให้เดินตะวันออก-ตะวันตกผ่านใต้หอได้ ไม่งั้นป่าปิดทางไปสวนฝั่งซ้าย
    if (!bare) for (let y = GROVE.glade.y0; y <= GROVE.glade.y1; y++) for (let x = GROVE.glade.x0; x <= GROVE.glade.x1; x++) if (m[y][x] === T.TREE) m[y][x] = T.GRASS; // ลานหญ้าที่ตั้งหอเดิม ถอนต้นไม้สุ่มที่ทับออก
    if (!bare) for (const [x, y] of groveCells(m)) m[y][x] = T.TREE; // ป่ารอบหอคอย 100 ชั้น ปลูกเต็มทุกช่องว่าง (เว้นทางเดินหน้าประตู)
    for (let y = 1; y <= 7; y++) for (let x = MINE.hill.x0; x <= MINE.hill.x1; x++) if (m[y][x] === T.TREE) m[y][x] = T.GRASS; // ไม่มีต้นไม้ทับภาพภูเขาถ้ำ
    return m;
  }

  // สิ่งก่อสร้างจากโครงการพัฒนาเมือง (PROJECTS): ยอดลงขันครบเป้าเมื่อไร ก็แปลงช่องบนแมพตามตารางนี้ทันที
  // server กับ client เรียก applyProject ตัวเดียวกัน (server ใช้คุมการเดินตัน/ทะลุ client ใช้วาดภาพ) เพิ่มโครงการใหม่ = เพิ่มแถวใน STRUCTS
  const BRIDGE = { x0: 43, y0: 34, x1: 44, y1: 42 };                        // สะพานไม้กว้าง 2 ช่อง พาดเหนือ(y33)→ใต้(y43) กลางสระ
  const JGATE = { x0: 30, y0: 43, x1: 33, y1: 45, door: [31, 45, 32, 45] }; // ซุ้มประตูป่าดงดิบที่ขอบล่างของเมือง (ย้ายจากหอคอยมุมซ้ายบน 22 พ.ย. 2026) • เสา x30 กับ x33 ช่วง y43–45 เป็น T.LANDMARK ทึบ • ช่อง x31–32 y43–45 เป็น T.PATH ลอดซุ้มลงล่าง • เดินทับช่อง door (y45) = เข้าป่าอัตโนมัติ • กด Action/แตะช่องใดๆ ใน jgateAt ก็เข้าได้ • ยืนหน้าซุ้มที่แถว y42
  // ป่ารอบหอคอย (20 พ.ย. 2026): ต้นไม้ล้อมหอเต็มไม่มีช่องว่าง กรอบ x0-2..x1+2 • y0-1..y1+2 เว้นทางเดินหน้าประตู 2 ช่อง (x10–11, y5–6) • ตัดได้เหมือนต้นไม้ปกติ แต่ งอกคืนที่เดิมเองทีละต้นทุก regrowMs (จำกัดอัตราไม่ให้เป็นที่ปั่นไม้) ไม่นับเข้าเพดานต้นไม้ในแมพ ไม่โดนถอนตามโควตา
  const GROVE = { regrowMs: 15000, clear: 1.2, glade: { x0: 9, y0: 2, x1: 12, y1: 4, door: [10, 4, 11, 4] } }; // regrowMs = งอกคืนได้ 1 ต้นต่อรอบ • clear = ห่างผู้เล่นกี่ช่องถึงงอกได้ • glade = ลานหญ้าเปล่ากลางป่า (ที่ตั้งหอคอยเดิม ย้ายประตูป่าไปขอบล่างแล้ว เหลือเป็นป่าล้อมลานโล่ง) door = ทางเดินเข้าลาน
  const groveWalk = (x, y) => { const g = GROVE.glade; return x >= g.door[0] && x <= g.door[2] && y > g.y1 && y <= g.y1 + 2; }; // ทางเดินหน้าลาน (ไม่ปลูก)
  const groveRect = (x, y) => { const g = GROVE.glade; return x >= g.x0 - 2 && x <= g.x1 + 2 && y >= g.y0 - 1 && y <= g.y1 + 2 && !(x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1) && !groveWalk(x, y); };
  const groveCells = m => { const out = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (groveRect(x, y) && (m[y][x] === T.GRASS || m[y][x] === T.TREE)) out.push([x, y]); return out; }; // เฉพาะช่องหญ้า/ต้นไม้ (ไม่ทับหิน บ้าน ฯลฯ)
  const groveHas = (x, y) => groveRect(x, y);
  const jgateAt = (tx, ty) => tx >= JGATE.x0 && tx <= JGATE.x1 && ty >= JGATE.y0 && ty <= JGATE.y1;
  const LIGHTHOUSE = { x0: 48, y0: 36, x1: 49, y1: 39 };                    // ประภาคาร 2x4 ช่อง ตั้งกลางน้ำในสระฝั่งขวา (ฐานหินตัน ยืนจากน้ำได้)
  const ISLAND = { x0: 39, y0: 37, x1: 41, y1: 39, walk: { x: 42, y: 38 } }; // เกาะทราย 3x3 ข้างสะพาน + ทางไม้สั้นๆ ต่อกับสะพาน
  // ออกทะเล: เรือที่ท่าบนเกาะลึกลับ (ช่องท่า = SHOP) พาไปฉากทะเล (ฉากเดียวกับถ้ำแต่ชั้น floor=99) ยืนบนดาดฟ้าเรือแล้วตกปลาทะเลลึก • หมดเวลา ms กัปตันพากลับเกาะ
  const SEA = { floor: 99, fee: 200, ms: 15 * 60e3, minFishLv: 3, dock: { x: 39, y: 38 }, ret: { x: 40, y: 38 }, deck: { x0: 29, y0: 21, x1: 35, y1: 23 }, exit: { x: 28, y: 22 }, spawn: { x: 32.5 * TS, y: 22.5 * TS } };
  const isSea = f => f === SEA.floor;
  // ทะเลใหญ่ (SEA-PLAN ช่วง A): คนมี "เรือ" ขับเรือเองฟรี • ฉากชั้น 98 ใช้ระบบฉากเดียวกับถ้ำ • ช่องแล่นได้ = T.CAVE (วาดเป็นน้ำ เดินได้/โยนเบ็ดได้) เกาะ/หินโสโครกและขอบแมพ = T.ROCK ทางกลับท่า = T.MOUTH (แล่นถึง = กลับเกาะ)
  // 7 พ.ย. 2026: คนมีเรือ = ออกได้ทุกเวลา ไม่จำกัดเวลา • คนไม่มีเรือ = เช่าเรือ (แทนแพ) ร้านเปิด 06:00 ปิด 19:00 (hours.from–end) เช่าได้ถึง hours.to ครบกำหนดตอนปิด กัปตันพากลับ • 1 ชม.เกม = CLOCK_MS/24 • castRange = ระยะโยนเบ็ดสูงสุดจากเรือ (ช่อง) • speed = ตัวคูณความเร็วเรือ
  const OCEAN = { floor: 98, spawn: { x: 5.5 * TS, y: 23.5 * TS }, exit: { x: 1, y0: 21, y1: 25 }, speed: 1.35, castRange: 7, hours: { from: 6, to: 17, end: 19 }, anytime: false };
  const isOcean = f => f === OCEAN.floor, isSeaScene = f => isSea(f) || isOcean(f);
  const oceanHour = now => ((now % CLOCK_MS) / CLOCK_MS * 24 + 6) % 24; // เวลาเกมตอนนี้ (ชั่วโมง 6–30) สูตรเดียวกับนาฬิกาฝั่งเว็บ
  function oceanWindow(now) { // เรือเช่า (คนไม่มีเรือ): { ok, ms, why } ร้านเช่าเปิด 06:00 ปิด 19:00 เวลาเกม เช่าได้ถึง 17:00 (เหลือ ≥ 2 นาที) ครบกำหนดตอนร้านปิด • คนมีเรือของตัวเองไม่ใช้ฟังก์ชันนี้ (ออกได้ทุกเวลา ไม่จำกัดเวลา)
    const H = OCEAN.hours, h = oceanHour(now);
    if (OCEAN.anytime) return { ok: true, ms: 8 * 60e3 };
    if (h >= H.end || h < H.from) return { ok: false, why: '🌙 ร้านเช่าเรือปิดอยู่ (เปิด 06:00–19:00 เวลาเกม ดูนาฬิกามุมขวาบน) • ซื้อเรือของตัวเองออกได้ทุกเวลา' };
    if (h >= H.to) return { ok: false, why: '🌇 ร้านเช่าเรือใกล้ปิดแล้ว (ปิด 19:00) เช่าตอนนี้ได้เวลาน้อยเกินไป รอรอบหน้า • ซื้อเรือของตัวเองออกได้ทุกเวลา' };
    return { ok: true, ms: Math.round((H.end - h) * CLOCK_MS / 24) };
  }
  const oceanLayout = (() => { // เกาะและแนวปะการัง สร้างแบบกำหนดผลตายตัว (เซิร์ฟเวอร์กับหน้าเว็บได้เหมือนกัน)
    let c = null;
    return () => {
      if (c) return c;
      const R = rng(20261103), islands = [], reefs = [], far = (x, y, r, list, gap) => list.every(o => Math.hypot(o.x - x, o.y - y) > o.r + r + gap);
      for (let t = 0; islands.length < 9 && t < 400; t++) {
        const x = 14 + Math.floor(R() * (W - 18)), y = 5 + Math.floor(R() * (H - 10)), r = 1.6 + R() * 2.2;
        if (x < 20 && Math.abs(y - OCEAN.spawn.y / TS) < 9) continue; // เปิดทางหน้าท่าเรือ
        if (far(x, y, r, islands, 4)) islands.push({ x, y, r });
      }
      for (let t = 0; reefs.length < 7 && t < 400; t++) {
        const x = 15 + Math.floor(R() * 32), y = 6 + Math.floor(R() * (H - 12)), r = 3 + R() * 2.5;
        if (far(x, y, r, islands, 1) && far(x, y, r, reefs, 1)) reefs.push({ x, y, r });
      }
      return (c = { islands, reefs });
    };
  })();
  function makeOceanMap() {
    const m = Array.from({ length: H }, () => new Array(W).fill(T.CAVE)), L = oceanLayout();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x === 0 || y === 0 || x === W - 1 || y === H - 1) m[y][x] = T.ROCK; // ขอบแมพ
    for (const o of L.islands) for (let y = Math.floor(o.y - o.r); y <= Math.ceil(o.y + o.r); y++) for (let x = Math.floor(o.x - o.r); x <= Math.ceil(o.x + o.r); x++) if (m[y] && m[y][x] === T.CAVE && x > 1 && y > 1 && x < W - 2 && y < H - 2 && (x - o.x) ** 2 + (y - o.y) ** 2 <= o.r * o.r) m[y][x] = T.ROCK;
    for (let y = OCEAN.exit.y0; y <= OCEAN.exit.y1; y++) m[y][OCEAN.exit.x] = T.MOUTH;
    return m;
  }
  // ===== JUNGLE ===== ป่าดงดิบ (แผน docs/plans/jungle-map.md ข้อ 15): ฉากพิเศษในระบบฉากถ้ำ p.scene='@cave97' (ต่อจาก OCEAN 98 / SEA 99 ห้ามให้ถ้ำเหมืองขยายเกิน 96 ชั้น) ไม่ใช่เหมือง: ไม่มีแร่/ตั๋ว/HUD ถ้ำ
  // ผัง 64x46 ตายตัว (ไม่สุ่ม) ตัวอักษร: # ดงทึบ t ต้นไม้เดี่ยว (ต้นไม้ T.TREE ตัดไม่ได้ ไม่มีชนิด) . พื้นป่า T.CAVE = ถนน T.PATH ~ ลำธาร T.WATER F ที่ข้ามตื้น (T.SAND เดินได้) H สะพาน T.BRIDGE T หอคอย T.LANDMARK C ของในค่าย S ศาลเจ้า R ซากวิหาร K ต้นตะเคียน (T.BUILD ทึบ) E ทางออก T.MOUTH (ขอบบน) h จุดสมุนไพร (พื้นเดินได้ ตำแหน่งอยู่ใน herbs)
  const JUNGLE = {
    floor: 97, open: true, // open=false: ประตูในเมืองขึ้น 'เร็วๆ นี้' (ผู้ดูแลวาปได้) • เปิดจริง = true
    spawn: { x: 31.5 * TS, y: 5.5 * TS }, // จุดเกิด (ช่อง 31,5) กลางค่ายหน้าป่า
    exit: { x0: 30, x1: 33, y0: 0, y1: 1 }, // ทางออก T.MOUTH ขอบบน (เดินขึ้นไปถึง = กลับหน้าประตูเมือง)
    tower: { x0: 9, y0: 36, x1: 12, y1: 38, door: { x: 11, y: 39 } }, // หอคอยล่างซ้าย ยืนหน้าประตูที่ช่อง door
    safe: [{ id: 'camp', x0: 24, y0: 2, x1: 39, y1: 9 }, { id: 'shrine', x0: 34, y0: 24, x1: 40, y1: 28 }, { id: 'tower', x0: 3, y0: 32, x1: 20, y1: 43 }], // เขตปลอดภัย (ขั้น J4+ มอนสเตอร์ไม่เข้า)
    zones: [{ id: 'easy', y0: 3, y1: 14 }, { id: 'mid', y0: 15, y1: 28 }, { id: 'hard', y0: 29, y1: 43 }], // ย่านความยากไล่บนลงล่าง (ใช้เลือกชนิดมอนสเตอร์ ไม่ใช่กำแพง)
    mon: { on: true, respawnMs: 90000, leash: 7, spots: [['jslime', 24, 14], ['jslime', 12, 9], ['jslime', 46, 12], ['jwasp', 52, 25], ['jwasp', 8, 26], ['jsnake', 14, 29], ['jsnake', 54, 36], ['jstump', 28, 41], ['jstump', 46, 41], ['jslime', 59, 7], ['jslime', 20, 6], ['jslime', 44, 28], ['jwasp', 27, 27], ['jwasp', 56, 28], ['jsnake', 30, 33], ['jsnake', 37, 39], ['jstump', 38, 32], ['jstump', 58, 40]] }, // มอนสเตอร์ 18 ตัว (เท่าตัวจากเดิม 9 • 22 พ.ย. 2026) [ชนิด, x, y ช่องบ้าน] • on=false: ปิดมอนสเตอร์/ต่อสู้/สมุนไพรทั้งหมด (ป่าเปล่า) • leash = รัศมีจุดบ้าน (ช่อง) ไล่เกินแล้วเลิกกลับบ้าน • ห่างผู้เล่นตอนเกิดใช้ CREATURE.spawnGap
    lucky: { x: 38, y: 6 }, // ต้นตะเคียนผูกผ้าสามสีในค่าย (ช่อง K ทึบ) หันหา/แตะแล้วกด Action = ขอเลขเด็ด (ระยะขอ ≤ askR ช่อง ซื้อ ≤ buyR ช่อง)
    luckyAskR: 2, luckyBuyR: 3,
    sign: { x: 28, y: 7 }, // ป้าย "🏡 กลับหมู่บ้าน" ในค่าย (ช่อง C) หันหาแล้วกด Action = ออกจากป่า
    herbMs: 120000, herbN: 1, // พุ่มสมุนไพรเกิดใหม่หลังเก็บกี่ ms (ใน RAM) • ได้ jherb กี่ชิ้นต่อครั้ง
    herbs: [[8, 8], [54, 10], [14, 15], [48, 16], [10, 26], [56, 27], [22, 26], [40, 29], [8, 34], [52, 31], [24, 41], [58, 40]], // จุดสมุนไพร 12 จุด (ระบบเก็บทำขั้น J6)
    rows: [
      '##############################EEEE##############################',
      '##############################EEEE##############################',
      '#####.##.##.##.###.#####................#...##.######.#t##.#####',
      '##..#.####..##...#######...CCC.............#.#.##..#..####...###',
      '####......t..........t.....CCC..........................t...#.##',
      '###.t..t.........t.................C.......................t..##',
      '###.....#.t...t.......................K.......................##',
      '####.t......................C................................###',
      '####....h...t................................................###',
      '##.t...........................==.......t.t..t..........t....###',
      '##....t....................###.==.#####...............h...t#####',
      '##.#........t..t............##.==.####.....................#####',
      '####...t.t.tt...............##.==.####...t..t...........t.######',
      '####.....t#...............tt.#.==.t.t.......t........t....######',
      '####tt.....#..........t........==...t...##.....tt........#######',
      '####..tt......h.....t..........==.......###.......###.t#########',
      '###.....t...t....tt..#.........==......#####.t..h.##############',
      '##.......t.t.tt...######tt.t...===...t.########...##############',
      '###.tt...t....t.#########t.....====.t..#########################',
      '###........t...###########......===...t..##################.####',
      '###......t..t..############......==.....t.#################.####',
      '###~~FFFFF~~~~~~~~~~~~~~~~~FFFFHHFFF~~~~~~~~~~~~~FFFFFF~~~~~~###',
      '##.~~FFFFF~~~~~~~~~~~~~~~~~FFFFHHFFF~~~~~~~~~~~~~FFFFFF~~~~~~###',
      '####..tt..t..#############.....====......t.#####################',
      '##..t......t.#############.....===..........##########t.########',
      '###.....t...t...t####...##.....==...SS......t#######..tt.#######',
      '####......h.t......##.h........==...SS........##.t....t...######',
      '####.........t................===.....................t.h.######',
      '###.......t...t......t.......====..............t...........t####',
      '####...t.......t.t..........====........h.........t........t####',
      '##.#....tt..t..............====.............................####',
      '###................tt.....====......................h.##########',
      '###......................====.........................##########',
      '###......................===.............t....RRR....######t.t##',
      '##......h............t..===...................RRR....####...#.##',
      '##.....................====..tt....t.................###..t.t###',
      '##.......TTTT.........====...........................#........##',
      '##.......TTTT......======....................................###',
      '###......TTTT.....======...................tt...####........#.##',
      '###..............====.........RRR............t.t####........####',
      '##t.........========..#.......RRR...........t..######.....h.####',
      '###.........=======..##.h..................t...######........###',
      '###..................##...............##.#.#..#t######.####..###',
      '##...................#####.............#..#.###.#########.#..###',
      '################################################################',
      '################################################################',
    ],
  };
  const isJungle = f => f === JUNGLE.floor;
  const isMineFloor = f => Number.isInteger(f) && f >= 1 && f <= MINE.floors; // ชั้นถ้ำเหมืองจริง (ไม่ใช่ทะเล 98/99 ไม่ใช่ป่า 97) ใช้ตัดสินว่าวางแร่/มีตั๋ว/HUD ถ้ำไหม
  const JUNGLE_TILE = { '#': T.TREE, t: T.TREE, '.': T.CAVE, h: T.CAVE, '=': T.PATH, '~': T.WATER, F: T.SAND, H: T.BRIDGE, T: T.LANDMARK, C: T.BUILD, S: T.BUILD, R: T.BUILD, K: T.BUILD, E: T.MOUTH };
  function makeJungleMap() { return JUNGLE.rows.map(r => Array.from(r, c => JUNGLE_TILE[c])); }
  // มอนสเตอร์ป่า (J4–J5, docs/plans/jungle-map.md ข้อ 4): โหมด AI เดิมของ creatures • ตัวเลขร่าง รอ economy-designer ซิม • dmg = HP ที่ตีเรา wind = ง้าง ms spd = ×ความเร็วคน aggro/reach = ช่อง xp = XP นักสู้ตอนฆ่า drop = ของตกต่อคนที่ตีโดน armor = ถูกตีไม่สะดุ้ง (ท่าที่ง้างอยู่ไม่ถูกยกเลิก)
  const JUNGLE_MON = {
    jslime: { name: 'สไลม์ใบไม้',  emoji: '🟢', mode: 'chase', hp: 24, dmg: 5,  wind: 700, spd: 0.45, aggro: 3.0, reach: 1.1, stun: 0,   knock: 0.5, xp: 4,  drop: { item: 'jm_gel',   p: 0.60 } },
    jwasp:  { name: 'แตนยักษ์',    emoji: '🐝', mode: 'dart',  hp: 18, dmg: 6,  wind: 500, spd: 0.85, aggro: 4.0, reach: 1.1, stun: 300, knock: 1.0, xp: 6,  drop: { item: 'jm_sting', p: 0.50 } },
    jsnake: { name: 'งูเขียว',     emoji: '🐍', mode: 'lunge', hp: 32, dmg: 10, wind: 500, spd: 0.65, aggro: 3.5, reach: 2.2, stun: 400, knock: 1.2, xp: 9,  drop: { item: 'jm_skin',  p: 0.40 } },
    jstump: { name: 'ภูตตอไม้',    emoji: '🪵', mode: 'smash', hp: 60, dmg: 14, wind: 900, spd: 0.50, aggro: 4.5, reach: 1.8, stun: 800, knock: 1.5, xp: 15, armor: true, drop: { item: 'jm_core', p: 0.35 } },
  };
  const crSpec = k => CREATURES[k] || JUNGLE_MON[k]; // ข้อมูลชนิดสัตว์ (ถ้ำ หรือป่า)
  const crSpeed = (k, f) => JUNGLE_MON[k] ? CREATURE.playerSpd * JUNGLE_MON[k].spd : creatureSpeed(k, f); // พิกเซล/วินาที
  const crHpOf = (k, f) => JUNGLE_MON[k] ? JUNGLE_MON[k].hp : creatureHp(k, f);
  // ระบบต่อสู้ในป่า (J5): HP ในฉาก p.cb ไม่เซฟ • ตัวเลขร่าง รอซิม
  const COMBAT = {
    hpBase: 100, hpPerLv: 4, // HP เต็ม = hpBase + hpPerLv × (เลเวลนักสู้ − 1)
    bareDmg: 3, swordDmg: { 1: 10 }, // ดาเมจมือเปล่า / ตามระดับดาบ (sword_N)
    reach: 1.25, cone: 120, // ระยะฟัน (ช่อง) / มุมกรวยหน้า (องศา)
    swingGrace: 150, // จังหวะฟันต้อง ≥ SWING_MS − ค่านี้
    invulnMs: 1500, // อมตะหลังโดน (ใช้ CREATURE.invulnMs เดียวกัน)
    faintMs: 3000, wakePct: 0.5, // สลบกี่ ms / ตื่นที่ค่ายด้วย HP กี่ส่วน
    regenIdleMs: 8000, regenRate: 1, regenSafe: 5, // พ้นการต่อสู้กี่ ms เริ่มฟื้น / HP ต่อวินาที / ในเขตปลอดภัย
    herbHeal: 30, herbCdMs: 5000, // กินสมุนไพร +HP / คูลดาวน์
    eatPct: 0.5, // กินอาหาร: ฟื้น HP เต็ม × (ความอิ่มของอาหาร × ค่านี้) %
    pushMs: 250, // ส่ง cb ถี่สุดกี่ ms
    idleToastMs: 30000, // ฟันลมแล้วแจ้ง "ไม่มีอะไรให้ฟัน" ได้ถี่สุดกี่ ms
  };
  const JM_ITEMS = { // ของจากป่า (ไม่ขาย ไม่เทรด ไม่เก็บตู้ ไม่เพิ่มความอิ่ม): jherb กินฟื้น HP ในป่า • jm_* วัสดุเก็บไว้ตีดาบระดับถัดไป (เฟสหลัง)
    jherb:    { name: 'สมุนไพรป่า (กินฟื้น HP ในป่า)', emoji: '🌿' },
    jm_gel:   { name: 'เมือกใบไม้', emoji: '🟢' }, jm_sting: { name: 'เหล็กในแตน', emoji: '🐝' },
    jm_skin:  { name: 'หนังงูเขียว', emoji: '🐍' }, jm_core: { name: 'แก่นไม้ป่า', emoji: '🪵' },
  };
  const floorOpen = t => t !== T.TREE && t !== T.BUILD && t !== T.FENCE && t !== T.SHOP && t !== T.FURN && t !== T.LANDMARK && t !== T.WALL && t !== T.VOID && t !== T.CLIFF && t !== T.ROCK && t !== T.ORE; // ช่องที่สายตาผ่านได้ (ต้นไม้/สิ่งก่อสร้างบัง น้ำไม่บัง)
  const jungleSafe = (x, y) => { const tx = Math.floor(x / TS), ty = Math.floor(y / TS); return JUNGLE.safe.some(z => tx >= z.x0 && tx <= z.x1 && ty >= z.y0 && ty <= z.y1); }; // พิกัดพิกเซลอยู่ในเขตปลอดภัยของป่าไหม
  // โปรไฟล์ชั้นของระบบสัตว์ (J4): ค่าที่เคยผูกกับถ้ำเหมือง แยกตามชั้น • null = ชั้นนี้ไม่มีสัตว์ • ชั้นเหมืองได้ค่าเดิมทุกตัว
  function crProfile(f) {
    if (isJungle(f)) return { id: 'jungle', get on() { return CREATURE.on && JUNGLE.mon.on; }, open: floorOpen, hit: 'hp', strike: 'sword', wake: 'camp', respawnMs: JUNGLE.mon.respawnMs, leash: JUNGLE.mon.leash, spots: JUNGLE.mon.spots, cap: JUNGLE.mon.spots.length };
    if (isMineFloor(f)) return { id: 'mine', get on() { return CREATURE.on; }, open: caveOpen, hit: 'hunger', strike: 'pick', wake: 'stairs', respawnMs: CREATURE.respawnMs, cap: creatureCap(f) };
    return null;
  }
  // โซนน้ำ (กำหนดปลาที่ตกได้): ตื้น (ใกล้ท่า) • แนวปะการัง • ทะเลเปิด • ทะเลลึก (ฝั่งตะวันออกและขอบนอก)
  const oceanZone = (tx, ty) => oceanLayout().reefs.some(o => (tx - o.x) ** 2 + (ty - o.y) ** 2 <= o.r * o.r) ? 'reef' : tx <= 14 ? 'shallow' : (tx >= 46 || ty <= 6 || ty >= H - 7) ? 'deep' : 'open';
  const OCEAN_ZONE = { shallow: { name: 'ทะเลตื้น', lv: [1, 7] }, reef: { name: 'แนวปะการัง', lv: [5, 15] }, open: { name: 'ทะเลเปิด', lv: [7, 13] }, deep: { name: 'ทะเลลึก', lv: [13, 20] } }; // ปลาระดับในช่วง lv ออกบ่อยขึ้นในโซนนั้น
  const oceanZoneMul = (zone, lv) => { const z = OCEAN_ZONE[zone]; return z && lv >= z.lv[0] && lv <= z.lv[1] ? 5 : 1; };
  function makeSeaMap() { // น้ำทะเลทั้งแผ่น มีเรือ (ดาดฟ้า BRIDGE 7×3) กลางฉาก ท้ายเรือเป็นบันไดลงเรือเล็กกลับเกาะ (MOUTH เดินถึง = กลับ)
    const m = Array.from({ length: H }, () => new Array(W).fill(T.WATER)), D = SEA.deck;
    for (let y = D.y0; y <= D.y1; y++) for (let x = D.x0; x <= D.x1; x++) m[y][x] = T.BRIDGE;
    m[SEA.exit.y][SEA.exit.x] = T.MOUTH; m[SEA.exit.y][SEA.exit.x + 1] = T.BRIDGE;
    return m;
  }
  const GROUND = [T.GRASS, T.TREE];
  function put(m, r, v, from) { for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (m[y] && from.includes(m[y][x])) m[y][x] = v; } // แปลงเฉพาะช่องชนิดที่อนุญาต ไม่ทับอาคาร/รั้วอื่น
  const STRUCTS = {
    bridge: m => put(m, BRIDGE, T.BRIDGE, [T.WATER]),
    lighthouse: () => {}, // ตัวหอวาดทับบนน้ำ ไม่เปลี่ยนชนิดช่อง (น้ำเดินไม่ได้อยู่แล้ว) พื้นจึงเป็นน้ำ ไม่เชื่อมกับตัวหอเป็นทางเดิน
    island: m => { put(m, ISLAND, T.SAND, [T.WATER]); put(m, { x0: SEA.dock.x, y0: SEA.dock.y, x1: SEA.dock.x, y1: SEA.dock.y }, T.SHOP, [T.SAND]); put(m, { x0: ISLAND.walk.x, y0: ISLAND.walk.y, x1: ISLAND.walk.x, y1: ISLAND.walk.y }, T.BRIDGE, [T.WATER]); },
  };
  const projectDone = (id, coin) => coin >= PROJECTS.find(P => P.id === id).goal;
  const applyProject = (m, id) => { if (STRUCTS[id]) STRUCTS[id](m); };

  // ต้นไม้: ตัดได้ทุกต้นที่ไม่ใช่แนวต้นไม้ขอบแมพ • ต้นไม้ใหม่จะงอกเฉพาะที่สนามหญ้าเขียวที่ห่างจากสิ่งปลูกสร้าง/ถนน/รั้ว/น้ำ อย่างน้อย 3 ช่อง
  // ===== ผังที่ผู้ดูแลตั้งเอง: data/layout.json (เซิร์ฟเวอร์ส่งเป็น /layout.js → globalThis.__LAYOUT) =====
  // รูปแบบ { items: { id: {x,y} } } id = b_<kind> (ร้าน/ป้าย Arcade) • cab0..cab5 (ตู้เกม) • fire (กองไฟ+ลาน+ที่นั่งย้ายตามกัน) • atm • board • chest
  // x,y = มุมซ้ายบนของกล่อง ขนาดร้านคงเดิม แก้ค่าในที่เดิม (อ้างอิงเดิมใน server/client ยังชี้ถูก) ต้องเรียกก่อนสร้างแมพ
  const LAYOUT_SHIFT = { x: 0, y: 0 }; // กองไฟถูกย้ายไปกี่ช่อง (ใช้ขยับเสาไฟ/กระถางรอบลานฝั่งหน้าเว็บ)
  function applyLayout(lay) {
    const it = lay && lay.items; if (!it || typeof it !== 'object') return;
    const num = v => Number.isFinite(+v) ? Math.trunc(+v) : null;
    const shiftRect = (r, dx, dy) => { r.x0 += dx; r.x1 += dx; r.y0 += dy; r.y1 += dy; };
    const furnOld = BUILDINGS.find(b => b.kind === 'furn');
    const furnPrev = { x: furnOld.x0, y: furnOld.y0 };
    const f = it.fire;
    if (f && num(f.x) !== null && num(f.y) !== null) {
      const dx = num(f.x) - FIRE.x, dy = num(f.y) - FIRE.y;
      FIRE.x += dx; FIRE.y += dy; shiftRect(PLAZA, dx, dy); shiftRect(PAVED_RECTS[3], dx, dy);
      for (const q of SEATS) { q.x += dx; q.y += dy; }
      for (const o of [BOARD, RANKBOARD, ATM, LUCKY, FLEA]) { o.x += dx; o.y += dy; }
      SPAWN.x += dx * TS; SPAWN.y += dy * TS; STARTER_GO.sit = [STARTER_GO.sit[0] + dx, STARTER_GO.sit[1] + dy];
      LAYOUT_SHIFT.x = dx; LAYOUT_SHIFT.y = dy;
    }
    for (const [id, o] of [['board', BOARD], ['rank', RANKBOARD], ['atm', ATM], ['lotto', LUCKY], ['flea', FLEA]]) { const v = it[id]; if (v && num(v.x) !== null && num(v.y) !== null) { o.x = num(v.x); o.y = num(v.y); } }
    { // ผังเก่าที่ผู้ดูแลเคยบันทึกไว้อาจวางป้ายอื่นทับช่องป้ายอันดับ → ขยับป้ายอันดับไปช่องว่างใกล้สุดในแถวเดียวกัน (กันกดตู้/ป้ายเดิมไม่ได้)
      const taken = (x, y) => [BOARD, ATM, LUCKY, FLEA].some(o => o.x === x && o.y === y) || CABINETS.some(c => c.x === x && c.y === y);
      for (let d = 0; d < 8 && taken(RANKBOARD.x, RANKBOARD.y); d++) { const x0 = RANKBOARD.x; for (const x of [x0 + 1, x0 - 1]) if (!taken(x, RANKBOARD.y)) { RANKBOARD.x = x; break; } if (RANKBOARD.x === x0) RANKBOARD.x = x0 + 1; }
    }
    CABINETS.forEach((c, i) => { const v = it['cab' + i]; if (v && num(v.x) !== null && num(v.y) !== null) { c.x = num(v.x); c.y = num(v.y); } });
    for (const b of BUILDINGS) {
      const v = it['b_' + b.kind]; if (!v || num(v.x) === null || num(v.y) === null) continue;
      const dx = num(v.x) - b.x0, dy = num(v.y) - b.y0;
      b.x0 += dx; b.x1 += dx; b.y0 += dy; b.y1 += dy; b.counter = b.counter.map(([x, y]) => [x + dx, y + dy]);
    }
    const fb = BUILDINGS.find(b => b.kind === 'furn'); shiftRect(PAVED_RECTS[2], fb.x0 - furnPrev.x, fb.y0 - furnPrev.y); // ลานหน้าร้านเฟอร์นิเจอร์ตามร้าน
    const door = k => { const b = BUILDINGS.find(q => q.kind === k); return b && b.counter[0] ? [b.counter[0][0], b.counter[0][1] + 1] : null; };
    STARTER_GO.sell = door('farm') || STARTER_GO.sell; STARTER_GO.buyfeed = STARTER_GO.sellprod = door('animal') || STARTER_GO.buyfeed; // จุดนำทางมือใหม่ตามประตูร้าน
    rebuildPaved();
  }
  applyLayout(typeof globalThis !== 'undefined' ? globalThis.__LAYOUT : null);
  const NO_TREE = [FARM, ...Object.values(PENS), PLAZA, { x0: 24, y0: 1, x1: 41, y1: 7 }, { x0: MINE.hill.x0, y0: 1, x1: MINE.hill.x1, y1: 8 }].map(z => ({ x0: z.x0 - 2, y0: z.y0 - 2, x1: z.x1 + 2, y1: z.y1 + 2 }));
  const PERM_TREE = new Set(BEE.trees.map(([x, y]) => x + ',' + y)); // ต้นไม้ถาวรของเล้าผึ้ง ตัดไม่ได้
  const isChoppable = (m, x, y) => !!(m[y] && m[y][x] === T.TREE && x >= 1 && y >= 1 && x <= W - 2 && y <= H - 2 && !PERM_TREE.has(x + ',' + y));
  function treeSpotOk(m, x, y) {
    if (x < 2 || y < 2 || x > W - 3 || y > H - 3 || m[y][x] !== T.GRASS) return false;
    if (NO_TREE.some(z => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1)) return false;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const t = m[y + dy][x + dx]; if (t !== T.GRASS && t !== T.TREE) return false; }
    return true;
  }
  function solid(m, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true;
    const t = m[ty][tx];
    return t === T.WATER || t === T.TREE || t === T.BUILD || t === T.FENCE || t === T.SHOP || t === T.FURN || t === T.LANDMARK || t === T.WALL || t === T.VOID || t === T.CLIFF || t === T.ROCK || t === T.ORE;
  }
  function blockedAt(m, x, y, r = 8) { // r = รัศมีกล่องชน (ค่าเริ่ม 8 = ตัวคน • เรือใหญ่ส่ง BOAT.hull.r)
    return solid(m, Math.floor((x - r) / TS), Math.floor((y - r) / TS)) ||
           solid(m, Math.floor((x + r) / TS), Math.floor((y - r) / TS)) ||
           solid(m, Math.floor((x - r) / TS), Math.floor((y + r) / TS)) ||
           solid(m, Math.floor((x + r) / TS), Math.floor((y + r) / TS)) ||
           (r >= TS / 2 && ( // กล่องกว้างกว่าช่อง (เรือใหญ่): เช็กกลางกล่องและกึ่งกลางขอบด้วย กันข้ามหินโดด 1 ช่องที่หลบอยู่ระหว่างมุม
             solid(m, Math.floor(x / TS), Math.floor(y / TS)) ||
             solid(m, Math.floor((x - r) / TS), Math.floor(y / TS)) || solid(m, Math.floor((x + r) / TS), Math.floor(y / TS)) ||
             solid(m, Math.floor(x / TS), Math.floor((y - r) / TS)) || solid(m, Math.floor(x / TS), Math.floor((y + r) / TS))));
  }
  const DIRS = [[0, 1], [0, -1], [-1, 0], [1, 0]]; // ลง, ขึ้น, ซ้าย, ขวา
  // เรือ: แปลงพิกัดเรือ (u ตามหัวเรือ, v ด้านขวาของเรือ) เป็นออฟเซ็ตบนจอตามทิศ dir (0=ใต้ 1=เหนือ 2=ตะวันตก 3=ตะวันออก ลำดับเดียวกับ DIRS)
  function boatOff(dir, u, v) { const d = DIRS[dir] || DIRS[0]; return { x: d[0] * u - d[1] * v + 0, y: d[1] * u + d[0] * v + 0 }; }
  function boatSeat(dir, slot) { const s = BOAT.hull.seats[slot] || BOAT.hull.seats[0]; return boatOff(dir, s.u, s.v); }
  function boatHelm(dir) { return boatOff(dir, BOAT.hull.helm.u, BOAT.hull.helm.v); }
  function facing(x, y, dir) {
    return [Math.floor(x / TS) + DIRS[dir][0], Math.floor(y / TS) + DIRS[dir][1]];
  }
  function inFarm(tx, ty) { return tx >= FARM.x0 && tx <= FARM.x1 && ty >= FARM.y0 && ty <= FARM.y1; }
  // ของที่ตลาดรับซื้อทั้งหมด (ใช้เป็นรายการสินค้าที่ตั้งใบสั่งซื้อได้ด้วย) — ต้องตรงกับ SELLABLE ฝั่งเซิร์ฟเวอร์
  const SELLABLE = [...Object.keys(CROPS).map(c => 'crop_' + c), ...FISH_ALL.filter(f => f.id !== 'boot').map(f => 'fish_' + f.id), 'egg', 'duck_egg', 'milk', 'wool', 'truffle', 'honey', 'alpaca_wool', 'horse_milk', 'chestnut', 'turkey_egg', 'goat_milk', ...Object.keys(WOOD_ITEMS), 'plank', ...Object.keys(ORES), ...COOK.map(c => c.id)]; // honey: เดิมตกหล่น ขายทีละชิ้นได้ราคาเต็มตลอด (แก้ 25 ต.ค. 2026)

  // ----- ดูแลชุมชน (WP-06): ตัวเลขทั้งหมดของกรองคำ/บล็อก/รายงาน/แชตย้อนหลัง/ปิดเสียง/แบนตามเวลา (ฝั่งเซิร์ฟเวอร์ตัดสิน) -----
  const MODERATION = { chatScene: true, chatlogDays: 14, chatMax: 80, blockMax: 50, reportTextMax: 100, reportGapMs: 30000, reportPerHour: 10, reportChatLines: 10, reportKeep: 300, chatlogRows: 200, chatlogQueryMax: 24, wordsRefreshMs: 60000, mask: '***',
    reportWhy: [{ id: 'abuse', name: 'พูดจาไม่ดี' }, { id: 'cheat', name: 'โกง' }, { id: 'other', name: 'อื่นๆ' }],
    muteMs: { '10m': 10 * 60000, '1h': 3600000, '1d': 86400000 }, banMs: { '1d': 86400000, '7d': 7 * 86400000 } }; // banMs ไม่มี perm: ถาวร = ระบบแบนเดิม

  const api = { CREATURES, CREATURE, creatureCap, creatureKinds, creaturePick, creatureHp, creatureSpeed, creatureHunger, JGATE, jgateAt, JUNGLE, JUNGLE_MON, COMBAT, JM_ITEMS, crSpec, crSpeed, crHpOf, crProfile, floorOpen, jungleSafe, makeJungleMap, isJungle, isMineFloor, GROVE, groveCells, groveHas, THEME_SNOW, THEME_RAIN, RAIN, rainAt, OCEAN, OCEAN_ZONE, isOcean, isSeaScene, oceanWindow, oceanHour, oceanLayout, makeOceanMap, oceanZone, oceanZoneMul, BOAT, STARTER2, STARTER2_FINAL, PETSTAT, PETLV, petLevel, petBonus, petMood, petStatText, xpFromV2, XP_TABLE_V2, FISH_ALL, LEGACY_FISH, CROP_IDS, ACTION_TUNE, canPlant, inSeason, OFFSEASON, canSpawnTree, plantWait, seasonOf, seasonWaitText, axeTier, rodTier, WEAPON, ARMOR, SWORD_EMOJI, ARMOR_EMOJI, swordTier, armorTier, SWORD_IDLE_MS, AXE_MAX, ROD_MAX, AXE_TUNE, ROD_TUNE, chopHit, rodHit, fishTier, AXE_MIG6, ROD_MIG6, ROD_WAIT, ROD_RARE, perkLv, PERK_LV, gaugeCore, gaugeDist, gaugeHit, FIGHT, fightNew, fightPhase, fightStep, fishClass, WEAR_RATE, CRAFT, ARC_RANGE, STARTER, STARTER_FINAL, NEWBIE, WEEK1, EVENTS, BOOK, BOOK_ENTRY_COIN, bookInfo, WEEKLY, RARE, NPC, BOTBET, playLevel, ATM, RANKBOARD, FLEA, RANK, BANK, VILLAGE, QUESTS, QUEST_NEWBIE, QUEST_PER_DAY, QUEST_ALL, ACH, TITLES, titleFor, POINTS, ARCPTS, SNAKE, SNAKE_DIRS, snakeFood, snakeNew, snakeStep, snakeTurn, snakeMs, ARC_SHOP, VEHICLES, HORN, thaiWeek, WISH_EXTRA, BUFFS, FAME, BOARD, TOWN, townAt, reviveCost, HOUSING, HOUSE, HOUSE_DOOR, HOUSE_BLD, HOUSE_SPAWN, HFLOOR, HKEEP, HOUSE_MAX_ITEMS, isPaved, HOUSE_FLOORS, HOUSE_WALLS, HOUSE_FLOOR_ORDER, HOUSE_WALL_ORDER, HOUSE_STYLE_DEFAULT, snapQ, furnDims, furnRect, seatSpots, houseSolidRects, houseBlockedAt, houseTopAt, houseCheck, houseInside, houseKeep, makeHouseMap, houseScore, holdingsValue, HOME, storeAccepts, storeCap, storeAge, storeValue, houseComfort, sitMulOf, restMinutes, KINDS, kindOf, jobOf, plotAt, plotSignAt, FURN, TS, W, H, T, MAP_PAINT, MOCK_MAX, sanitizeMocks, sanitizeMapOv, FARM, PENS, BEE, SPAWN, START_SPAWN, STARTER_GO, DAY_MS, ADMIN_COIN_STEP, ANIMAL_LOCK, animalLockMs, FARM_REGROW_MS, FARM_CAP, FARM_RENT, rentPlotAt, CLOCK_MS, TREE, treeCutters, treeCapFor, treeGrowMs, WATER_MS, CANS, canTier, GEAR_MAX, GEAR_TUNE, gearHit, HOES, PAILS, PANS, HOE_EMOJI, PAIL_EMOJI, PAN_EMOJI, hoeTier, SELLBACK_MIN_FRAC, pailTier, panTier, cropTier, animalTier, cookTier, hoeHit, hoeBonus, pailHit, pailChance, panHit, panFee, STALL, LUCKY, FLEA, SEA, isSea, makeSeaMap, MARINE, fishPool, TAX, taxCum, heatOf, saleTax, taxRate, LOTTO, LOTTO_VENDOR, MODERATION, ORDERS, SEASONS, seasonAt, cropSeason, MASTERY, FISH_GAUGE, gaugePos, gaugeHit, MAX_LV, SKILLS, CROPS, FISH, ANIMALS, COMPANIONS, PETCARE, RODS, AXE_EMOJI, ROD_EMOJI, BUILDINGS, SHOPS, DIRS,
    DURABILITY, durMax, repairCost, REPAIR, TOOL_PRICE, toolPrice, canRepair, TRADE, TICKET, MOVIES, cinemaAt, CINEMA_CENTER, isTradable, tradeValue,
    SWING_MS, AXES, PICKS, PICK_EMOJI, pickTier, PICK_MAX, mineHit, caveReach, caveOpen, MINE, nearLift, hillTop, hillAt, ORES, ORE_ORDER, ORE_SIZES, oreXp, oreHp, floorMix, sizeMix, SIZE_MIX, rollOre, rollOreQuota, rollSize, rollDrop, caveFloor, CAVE, makeCaveMap, caveOreSpots, oreNear, TREE_HP, WOOD, woodXp, WOOD_ITEMS, TREE_KINDS, treeWhereOk, pickTreeKind, pickTreeSpawn, pickTreeTrim, treeQuota, planTreeMix, SICK, SELLBACK, PLAZA, FIRE, SEATS, LAYOUT_SHIFT, seatAt, sellbackValue, isChoppable, treeSpotOk, BRIDGE, LIGHTHOUSE, ISLAND, projectDone, applyProject,
    ANIMAL_XP, animalXp, ANIMAL_BONUS, ANIMAL_GRACE_MS, ROD_MAXCLASS, RARE_CD_MS, fishWeight, cropCan, PLAYER_HUNGER, WEAR, WEAR_CATS, WEAR_DEFAULT, wearKey, PANTS_COLOR, MEALS, FOOD,
    COOK_FRESH_MAX, cookInv, COOK_TIER, cookTierD, cookTierOf, cookRange, dishParse, dishBase, mktKey, cookSell, cookQuote, BAIT_PRICE, BAITS, baitWeight, RAKE, MARKET, PMARKET, ENERGY, energyCost, CATFAT, sellDrop, CAT_KEYS, sellCat, FRESH, perishable, freshTier, freshMuls, freshCount, COOK, COOK_BATCH_MAX, CRAFT_BATCH_MAX, COOK_FEE, CRAFT_FEE, craftFee, FURN_SELL, FURN_SELL_CRAFT, furnCraftOnly, furnSell, stallMin, FURN_CRAFT_ONLY, FURN_LEGACY, COOK_CATS, cookCat, COOK_ALT, cookUse, PROJECTS, sellQuote, GAME_TITLES, CABINETS, BETS, cabinetAt, XP_TABLE, XP_TABLE_MINE, xpMineV4, migrateMineV4, MINE_MIG, xpFor, xpFromV1, levelOf, masteryXp, itemInfo, shopSells, shopAt, cropStage, cropFrame, rng, makeMap, blockedAt, boatSeat, boatHelm, facing, inFarm,
    FISHPOOL, RARE_CD, RARE_SELL, ROD_MIG, STD_V5_SKILLS, XP_TABLES, XP_TABLE_STD, XP_TABLE_FIGHT, fishNewestLv, fishPoolMul, migrateStdV5, migrateStdV7, unmigrateStdV7, xpUnStdV7, STD_V7_SKILLS, migrateToolsV6, unmigrateToolsV6, migrateDurV8, unmigrateDurV8, DUR_MIG8, tmigLocked, invPub, rareCdMs, xpStdV5,
    SELLABLE,
    BAR_TUNE, BARS, BAR_EMOJI, BAR_NAMES, GEAR_BARS, gearBars, gearCost, WORKSHOP, makeCheck }; // WP-30 S1
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Shared = api;
})(this);
