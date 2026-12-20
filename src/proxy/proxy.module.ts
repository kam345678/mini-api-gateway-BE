import { Module } from '@nestjs/common';
import { ProxyController } from './proxy.controller';
import { LogsModule } from '../logs/logs.module';
import { GatewayModule } from '../gateway/gateway.module';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [LogsModule, GatewayModule, CommonModule],
  controllers: [ProxyController],
})
export class ProxyModule {}
