import { Module } from '@nestjs/common';
import { InjectionDetectionMiddleware } from './injection-detection.middleware';
import { TaggingMiddleware } from './tagging.middleware';
import { LogsModule } from '../logs/logs.module';
import { GatewayModule } from '../gateway/gateway.module';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [LogsModule, GatewayModule, CommonModule],
  providers: [InjectionDetectionMiddleware, TaggingMiddleware],
  exports: [InjectionDetectionMiddleware, TaggingMiddleware],
})
export class MiddlewareModule {}
