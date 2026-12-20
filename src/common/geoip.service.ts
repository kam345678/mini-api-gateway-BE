import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import * as maxmind from "maxmind";
import * as path from "path";

export interface GeoIpResult {
  country?: string;
  countryCode?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  isp?: string;
  asn?: number;
}

/** ช่วง IPv4 หนึ่งช่วง (network) ที่ทุก address ข้างในให้ผล GeoIP เหมือนกัน */
interface Ipv4Range {
  start: number; // address แรกของ network (uint32)
  size: number; // จำนวน address ใน network
}

// เดินสำรวจ IPv4 ทีละ /20 (4,096 address) เป็นอย่างน้อย
// network ที่ใหญ่กว่านี้จะถูกข้ามทั้งก้อนในครั้งเดียว
const SCAN_STEP = 1 << 12;
// คืน event loop ให้ request อื่นทุกๆ เท่านี้ lookup ระหว่างสร้างดัชนี
const LOOKUPS_PER_CHUNK = 20_000;

@Injectable()
export class GeoIpService implements OnModuleInit {
  private readonly logger = new Logger(GeoIpService.name);

  private cityReader?: maxmind.Reader<any>;
  private asnReader?: maxmind.Reader<any>;

  /** countryCode -> network ที่ GeoLite2 ระบุว่าอยู่ประเทศนั้น (มีพิกัด) */
  private countryRanges?: Promise<Map<string, Ipv4Range[]>>;

  async onModuleInit() {
    const dir = path.join(process.cwd(), "geoip");
    try {
      this.cityReader = await maxmind.open(
        path.join(dir, "GeoLite2-City.mmdb"),
      );
      this.logger.log("GeoLite2-City loaded");
    } catch (err) {
      this.logger.warn(`GeoLite2-City not loaded: ${(err as Error).message}`);
    }
    try {
      this.asnReader = await maxmind.open(path.join(dir, "GeoLite2-ASN.mmdb"));
      this.logger.log("GeoLite2-ASN loaded");
    } catch (err) {
      this.logger.warn(`GeoLite2-ASN not loaded: ${(err as Error).message}`);
    }

    // เริ่มสร้างดัชนีไว้เบื้องหลังเลย ไม่ต้องรอ (แอปเปิดรับ request ได้ทันที)
    void this.getCountryRanges();
  }

  lookup(ip: string): GeoIpResult {
    const city = this.safeGet(this.cityReader, ip);
    const asn = this.safeGet(this.asnReader, ip);
    return {
      country: city?.country?.names?.en,
      countryCode: city?.country?.iso_code,
      city: city?.city?.names?.en,
      latitude: city?.location?.latitude,
      longitude: city?.location?.longitude,
      isp: asn?.autonomous_system_organization,
      asn: asn?.autonomous_system_number,
    };
  }

  /**
   * สุ่ม IPv4 ที่ GeoLite2 ระบุว่าอยู่ในประเทศ `countryCode` (ISO 3166-1 alpha-2)
   * คืน undefined ถ้าไม่มีฐานข้อมูล City หรือไม่พบประเทศนี้
   */
  async randomIpForCountry(countryCode: string): Promise<string | undefined> {
    const ranges = (await this.getCountryRanges()).get(
      countryCode.trim().toUpperCase(),
    );
    if (!ranges || ranges.length === 0) return undefined;

    // สุ่ม network ก่อน (ให้กระจายไปหลายเมือง/หลาย ISP) แล้วค่อยสุ่ม address ใน network
    const range = ranges[Math.floor(Math.random() * ranges.length)];
    // เลี่ยง address แรก/สุดท้ายของ network ถ้า network ใหญ่พอ
    const offset =
      range.size > 2 ? 1 + Math.floor(Math.random() * (range.size - 2)) : 0;
    return uint32ToIp(range.start + offset);
  }

  /** จำนวนประเทศที่สุ่ม IP ได้ (ใช้ตรวจสอบ/แสดงผล) */
  async availableCountries(): Promise<string[]> {
    return [...(await this.getCountryRanges()).keys()].sort();
  }

  private getCountryRanges(): Promise<Map<string, Ipv4Range[]>> {
    if (!this.countryRanges) {
      this.countryRanges = this.buildCountryRanges();
    }
    return this.countryRanges;
  }

  /**
   * เดินทั่ว IPv4 ที่เป็น public (1.0.0.0 – 223.255.255.255) แล้วจดว่าแต่ละ network
   * อยู่ประเทศอะไร ใช้ getWithPrefixLength เพื่อรู้ขนาด network และข้ามทั้งก้อนได้
   * ทุก address ใน network เดียวกันได้ record เดียวกัน ผลสุ่มจึงตรงประเทศเสมอ
   */
  private async buildCountryRanges(): Promise<Map<string, Ipv4Range[]>> {
    const result = new Map<string, Ipv4Range[]>();
    const reader = this.cityReader;
    if (!reader) return result;

    const startedAt = Date.now();
    const end = 224 * 2 ** 24; // 224.0.0.0 ขึ้นไปเป็น multicast/reserved
    let ip = 1 * 2 ** 24; // 1.0.0.0
    let lookups = 0;

    while (ip < end) {
      const [record, prefixLength] = reader.getWithPrefixLength(uint32ToIp(ip));
      const size = 2 ** (32 - prefixLength);
      const networkStart = ip - (ip % size);
      const networkEnd = networkStart + size;

      const code: string | undefined = record?.country?.iso_code;
      if (code && record?.location?.latitude != null) {
        let list = result.get(code);
        if (!list) result.set(code, (list = []));
        list.push({ start: networkStart, size });
      }

      // network ใหญ่ -> ข้ามทั้งก้อน, network เล็ก -> ไป /20 ถัดไป
      const nextStep = ip - (ip % SCAN_STEP) + SCAN_STEP;
      ip = Math.max(networkEnd, nextStep);

      if (++lookups % LOOKUPS_PER_CHUNK === 0) {
        await new Promise((resolve) => setImmediate(resolve));
      }
    }

    this.logger.log(
      `GeoIP country index ready: ${result.size} countries, ${lookups} lookups, ${Date.now() - startedAt}ms`,
    );
    return result;
  }

  private safeGet(reader: maxmind.Reader<any> | undefined, ip: string): any {
    if (!reader || !ip || !maxmind.validate(ip)) return null;
    try {
      return reader.get(ip);
    } catch {
      return null;
    }
  }
}

function uint32ToIp(n: number): string {
  return [
    Math.floor(n / 2 ** 24) % 256,
    Math.floor(n / 2 ** 16) % 256,
    Math.floor(n / 2 ** 8) % 256,
    n % 256,
  ].join(".");
}
