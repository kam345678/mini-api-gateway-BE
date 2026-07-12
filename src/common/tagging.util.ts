/**
 * Tagging Utility
 * -----------------------------------------------------------------------
 * แปะป้ายประเภท Log ตาม prefix ของ URL Path
 * เพิ่ม/แก้ mapping ได้ที่ TAG_RULES ด้านล่าง (เรียงจากเฉพาะเจาะจง -> ทั่วไป)
 */

interface TagRule {
  segment: string; // ตรวจแบบ "มีคำนี้อยู่ใน path" ไม่สนใจว่าจะอยู่ตำแหน่งไหน/มี prefix อะไรนำหน้า
  tag: string;
}

// เรียงจากเฉพาะเจาะจง -> ทั่วไป ตัวแรกที่ match จะถูกใช้
const TAG_RULES: TagRule[] = [
  { segment: '/auth', tag: 'AUTH' },
  { segment: '/login', tag: 'AUTH' },
  { segment: '/register', tag: 'AUTH' },
  { segment: '/payment', tag: 'PAYMENT' },
  { segment: '/checkout', tag: 'PAYMENT' },
  { segment: '/admin', tag: 'ADMIN' },
  { segment: '/user', tag: 'USER' },
  { segment: '/profile', tag: 'USER' },
  { segment: '/order', tag: 'ORDER' },
  { segment: '/product', tag: 'PRODUCT' },
];

const DEFAULT_TAG = 'GENERAL';

/**
 * รับ path เต็ม (เช่น /api/inspect/auth/login) แล้วหา tag ที่ match
 * ไม่สน prefix นำหน้า (/api/inspect) เพื่อให้ยืดหยุ่นไม่ว่าจะ mount ที่ path ไหน
 */
export function resolveTag(path: string): string {
  const normalizedPath = path.toLowerCase();
  const rule = TAG_RULES.find((r) => normalizedPath.includes(r.segment));
  return rule ? rule.tag : DEFAULT_TAG;
}
