
import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { FirebaseService } from './firebase.service';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { BillsModule } from './bills/bills.module';

@Module({
  imports: [UsersModule, AuthModule, BillsModule],
  controllers: [],
  providers: [PrismaService, FirebaseService],
})
export class AppModule {}
