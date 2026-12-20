import { All, Controller, Req, Res } from "@nestjs/common";
import { Request, Response } from "express";
import { LogsService } from "../logs/logs.service";
import { EventsGateway } from "../gateway/events.gateway";
import { maskSensitiveData } from "../common/masking.util";
import { GeoIpService } from "../common/geoip.service";
import { resolveRequestIp } from "../common/sim-ip.util";

/**
 * Proxy / Inspector Controller
 * -----------------------------------------------------------------------
 * Request ที่มาถึงจุดนี้ผ่านด่าน Injection Detection (ด่านที่ 1) และ
 * Tagging (ด่านที่ 2) มาแล้วเรียบร้อย (ไม่ถูกบล็อก)
 * หน้าที่ของ Controller นี้คือ:
 *   3) Masking ข้อมูล sensitive ก่อนบันทึก
 *   4) บันทึกลง MongoDB + Broadcast ผ่าน Socket.io
 *
 * โหมดปัจจุบัน: "Inspector Passthrough" คือรับ-ตรวจสอบ-log เท่านั้น
 * ยังไม่ได้ forward request จริงไปยังปลายทาง (ถ้าต้องการทำ Reverse Proxy
 * จริงในอนาคต ให้เพิ่ม HttpService เรียกปลายทางตรงนี้ต่อจาก save log)
 */
@Controller("inspect")
export class ProxyController {
  constructor(
    private readonly logsService: LogsService,
    private readonly eventsGateway: EventsGateway,
    private readonly geoIpService: GeoIpService,
  ) {}

  @All("*")
  async handleRequest(@Req() req: Request, @Res() res: Response) {
    const tag = (req as any).tag || "GENERAL";
    const maskedBody = maskSensitiveData(req.body);

    const { ip: clientIp, isSimulated } = await resolveRequestIp(
      req,
      this.geoIpService,
    );

    const savedLog = await this.logsService.create({
      method: req.method,
      path: req.originalUrl || req.path,
      tag,
      statusCode: 200,
      isBlocked: false,
      attackType: [],
      reasons: [],
      maskedBody,
      ip: clientIp,
      isSimulated,
    });

    this.eventsGateway.broadcastLog(savedLog);

    res.status(200).json({
      success: true,
      message: "Request inspected and logged successfully",
      tag,
      ...(isSimulated && { simulatedIp: clientIp }),
    });
  }
}
