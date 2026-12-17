// ไอคอน สัตว์ และพืชในแปลงแบบพิกเซล (เฟส 3)
// - PixelUI.icon(emoji)    : ไอคอนพิกเซลสำหรับ UI (ไอคอนเครื่องมือวาดมือ ที่เหลือแปลงอีโมจิเป็นพิกเซลอัตโนมัติ + ขอบ 1 px)
// - PixelUI.world(ctx,...) : วาดอีโมจิแบบพิกเซลในโลกเกม (1 พิกเซลศิลป์ = 2 พิกเซลเกม)
// - PixelUI.animal(...)    : สัตว์ 5 ชนิด   - PixelUI.crop(stage) : พืช 4 ระยะ
// - PixelUI.dom(el)        : เปลี่ยนอีโมจิในข้อความของ UI เป็น <img> พิกเซลทั้งหมด (ทำงานเองผ่าน MutationObserver)
const PixelUI = (() => {
  const { mk, r, ell, disc, shade, addOutline, cv } = PixelArt;
  const EYE = '#2a1b14';

  // ---------- ไอคอนวาดมือ (13×13) ----------
  // บัวรดน้ำ 13×13: pal = [ตัว, ไฮไลต์, เงา, เส้น], lvl 1 มีแถบรัดกลางตัว, lvl 2 เพิ่มประกายและหัวฝักบัวใหญ่ขึ้น
  function can(x, pal, lvl) {
    const [b, hi, sh, dk] = pal;
    r(x, b, 3, 5, 7, 7); r(x, hi, 4, 5, 1, 6); r(x, sh, 9, 5, 1, 7); r(x, dk, 3, 4, 7, 1); r(x, dk, 3, 12, 7, 1);
    r(x, b, 2, 9, 1, 1); r(x, b, 2, 8, 1, 1); r(x, b, 1, 7, 1, 1); r(x, b, 1, 6, 1, 1); r(x, dk, 0, 4, 3, 2);
    if (lvl >= 2) r(x, dk, 0, 3, 4, 1);
    r(x, dk, 4, 2, 5, 1); r(x, dk, 4, 3, 1, 1); r(x, dk, 8, 3, 1, 1);
    r(x, dk, 10, 6, 2, 1); r(x, dk, 11, 7, 1, 3); r(x, dk, 10, 10, 2, 1);
    if (lvl >= 1) { r(x, sh, 4, 8, 5, 1); r(x, hi, 4, 8, 1, 1); }
    if (lvl >= 2) { r(x, '#ffffff', 5, 6, 1, 1); r(x, '#ffffff', 11, 3, 1, 1); r(x, '#ffffff', 10, 2, 1, 1); r(x, '#ffffff', 12, 2, 1, 1); r(x, '#ffffff', 11, 1, 1, 1); }
    r(x, '#bfe4f8', 0, 7, 1, 1); r(x, '#bfe4f8', 0, 9, 1, 1); r(x, '#8cc8ec', 0, 11, 1, 1);
  }
  // อีเต้อ 13×13 (ทั้ง 10 ระดับรูปทรงเดียวกัน ต่างที่วัสดุ/ด้าม/หัว/ลวดลาย)
  // สีหัวอีเต้อแต่ละระดับ [หลัก, ไฮไลต์, เงา] (ใช้ทั้งไอคอนและอีเต้อในมือตอนขุด game.js)
  const PICK_PAL = { '🪝': ['#b0793c', '#d6a063', '#7a4d26'], '🧲': ['#8a8478', '#bdb6a6', '#5a564d'], '⚓': ['#d8793a', '#f6b07a', '#8c4a20'], '🔱': ['#8d99a6', '#c9d3dc', '#566170'], '🏹': ['#c4d0dc', '#ffffff', '#7a8898'], '🪃': ['#6f7f9c', '#b8c8e8', '#3e4a66'], '💨': ['#f2c14e', '#fff0a8', '#b98a1c'], '🔌': ['#2fcf78', '#b0ffd0', '#13803f'], '🧨': ['#8fe8ff', '#ffffff', '#3fa8d8'], '💣': ['#b8c4ff', '#ffffff', '#6a6ad8'] }; // สีหัวอีเต้อ ระดับ 1–10
  // o: h=[ขอบด้าม,ด้าม,ไฮไลต์ด้าม] lo=จุดเริ่มหัว (0=สองปลายเต็ม, 2=หัวเดียว) big=หัวหนา
  function pickaxe(x, pal, o) {
    const [b, hi, sh] = pal, [hd, hm, hh] = o.h;
    for (let i = 0; i < 9; i++) r(x, i < 2 ? hd : hm, 1 + i, 12 - i, 2, 1);
    for (let i = 0; i < 9; i++) r(x, hh, 1 + i, 12 - i, 1, 1);
    const lo = o.lo || 0;
    for (let i = lo; i < 8; i++) { r(x, hi, 4 + i, 1 + i, 1, 1); r(x, b, 5 + i, 1 + i, 1, 1); r(x, b, 4 + i, 2 + i, 1, 1); r(x, sh, 5 + i, 2 + i, 1, 1); }
    if (o.big) for (let i = Math.max(lo, 1); i < 8; i++) { r(x, hi, 3 + i, 1 + i, 1, 1); if (i < 7) r(x, sh, 6 + i, 2 + i, 1, 1); }
    if (!lo) { r(x, hi, 3, 0, 1, 1); } else r(x, hi, 4 + lo, lo, 1, 1);
    r(x, sh, 12, 9, 1, 1);
    if (o.band) { r(x, o.band, 4, 9, 2, 1); r(x, o.band, 7, 6, 1, 1); }  // แถบรัดด้าม/คอหัว
    if (o.lash) { r(x, o.lash, 8, 4, 1, 1); r(x, o.lash, 9, 5, 1, 1); r(x, o.lash, 8, 5, 1, 1); } // เชือกมัดคอหัว
    if (o.rivet) { r(x, o.rivet, 8, 5, 1, 1); r(x, o.rivet, 6, 3, 1, 1); }
    if (o.gem) { r(x, o.gem[0], 8, 5, 1, 1); r(x, o.gem[1], 7, 4, 1, 1); r(x, o.gem[1], 9, 6, 1, 1); }
    if (o.stars) for (const [sx, sy] of o.stars) r(x, '#ffffff', sx, sy, 1, 1);
    if (o.cross) for (const [sx, sy] of o.cross) { r(x, '#ffffff', sx, sy, 1, 1); r(x, o.cross.c || '#e4f4ff', sx - 1, sy, 1, 1); r(x, o.cross.c || '#e4f4ff', sx + 1, sy, 1, 1); r(x, o.cross.c || '#e4f4ff', sx, sy - 1, 1, 1); r(x, o.cross.c || '#e4f4ff', sx, sy + 1, 1, 1); }
    if (o.glow) for (const [gx, gy] of o.glow) r(x, o.glowC, gx, gy, 1, 1);
  }
  // ขวาน 13×13 10 ระดับ: pal = [หัวหลัก, ไฮไลต์, เงา] o: h=[ขอบด้าม,ด้าม,ไฮไลต์ด้าม] big=หัวหนา edge=สีคมใบ band=แถบคอหัว lash=เชือกมัด rough=หัวหินหยาบ gem/stars/glow
  const AXE_PAL = { '🪓': ['#8a8478', '#bdb6a6', '#5a564d'], '🔪': ['#d8793a', '#f6b07a', '#8c4a20'], '🪚': ['#8d99a6', '#c9d3dc', '#566170'], '🏏': ['#c4d0dc', '#ffffff', '#7a8898'], '🥍': ['#98a2b2', '#d8e0ea', '#566070'], '🏑': ['#6f7f9c', '#b8c8e8', '#3e4a66'], '🏒': ['#f2c14e', '#fff0a8', '#b98a1c'], '🪄': ['#2fcf78', '#b0ffd0', '#13803f'], '🪡': ['#8fe8ff', '#ffffff', '#3fa8c8'], '🪢': ['#8f8cff', '#e0dcff', '#4a46c0'] };
  function axe(x, pal, o) {
    const [b, hi, sh] = pal, [hd, hm, hh] = o.h;
    for (let i = 0; i < 11; i++) r(x, i < 3 ? hd : hm, 1 + i, 12 - i, 2, 1);
    for (let i = 3; i < 10; i++) r(x, hh, 1 + i, 12 - i, 1, 1);
    r(x, b, 6, 1, 6, 5); r(x, hi, 6, 1, 2, 5); r(x, sh, 11, 2, 1, 3); r(x, sh, 6, 5, 6, 1);
    if (o.rough) { x.clearRect(6, 1, 1, 1); x.clearRect(11, 1, 1, 1); r(x, sh, 8, 3, 1, 1); r(x, hi, 9, 2, 1, 1); }
    if (o.big) { r(x, b, 7, 0, 5, 1); r(x, hi, 7, 0, 2, 1); r(x, b, 7, 6, 5, 1); r(x, sh, 7, 6, 5, 1); r(x, sh, 12, 1, 1, 5); r(x, hi, 12, 2, 1, 3); }
    else if (o.edge) r(x, o.edge, 12, 2, 1, 3);
    if (o.band) { r(x, o.band, 5, 4, 2, 1); r(x, o.band, 4, 5, 2, 1); }
    if (o.lash) { r(x, o.lash, 5, 4, 3, 1); r(x, o.lash, 5, 5, 3, 1); r(x, o.lash, 6, 3, 1, 1); }
    if (o.gem) { r(x, o.gem[0], 9, 3, 1, 1); r(x, o.gem[1], 8, 2, 1, 1); r(x, o.gem[1], 10, 4, 1, 1); }
    if (o.rivet) { r(x, o.rivet, 9, 1, 1, 1); r(x, o.rivet, 9, 5, 1, 1); } // หมุดบนหัว
    if (o.stars) for (const [sx, sy] of o.stars) r(x, '#ffffff', sx, sy, 1, 1);
    if (o.glow) for (const [gx, gy] of o.glow) r(x, o.glowC, gx, gy, 1, 1);
  }
  // คันเบ็ด 13×13 10 ระดับ: pal = [คัน, ไฮไลต์, ด้ามจับ, รอก] o: seg=สีข้อ/ปลอกกั้นเส้น ring=ห่วงนำสาย gem/stars/glow
  const ROD_PAL = { '🎣': ['#d8c66a', '#fff2a8', '#6b4423', '#9aa5ad'], '🥢': ['#7a4020', '#a8643a', '#3a2010', '#c99058'], '🦯': ['#2f7fd8', '#7ab8f4', '#1a3a6a', '#9aa5ad'], '🪈': ['#2e3440', '#6a7488', '#161a20', '#d9473c'], '🎺': ['#1a1a1e', '#5a6270', '#0c0c0e', '#c4d0dc'], '🎸': ['#6f7f9c', '#b8c8e8', '#3e4a66', '#5ec8f0'], '🪕': ['#f2c14e', '#fff0a8', '#8f2f24', '#ffe9a0'], '🎷': ['#2fcf78', '#b0ffd0', '#0e3a20', '#f2c14e'], '🥁': ['#c8f4ff', '#ffffff', '#6a8cb0', '#8fe8ff'], '🪘': ['#c8302c', '#ff8a70', '#4a1010', '#f2c14e'] };
  function rod(x, pal, o) {
    const [b, hi, gr, rl] = pal;
    for (let i = 0; i < 12; i++) r(x, i < 4 ? gr : b, 1 + i, 12 - i, 1, 1);
    for (let i = 4; i < 12; i += 2) r(x, hi, 1 + i, 12 - i, 1, 1);
    if (o.seg) for (const i of [5, 8]) r(x, o.seg, 1 + i, 12 - i, 1, 1);
    disc(x, 3, 9, 1, rl); if (o.reel2) r(x, o.reel2, 3, 9, 1, 1);
    r(x, '#e4f4ff', 12, 1, 1, 7); r(x, rl, 11, 8, 1, 2); r(x, rl, 12, 10, 1, 1); r(x, '#d9473c', 12, 5, 1, 1);
    if (o.gem) { r(x, o.gem[0], 5, 8, 1, 1); r(x, o.gem[1], 6, 7, 1, 1); }
    if (o.stars) for (const [sx, sy] of o.stars) r(x, '#ffffff', sx, sy, 1, 1);
    if (o.glow) for (const [gx, gy] of o.glow) r(x, o.glowC, gx, gy, 1, 1);
  }
  const WH = ['#5e3a20', '#9c6636', '#bd8447'];

  // จอบ 13×13 10 ระดับ (ทรงเดียวกับ ⛏): HOE_PAL = สีหัว [หลัก, ไฮไลต์, เงา] • HOE_H = สีด้าม [ขอบ, ด้าม, ไฮไลต์] (ใช้ทั้งไอคอนและจอบในมือ game.js)
  const HOE_PAL = { '⛏': ['#8d99a6', '#c9d3dc', '#6c7782'], '🔬': ['#d8793a', '#f6b07a', '#8c4a20'], '🔭': ['#a8b4c4', '#e6ecf2', '#5c6878'], '🔮': ['#d4dde6', '#ffffff', '#8896a8'], '🔯': ['#98a2b2', '#d8e0ea', '#566070'], '🔰': ['#6f7f9c', '#b8c8e8', '#3e4a66'], '🔹': ['#f2c14e', '#fff0a8', '#b98a1c'], '🔺': ['#2fcf78', '#b0ffd0', '#13803f'], '🔻': ['#8fe8ff', '#ffffff', '#3fa8c8'], '🔽': ['#8f8cff', '#e0dcff', '#4a46c0'] };
  const HOE_H = { '⛏': ['#5e3a20', '#9c6636', '#bd8447'], '🔬': ['#5e3a20', '#9c6636', '#bd8447'], '🔭': ['#2a1a10', '#4a3020', '#6e4a30'], '🔮': ['#3a3f48', '#7a8290', '#b8c0cc'], '🔯': ['#3a3f48', '#7a8290', '#b8c0cc'], '🔰': ['#161a20', '#2e3440', '#4a5264'], '🔹': ['#4a1812', '#8f2f24', '#c8584a'], '🔺': ['#0e3a20', '#1f6a3c', '#4ab07a'], '🔻': ['#2a4a6a', '#6a8cb0', '#b8d4f0'], '🔽': ['#2e2e70', '#5a5ad0', '#b8c4ff'] };
  // o: big=หัวหนาอีกแถว band=แถบรัดด้าม gem=[กลาง,ไฮไลต์] stars/glow
  function hoe(x, e, o) {
    const [b, hi, sh] = HOE_PAL[e], [hd, hm, hh] = HOE_H[e];
    r(x, hm, 6, 4, 2, 9); r(x, hh, 6, 4, 1, 9); r(x, hd, 6, 11, 2, 1);
    if (o.big) { r(x, b, 1, 1, 11, 1); r(x, hi, 2, 1, 8, 1); }
    r(x, b, 1, 2, 11, 2); r(x, hi, 2, 2, 8, 1); r(x, sh, 0, 3, 2, 3); r(x, sh, 11, 3, 2, 3); r(x, sh, 2, 4, 9, 1);
    if (o.band) { r(x, o.band, 6, 6, 2, 1); r(x, o.band, 5, 4, 1, 1); r(x, o.band, 8, 4, 1, 1); }
    if (o.gem) { r(x, o.gem[0], 6, 2, 2, 2); r(x, o.gem[1], 6, 2, 1, 1); }
    if (o.stars) for (const [sx, sy] of o.stars) r(x, '#ffffff', sx, sy, 1, 1);
    if (o.glow) for (const [gx, gy] of o.glow) r(x, o.glowC, gx, gy, 1, 1);
  }
  // ตะกร้า/ถัง 13×13 10 ระดับ: pal = [ตัว, ไฮไลต์, เงา, เส้น] o: weave=สาน staves=ซี่ไม้ band=แถบรัด gem stars glow
  function pail(x, pal, o) {
    const [b, hi, sh, dk] = pal;
    r(x, o.bail || dk, 3, 0, 7, 1); r(x, o.bail || dk, 2, 1, 1, 3); r(x, o.bail || dk, 10, 1, 1, 3); if (o.weave) { r(x, hi, 4, 0, 1, 1); r(x, hi, 8, 0, 1, 1); }
    for (let y = 4; y <= 12; y++) {
      const x0 = y <= 8 ? 2 : 3, w = y <= 8 ? 9 : 7;
      r(x, dk, x0, y, w, 1);
      if (y === 12) continue;
      for (let i = x0 + 1; i < x0 + w - 1; i++) {
        let c = y === 5 ? hi : i === x0 + 1 ? hi : i === x0 + w - 2 ? sh : b;
        if (y > 5 && c === b) { if (o.weave && (i + y) % 2) c = sh; else if (o.staves && (i - x0) % 2 === 0) c = sh; }
        r(x, c, i, y, 1, 1);
      }
    }
    if (o.band) for (const y of [7, 10]) { const x0 = y <= 8 ? 2 : 3, w = y <= 8 ? 9 : 7; r(x, o.band, x0, y, w, 1); r(x, hi, x0 + 1, y, 1, 1); }
    if (o.gem) { r(x, o.gem[0], 5, 8, 3, 2); r(x, o.gem[1], 5, 8, 1, 1); r(x, o.gem[1], 7, 9, 1, 1); }
    if (o.stars) for (const [sx, sy] of o.stars) r(x, '#ffffff', sx, sy, 1, 1);
    if (o.glow) for (const [gx, gy] of o.glow) r(x, o.glowC, gx, gy, 1, 1);
  }
  // กระทะ 13×13 10 ระดับ (ระดับ 1 = หม้อดินเผา): pal = [ตัว, ไฮไลต์, เงา, เส้น] o: h=[ด้าม] inner=ก้นกระทะ rivet gem stars glow
  function pan(x, pal, o) {
    const [b, hi, sh, dk] = pal;
    disc(x, 5, 6, 5, dk); disc(x, 5, 6, 4, b); disc(x, 5, 6, 3, o.inner || sh); r(x, hi, 2, 3, 2, 1); r(x, hi, 1, 4, 1, 2); r(x, hi, 3, 2, 2, 1);
    r(x, dk, 10, 6, 3, 3); r(x, o.h || '#9c6636', 10, 7, 3, 1); r(x, o.hh || '#bd8447', 10, 7, 1, 1);
    if (o.rivet) { r(x, o.rivet, 11, 7, 1, 1); r(x, o.rivet, 8, 4, 1, 1); }
    if (o.gem) { r(x, o.gem[0], 4, 6, 2, 2); r(x, o.gem[1], 4, 6, 1, 1); }
    if (o.stars) for (const [sx, sy] of o.stars) r(x, '#ffffff', sx, sy, 1, 1);
    if (o.glow) for (const [gx, gy] of o.glow) r(x, o.glowC, gx, gy, 1, 1);
  }
  function pot(x) { // หม้อดินเผา (กระทะระดับ 1): ตัวป่อง 2 หู ปากหม้อ
    ell(x, 6, 8, 5, 4, '#6e3b17'); ell(x, 6, 8, 4, 3, '#c0703a'); r(x, '#e0976a', 3, 6, 2, 3); r(x, '#8c4a20', 8, 9, 2, 2);
    r(x, '#6e3b17', 2, 3, 9, 2); r(x, '#a85c2c', 3, 3, 7, 1); r(x, '#3a2418', 3, 4, 7, 1); r(x, '#6e3b17', 0, 6, 2, 2); r(x, '#6e3b17', 11, 6, 2, 2); r(x, '#c0703a', 0, 6, 1, 1);
  }
  const HAND = {
    '⛏'(x) { r(x, '#8d99a6', 1, 2, 11, 2); r(x, '#c9d3dc', 2, 2, 8, 1); r(x, '#6c7782', 0, 3, 2, 3); r(x, '#6c7782', 11, 3, 2, 3); r(x, '#6c7782', 2, 4, 9, 1); r(x, '#9c6636', 6, 4, 2, 9); r(x, '#bd8447', 6, 4, 1, 9); r(x, '#5e3a20', 6, 11, 2, 1); },
    '💧'(x) { const ws = [1, 1, 3, 3, 5, 5, 7, 7, 7, 7, 5, 3]; ws.forEach((w, i) => r(x, '#3d86c2', 6 - (w >> 1), i, w, 1)); ws.forEach((w, i) => { if (w > 2) r(x, '#2a5f99', 6 + (w >> 1) - 1, i, 1, 1); }); r(x, '#bfe4f8', 4, 5, 1, 3); r(x, '#8cc8ec', 5, 4, 1, 1); r(x, '#2a5f99', 4, 11, 5, 1); },
    '🫗'(x) { can(x, ['#5aa0d8', '#a8d4f2', '#3b78ae', '#2f5f8f'], 0); },   // บัวรดน้ำสังกะสี (สีฟ้า)
    '🚿'(x) { can(x, ['#e08a45', '#f6c18e', '#b0622a', '#6e3b17'], 1); },   // บัวรดน้ำทองแดง (มีแถบกลางตัว)
    '🚰'(x) { can(x, ['#f2c14e', '#ffe9a0', '#c99428', '#7a540e'], 2); },   // บัวรดน้ำทองคำ (แถบ + ประกาย)
    // ---- ขวาน 10 ระดับ (คีย์ 🪓 🔪 🪚 🏏 🥍 🏑 🏒 🪄 🪡 🪢 = AXE_EMOJI) • คัน 10 ระดับ (🎣 🥢 🦯 🪈 🎺 🎸 🪕 🎷 🥁 🪘 = ROD_EMOJI) ----
    '🪓'(x) { axe(x, AXE_PAL['🪓'], { h: ['#5e3a20', '#9c6636', '#bd8447'], rough: true, lash: '#e8d6a8' }); },                                   // 1 ขวานหิน (หัวหินหยาบ มัดเชือก)
    '🔪'(x) { axe(x, AXE_PAL['🔪'], { h: ['#5e3a20', '#9c6636', '#bd8447'], edge: '#f6b07a', band: '#4a8f6a' }); },                              // 2 ขวานทองแดง (สนิมเขียวที่คอ)
    '🪚'(x) { axe(x, AXE_PAL['🪚'], { h: ['#5e3a20', '#9c6636', '#bd8447'], edge: '#e6ecf2', band: '#3f4955' }); },                              // 3 ขวานเหล็ก
    '🏏'(x) { axe(x, AXE_PAL['🏏'], { h: ['#2a1a10', '#4a3020', '#6e4a30'], big: true, band: '#c8463c' }); },                                    // 4 ขวานเหล็กกล้า (หัวหนา ด้ามเข้ม แถบแดง)
    '🥍'(x) { axe(x, AXE_PAL['🥍'], { h: ['#3a3f48', '#7a8290', '#b8c0cc'], big: true, band: '#5a6270', rivet: '#ffffff', stars: [[8, 2], [9, 4], [7, 5]] }); },                  // 5 ขวานเงิน (ขัดเงา ด้ามเทา)
    '🏑'(x) { axe(x, AXE_PAL['🏑'], { h: ['#161a20', '#2e3440', '#4a5264'], big: true, band: '#5ec8f0', stars: [[8, 2]] }); },                  // 6 ขวานไทเทเนียม (ด้ามพันดำ แถบฟ้า)
    '🏒'(x) { axe(x, AXE_PAL['🏒'], { h: ['#4a1812', '#8f2f24', '#c8584a'], big: true, band: '#f2c14e', stars: [[8, 2], [11, 8]] }); },       // 7 ขวานทองคำ (ด้ามหนังแดง)
    '🪄'(x) { axe(x, AXE_PAL['🪄'], { h: ['#0e3a20', '#1f6a3c', '#4ab07a'], big: true, band: '#f2c14e', gem: ['#e8fff2', '#7affb8'], stars: [[11, 8]] }); }, // 8 ขวานมรกต (มรกตฝัง)
    '🪡'(x) { axe(x, AXE_PAL['🪡'], { h: ['#2a4a6a', '#6a8cb0', '#b8d4f0'], big: true, band: '#e4f4ff', gem: ['#ffffff', '#d4f8ff'], stars: [[11, 8], [3, 1]] }); }, // 9 ขวานเพชร
    '🪢'(x) { axe(x, AXE_PAL['🪢'], { h: ['#2e2e70', '#5a5ad0', '#b8c4ff'], big: true, band: '#f2c14e', gem: ['#ffffff', '#ff9aec'], stars: [[11, 8], [3, 1]], glow: [[2, 0], [12, 10], [6, 0], [5, 6]], glowC: '#d6ccff' }); }, // 10 ขวานมิทริล (เรืองแสง)
    '🎣'(x) { rod(x, ROD_PAL['🎣'], { seg: '#7a6a30' }); },                                                                                       // 1 คันไม้ไผ่ (มีข้อ)
    '🥢'(x) { rod(x, ROD_PAL['🥢'], { seg: '#5e3a20' }); },                                                                                       // 2 คันหวาย
    '🦯'(x) { rod(x, ROD_PAL['🦯'], { seg: '#e4f4ff' }); },                                                                                       // 3 คันไฟเบอร์ (ฟ้า ปลอกขาว)
    '🪈'(x) { rod(x, ROD_PAL['🪈'], { seg: '#d9473c' }); },                                                                                       // 4 คันกราไฟต์ (ดำเทา ปลอกแดง)
    '🎺'(x) { rod(x, ROD_PAL['🎺'], { seg: '#7a8898', reel2: '#5a6270' }); },                                                                      // 5 คันคาร์บอน (ดำสนิท รอกเงิน)
    '🎸'(x) { rod(x, ROD_PAL['🎸'], { seg: '#5ec8f0', stars: [[7, 6]] }); },                                                                      // 6 คันไทเทเนียม (น้ำเงินเทา ปลอกฟ้า)
    '🪕'(x) { rod(x, ROD_PAL['🪕'], { seg: '#c8463c', stars: [[7, 6], [11, 9]] }); },                                                             // 7 คันทองคำ
    '🎷'(x) { rod(x, ROD_PAL['🎷'], { seg: '#f2c14e', gem: ['#e8fff2', '#7affb8'], stars: [[11, 9]] }); },                                         // 8 คันมรกต
    '🥁'(x) { rod(x, ROD_PAL['🥁'], { seg: '#e4f4ff', gem: ['#ffffff', '#d4f8ff'], stars: [[11, 9], [3, 5]] }); },                                 // 9 คันเพชร
    '🪘'(x) { rod(x, ROD_PAL['🪘'], { seg: '#f2c14e', gem: ['#ffe9a0', '#ffb040'], stars: [[11, 9], [3, 5]], glow: [[2, 12], [8, 3], [12, 0], [10, 6]], glowC: '#ffc27a' }); }, // 10 คันมังกร (แดงทอง เรืองไฟ)
    // ---- อุปกรณ์ขุด 10 ระดับ (คีย์ 1–6 ใช้อีโมจิเดิมเพื่อให้ท่าทางในมือยังทำงาน • 7–10 คีย์ใหม่ 💨🔌🧨💣) ----
    '🪝'(x) { pickaxe(x, PICK_PAL['🪝'], { h: ['#6b4423', '#a8743a', '#cf9a5c'], lo: 2, lash: '#e8d6a8' }); },                                  // 1 อีเต้อไม้ (หัวไม้เดี่ยว มัดเชือก)
    '🧲'(x) { pickaxe(x, PICK_PAL['🧲'], { h: WH, lo: 2, big: true, lash: '#c99058', rivet: '#3e3a33' }); },                                       // 2 อีเต้อหิน (หัวหินเดี่ยวหนา มัดหนัง)
    '⚓'(x) { pickaxe(x, PICK_PAL['⚓'], { h: WH, lo: 1, band: '#8c4a20', rivet: '#4a8f6a' }); },                                                  // 3 อีเต้อทองแดง (สองปลาย สนิมเขียว)
    '🔱'(x) { pickaxe(x, PICK_PAL['🔱'], { h: WH, band: '#3f4955', rivet: '#e6ecf2' }); },                                                        // 4 อีเต้อเหล็ก (สองปลาย แถบเหล็ก หมุด)
    '🏹'(x) { pickaxe(x, PICK_PAL['🏹'], { h: ['#2a1a10', '#4a3020', '#6e4a30'], band: '#c8463c', rivet: '#7a8898', stars: [[6, 3]] }); },       // 5 อีเต้อเหล็กกล้า (ขัดเงา ด้ามเข้ม แถบแดง)
    '🪃'(x) { pickaxe(x, PICK_PAL['🪃'], { h: ['#161a20', '#2e3440', '#4a5264'], big: true, band: '#5ec8f0', rivet: '#d4f8ff', stars: [[6, 3]] }); }, // 6 อีเต้อไทเทเนียม (หัวหนา ด้ามพันดำ แถบฟ้า)
    '💨'(x) { pickaxe(x, PICK_PAL['💨'], { h: ['#4a1812', '#8f2f24', '#c8584a'], big: true, band: '#f2c14e', rivet: '#c8463c', stars: [[6, 3], [11, 8]] }); }, // 7 อีเต้อทองคำ (ด้ามหนังแดง แถบทอง ทับทิม)
    '🔌'(x) { pickaxe(x, PICK_PAL['🔌'], { h: ['#0e3a20', '#1f6a3c', '#4ab07a'], big: true, band: '#f2c14e', gem: ['#e8fff2', '#7affb8'], cross: [[11, 8]] }); }, // 8 อีเต้อมรกต (มรกตฝัง ด้ามเขียว ประกาย)
    '🧨'(x) { pickaxe(x, PICK_PAL['🧨'], { h: ['#2a4a6a', '#6a8cb0', '#b8d4f0'], big: true, band: '#e4f4ff', gem: ['#ffffff', '#d4f8ff'], cross: [[11, 8], [3, 1]] }); }, // 9 อีเต้อเพชร (หัวเพชรหนา ด้ามเงิน ประกายสองดวง)
    '💣'(x) { // 10 อีเต้อมิทริล (ตำนาน เรืองแสง ประกายเยอะ)
      pickaxe(x, PICK_PAL['💣'], { h: ['#2e2e70', '#5a5ad0', '#b8c4ff'], big: true, band: '#f2c14e', gem: ['#ffffff', '#ff9aec'], cross: [[11, 8], [3, 1], [1, 5]], glow: [[2, 0], [12, 10], [6, 1], [11, 6], [9, 8]], glowC: '#d6ccff' });
    },
    '🗡'(x) { // ดาบไม้ 13×13: ใบดาบเฉียงขึ้นขวา ด้ามพันเชือก
      for (let i = 0; i < 7; i++) { const bx = 11 - i, by = 1 + i; r(x, '#d9a86a', bx - 1, by, 1, 1); r(x, '#bd8447', bx, by, 1, 1); r(x, '#8a5a2c', bx, by + 1, 1, 1); }
      r(x, '#f1d4a0', 10, 2, 1, 1); r(x, '#f1d4a0', 8, 4, 1, 1);
      for (const [gx, gy, c] of [[2, 6, '#6b4423'], [3, 7, '#8a5a2c'], [4, 8, '#8a5a2c'], [5, 9, '#8a5a2c'], [6, 10, '#6b4423'], [3, 6, '#6b4423'], [5, 10, '#6b4423']]) r(x, c, gx, gy, 1, 1);
      for (const [hx, hy, c] of [[3, 9, '#e8d6a8'], [2, 10, '#b89a60'], [1, 11, '#e8d6a8']]) r(x, c, hx, hy, 1, 1);
      r(x, '#6b4423', 0, 12, 2, 1); r(x, '#9c6636', 0, 12, 1, 1);
    },
    '🦺'(x) { // เกราะไม้ 13×13: แผ่นไม้ตั้งมัดเชือก 2 เส้น มีบ่า
      r(x, '#b98650', 2, 1, 3, 2); r(x, '#b98650', 8, 1, 3, 2); r(x, '#dba96c', 2, 1, 3, 1); r(x, '#dba96c', 8, 1, 3, 1);
      r(x, '#b98650', 2, 3, 9, 9); r(x, '#8a5a2c', 5, 1, 3, 1); r(x, '#6b4423', 5, 2, 3, 1);
      for (const px of [3, 5, 7, 9]) r(x, '#8a5a2c', px, 4, 1, 8);
      r(x, '#dba96c', 2, 3, 1, 8); r(x, '#dba96c', 4, 3, 1, 1); r(x, '#dba96c', 6, 3, 1, 1); r(x, '#dba96c', 8, 3, 1, 1);
      r(x, '#6b4423', 10, 3, 1, 9); r(x, '#6b4423', 2, 11, 9, 1);
      for (const py of [5, 9]) { r(x, '#e8d6a8', 2, py, 9, 1); r(x, '#b89a60', 2, py + 1, 9, 1); r(x, '#ffffff', 4, py, 1, 1); }
    },
    '🪺'(x) { // ไข่ไก่งวง: ไข่ฟองใหญ่ครีมลายจุดน้ำตาล วางบนฟาง
      r(x, '#d9b44a', 1, 9, 11, 3); r(x, '#e8cd72', 2, 8, 9, 1); r(x, '#b88a2a', 3, 11, 7, 1); r(x, '#c29a32', 0, 10, 1, 1); r(x, '#c29a32', 12, 10, 1, 1);
      ell(x, 6, 5, 4, 5, '#f0dcb4'); r(x, '#fff3d6', 4, 2, 2, 3); r(x, '#d8c090', 8, 6, 2, 4);
      for (const [px, py] of [[5, 3], [7, 2], [8, 5], [4, 6], [6, 7], [7, 4], [5, 5]]) r(x, '#9a6a3a', px, py, 1, 1);
    },
    '🧉'(x) { // นมแพะ: ขวดแก้วฝาเขียว นมครีมอมเหลือง (ต่างจากแก้วนมวัวสีขาว-ฟ้า)
      r(x, '#4a8f4a', 4, 0, 5, 2); r(x, '#6ab86a', 4, 0, 5, 1); r(x, '#dfeaf0', 5, 2, 3, 2); r(x, '#dfeaf0', 3, 4, 7, 1);
      r(x, '#dfeaf0', 2, 5, 9, 7); r(x, '#fff0c8', 3, 5, 7, 6); r(x, '#ffffff', 4, 6, 1, 4); r(x, '#e8cf98', 9, 5, 1, 6); r(x, '#c9d8e0', 2, 12, 9, 1);
      r(x, '#a8743f', 5, 8, 3, 2); r(x, '#e8c98a', 5, 8, 3, 1); r(x, '#6a5a48', 4, 7, 1, 1); r(x, '#6a5a48', 8, 7, 1, 1); // ป้ายหัวแพะ
    },
    '🪙'(x) { disc(x, 6, 6, 6, '#b8801f'); disc(x, 6, 6, 5, '#f2c14e'); disc(x, 5, 5, 3, '#ffe08a'); r(x, '#c99428', 5, 3, 2, 7); r(x, '#c99428', 4, 4, 4, 1); r(x, '#c99428', 4, 8, 4, 1); r(x, '#fff6c8', 3, 3, 1, 1); },
  };

  const RAINBOW = ['#ff5a5a', '#ffa040', '#ffe060', '#60d870', '#50b8ff', '#9a70ff', '#ff80d0'];
  Object.assign(HAND, {
    '🔔'(x) { can(x, ['#3fb58a', '#a8f0cc', '#1f7a58', '#0e3a2a'], 2); },   // บัว 4 หยก
    '🔕'(x) { can(x, ['#c8e4ff', '#ffffff', '#88aad4', '#3a5a8a'], 2); },   // บัว 5 คริสตัล
    '🔖'(x) { can(x, ['#3a6ad8', '#8fb4ff', '#1f3f9a', '#0e1f5a'], 2); },   // บัว 6 ไพลิน
    '🔘'(x) { can(x, ['#d8304a', '#ff909c', '#8f1530', '#4a0818'], 2); },   // บัว 7 ทับทิม
    '🔙'(x) { can(x, ['#2fcf78', '#b0ffd0', '#13803f', '#0a3a20'], 2); },   // บัว 8 มรกต
    '🔚'(x) { can(x, ['#8fe8ff', '#ffffff', '#3fa8c8', '#1a4a6a'], 2); },   // บัว 9 เพชร
    '🔛'(x) { can(x, ['#ffffff', '#ffffff', '#c8b0e8', '#4a2a7a'], 2); RAINBOW.forEach((c, i) => r(x, c, 3, 5 + i, 7, 1)); r(x, '#ffffff', 4, 5, 1, 3); r(x, '#ffffff', 5, 6, 1, 1); }, // บัว 10 สายรุ้ง
    '🔬'(x) { hoe(x, '🔬', { band: '#4a8f6a' }); },                                                  // จอบ 2 ทองแดง
    '🔭'(x) { hoe(x, '🔭', { band: '#c8463c' }); },                                                  // 3 เหล็กกล้า
    '🔮'(x) { hoe(x, '🔮', { big: true, band: '#3f4955' }); },                                       // 4 สแตนเลส
    '🔯'(x) { hoe(x, '🔯', { big: true, band: '#5a6270', stars: [[3, 2], [8, 1]] }); },              // 5 เงิน
    '🔰'(x) { hoe(x, '🔰', { big: true, band: '#5ec8f0', stars: [[3, 1]] }); },                      // 6 ไทเทเนียม
    '🔹'(x) { hoe(x, '🔹', { big: true, band: '#f2c14e', stars: [[3, 2], [10, 1]] }); },             // 7 ทองคำ
    '🔺'(x) { hoe(x, '🔺', { big: true, band: '#f2c14e', gem: ['#e8fff2', '#7affb8'], stars: [[11, 5]] }); }, // 8 มรกต
    '🔻'(x) { hoe(x, '🔻', { big: true, band: '#e4f4ff', gem: ['#ffffff', '#d4f8ff'], stars: [[3, 1], [11, 5]] }); }, // 9 เพชร
    '🔽'(x) { hoe(x, '🔽', { big: true, band: '#f2c14e', gem: ['#ffffff', '#ff9aec'], stars: [[3, 1], [11, 5]], glow: [[0, 1], [12, 1], [4, 8], [9, 9]], glowC: '#d6ccff' }); }, // 10 มิทริล
    '🧺'(x) { pail(x, ['#d8c06a', '#f0e0a0', '#a88a3a', '#5a4420'], { weave: true }); },             // ถัง 1 ตะกร้าสานใบตาล
    '🧳'(x) { pail(x, ['#b8803c', '#dca868', '#7a4d22', '#4a2c14'], { weave: true, band: '#5e3a20' }); }, // 2 ตะกร้าหวาย
    '🧴'(x) { pail(x, ['#9c6636', '#c48a50', '#6b4423', '#3a2010'], { staves: true, band: '#7a8898', bail: '#7a8898' }); }, // 3 ถังไม้สัก
    '🧷'(x) { pail(x, ['#a8b4c4', '#dce4ec', '#6c7a8c', '#3a4452'], { band: '#8896a8' }); },        // 4 ถังสังกะสี
    '🧻'(x) { pail(x, ['#d8793a', '#f6b07a', '#a0562a', '#5a2a10'], { band: '#4a8f6a' }); },        // 5 ถังทองแดง
    '🧼'(x) { pail(x, ['#c4ccd8', '#ffffff', '#7a8696', '#3e4656'], { band: '#98a2b2', stars: [[4, 6]] }); }, // 6 ถังเงิน
    '🧽'(x) { pail(x, ['#f2c14e', '#fff0a8', '#c99428', '#7a540e'], { band: '#c99428', stars: [[4, 6], [8, 11]] }); }, // 7 ถังทองคำ
    '🧯'(x) { pail(x, ['#2fcf78', '#b0ffd0', '#13803f', '#0a3a20'], { band: '#f2c14e', gem: ['#e8fff2', '#7affb8'] }); }, // 8 ถังมรกต
    '🧪'(x) { pail(x, ['#8fe8ff', '#ffffff', '#3fa8c8', '#1a4a6a'], { band: '#e4f4ff', gem: ['#ffffff', '#d4f8ff'], stars: [[4, 6], [9, 11]] }); }, // 9 ถังเพชร
    '🧫'(x) { pail(x, ['#8f8cff', '#e0dcff', '#4a46c0', '#1e1a5a'], { band: '#f2c14e', gem: ['#ffffff', '#ff9aec'], stars: [[4, 6]], glow: [[1, 0], [11, 0], [2, 12], [10, 12]], glowC: '#d6ccff' }); }, // 10 ถังมิทริล
    '🥄'(x) { pot(x); },                                                                              // กระทะ 1 หม้อดินเผา
    '🥫'(x) { pan(x, ['#4a4f58', '#8a909a', '#2a2d33', '#1a1a1e'], {}); },                           // 2 เหล็กดำ
    '🥌'(x) { pan(x, ['#5f6670', '#a8b0ba', '#383d46', '#1a1a1e'], { rivet: '#c4ccd8' }); },         // 3 เหล็กหล่อ
    '🥎'(x) { pan(x, ['#d4dde6', '#ffffff', '#8896a8', '#3f4955'], { inner: '#b4c0cc', h: '#8896a8', hh: '#d4dde6', rivet: '#3f4955' }); }, // 4 สแตนเลส
    '🥏'(x) { pan(x, ['#d8793a', '#f6b07a', '#8c4a20', '#4a2410'], { inner: '#b0622a', h: '#7a3f1c', hh: '#c8763a', rivet: '#4a8f6a' }); }, // 5 ทองแดง
    '🥅'(x) { pan(x, ['#6f7f9c', '#b8c8e8', '#3e4a66', '#161a20'], { h: '#2e3440', hh: '#4a5264', rivet: '#5ec8f0', stars: [[2, 5]] }); }, // 6 ไทเทเนียม
    '🥋'(x) { pan(x, ['#f2c14e', '#fff0a8', '#b98a1c', '#7a540e'], { inner: '#d9a62e', h: '#8f2f24', hh: '#c8584a', rivet: '#fff0a8', stars: [[2, 5], [7, 3]] }); }, // 7 ทองคำ
    '🥊'(x) { pan(x, ['#2fcf78', '#b0ffd0', '#13803f', '#0a3a20'], { h: '#1f6a3c', hh: '#4ab07a', gem: ['#e8fff2', '#7affb8'], rivet: '#f2c14e' }); }, // 8 มรกต
    '🥃'(x) { pan(x, ['#8fe8ff', '#ffffff', '#3fa8c8', '#1a4a6a'], { inner: '#6ac8e8', h: '#6a8cb0', hh: '#b8d4f0', gem: ['#ffffff', '#d4f8ff'], stars: [[2, 5], [7, 3]] }); }, // 9 เพชร
    '🥨'(x) { pan(x, ['#c8302c', '#ff8a70', '#7a1a18', '#2a0808'], { inner: '#5a1010', h: '#f2c14e', hh: '#fff0a8', gem: ['#f2c14e', '#fff0a8'], rivet: '#f2c14e', glow: [[1, 1], [9, 2], [6, 11]], glowC: '#ffd070' }); } // 10 มังกร (แดงขอบทอง)
  });
  // ไอคอน PNG ของแร่/แท่งโลหะ (My_Art 32x32 ที่ /pack/items/): shared.js ต่ออีโมจิของไอเทมพวกนี้ด้วยตัวคั่นล่องหน ICO (U+2063) เป็นเครื่องหมาย
  // dom() เจออีโมจิ+ICO แล้วใช้ภาพ PNG แทน (อีโมจิเดียวกันที่ผู้เล่นพิมพ์ในแชทไม่มี ICO จึงไม่ถูกแทน) • โหลดภาพไม่ได้ = ถอยกลับไปวาดอีโมจิเดิมเป็นพิกเซล
  const ICO = String.fromCharCode(0x2063);
  const ITEM_PNG = { '💠': 'bar_stone', '🏺': 'bar_copper', '🩶': 'bar_silver', '💜': 'bar_amethyst', '💚': 'bar_emerald', '🫧': 'bar_opal', '💙': 'bar_sapphire', '🫛': 'bar_jade', '🌛': 'bar_moonstone', '⚡': 'bar_mythril', '🤍': 'ore_opal', '🍀': 'ore_jade' };
  const norm = e => e.split(ICO).join('').replace(/️/g, '');
  const cache = new Map();
  const FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
  // แปลงอีโมจิเป็นพิกเซลอาร์ต: วาดลงผืนเล็ก ตัดขอบโปร่งใส ลดจำนวนสี แล้วใส่เส้นขอบเข้ม 1 px
  function auto(e, res) {
    const t = cv(res, res), x = t.getContext('2d', { willReadFrequently: true });
    x.font = `${Math.round(res * .92)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, res / 2, res / 2 + res * .06);
    const d = x.getImageData(0, 0, res, res), a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] < 110) { a[i + 3] = 0; continue; }
      a[i + 3] = 255; for (let k = 0; k < 3; k++) a[i + k] = Math.min(255, Math.round(a[i + k] / 46) * 46);
    }
    x.putImageData(d, 0, 0);
    const c = cv(res + 2, res + 2); c.getContext('2d').drawImage(t, 1, 1); addOutline(c); return c;
  }
  function pix(e, res = 14) {
    const k = norm(e), key = k + '@' + res;
    let c = cache.get(key);
    if (!c) { c = HAND[k] ? mk(13, 13, HAND[k]) : auto(e, res); cache.set(key, c); }
    return c;
  }
  const url = new Map();
  const dataUrl = e => { const k = norm(e); let u = url.get(k); if (!u) { u = pix(e, 14).toDataURL(); url.set(k, u); } return u; };
  // ในโลกเกม: gamePx = ขนาดเดิมของอีโมจิ (px เกม) → เลือกความละเอียดพิกเซลศิลป์ให้ตรง แล้วขยาย 2 เท่า
  function world(ctx, e, cx, cy, gamePx) {
    const s = pix(e, Math.max(6, Math.round(gamePx / 2)));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(s, Math.round(cx - s.width), Math.round(cy - s.height), s.width * 2, s.height * 2);
  }

  // ---------- DOM: อีโมจิในข้อความ → <img> พิกเซล ----------
  const EMO = /\p{Extended_Pictographic}(?:️|⃣|\p{Emoji_Modifier}|‍\p{Extended_Pictographic}️?)*/gu;
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CANVAS', 'IMG', 'SELECT', 'OPTION', 'TITLE']);
  function textNodes(root, out) {
    if (root.nodeType === 3) { out.push(root); return; }
    if (root.nodeType !== 1 || SKIP.has(root.tagName)) return;
    for (let n = root.firstChild; n; n = n.nextSibling) textNodes(n, out);
  }
  function dom(root) {
    const list = []; textNodes(root, list);
    for (const n of list) {
      const s = n.nodeValue; EMO.lastIndex = 0;
      if (!EMO.test(s) || (n.parentNode && n.parentNode.closest && n.parentNode.closest('[contenteditable],.nopx'))) continue;
      EMO.lastIndex = 0;
      const frag = document.createDocumentFragment(); let last = 0, m;
      while ((m = EMO.exec(s))) {
        if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
        const img = document.createElement('img'); img.className = 'pxe'; img.alt = m[0]; img.draggable = false;
        const mark = s.charAt(m.index + m[0].length) === ICO, png = mark && ITEM_PNG[norm(m[0])]; // อีโมจิ+ICO = ไอเทมที่มีไอคอน PNG
        // em จับไว้ในตัวแปรของรอบนี้ (m เป็น null เมื่อจบลูป) — โหลด PNG ไม่ได้ = ถอยกลับไปใช้อีโมจิเดิมเป็นพิกเซล
        if (png) { const em = m[0]; img.onerror = () => { img.onerror = null; img.src = dataUrl(em); }; img.src = '/pack/items/' + png + '.png'; } else img.src = dataUrl(m[0]);
        frag.appendChild(img);
        last = m.index + m[0].length + (mark ? 1 : 0); // ตัดตัวคั่นออกจากข้อความ
      }
      if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
      n.parentNode.replaceChild(frag, n);
    }
  }
  let queued = new Set(), timer = 0;
  function flush() { timer = 0; const q = [...queued]; queued = new Set(); for (const n of q) if (n && n.isConnected) dom(n); } // n อาจเป็น null เมื่อโหนดข้อความถูกถอดออกจากหน้าไปแล้ว (เช่น ปิดหน้าต่างแจ้งบั๊กทันทีหลังส่ง)
  function watch() {
    new MutationObserver(ms => {
      for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) { const t = n.nodeType === 3 ? n.parentNode : n; if (t) queued.add(t); }
      for (const m of ms) if (m.type === 'characterData' && m.target.parentNode) queued.add(m.target.parentNode);
      if (!timer && queued.size) timer = requestAnimationFrame(flush);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    dom(document.body);
  }

  // ---------- สัตว์ (หันขวา ท่าเดิน 2 เฟรม; ซ้ายพลิกกลับ) ----------
  // art = 1 พิกเซลศิลป์ = 2 พิกเซลเกม; cx = คอลัมน์กึ่งกลางลำตัว; fb = แถวล่างสุดของเท้า; ground = ระยะเท้าจาก c.y (px เกม)
  const legs = (x, col, xs, top, h, f, w = 2) => xs.forEach((lx, i) => { const hh = h - (f && i % 2 === 0 ? 1 : 0); r(x, col, lx, top, w, hh); r(x, shade(col, -.25), lx + w - 1, top, 1, hh); });
  // สัตว์ฟาร์ม 5 ชนิด: o.v = มุมมอง 's' ข้าง(หันขวา ซ้ายพลิกกลับ) / 'f' หน้า / 'b' หลัง • o.eat = ก้มหัวกินหญ้า/จิกพื้น (o.f สลับเฟรมเดิน หรือโยกหัวตอนกิน)
  const hoofs = (x, col, xs, bot, f, w = 2) => xs.forEach((lx, i) => r(x, col, lx, bot - (f && i % 2 === 0 ? 1 : 0), w, 1));
  const GRASS = '#6fc050', GRASS2 = '#4f9e3a';
  const PG = { b: '#f7b3c2', d: '#e891a3', k: '#d7788e', s: '#ee7f98', hi: '#ffd6df', n: '#9b3a52', hoof: '#8a3a50' };
  const CW = { w: '#ffffff', g: '#e6e6ea', k: '#3a3a3a', pk: '#f2b6b6', hn: '#d9c9a0', hoof: '#4a4a4a' };
  const SH = { wl: '#fbfbf6', wd: '#ececdf', ws: '#d4d4c4', f: '#3d3d45', leg: '#4a4a52' };
  const MD = { body: '#f7f4ec', wing: '#e2dccd', chest: '#efe9dc', head: '#fbf9f4', headHi: '#ffffff', ring: '#fbf9f4', bill: '#f39c12', leg: '#f39c12', tail: '#e2dccd' }; // เป็ดขาว ปากส้ม
  const A = {
    chicken: { w: 14, h: 12, cx: 6, ground: 7, fn(x, o) {
      const v = o.v || 's', W0 = '#ffffff', W1 = '#e8e8e8', W2 = '#d2d2d6', RD = '#e74c3c', OR = '#f2a33a';
      if (v === 'f') {
        legs(x, OR, [5, 7], 9, 3, o.f, 1);
        ell(x, 6, 6, 3, 3, W0); r(x, W1, 3, 5, 1, 3); r(x, W1, 9, 5, 1, 3); r(x, W2, 5, 8, 3, 1);
        disc(x, 6, 3, 2, W0); r(x, RD, 5, 0, 3, 1); r(x, RD, 6, -1 + 1, 1, 1); r(x, '#f39c12', 6, 4, 1, 1); r(x, RD, 6, 5, 1, 2);
        if (o.blink) { r(x, EYE, 5, 3, 1, 1); r(x, EYE, 7, 3, 1, 1); } else { r(x, EYE, 5, 2, 1, 2); r(x, EYE, 7, 2, 1, 2); }
      } else if (v === 'b') {
        legs(x, OR, [5, 7], 9, 3, o.f, 1);
        ell(x, 6, 6, 3, 3, W0); r(x, W1, 3, 5, 1, 3); r(x, W1, 9, 5, 1, 3); r(x, W2, 5, 4, 3, 3);
        r(x, W0, 5, 1, 3, 3); r(x, W1, 6, 1, 1, 3); disc(x, 6, 2, 1, W0);
      } else if (o.eat) {
        const d = o.f ? 1 : 0;
        ell(x, 6, 6, 4, 3, W0); ell(x, 5, 7, 3, 2, W1); r(x, W2, 4, 5, 4, 2);
        r(x, W0, 1, 3, 2, 3); r(x, W0, 0, 2, 1, 2);
        disc(x, 10, 5 + d, 2, W0); r(x, RD, 9, 2 + d, 3, 2); r(x, '#f39c12', 12, 6 + d, 2, 1); r(x, RD, 11, 7 + d, 1, 1);
        r(x, EYE, 10, 5 + d, 1, 1); if (d) r(x, '#e8c86a', 13, 9, 1, 1); else r(x, '#e8c86a', 12, 9, 1, 1); r(x, '#e8c86a', 10, 10, 1, 1);
        legs(x, OR, [5, 8], 9, 3, 0, 1);
      } else {
        ell(x, 6, 6, 4, 3, W0); ell(x, 5, 7, 3, 2, W1); r(x, W2, 4, 5, 4, 2);
        r(x, W0, 1, 3, 2, 3); r(x, W0, 0, 2, 1, 2); r(x, W1, 1, 5, 1, 1);
        disc(x, 10, 3, 2, W0); r(x, RD, 9, 0, 3, 2); r(x, '#f39c12', 12, 3, 2, 1); r(x, RD, 11, 5, 1, 2);
        if (o.blink) r(x, EYE, 10, 3, 2, 1); else r(x, EYE, 10, 2, 1, 2); r(x, '#ffb3b3', 9, 4, 1, 1);
        legs(x, OR, [5, 8], 9, 3, o.f, 1);
      }
    } },
    duck: { w: 16, h: 12, cx: 7, ground: 7, fn(x, o) {
      const v = o.v || 's', M = MD;
      if (v === 'f') {
        ell(x, 7, 8, 4, 3, M.body); ell(x, 7, 8, 2, 2, M.chest); r(x, M.wing, 5, 10, 5, 1);
        r(x, M.leg, 5, 11, 2, 1); r(x, M.leg, 9, 11, 2, 1);
        disc(x, 7, 3, 3, M.head); r(x, M.headHi, 5, 1, 2, 1); r(x, M.ring, 5, 6, 5, 1); r(x, M.bill, 6, 4, 3, 2);
        if (o.blink) { r(x, EYE, 5, 3, 1, 1); r(x, EYE, 9, 3, 1, 1); } else { r(x, EYE, 5, 2, 1, 2); r(x, EYE, 9, 2, 1, 2); }
      } else if (v === 'b') {
        ell(x, 7, 7, 4, 4, M.body); r(x, M.wing, 4, 5, 2, 4); r(x, M.wing, 10, 5, 2, 4); r(x, M.tail, 6, 9, 3, 2); r(x, M.wing, 6, 8, 3, 1);
        disc(x, 7, 2, 2, M.head); r(x, M.ring, 6, 4, 3, 1);
        r(x, M.leg, 5, 11, 2, 1); r(x, M.leg, 9, 11, 2, 1);
      } else {
        const d = o.eat && o.f ? 1 : 0;
        ell(x, 7, 7, 5, 3, M.body); ell(x, 8, 8, 3, 2, M.chest); ell(x, 5, 6, 3, 2, M.wing); r(x, M.tail, 0, 4, 2, 2); r(x, M.wing, 4, 9, 6, 1);
        if (o.eat) { disc(x, 13, 7 + d, 2, M.head); r(x, M.ring, 11, 6 + d, 1, 2); r(x, M.bill, 14, 8 + d, 2, 1); r(x, EYE, 13, 6 + d, 1, 1); r(x, '#e8c86a', 15, 11, 1, 1); }
        else { disc(x, 12, 3, 2, M.head); r(x, M.headHi, 11, 1, 2, 1); r(x, M.chest, 11, 5, 3, 2); r(x, M.ring, 11, 5, 2, 1); r(x, M.bill, 14, 3, 2, 2);
          if (o.blink) r(x, EYE, 11, 3, 2, 1); else r(x, EYE, 12, 2, 1, 2); }
        legs(x, M.leg, [6, 9], 10, 2, o.eat ? 0 : o.f, 1);
      }
    } },
    sheep: { w: 25, h: 17, cx: 10, ground: 10, fn(x, o) {
      const v = o.v || 's', g = o.prod ? 1 : 0, S = o.pal || SH;
      if (v === 'f' || v === 'b') {
        legs(x, S.leg, [8, 12], 13, 4, o.f);
        for (const [cx, cy, rd] of [[10, 9, 6], [6, 8, 3], [14, 8, 3], [10, 5, 4]]) disc(x, cx, cy, rd + g, S.wd);
        for (const [cx, cy, rd] of [[10, 8, 4], [7, 7, 2], [13, 7, 2], [10, 4, 3]]) disc(x, cx, cy, rd + g, S.wl);
        if (v === 'f') {
          ell(x, 10, 9, 3, 4, S.f); r(x, S.f, 6, 7, 3, 2); r(x, S.f, 12, 7, 3, 2); disc(x, 10, 5, 3, S.wl); r(x, S.wl, 8, 6, 5, 1);
          if (o.blink) { r(x, '#fff', 8, 8, 2, 1); r(x, '#fff', 11, 8, 2, 1); } else { r(x, '#fff', 8, 8, 1, 2); r(x, '#fff', 12, 8, 1, 2); }
          r(x, '#f2948f', 10, 11, 1, 1);
        } else { r(x, S.ws, 10, 12, 1, 1); r(x, S.wd, 9, 11, 3, 2); r(x, S.ws, 9, 13, 3, 1); }
      } else {
        legs(x, S.leg, [4, 8, 13, 16], 12, 5, o.eat ? 0 : o.f);
        for (const [cx, cy, rd] of [[6, 8, 5], [11, 7, 5], [15, 9, 4], [9, 10, 4], [13, 11, 3]]) disc(x, cx, cy, rd + g, S.wd);
        for (const [cx, cy, rd] of [[6, 6, 3], [11, 5, 3], [15, 7, 2], [9, 8, 2]]) disc(x, cx, cy, rd + g, S.wl);
        r(x, S.ws, 5, 12, 12, 1);
        if (o.eat) {
          const d = o.f ? 1 : 0;
          ell(x, 20, 12 + d, 3, 3, S.f); r(x, S.f, 17, 9 + d, 2, 2); r(x, S.f, 22, 9 + d, 2, 2); disc(x, 19, 9, 2, S.wl);
          r(x, '#fff', 20, 11 + d, 1, 1); r(x, '#f2948f', 22, 14 + d, 1, 1);
          r(x, GRASS, 21, 15, 4, 1); r(x, GRASS2, 22, 14 + d, 1, 1); r(x, GRASS, 24, 14, 1, 1);
        } else {
          ell(x, 20, 9, 3, 3, S.f); r(x, S.f, 17, 5, 2, 2); r(x, S.f, 22, 5, 2, 2); disc(x, 19, 5, 2, S.wl);
          if (o.blink) r(x, '#ffffff', 20, 8, 2, 1); else r(x, '#ffffff', 20, 8, 1, 2); r(x, '#f2948f', 19, 11, 1, 1);
        }
      }
    } },
    pig: { w: 26, h: 15, cx: 10, ground: 9, fn(x, o) {
      const v = o.v || 's', P = o.pal || PG;
      if (v === 'f') {
        legs(x, P.d, [7, 12], 12, 3, o.f); hoofs(x, P.hoof, [7, 12], 14, o.f);
        ell(x, 10, 9, 6, 4, P.b); r(x, P.hi, 7, 6, 4, 1);
        r(x, P.d, 6, 0, 3, 3); r(x, P.d, 12, 0, 3, 3); r(x, P.s, 7, 1, 1, 1); r(x, P.s, 13, 1, 1, 1);
        disc(x, 10, 5, 4, P.b); r(x, P.hi, 8, 2, 3, 1);
        ell(x, 10, 7, 2, 1, P.s); r(x, P.n, 9, 7, 1, 1); r(x, P.n, 11, 7, 1, 1);
        if (o.blink) { r(x, EYE, 7, 5, 2, 1); r(x, EYE, 12, 5, 2, 1); } else { r(x, EYE, 8, 4, 1, 2); r(x, EYE, 12, 4, 1, 2); }
      } else if (v === 'b') {
        legs(x, P.d, [7, 12], 12, 3, o.f); hoofs(x, P.hoof, [7, 12], 14, o.f);
        ell(x, 10, 8, 6, 5, P.b); r(x, P.hi, 7, 4, 5, 1); r(x, P.k, 10, 9, 1, 4); ell(x, 10, 11, 4, 2, '#f0a0b2');
        r(x, P.d, 6, 1, 3, 3); r(x, P.d, 12, 1, 3, 3);
        r(x, P.d, 9, 6, 3, 1); r(x, P.d, 11, 7, 1, 1); r(x, P.d, 10, 8, 1, 1);
      } else {
        legs(x, P.d, [4, 8, 13, 16], 11, 4, o.eat ? 0 : o.f); hoofs(x, P.hoof, [4, 8, 13, 16], 14, o.eat ? 0 : o.f);
        ell(x, 10, 7, 8, 4, P.b); r(x, P.hi, 7, 4, 6, 1); ell(x, 9, 9, 5, 2, '#f0a0b2');
        r(x, P.d, 1, 5, 2, 1); r(x, P.d, 0, 4, 1, 1); r(x, P.d, 1, 3, 1, 1);
        if (o.eat) {
          const d = o.f ? 1 : 0;
          disc(x, 19, 9, 3, P.b); r(x, P.d, 17, 6, 3, 3); r(x, P.d, 21, 6, 2, 2);
          ell(x, 22, 11 + d, 2, 2, P.s); r(x, P.n, 21, 11 + d, 1, 1); r(x, P.n, 23, 11 + d, 1, 1);
          r(x, EYE, 19, 9, 1, o.blink ? 1 : 2);
          r(x, '#8a6a3a', 22, 13 + d, 3, 1); r(x, '#6b4f2a', 24, 12 + d, 1, 1);
        } else {
          disc(x, 18, 7, 4, P.b); r(x, P.d, 16, 2, 3, 3); r(x, P.s, 17, 3, 1, 1); r(x, P.d, 20, 3, 2, 2);
          ell(x, 22, 8, 2, 2, P.s); r(x, P.n, 22, 8, 1, 1); r(x, P.n, 24, 8, 1, 1);
          if (o.blink) r(x, EYE, 18, 7, 2, 1); else r(x, EYE, 18, 6, 1, 2); r(x, '#ff9fb2', 19, 9, 1, 1);
        }
      }
    } },
    turkey: { w: 22, h: 17, cx: 9, ground: 12, fn(x, o) { // ไก่งวง (WP-21): ตัวน้ำตาล หางพัดลายขอบครีม หัวฟ้าเทา เหนียงแดง
      const v = o.v || 's', B = '#8a5a34', B1 = '#a8743f', B2 = '#6a4325', T = '#5a3a20', TR = '#d9b878', LG = '#d8884a', HD = '#9fb8c8', RD = '#d8433a';
      if (v === 'f') {
        disc(x, 8, 5, 6, T); disc(x, 8, 5, 5, B2); for (const a of [2, 5, 8, 11, 14]) r(x, TR, a, 1 + (a < 6 || a > 10 ? 1 : 0), 1, 2);
        legs(x, LG, [6, 9], 13, 3, o.f, 1);
        ell(x, 8, 10, 4, 4, B); r(x, B1, 6, 8, 2, 3); r(x, B2, 5, 12, 6, 1);
        disc(x, 8, 5, 2, HD); r(x, '#d9c8a0', 8, 7, 1, 1); r(x, RD, 8, 7, 1, 3); r(x, '#e8a23a', 8, 5, 1, 1);
        if (o.blink) { r(x, EYE, 6, 4, 1, 1); r(x, EYE, 10, 4, 1, 1); } else { r(x, EYE, 6, 3, 1, 2); r(x, EYE, 10, 3, 1, 2); }
      } else if (v === 'b') {
        disc(x, 8, 7, 7, T); disc(x, 8, 7, 6, B2); for (const a of [1, 3, 5, 8, 11, 13, 15]) r(x, TR, a, 1 + Math.abs(8 - a) / 3 | 0, 1, 2);
        ell(x, 8, 8, 3, 3, B); r(x, B1, 7, 6, 2, 2);
        legs(x, LG, [6, 9], 13, 3, o.f, 1);
      } else {
        disc(x, 4, 7, 5, T); disc(x, 4, 7, 4, B2); for (const [px, py] of [[0, 4], [1, 2], [3, 1], [5, 2], [6, 4]]) r(x, TR, px, py, 1, 2);
        ell(x, 10, 10, 6, 4, B); ell(x, 12, 11, 3, 2, B1); r(x, B2, 5, 12, 10, 1); r(x, B2, 6, 8, 5, 1);
        r(x, B1, 8, 8, 2, 1);
        if (o.eat) {
          const d = o.f ? 1 : 0;
          r(x, HD, 15, 9, 2, 2); disc(x, 18, 12 + d, 2, HD); r(x, '#e8a23a', 20, 13 + d, 2, 1); r(x, RD, 17, 14 + d, 1, 2);
          r(x, EYE, 18, 11 + d, 1, o.blink ? 1 : 2); r(x, '#e8c86a', 19, 16, 1, 1);
        } else {
          r(x, HD, 15, 5, 2, 5); r(x, '#7a98ac', 15, 6, 1, 3); disc(x, 17, 4, 2, HD); r(x, '#e8a23a', 19, 5, 2, 1);
          r(x, RD, 18, 6, 1, 3); r(x, RD, 17, 2, 1, 1);
          if (o.blink) r(x, EYE, 17, 4, 2, 1); else r(x, EYE, 17, 3, 1, 2);
        }
        legs(x, LG, [8, 12], 13, 3, o.eat ? 0 : o.f, 1);
      }
    } },
    goat: { w: 24, h: 17, cx: 9, ground: 12, fn(x, o) { // แพะ (WP-21): ขนครีมเทา ปลายขาและเขาเข้ม หนวดเครา
      const v = o.v || 's', C = '#efe6d2', C1 = '#d8ccb2', C2 = '#b8a98a', D = '#6a5a48', HN = '#b8a07a', PK = '#e8a8a0';
      if (v === 'f') {
        legs(x, D, [7, 11], 11, 5, o.f); hoofs(x, '#3a2a1a', [7, 11], 16, o.f);
        ell(x, 9, 10, 5, 4, C); r(x, C1, 5, 11, 9, 1); r(x, C2, 12, 9, 1, 3);
        r(x, HN, 5, 0, 1, 3); r(x, HN, 4, 0, 1, 1); r(x, HN, 13, 0, 1, 3); r(x, HN, 14, 0, 1, 1);
        r(x, C1, 3, 3, 3, 1); r(x, C1, 12, 3, 3, 1); r(x, D, 3, 4, 2, 1); r(x, D, 13, 4, 2, 1);
        disc(x, 9, 5, 3, C); r(x, C1, 6, 3, 1, 1); r(x, C2, 8, 6, 2, 2); r(x, PK, 8, 7, 2, 1); r(x, C1, 8, 8, 2, 2);
        if (o.blink) { r(x, EYE, 6, 5, 2, 1); r(x, EYE, 10, 5, 2, 1); } else { r(x, EYE, 7, 4, 1, 2); r(x, EYE, 11, 4, 1, 2); }
      } else if (v === 'b') {
        legs(x, D, [7, 11], 11, 5, o.f); hoofs(x, '#3a2a1a', [7, 11], 16, o.f);
        ell(x, 9, 9, 5, 5, C); r(x, C1, 8, 6, 1, 6); r(x, D, 8, 8, 2, 2); r(x, HN, 5, 0, 1, 2); r(x, HN, 13, 0, 1, 2);
        disc(x, 9, 3, 2, C); r(x, C1, 4, 2, 2, 1); r(x, C1, 12, 2, 2, 1);
      } else {
        legs(x, D, [5, 8, 14, 17], 11, 5, o.eat ? 0 : o.f); hoofs(x, '#3a2a1a', [5, 8, 14, 17], 16, o.eat ? 0 : o.f);
        ell(x, 11, 9, 8, 3, C); ell(x, 11, 11, 6, 2, C1); r(x, C2, 5, 12, 12, 1); r(x, C1, 6, 7, 6, 1);
        r(x, C, 2, 5, 2, 2); r(x, D, 2, 4, 1, 1);
        if (o.eat) {
          const d = o.f ? 1 : 0;
          r(x, C, 17, 8, 3, 3); disc(x, 20, 12 + d, 2, C); r(x, PK, 22, 13 + d, 1, 1); r(x, D, 22, 12 + d, 1, 1);
          r(x, HN, 19, 8, 1, 3); r(x, HN, 18, 7, 1, 1); r(x, C2, 19, 15 + d, 1, 2); r(x, EYE, 20, 11 + d, 1, o.blink ? 1 : 2);
          r(x, GRASS, 21, 16, 3, 1); r(x, GRASS2, 22, 15, 1, 1);
        } else {
          r(x, C, 16, 5, 3, 5); disc(x, 20, 5, 2, C); r(x, C2, 22, 5, 1, 2); r(x, D, 22, 4, 1, 1);
          r(x, HN, 18, 1, 1, 3); r(x, HN, 17, 0, 1, 1); r(x, HN, 20, 1, 1, 2); r(x, C1, 17, 3, 3, 1);
          r(x, C2, 20, 8, 1, 3); r(x, C1, 21, 8, 1, 2);
          if (o.blink) r(x, EYE, 20, 5, 2, 1); else r(x, EYE, 20, 4, 1, 2);
        }
      }
    } },
    bee: { w: 9, h: 7, cx: 4, ground: 6, fn(x, o) { // ผึ้ง: ตัวเหลืองลายดำ ปีกสองข้างกระพือสลับเฟรม
      const Y = '#ffd23a', K = '#2a2118', WG = '#dff3ff';
      r(x, WG, 2, o.step ? 0 : 1, 2, 2); r(x, WG, 5, o.step ? 0 : 1, 2, 2);
      ell(x, 4, 4, 3, 2, Y); r(x, K, 3, 2, 1, 4); r(x, K, 5, 2, 1, 4);
      r(x, K, 0, 4, 1, 1); r(x, K, 7, 3, 1, 1);
    } },
    cow: { w: 31, h: 20, cx: 12, ground: 11, fn(x, o) {
      const v = o.v || 's', C = o.pal || CW;
      if (v === 'f') {
        legs(x, C.g, [8, 14], 15, 5, o.f); hoofs(x, C.hoof, [8, 14], 19, o.f);
        ell(x, 12, 11, 7, 6, C.w); ell(x, 12, 15, 5, 2, C.g); ell(x, 9, 11, 2, 3, C.k); ell(x, 16, 13, 2, 2, C.k);
        r(x, C.hn, 7, 1, 2, 3); r(x, C.hn, 16, 1, 2, 3);
        r(x, C.k, 5, 4, 3, 2); r(x, C.k, 17, 4, 3, 2);
        ell(x, 12, 5, 4, 4, C.w); r(x, C.k, 9, 2, 3, 3);
        ell(x, 12, 8, 3, 2, C.pk); r(x, '#9b6a6a', 11, 8, 1, 1); r(x, '#9b6a6a', 13, 8, 1, 1);
        if (o.blink) { r(x, EYE, 9, 5, 2, 1); r(x, EYE, 14, 5, 2, 1); } else { r(x, EYE, 10, 4, 1, 2); r(x, EYE, 14, 4, 1, 2); }
      } else if (v === 'b') {
        legs(x, C.g, [8, 14], 15, 5, o.f); hoofs(x, C.hoof, [8, 14], 19, o.f);
        ell(x, 12, 10, 7, 7, C.w); ell(x, 10, 8, 3, 3, C.k); ell(x, 15, 12, 2, 3, C.k); r(x, C.pk, 11, 16, 3, 1);
        r(x, C.g, 12, 8, 1, 7); r(x, C.k, 11, 14, 3, 3);
        r(x, C.hn, 7, 1, 2, 2); r(x, C.hn, 16, 1, 2, 2); r(x, C.k, 5, 3, 3, 2); r(x, C.k, 17, 3, 3, 2);
        ell(x, 12, 3, 3, 2, C.w);
      } else {
        legs(x, C.g, [5, 9, 16, 20], 14, 6, o.eat ? 0 : o.f, 2); hoofs(x, C.hoof, [5, 9, 16, 20], 19, o.eat ? 0 : o.f);
        ell(x, 12, 9, 10, 5, C.w); ell(x, 12, 12, 8, 2, C.g);
        ell(x, 8, 7, 3, 2, C.k); ell(x, 16, 10, 3, 2, C.k); r(x, C.k, 20, 6, 2, 2);
        r(x, C.pk, 12, 14, 3, 1);
        r(x, C.g, 1, 6, 1, 6); r(x, C.k, 0, 11, 2, 2);
        if (o.eat) {
          const d = o.f ? 1 : 0;
          ell(x, 22, 10, 3, 3, C.w);
          ell(x, 25, 12 + d, 4, 3, C.w); ell(x, 28, 14 + d, 2, 2, C.pk); r(x, '#9b6a6a', 28, 14 + d, 1, 1);
          r(x, C.hn, 23, 9, 1, 3); r(x, C.k, 22, 10 + d, 2, 1); r(x, C.k, 24, 10 + d, 2, 2);
          r(x, EYE, 25, 11 + d, 1, o.blink ? 1 : 2);
          r(x, GRASS, 27, 17, 4, 2); r(x, GRASS2, 28, 16 + d, 1, 1); r(x, GRASS, 30, 16, 1, 1);
        } else {
          ell(x, 25, 8, 4, 3, C.w); ell(x, 28, 10, 2, 2, C.pk); r(x, '#9b6a6a', 28, 10, 1, 1);
          r(x, C.hn, 23, 3, 1, 3); r(x, C.hn, 27, 3, 1, 3); r(x, C.k, 22, 6, 2, 1);
          if (o.blink) r(x, EYE, 25, 7, 2, 1); else r(x, EYE, 25, 6, 1, 2);
        }
      }
    } },
  };
  // สัตว์ชั้นสูง (เลเวล 11–20): ใช้ทรงเดิมเปลี่ยนพาเลต อัลปากา = ทรงแกะ • ม้าด่าง = ทรงวัว • หมูป่า = ทรงหมู
  const variant = (base, pal) => Object.assign({}, A[base], { fn: (x, o) => A[base].fn(x, Object.assign({}, o, { pal })) });
  A.alpaca = variant('sheep', { wl: '#ecd2a8', wd: '#d8b684', ws: '#b89066', f: '#5a3f2c', leg: '#5a3f2c' });
  A.horse = variant('cow', { w: '#f6efe2', g: '#e0d4c0', k: '#8a5226', pk: '#d98a7a', hn: '#8a5226', hoof: '#3a2a1a' });
  A.boar = variant('pig', { b: '#6b4a3a', d: '#553a2e', k: '#3e2a20', s: '#7a5646', hi: '#9a7260', n: '#d8c8a8', hoof: '#2a1a12' });
  // ---- สัตว์เลี้ยง: แมว (เดิน/นั่ง) และหมา 2 สี (เดิน/ยืนกระดิกหาง) o.idle = หยุดนิ่ง ----
  const dogArt = (P) => (x, o) => {
    const w = o.f ? 1 : 0;
    legs(x, P.leg, [2, 4, 7, 9], 6, 3, o.idle ? 0 : o.f, 1);
    ell(x, 5, 4, 4, 2, P.body); r(x, P.belly, 3, 5, 4, 1); r(x, P.shade, 2, 3, 2, 1);
    r(x, P.body, 0, 2 - w, 1, 2);                                  // หาง (กระดิกขึ้นลง)
    disc(x, 10, 3, 2, P.body); r(x, P.muzzle, 11, 4, 2, 2); r(x, P.nose, 12, 4, 1, 1);
    r(x, P.ear, 8, 1, 2, 3);
    if (o.blink) r(x, EYE, 10, 3, 2, 1); else r(x, EYE, 11, 3, 1, 1);
  };
  const DOG = [
    { body: '#d9a15a', shade: '#b87f3a', belly: '#f0d9b5', leg: '#c98f48', ear: '#8a5a2a', muzzle: '#f0d9b5', nose: '#2a1b14' },
    { body: '#3d3d46', shade: '#2a2a32', belly: '#f4f4f4', leg: '#35353d', ear: '#222228', muzzle: '#f4f4f4', nose: '#2a1b14' },
  ];
  A.dog0 = { w: 13, h: 9, cx: 5, ground: 7, fn: dogArt(DOG[0]) };
  A.dog1 = { w: 13, h: 9, cx: 5, ground: 7, fn: dogArt(DOG[1]) };
  A.cat = { w: 11, h: 10, cx: 4, ground: 6, fn(x, o) {
    const B = '#e8a33d', D = '#c9781f', L = '#f6c878';
    if (o.idle) { // นั่ง หางโบกเบาๆ
      ell(x, 3, 7, 2, 2, B); r(x, L, 3, 7, 2, 2); r(x, D, 1, 6, 1, 1);
      r(x, B, 5, 9, 3 + (o.f ? 1 : 0), 1);
      disc(x, 4, 3, 2, B); r(x, B, 2, 0, 1, 1); r(x, B, 6, 0, 1, 1); r(x, '#f2948f', 3, 1, 1, 1);
      if (o.blink) r(x, EYE, 4, 3, 2, 1); else r(x, EYE, 5, 3, 1, 1); r(x, '#f2948f', 6, 4, 1, 1);
    } else {
      legs(x, B, [2, 3, 6, 7], 7, 2, o.f, 1);
      ell(x, 4, 5, 3, 2, B); r(x, D, 3, 3, 1, 1); r(x, D, 5, 3, 1, 1); r(x, L, 3, 6, 3, 1);
      r(x, B, 0, 3, 1, 3); r(x, D, 0, 2, 1, 1);                   // หางชี้ขึ้น
      disc(x, 8, 3, 2, B); r(x, B, 6, 0, 1, 1); r(x, B, 9, 0, 1, 1);
      if (o.blink) r(x, EYE, 8, 3, 2, 1); else r(x, EYE, 9, 3, 1, 1); r(x, '#f2948f', 10, 4, 1, 1);
    }
  } };
  // ชีตสัตว์จาก My_Art (ทีละชนิด): แถว 0 ข้าง(หันขวา ซ้ายพลิก) 1 หน้า 2 หลัง • คอลัมน์ 0 ยืน 1-2 เดิน 3 จิก • ช่อง cw×ch วาด ×2 จุดยึดเดียวกับสไปรต์โค้ด • โหลดไม่สำเร็จ = ใช้โค้ดวาดเดิม (ตั้ง sprites[type] = null เพื่อปิด)
  const sprites = { chicken: { src: 'pack/animals/chicken-b-sheet.png', cw: 36, ch: 28, cols: 3, rows: 4, px1: true, leftFirst: true, foot: 12, eatCol: 2, walkCols: [1, 0], peckToggle: true, rowDx: [-4, -4, -4, -4], img: null }, // ไก่ B: ชีตพิกเซล 1:1 เฟรม 36x28 แถว ซ้าย/ขวา/หน้า/หลัง คอลัมน์ ยืน/เดิน/จิก เท้าล่างแถว 24 (วางเท้า +7)
    duck: { src: 'pack/animals/duck-b-sheet.png', cw: 36, ch: 28, cols: 3, rows: 4, px1: true, leftFirst: true, foot: 12, eatCol: 2, walkCols: [1, 0], peckToggle: true, rowDx: [-4, -4, -4, -4], img: null }, // เป็ดมัลลาร์ด B: ชีต 1:1 เหมือนไก่
    bee: { src: 'pack/animals/bee-sheet.png', cw: 9, ch: 7, cols: 2, rows: 1, img: null, flap: true, outline: true },
    cow: { src: 'pack/animals/cow-sheet.png', cw: 31, ch: 20, cols: 5, rows: 3, img: null, eatCol: 3, blinkCol: 4, alignOld: true, outline: false, rowDx: [0, -6, -6], rowDy: [2, 0, 0] },
    pig: { src: 'pack/animals/pig-sheet.png', cw: 26, ch: 15, cols: 5, rows: 3, img: null, eatCol: 3, blinkCol: 4, alignOld: true, outline: false, rowDx: [0, -6, -6] },
    turkey: { src: 'pack/animals/turkey-sheet.png', cw: 22, ch: 17, cols: 5, rows: 3, img: null, eatCol: 3, blinkCol: 4, alignOld: true, outline: false, rowDx: [0, -4, -4] },
    goat: { src: 'pack/animals/goat-sheet.png', cw: 24, ch: 17, cols: 5, rows: 3, img: null, eatCol: 3, blinkCol: 4, alignOld: true, outline: false, rowDx: [0, -8, -8], rowDy: [2, 2, 2] },
    boar: { src: 'pack/animals/boar-sheet.png', cw: 26, ch: 15, cols: 5, rows: 3, img: null, eatCol: 3, blinkCol: 4, alignOld: true, outline: false, rowDx: [0, -6, -6] },
    horse: { src: 'pack/animals/horse-sheet.png', cw: 31, ch: 20, cols: 5, rows: 3, img: null, eatCol: 3, blinkCol: 4, alignOld: true, outline: false, rowDx: [0, -6, -6], rowDy: [1, 0, 0] },
    alpaca: { src: 'pack/animals/alpaca-b-sheet.png', cw: 64, ch: 48, cols: 4, rows: 3, px1: true, sideFlip: true, foot: 21, eatCol: 3, walkCols: [1, 2], peckToggle: true, rowDx: [-10, -10, -10], img: null }, // อัลปาก้า: ชีต 1:1 เฟรม 64x48 แถว ข้างหันขวา/หน้า/หลัง คอลัมน์ ยืน/เดินA/เดินB/ก้มกิน เท้าล่างแถว 42
    sheep: { src: 'pack/animals/sheep-sheet.png', cw: 25, ch: 17, cols: 5, rows: 3, img: null, eatCol: 3, blinkCol: 4, alignOld: true, outline: false, rowDx: [0, -4, -4], ready: { src: 'pack/animals/sheep-ready.png', img: null } } }; // ready = ชีตตอนมีผลผลิตพร้อมเก็บ (o.prod) ขนฟูขึ้น 1px // rowDx/rowDy = ชดเชยต่อแถว: หน้า/หลังกึ่งกลางเซลล์ไม่ตรงสไปรต์เดิม → ขยับซ้าย; rowDy ลงให้เท้าเท่าเดิม // alignOld = วางเซลล์ที่จุดเริ่มสไปรต์โค้ดเดิม (ตัด outline 1px) แทนยึดเท้า // outline = เติมขอบดำ 1px รอบเฟรมตอนวาดด้วย addOutline เดียวกับสไปรต์โค้ด // flap = ผึ้ง: 2 เฟรมปีก (step 1 = ปีกขึ้น) // peckToggle = จิกสลับกับท่ายืน (ไก่) • eatCol/blinkCol = คอลัมน์ในชีตเดียวกัน
  function outlined(sp, col) { // เฟรมที่เติมขอบแล้ว (แคชต่อคอลัมน์) ช่องว่างรอบ 1px
    const f = sp.frames || (sp.frames = []); if (!f[col]) { const c = cv(sp.cw + 2, sp.ch + 2); c.getContext('2d').drawImage(sp.img, col * sp.cw, 0, sp.cw, sp.ch, 1, 1, sp.cw, sp.ch); addOutline(c); f[col] = c; } return f[col]; }
  function blinkOf2(sp) { const b = sp.blink; if (!b) return null; if (!b.img) { b.img = new Image(); b.img.src = b.src; } return b.img.complete && b.img.naturalWidth === sp.cw * 3 && b.img.naturalHeight === sp.ch ? b.img : null; } // เฟรมกะพริบตา 3 ช่อง ข้าง/หน้า/หลัง (ใช้ตอนยืนเท่านั้น)
  function readyImg(sp, o) { const r = sp.ready; if (!r || !o.prod) return null; if (!r.img) { r.img = new Image(); r.img.src = r.src; } return r.img.complete && r.img.naturalWidth === sp.cw * sp.cols && r.img.naturalHeight === sp.ch * sp.rows ? r.img : null; } // ชีต 'พร้อมเก็บ' (ถ้าโหลดไม่ได้ ใช้ชีตปกติ)
  function sheetOf(type) { const sp = sprites[type]; if (!sp || sp.off) return null; /* off = ปิดชั่วคราว: ใช้ภาพโค้ดเดิม ภาพ/ค่าตั้งยังอยู่ ลบ off เพื่อเปิดกลับ */ if (!sp.img) { sp.img = new Image(); sp.img.src = sp.src; } return sp.img.complete && sp.img.naturalWidth === sp.cw * sp.cols && sp.img.naturalHeight === sp.ch * sp.rows ? sp : null; }
  const acache = new Map();
  function animal(ctx, type, c, o) { // o: { f: -1|1 ทิศ, step: 0|1 เฟรมเดิน, blink, prod, hop, v: 's'|'f'|'b' มุมมอง (หน้า/หลังไม่พลิก), eat: ก้มกิน }
    const sp = sheetOf(type);
    if (sp && sp.px1) { // ชีตพิกเซลเกม 1:1 (ไม่คูณ 2) 4 ทิศแยกเฟรม: แถว 0=ขวา 1=ซ้าย (leftFirst:true = สลับ) 2=หน้า 3=หลัง (ไม่พลิกภาพ) คอลัมน์ ยืน/เดินA/เดินB/กิน/กะพริบ (ช่องที่ชีตไม่มี = ใช้ท่ายืน)
      const d0 = A[type], row = sp.sideFlip ? (o.v === 'f' ? 1 : o.v === 'b' ? 2 : 0) : o.v === 'f' ? 2 : o.v === 'b' ? 3 : (o.f < 0) !== !!sp.leftFirst ? 1 : 0, eatC = sp.eatCol === undefined ? 3 : sp.eatCol, pick = n => (n < sp.cols ? n : 0), col = o.eat ? pick(sp.peckToggle && !o.step ? 0 : eatC) : o.mv ? (sp.walkCols ? sp.walkCols[o.step & 1] : pick(1 + (o.step & 1))) : sp.blinkCol !== undefined && o.blink ? pick(sp.blinkCol) : 0; // walkCols = คอลัมน์ต่อจังหวะก้าว (ชีตมีท่าเดินท่าเดียว: สลับเดิน/ยืน)
      const top0 = Math.round(c.y + d0.ground + 1 - (sp.foot * 2 + 1) - (o.hop || 0)), left = Math.round(c.x) - (d0.cx + 1) * 2 + (sp.rowDx ? sp.rowDx[row] : 0);
      ctx.imageSmoothingEnabled = false;
      if (sp.sideFlip && row === 0 && o.f < 0) { ctx.save(); ctx.translate(Math.round(c.x), 0); ctx.scale(-1, 1); ctx.drawImage(sp.img, col * sp.cw, row * sp.ch, sp.cw, sp.ch, -(left - Math.round(c.x) + sp.cw), top0, sp.cw, sp.ch); ctx.restore(); } // sideFlip: ชีตมีด้านข้างหันขวาอย่างเดียว ซ้ายพลิกภาพ (หน้า/หลังไม่พลิก)
      else ctx.drawImage(sp.img, col * sp.cw, row * sp.ch, sp.cw, sp.ch, left, top0, sp.cw, sp.ch);
      return;
    }
    if (sp) { // ชีตจริง: เลือกแถวตามมุมมอง คอลัมน์ตามท่า (กินหญ้า = จิกเป็นจังหวะ เดิน = สลับเฟรม 1-2)
      const d0 = A[type], row = sp.rows === 1 ? 0 : o.v === 'f' ? 1 : o.v === 'b' ? 2 : 0, eatC = sp.eatCol === undefined ? 3 : sp.eatCol, col0 = o.eat ? (sp.peckToggle && !o.step ? 0 : eatC) : o.mv ? 1 + (o.step & 1) : 0, col = sp.flap ? (o.step ? 0 : 1) : sp.blinkCol !== undefined && o.blink && !o.eat && !o.mv ? sp.blinkCol : col0, top0 = Math.round(sp.flap || sp.alignOld ? c.y + d0.ground - (d0.h + 1) * 2 + (sp.outline ? 0 : 2) + (sp.rowDy ? sp.rowDy[row] : 0) - (o.hop || 0) : c.y + d0.ground + 1 - (sp.foot * 2 + 1) - (o.hop || 0)), w0 = sp.cw * 2, h0 = sp.ch * 2, mx = ((sp.flap || sp.alignOld) && !sp.outline ? 2 : 0) + (sp.rowDx ? sp.rowDx[row] : 0), ol = sp.outline ? 1 : 0;
      const bl = o.blink && !o.eat && !o.mv ? blinkOf2(sp) : null, im = ol ? outlined(sp, col) : bl || readyImg(sp, o) || sp.img, sx = ol ? 0 : bl ? row * sp.cw : col * sp.cw, sy = ol ? 0 : bl ? 0 : row * sp.ch, sw = sp.cw + ol * 2, sh = sp.ch + ol * 2; // กะพริบ = ใช้ชีต blink แทนเฟรมยืน
      ctx.imageSmoothingEnabled = false;
      if (o.f < 0 && row === 0) { ctx.save(); ctx.translate(Math.round(c.x), 0); ctx.scale(-1, 1); ctx.drawImage(im, sx, sy, sw, sh, -(d0.cx + 1) * 2 + mx, top0, sw * 2, sh * 2); ctx.restore(); }
      else ctx.drawImage(im, sx, sy, sw, sh, Math.round(c.x) - (d0.cx + 1) * 2 + mx, top0, sw * 2, sh * 2);
      return;
    }
    const d = A[type] || A.chicken, key = [type, o.step, o.blink ? 1 : 0, o.prod ? 1 : 0, o.idle ? 1 : 0, o.v || 's', o.eat ? 1 : 0].join('|');
    let s = acache.get(key);
    if (!s) { s = mk(d.w, d.h, x => d.fn(x, { f: o.step, blink: o.blink, prod: o.prod, idle: !!o.idle, v: o.v, eat: !!o.eat })); acache.set(key, s); }
    ctx.imageSmoothingEnabled = false;
    const w = s.width * 2, h = s.height * 2, top = Math.round(c.y + d.ground - (d.h + 1) * 2 - (o.hop || 0));
    if (o.f < 0 && (!o.v || o.v === 's')) { ctx.save(); ctx.translate(Math.round(c.x), 0); ctx.scale(-1, 1); ctx.drawImage(s, -(d.cx + 1) * 2, top, w, h); ctx.restore(); }
    else ctx.drawImage(s, Math.round(c.x) - (d.cx + 1) * 2, top, w, h);
  }

  // ---------- พืชในแปลง (ระยะ 0–3; ระยะ 3 ใบล่างเท่านั้น ผลวาดด้วย world()) ----------
  const crops = [
    mk(14, 8, x => { r(x, '#3f8a2e', 7, 4, 1, 4); r(x, '#8bd36b', 5, 3, 2, 2); r(x, '#6fc050', 8, 2, 2, 2); r(x, '#bff0a0', 5, 3, 1, 1); }),
    mk(14, 12, x => { r(x, '#3f8a2e', 7, 3, 1, 9); r(x, '#4fb34a', 3, 5, 4, 2); r(x, '#7fd465', 2, 4, 2, 1); r(x, '#4fb34a', 8, 7, 4, 2); r(x, '#7fd465', 11, 6, 2, 1); r(x, '#8bd36b', 6, 1, 3, 2); }),
    mk(14, 16, x => { r(x, '#3f8a2e', 7, 2, 1, 14); r(x, '#3f9a3a', 2, 7, 5, 2); r(x, '#7fd465', 1, 6, 2, 1); r(x, '#3f9a3a', 3, 11, 4, 2); r(x, '#3f9a3a', 8, 9, 5, 2); r(x, '#7fd465', 12, 8, 2, 1); r(x, '#3f9a3a', 8, 13, 4, 2); r(x, '#6fd050', 6, 0, 3, 3); r(x, '#bff0a0', 6, 0, 1, 1); }),
    mk(14, 8, x => { r(x, '#3f8a2e', 7, 2, 1, 6); r(x, '#3f9a3a', 1, 3, 6, 3); r(x, '#6fd050', 1, 3, 3, 1); r(x, '#3f9a3a', 8, 2, 6, 3); r(x, '#6fd050', 8, 2, 3, 1); }),
  ];
  const crop = s => crops[Math.max(0, Math.min(3, s))];

  return { icon: pix, url: dataUrl, world, dom, watch, animal, crop, A, sprites, PICK_PAL, AXE_PAL, ROD_PAL, HOE_PAL, HOE_H, HAND };
})();
if (document.body) PixelUI.watch(); else addEventListener('DOMContentLoaded', () => PixelUI.watch());
