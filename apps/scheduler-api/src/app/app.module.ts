import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SchedulerApiDataModule } from '@scheduler/api/data';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { getDatabaseOptions } from './database/database.config';
import { HealthController } from './health/health.controller';
import { UsersController } from './users/users.controller';
import { validationProvider } from './validation.provider';

@Module({
  imports: [
    TypeOrmModule.forRoot(getDatabaseOptions(process.env)),
    SchedulerApiDataModule,
  ],
  controllers: [AppController, HealthController, UsersController],
  providers: [AppService, validationProvider],
})
export class AppModule {}
