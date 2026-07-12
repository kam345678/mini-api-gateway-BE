import { Controller, Get, Query } from '@nestjs/common';
import { LogsService } from './logs.service';

@Controller('logs')
export class LogsController {
  constructor(private readonly logsService: LogsService) {}

  // GET /logs?limit=100  -> โหลด log ล่าสุดตอนเปิด dashboard ครั้งแรก
  @Get()
  async findRecent(@Query('limit') limit?: string) {
    const parsedLimit = Math.max(1, Number(limit) || 100);
    return this.logsService.findRecent(parsedLimit);
  }

  // GET /logs/stats -> ข้อมูลสรุปสำหรับกราฟสถิติ
  @Get('stats')
  async getStats() {
    return this.logsService.getStats();
  }

  //GET /logs/filter 
  @Get('filter')
  async filterLogs(
    @Query('tag') tag?: string,
    @Query('isBlocked') isBlocked?: string,
    @Query('severity') severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL',
    @Query('attackType') attackType?: string,
  ) {
    const filters: {
      tag?: string;
      isBlocked?: boolean;
      severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
      attackType?: string;
    } = {};

    if (tag) filters.tag = tag;
    if (isBlocked !== undefined) filters.isBlocked = isBlocked === 'true';
    if (severity) filters.severity = severity;
    if (attackType) filters.attackType = attackType;

    return this.logsService.filterLogs(filters);
  }

  // GET /logs/timeline -> ข้อมูลสรุปสำหรับกราฟ timeline
  @Get('timeline')
  async getAttackTimeline() {
    return this.logsService.getAttackTimeline();
  }
}
