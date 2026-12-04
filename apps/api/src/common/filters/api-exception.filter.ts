import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import type { Response } from "express";
import { HttpError } from "../../http";

function extractMessage(response: unknown): string {
  if (typeof response === "string") return response;
  if (response && typeof response === "object") {
    const record = response as Record<string, unknown>;
    if (typeof record.error === "string" && !record.message) return record.error;
    if (typeof record.message === "string") return record.message;
    if (Array.isArray(record.message)) {
      const parts = record.message.filter((item): item is string => typeof item === "string");
      if (parts.length > 0) return parts.join(" ");
    }
  }
  return "Something went wrong.";
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();

    if (exception instanceof HttpError) {
      res.status(exception.status).json({ error: exception.message });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const message = extractMessage(exception.getResponse());
      if (status === HttpStatus.PAYLOAD_TOO_LARGE) {
        res.status(HttpStatus.BAD_REQUEST).json({ error: "Image must be 1.5 MB or smaller." });
        return;
      }
      res.status(status).json({ error: message });
      return;
    }

    if (
      exception instanceof SyntaxError &&
      "status" in exception &&
      (exception as { status?: number }).status === 400
    ) {
      res.status(HttpStatus.BAD_REQUEST).json({ error: "Expected JSON." });
      return;
    }

    if (
      exception &&
      typeof exception === "object" &&
      "name" in exception &&
      (exception as { name?: string }).name === "MulterError"
    ) {
      const code = (exception as { code?: string }).code;
      const message =
        code === "LIMIT_FILE_SIZE" ? "Image must be 1.5 MB or smaller." : "Choose an image.";
      res.status(HttpStatus.BAD_REQUEST).json({ error: message });
      return;
    }

    console.error(exception);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ error: "Something went wrong." });
  }
}
