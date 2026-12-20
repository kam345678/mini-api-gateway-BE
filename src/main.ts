import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.enableCors({
    origin: configService.get<string>('corsOrigin') || '*',
    credentials: true,
  });

  // ทุก route ที่ประกาศใน Controller จะถูก mount ใต้ /api
  // เช่น ProxyController('inspect') -> /api/inspect/*
  //      LogsController('logs')    -> /api/logs, /api/logs/stats
  app.setGlobalPrefix('api');

  const port = configService.get<number>('port') || 3001;
  await app.listen(port,'0.0.0.0');
  console.log(`🚀 Mini API Gateway & Request Inspector is running on http://localhost:${port}/api`);
}
bootstrap();
