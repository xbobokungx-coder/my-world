'use strict';
// ป้าแดงแม่ค้าลอตเตอรี่ปั่นจักรยาน (สเปก lotto-cyclist): เดินวนเส้นทางในเมือง หยุดทันทีเมื่อมีคนคุย • ซื้อเลขปกติได้เฉพาะตอนคุยกับป้า และ server ตรวจระยะจริงทุกครั้ง
// ย้ายจาก class World ต่อกลับด้วย mix() (ดู server/mixin.js) • ตู้ Lotto เหลือกติกา/ผล/รับรางวัล ดู lotto.js
const S = require('../../public/shared.js');
const { TS } = S;
const { send } = require('../util.js');

const V = S.LOTTO_VENDOR;

module.exports = {
  vendorOf() { return this.npcs ? this.npcs.find(n => n.vendor) : null; },
  vendorNew() { // สร้างป้าแดง (เรียกครั้งเดียวตอน initNpcs) • เส้นทางที่เดินไม่ถึงถูกตัดทิ้งพร้อม log เตือน ไม่ให้เซิร์ฟเวอร์ล่ม
    const route = V.route.filter(([x, y]) => { const ok = this.npcWalkable(x, y); if (!ok) console.warn(`[lotto-vendor] จุดเส้นทาง ${x},${y} เดินไม่ได้ ตัดทิ้ง`); return ok; });
    const s = route[0] || [S.LUCKY.x, S.LUCKY.y + 2], x = (s[0] + 0.5) * TS, y = (s[1] + 0.5) * TS;
    return { id: 1000100, name: V.name, title: V.title, color: '#e0b04a', hat: '#e8c66a', pc: '#8a5a3a', wear: Object.assign({}, S.WEAR_DEFAULT, { shirt: 'dots', pants: 'skirt', hat: 'flower' }), vendor: true, route: route.length >= 2 ? route : [], ri: 0, path: [], dir: 0, talk: null, greetTxt: '', x, y, tx: x, ty: y };
  },
  vendorNear(p, r) { const n = this.vendorOf(); return !!n && !p.scene && Math.hypot(p.x - n.x, p.y - n.y) <= r * TS; }, // ระยะจริงฝั่งเซิร์ฟเวอร์เท่านั้น
  vendorTalker(n) { return n.talk ? [...this.players.values()].find(o => o.key === n.talk.key) : null; },
  vendorRelease(n) { n.talk = null; n.greetTxt = ''; }, // กลับไปปั่นต่อ
  vendorStep(n, dt, now) {
    if (n.talk) { // คุยอยู่: หยุดนิ่งหันหน้าหาคนคุย • ปล่อยเมื่อออกเกม/เปลี่ยนฉาก/เดินออกระยะ/หมดเวลากันค้าง
      const p = this.vendorTalker(n);
      if (!p || p.scene || now >= n.talk.until || Math.hypot(p.x - n.x, p.y - n.y) > V.talkBreakDist * TS) this.vendorRelease(n);
      else { const dx = p.x - n.x, dy = p.y - n.y; n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : (dy < 0 ? 1 : 0); return; }
    }
    if (!n.route.length) return;
    if (!n.path.length) { // ถึงจุดแล้วไปจุดถัดไปของเส้นทาง • จุดที่หาทางไม่ถึงข้ามไป
      const want = n.route[n.ri];
      if (Math.floor(n.x / TS) === want[0] && Math.floor(n.y / TS) === want[1]) n.ri = (n.ri + 1) % n.route.length;
      else if (!this.npcPlan(n, want)) n.ri = (n.ri + 1) % n.route.length;
      return;
    }
    const [wx, wy] = n.path[0], tx = (wx + 0.5) * TS, ty = (wy + 0.5) * TS, d = Math.hypot(tx - n.x, ty - n.y);
    if (d < 2) { n.path.shift(); return; }
    const sp = Math.min(d, V.speed * dt), nx = n.x + (tx - n.x) / d * sp, ny = n.y + (ty - n.y) / d * sp;
    if (S.blockedAt(this.map, nx, ny)) { n.path = []; return; } // มีของมาขวาง = หาทางใหม่รอบหน้า
    n.dir = Math.abs(tx - n.x) > Math.abs(ty - n.y) ? (tx < n.x ? 2 : 3) : (ty < n.y ? 1 : 0);
    n.x = nx; n.y = ny;
  },
  lottoNpcPub(p) { // สถานะที่หน้าต่างคุยต้องใช้ (ยอดรวมงวด/ตั๋วของฉัน/ระยะ) • ข้อความทักทายคงเดิมตลอดการคุย
    const n = this.vendorOf(), talking = !!(n && n.talk && n.talk.key === p.key);
    return { t: 'lottoNpc', st: { talking, busy: !!(n && n.talk && !talking), talkNear: this.vendorNear(p, V.talkRange), buyNear: talking && this.vendorNear(p, V.buyRange), name: V.name, title: V.title, greet: talking ? n.greetTxt : '', l: this.lottoPub(p) } };
  },
  lottoNpcMsg(p, m) { // ข้อความจากหน้าต่างป้า: talk (เริ่มคุย) • close (จบคุย) • get (ขอสถานะ) • buy (ซื้อเลขปกติ ต้องคุยอยู่และอยู่ในระยะ)
    const n = this.vendorOf(); if (!n) return send(p, { t: 'lottoNpc', st: null });
    const now = Date.now();
    if (m.a === 'talk') {
      if (!this.vendorNear(p, V.talkRange)) this.toast(p, '🚲 ป้าอยู่ไกลไป เดินเข้าไปใกล้ๆ อีกนิดนะ');
      else if (n.talk && n.talk.key !== p.key && now < n.talk.until) this.toast(p, V.busy);
      else { n.talk = { key: p.key, until: now + V.pauseMs }; n.greetTxt = V.greet[(n.talks = (n.talks || 0) + 1) % V.greet.length]; n.path = []; }
    } else if (m.a === 'close') { if (n.talk && n.talk.key === p.key) this.vendorRelease(n); }
    else if (m.a === 'buy') {
      const ok = n.talk && n.talk.key === p.key && now < n.talk.until && this.vendorNear(p, V.buyRange);
      if (!ok) return this.toast(p, '🚲 ต้องคุยกับป้าแดงและยืนใกล้ๆ ก่อนซื้อนะ'), send(p, this.lottoNpcPub(p));
      n.talk.until = now + V.pauseMs; // ยังคุยอยู่ต่อ
      this.lottoBuy(p, m, true);
    }
    send(p, this.lottoNpcPub(p));
  },
};
