/**
 * Injection Detection Utility
 * -----------------------------------------------------------------------
 * ตรวจจับ pattern พื้นฐานของ SQL Injection และ XSS ด้วย RegEx
 *
 * ⚠️ ข้อจำกัด: นี่คือการตรวจจับระดับพื้นฐาน (pattern-based) เหมาะสำหรับ
 * Demo / Educational purpose เท่านั้น ไม่ใช่ WAF ระดับ Production
 * (มีโอกาสเกิด False Positive/Negative ได้ เช่น ข้อความที่มีคำว่า
 * "select" หรือ "union" แบบปกติทั่วไปอาจถูกจับผิดได้)
 */

import { ReasonDetail } from "src/logs/dto/create-log.dto";

export interface DetectionResult {
  isMalicious: boolean;
  attackType: string[]; // เช่น ['SQLi', 'XSS']
  severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  reasons: ReasonDetail[]; // รายละเอียด pattern ที่ตรวจพบ
}

interface PatternDefinition {
  label: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  description: string;
  regex: RegExp;
}

const SQLI_PATTERNS: PatternDefinition[] = [
  {
    label: "SQLi",
    severity: "HIGH",
    description: "Quote/Comment Injection",
    regex: /(\%27)|(')|(--)|(\%23)|(#)/i,
  },
  {
    label: "SQLi",
    severity: "HIGH",
    description: "SQL Keyword Injection",
    regex:
      /(\b(select|union|insert|update|delete|drop|alter|create)\b\s+\b(from|into|table|database)\b)/i,
  },
  {
    label: "SQLi",
    severity: "HIGH",
    description: "UNION SELECT Injection",
    regex: /\bunion\b.{1,40}\bselect\b/i,
  },
  {
    label: "SQLi",
    severity: "CRITICAL",
    description: "OR 1=1 Injection",
    regex: /\bor\b\s+['"]?\d+['"]?\s*=\s*['"]?\d+/i,
  },
  {
    label: "SQLi",
    severity: "CRITICAL",
    description: "AND 1=1 Injection",
    regex: /\band\b\s+['"]?\d+['"]?\s*=\s*['"]?\d+/i,
  },
  {
    label: "SQLi",
    severity: "HIGH",
    description: "SLEEP Function Injection",
    regex: /\bsleep\s*\(\s*\d+\s*\)/i,
  },
  {
    label: "SQLi",
    severity: "HIGH",
    description: "BENCHMARK Function Injection",
    regex: /\bbenchmark\s*\(/i,
  },
  {
    label: "SQLi",
    severity: "MEDIUM",
    description: "Information Schema Injection",
    regex: /information_schema/i,
  },
  {
    label: "SQLi",
    severity: "MEDIUM",
    description: "xp_cmdshell Injection",
    regex: /xp_cmdshell/i,
  },
];

const XSS_PATTERNS: PatternDefinition[] = [
  {
    label: "XSS",
    severity: "CRITICAL",
    description: "Script Tag Injection",
    regex: /<script[\s\S]*?>[\s\S]*?<\/script>/i,
  },
  {
    label: "XSS",
    severity: "HIGH",
    description: "Script Tag Opening Injection",
    regex: /<script[\s\S]*?>/i,
  },
  {
    label: "XSS",
    severity: "HIGH",
    description: "JavaScript Protocol Injection",
    regex: /javascript\s*:/i,
  },
  {
    label: "XSS",
    severity: "MEDIUM",
    description: "Event Handler Injection",
    regex: /on\w+\s*=\s*['"]?[^'"]*['"]?/i,
  }, // onerror=, onload= ฯลฯ
  {
    label: "XSS",
    severity: "MEDIUM",
    description: "Iframe Tag Injection",
    regex: /<iframe[\s\S]*?>/i,
  },
  {
    label: "XSS",
    severity: "LOW",
    description: "Image Error Handler Injection",
    regex: /<img[^>]+src[^>]*onerror/i,
  },
  {
    label: "XSS",
    severity: "LOW",
    description: "SVG Load Handler Injection",
    regex: /<svg[\s\S]*?onload/i,
  },
  {
    label: "XSS",
    severity: "CRITICAL",
    description: "Document Property Injection",
    regex: /document\.(cookie|location)/i,
  },
  {
    label: "XSS",
    severity: "CRITICAL",
    description: "HTML Tag Injection",
    regex: /<\s*\/?\s*(iframe|object|embed|link)\b/i,
  },
];

const COMMAND_INJECTION_PATTERNS: PatternDefinition[] = [
  {
    label: "Command Injection",
    severity: "CRITICAL",
    description: "Command separator followed by system command",
    regex: /(\|\||&&|;)\s*(ls|cat|pwd|whoami|curl|wget|bash|sh|cmd|powershell|ping|nc)\b/i,
  },
  {
    label: "Command Injection",
    severity: "HIGH",
    description: "Command substitution",
    regex: /(\$\(|`[^`]+`)/i,
  },
];

const PATH_TRAVERSAL_PATTERNS: PatternDefinition[] = [
  {
    label: "Path Traversal",
    severity: "HIGH",
    description: "Directory traversal sequence",
    regex: /(\.\.\\|\.\.\/)+/i,
  },
  {
    label: "Path Traversal",
    severity: "CRITICAL",
    description: "Sensitive system file access",
    regex: /(\/etc\/passwd|boot\.ini|win\.ini|\/proc\/self\/environ)/i,
  },
];

const ALL_PATTERNS = [
  ...SQLI_PATTERNS,
  ...XSS_PATTERNS,
  ...COMMAND_INJECTION_PATTERNS,
  ...PATH_TRAVERSAL_PATTERNS,
];

/**
 * ตรวจสอบ raw body (ควรเรียกก่อน mask เสมอ) ว่ามี pattern ที่น่าสงสัยหรือไม่
 * รับ input เป็น object แล้วแปลงเป็น string เพื่อสแกนทั้งก้อน
 */
export function detectInjection(body: unknown): DetectionResult {
  const result: DetectionResult = {
    isMalicious: false,
    attackType: [],
    reasons: [],
  };

  if (body === null || body === undefined) {
    return result;
  }

  let target: string;
  try {
    target = typeof body === "string" ? body : JSON.stringify(body);
  } catch {
    return result;
  }

  const foundLabels = new Set<string>();

  for (const pattern of ALL_PATTERNS) {
    const match = target.match(pattern.regex);
    if (match) {
      foundLabels.add(pattern.label);
      result.attackType.push(pattern.label);
      const severityRank = {
        LOW: 1,
        MEDIUM: 2,
        HIGH: 3,
        CRITICAL: 4,
      } as const;
      if (
        !result.severity ||
        severityRank[pattern.severity] > severityRank[result.severity]
      ) {
        result.severity = pattern.severity;
      }
      result.reasons.push({
        pattern: pattern.label,
        description: pattern.description,
        matchedSnippet: match[0],
      });
    }
  }

  if (foundLabels.size > 0) {
    result.isMalicious = true;
    result.attackType = Array.from(foundLabels);
  }

  return result;
}
