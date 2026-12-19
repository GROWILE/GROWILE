import { Module } from "@nestjs/common";
import { BackgroundRemoverController } from "./controller";
import { BackgroundRemoverService } from "./service";

@Module({
  controllers: [BackgroundRemoverController],
  providers: [BackgroundRemoverService],
})
export class BackgroundRemoverModule {}