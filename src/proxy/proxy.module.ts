import { Module } from '@nestjs/common';
import { ProxyController } from './proxy.controller';
import { LogsModule } from '../logs/logs.module';
import { GatewayModule } from '../gateway/gateway.module';

@Module({
  imports: [LogsModule, GatewayModule],
  controllers: [ProxyController],
})
export class ProxyModule {}
