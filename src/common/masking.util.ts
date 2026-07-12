/**
 * Data Masking Utility
 * -----------------------------------------------------------------------
 * สแกน object แบบ recursive (รองรับ nested object และ array of objects)
 * แล้ว mask ค่าของ key ที่เข้าข่าย "sensitive" ให้เป็น '********'
 *
 * หมายเหตุ: การ mask นี้ต้องเกิด "หลังจาก" ตรวจสอบ Injection Detection
 * เสร็จแล้วเท่านั้น เพื่อไม่ให้ค่าที่ถูก mask ไปแล้วบดบัง payload
 * ที่อาจแฝงอยู่ในฟิลด์ sensitive (เช่น pin: "' OR 1=1--")
 */

const DEFAULT_SENSITIVE_KEYS = [
  'password',
  'pwd',
  'pass',
  'pin',
  'secret',
  'token',
  'accesstoken',
  'access_token',
  'refreshtoken',
  'refresh_token',
  'apikey',
  'api_key',
  'creditcard',
  'credit_card',
  'cardnumber',
  'card_number',
  'cvv',
  'cvc',
  'ssn',
  'otp',
];

const MASK_VALUE = '********';

function isSensitiveKey(key: string, sensitiveKeys: string[]): boolean {
  const normalized = key.toLowerCase().replace(/[_\-\s]/g, '');
  return sensitiveKeys.some((sk) => normalized === sk.replace(/[_\-\s]/g, ''));
}

/**
 * Deep clone + mask ค่าของ sensitive key แบบ recursive
 * รองรับ: object ซ้อน object, array ของ object, array ของ primitive
 */
export function maskSensitiveData(
  input: any,
  sensitiveKeys: string[] = DEFAULT_SENSITIVE_KEYS,
): any {
  if (input === null || input === undefined) {
    return input;
  }

  if (Array.isArray(input)) {
    return input.map((item) => maskSensitiveData(item, sensitiveKeys));
  }

  if (typeof input === 'object') {
    const result: Record<string, any> = {};
    for (const key of Object.keys(input)) {
      const value = input[key];
      if (isSensitiveKey(key, sensitiveKeys)) {
        result[key] = MASK_VALUE;
      } else if (value !== null && typeof value === 'object') {
        result[key] = maskSensitiveData(value, sensitiveKeys);
      } else {
        result[key] = value;
      }
    }
    return result;
  }

  // primitive value ที่ไม่ได้อยู่ใต้ sensitive key ให้คืนค่าเดิม
  return input;
}
