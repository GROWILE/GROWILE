import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

function getAllowedOrigins() {
  const configuredOrigins = process.env.CORS_ORIGIN;
  if (configuredOrigins) {
    return configuredOrigins.split(",").map((origin) => origin.trim()).filter(Boolean);
  }

  return [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "http://localhost:5176",
    "http://127.0.0.1:5176",
  ];
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const port = Number(process.env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid TCP port between 1 and 65535.");
  }

  app.setGlobalPrefix("api");
  app.enableCors({ origin: getAllowedOrigins() });
  await app.listen(port);
}

void bootstrap();
