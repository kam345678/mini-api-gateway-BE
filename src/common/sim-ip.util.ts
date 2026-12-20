import { Logger } from "@nestjs/common";
import { Request } from "express";
import { isIPv4 } from "net";
import { GeoIpService } from "./geoip.service";

const logger = new Logger("SimulatedIp");

export interface ResolvedRequestIp {
  ip: string;
  isSimulated: boolean;
}

function headerValue(req: Request, name: string): string | undefined {
  const value = req.headers[name];
  const first = Array.isArray(value) ? value[0] : value;
  return first?.trim() || undefined;
}

/**
 * หา IP ที่จะใช้บันทึก log ของ request นี้
 *
 * - ไม่ได้อยู่ในโหมดจำลอง -> ใช้ IP จริงของผู้เรียก
 * - X-Sim-Ip เป็น IPv4 ที่ถูกต้อง -> ใช้ตามนั้น (ใช้กับโหมด "repeat" ของ simulator)
 * - X-Sim-Country -> backend สุ่ม IP ที่ GeoLite2 ระบุว่าอยู่ประเทศนั้นจริง
 * - สุ่มไม่ได้ (ไม่มี DB / ไม่รู้จักประเทศ) -> ใช้ IP จริงของผู้เรียก
 */
export async function resolveRequestIp(
  req: Request,
  geoIpService: GeoIpService,
): Promise<ResolvedRequestIp> {
  const detectedIp =
    headerValue(req, "x-forwarded-for")?.split(",")[0]?.trim() ||
    req.ip ||
    "";

  const isSimulated = headerValue(req, "x-sim-mode") === "true";
  if (!isSimulated) return { ip: detectedIp, isSimulated };

  const simIp = headerValue(req, "x-sim-ip");
  if (simIp && isIPv4(simIp)) return { ip: simIp, isSimulated };

  const simCountry = headerValue(req, "x-sim-country");
  if (simCountry && /^[A-Za-z]{2}$/.test(simCountry)) {
    const randomIp = await geoIpService.randomIpForCountry(simCountry);
    if (randomIp) return { ip: randomIp, isSimulated };
    logger.warn(
      `No GeoLite2 IP range for country "${simCountry}", using caller IP`,
    );
  }

  return { ip: detectedIp, isSimulated };
}
