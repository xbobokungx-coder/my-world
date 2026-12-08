// สวิตช์ธีมตามเทศกาลของ My-World (โหลดก่อน game.js ทั้งหน้า Login และฉากเมือง)
// ธีมคริสต์มาส: true = เปิด (Login + ต้นคริสต์มาส/แซนตา/กวางในเมือง) • false = กลับธีมเดิมทั้งหมด
// ธีมลอยกระทงมีสวิตช์ของตัวเองใน game.js (THEME_LOYKRATHONG) ไม่เกี่ยวกับไฟล์นี้
// ตั้งค่าได้บรรทัดเดียวด้านล่าง
//
const THEME_CHRISTMAS = false;
if (THEME_CHRISTMAS) document.documentElement.classList.add('xmas'); // CSS หน้า Login ผูกกับคลาสนี้
// ภาพพื้นหลัง Login คริสต์มาสโหลดเฉพาะตอนเปิดธีม (ปิดธีม = ไม่โหลดไฟล์คริสต์มาสเลย)
if (THEME_CHRISTMAS) document.addEventListener('DOMContentLoaded', () => { const i = document.querySelector('img.xbg[data-src]'); if (i) i.src = i.dataset.src; });
