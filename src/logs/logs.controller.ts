import { Body, Controller, Get, Query, Delete } from "@nestjs/common";
import { LogsService } from "./logs.service";


@Controller("logs")
export class LogsController {
  constructor(private readonly logsService: LogsService) {}

  // GET /logs?limit=100  -> โหลด log ล่าสุดตอนเปิด dashboard ครั้งแรก
  @Get()
  async findRecent(@Query("limit") limit?: string) {
    const parsedLimit = Math.max(1, Number(limit) || 100);
    return this.logsService.findRecent(parsedLimit);
  }

  // GET /logs/stats -> ข้อมูลสรุปสำหรับกราฟสถิติ
  @Get("stats")
  async getStats() {
    return this.logsService.getStats();
  }

  //GET /logs/filter
  @Get("filter")
  async filterLogs(
    @Query("tag") tag?: string,
    @Query("isBlocked") isBlocked?: string,
    @Query("severity") severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
    @Query("attackType") attackType?: string,
  ) {
    const filters: {
      tag?: string;
      isBlocked?: boolean;
      severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
      attackType?: string;
    } = {};

    if (tag) filters.tag = tag;
    if (isBlocked !== undefined) filters.isBlocked = isBlocked === "true";
    if (severity) filters.severity = severity;
    if (attackType) filters.attackType = attackType;

    return this.logsService.filterLogs(filters);
  }

  // GET /logs/timeline -> ข้อมูลสรุปสำหรับกราฟ timeline
  @Get("timeline")
  async getAttackTimeline() {
    return this.logsService.getAttackTimeline();
  }

  // GET /logs/geo -> ข้อมูลสรุปสำหรับกราฟแผนที่
  @Get("geo")
  getGeoData() {
    return this.logsService.getGeoData();
  }

  // GET /logs/geo/countries -> ข้อมูลสรุปจำนวนการโจมตีแยกตามประเทศ
  @Get("geo/countries")
  getCountryStats() {
    return this.logsService.getCountryStats();
  }

  @Delete("simulated")
  async clearSimulated(@Body() body: { ips?: string[]; ip?: string }) {
    const normalizedIps = Array.isArray(body?.ips)
      ? body.ips.filter(Boolean)
      : body?.ip
        ? body.ip
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean)
        : [];
    console.log("Normalized IPs to delete:", normalizedIps);
    if (normalizedIps.length === 0) {
      return {
        deletedCount: 0,
        message: "ips array or ip string is required in the request body",
      };
    }

    const result = await this.logsService.deleteSimulated(normalizedIps);

    return { 
      deletedCount: result.deletedCount, 
      ips: normalizedIps};
  }
}
