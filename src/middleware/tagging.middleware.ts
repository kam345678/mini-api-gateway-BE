import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { resolveTag } from '../common/tagging.util';

/**
 * ด่านที่ 2: Tagging
 * -----------------------------------------------------------------------
 * ทำงานเฉพาะ request ที่ผ่านด่าน Injection Detection มาแล้ว (ไม่ถูกบล็อก)
 * แปะ tag ไว้ที่ req['tag'] เพื่อให้ Controller นำไปใช้ตอนบันทึก log
 */
@Injectable()
export class TaggingMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    (req as any).tag = resolveTag(req.originalUrl || req.path);
    next();
  }
}
