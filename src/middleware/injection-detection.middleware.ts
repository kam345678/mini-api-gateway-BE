import { Injectable, NestMiddleware } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import { detectInjection } from "../common/injection-detection.util";
import { maskSensitiveData } from "../common/masking.util";
import { resolveTag } from "../common/tagging.util";
import { LogsService } from "../logs/logs.service";
import { EventsGateway } from "../gateway/events.gateway";

/**
 * ด่านที่ 1: Injection Detection
 * -----------------------------------------------------------------------
 * ต้องทำงาน "ก่อน" Masking เสมอ เพราะต้องตรวจจาก raw body ต้นฉบับ
 * ถ้าตรวจพบ pattern อันตราย -> บันทึก log (isBlocked: true) + broadcast
 * แล้ว return HTTP 400 ทันที โดยไม่ปล่อยผ่านไปยัง Controller
 */


@Injectable()
export class InjectionDetectionMiddleware implements NestMiddleware {
  constructor(
    private readonly logsService: LogsService,
    private readonly eventsGateway: EventsGateway,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const detection = detectInjection({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!detection.isMalicious) {
      return next();
    }

    // ตรวจพบ Injection -> mask ก่อนบันทึก (เผื่อมี field sensitive ปนอยู่) แล้วบล็อก
    const maskedBody = maskSensitiveData(req.body);
    const tag = resolveTag(req.originalUrl || req.path);
    
    const detectIpSimulationHeader = {
      isSimulated: req.headers["x-sim-mode"] === "true",
      simIp: req.headers["x-sim-ip"] as string | undefined,
    };

    const detectedClientIp =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      "";
    const clientIp = detectIpSimulationHeader.isSimulated && detectIpSimulationHeader.simIp ? detectIpSimulationHeader.simIp : detectedClientIp;

    const savedLog = await this.logsService.create({
      method: req.method,
      path: req.originalUrl || req.path,
      tag,
      statusCode: 400,
      isBlocked: true,
      attackType: detection.attackType,
      severity: detection.severity,
      reasons: detection.reasons,
      maskedBody,
      ip: clientIp,
      isSimulated: detectIpSimulationHeader.isSimulated,
    });

    this.eventsGateway.broadcastLog(savedLog);

    res.status(400).json({
      success: false,
      message: "Request blocked: potential injection pattern detected",
      attackType: detection.attackType,
    });
    // ไม่เรียก next() เพื่อหยุด request ไว้ตรงนี้
  }
}
