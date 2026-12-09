import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { NextFunction, Request, Response } from "express";
import { AppModule } from "./app.module";
import { ApiExceptionFilter } from "./common/filters/api-exception.filter";
import { resolveCorsOrigins } from "./config";

export function configureApp(app: INestApplication) {
  app.enableCors({
    origin: resolveCorsOrigins(),
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"],
  });
  app.useGlobalFilters(new ApiExceptionFilter());
  if ("useBodyParser" in app && typeof app.useBodyParser === "function") {
    (app as NestExpressApplication).useBodyParser("json", { limit: "10mb" });
  }
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === "object" && (err as { type?: string }).type === "entity.parse.failed") {
      res.status(400).json({ error: "Expected JSON." });
      return;
    }
    next(err);
  });
  return app;
}

export async function createApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  configureApp(app);
  return app;
}
