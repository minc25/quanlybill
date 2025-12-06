
import { Module } from '@nestjs/common';
import { BillsService } from './bills.service';
import { BillsController } from './bills.controller';
import { PrismaService } from '../prisma.service';
import { FirebaseService } from '../firebase.service';

@Module({
  controllers: [BillsController],
  providers: [BillsService, PrismaService, FirebaseService],
})
export class BillsModule {}
