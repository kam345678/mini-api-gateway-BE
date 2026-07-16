import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Log, LogSchema } from './schemas/log.schema';
import { LogsService } from './logs.service';
import { LogsController } from './logs.controller';
import { EventsGateway } from 'src/gateway/events.gateway';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [
    CommonModule,
    MongooseModule.forFeature([{ name: Log.name, schema: LogSchema }]),
  ],
  controllers: [LogsController],
  providers: [LogsService,EventsGateway,], // เพิ่ม EventsGateway เป็น provider
  exports: [LogsService], // export ให้ middleware/proxy module เรียกใช้ได้
})
export class LogsModule {}
