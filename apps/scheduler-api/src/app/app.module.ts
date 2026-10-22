import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { getDatabaseOptions } from './database/database.config';

@Module({
  imports: [TypeOrmModule.forRoot(getDatabaseOptions(process.env))],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
