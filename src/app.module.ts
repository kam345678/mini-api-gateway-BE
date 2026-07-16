import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import configuration from './config/configuration';

import { LogsModule } from './logs/logs.module';
import { GatewayModule } from './gateway/gateway.module';
import { ProxyModule } from './proxy/proxy.module';
import { MiddlewareModule } from './middleware/middleware.module';

import { InjectionDetectionMiddleware } from './middleware/injection-detection.middleware';
import { TaggingMiddleware } from './middleware/tagging.middleware';
import { CommonModule } from "./common/common.module";
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>('mongoUri'),
      }),
    }),
    LogsModule, // สำคัญ: import ก่อน ProxyModule เพื่อให้ route /logs, /logs/stats
    GatewayModule, //         ถูก match ก่อน route แบบ wildcard ของ ProxyController
    MiddlewareModule,
    ProxyModule,
    CommonModule, // เพิ่ม CommonModule เพื่อให้ GeoIpService สามารถถูก inject ได้
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // ลำดับสำคัญมาก: Injection Detection ต้องทำงานก่อน Tagging เสมอ
    // เฉพาะ route ที่ขึ้นต้นด้วย /inspect (ตาม global prefix 'api' จะกลายเป็น /api/inspect/*)
    consumer
      .apply(InjectionDetectionMiddleware, TaggingMiddleware)
      .forRoutes({ path: 'inspect/*', method: RequestMethod.ALL });
  }
}
