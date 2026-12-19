import { Module } from "@nestjs/common";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { BackgroundRemoverModule } from "./background-remover/module";

@Module({
  imports: process.env.ENABLE_BACKGROUND_REMOVER === "true" ? [BackgroundRemoverModule] : [],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
