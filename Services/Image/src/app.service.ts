import { Injectable } from "@nestjs/common";

@Injectable()
export class AppService {
  getServiceInfo() {
    return {
      service: "growile-image",
      message: "Growile Image service is running.",
    };
  }

  getHealth() {
    return {
      status: "ok",
      service: "growile-image",
      timestamp: new Date().toISOString(),
    };
  }
}
