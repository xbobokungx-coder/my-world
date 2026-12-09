// สวิตช์ธีมของ My-World (โหลดก่อน game.js ทั้งหน้า Login และฉากเมือง) • แก้ได้ที่ 2 บรรทัดนี้เท่านั้น
// LOGIN_THEME: 'default' = หน้า Login ปกติ (ทุ่งหญ้า แม่น้ำ หมู่บ้าน) • 'loykrathong' = ธีมลอยกระทง (ใส่คู่กับ THEME_LOYKRATHONG ใน game.js ถ้าต้องการให้ฉากเมืองเป็นลอยกระทงด้วย)
const LOGIN_THEME = 'default';
// ธีมคริสต์มาส: true = เปิด (Login + ต้นคริสต์มาส/แซนตา/กวางในเมือง ชนะ LOGIN_THEME) • false = ปิด
const THEME_CHRISTMAS = false;
// คลาสบน <html>: xmas = คริสต์มาส • lkl = ใช้ CSS/ภาพ Login แบบเทศกาล (ลอยกระทงเป็นฐานของคริสต์มาสด้วย) ไม่มีคลาส = ไม่โหลดไฟล์ลอยกระทง/คริสต์มาสเลย
const html = document.documentElement;
if (THEME_CHRISTMAS) html.classList.add('xmas');
if (THEME_CHRISTMAS || LOGIN_THEME === 'loykrathong') html.classList.add('lkl');
// ภาพของโหมดเทศกาลเก็บใน data-src โหลดเฉพาะตอนเปิดโหมดนั้น
document.addEventListener('DOMContentLoaded', () => {
  if (html.classList.contains('lkl')) for (const i of document.querySelectorAll('#login img[data-src]:not(.xbg)')) i.src = i.dataset.src;
  if (THEME_CHRISTMAS) { const i = document.querySelector('#login img.xbg[data-src]'); if (i) i.src = i.dataset.src; }
});
