import assert from "node:assert/strict";
import test from "node:test";
import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { z } from "zod";
import { ApiExceptionFilter } from "./filters/api-exception.filter";
import { ZodValidationPipe } from "./pipes/zod-validation.pipe";
import { imageUploadToDataUrl, MAX_IMAGE_BYTES } from "./uploads/image-upload";
import { HttpError } from "../http";

function createMockHost() {
  let statusCode = 0;
  let body: unknown = null;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      body = payload;
      return this;
    },
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => res,
    }),
  };
  return {
    host: host as unknown as Parameters<ApiExceptionFilter["catch"]>[1],
    result: () => ({ statusCode, body }),
  };
}

test("ZodValidationPipe returns parsed value and throws BadRequestException on invalid input", () => {
  const schema = z.object({
    name: z.string().trim().min(1, "Name is required."),
    age: z.number().int().min(0, "Age must be positive."),
  });
  const pipe = new ZodValidationPipe(schema);

  assert.deepEqual(pipe.transform({ name: "  Alex  ", age: 21 }), { name: "Alex", age: 21 });

  assert.throws(
    () => pipe.transform({ name: " ", age: -1 }),
    (err: unknown) => {
      assert.ok(err instanceof BadRequestException);
      assert.equal(err.message, "Name is required. Age must be positive.");
      return true;
    },
  );
});

test("imageUploadToDataUrl validates presence, MIME type, and file size", () => {
  assert.throws(() => imageUploadToDataUrl(undefined), /Choose an image\./);

  const gifFile = {
    mimetype: "image/gif",
    size: 100,
    buffer: Buffer.from("GIF89a"),
  } as Express.Multer.File;
  assert.throws(() => imageUploadToDataUrl(gifFile), /Use a JPG or PNG image\./);

  const oversizedFile = {
    mimetype: "image/png",
    size: MAX_IMAGE_BYTES + 1,
    buffer: Buffer.from("png"),
  } as Express.Multer.File;
  assert.throws(() => imageUploadToDataUrl(oversizedFile), /Image must be 1\.5 MB or smaller\./);

  const validPng = {
    mimetype: "image/png",
    size: 4,
    buffer: Buffer.from("test"),
  } as Express.Multer.File;
  assert.equal(imageUploadToDataUrl(validPng), "data:image/png;base64,dGVzdA==");
});

test("ApiExceptionFilter formats HttpError, NestJS HttpException, syntax errors, and unknown errors", () => {
  const filter = new ApiExceptionFilter();

  const httpErrHost = createMockHost();
  filter.catch(new HttpError(409, "Already exists."), httpErrHost.host);
  assert.deepEqual(httpErrHost.result(), { statusCode: 409, body: { error: "Already exists." } });

  const nestErrHost = createMockHost();
  filter.catch(new ForbiddenException("Only a manager can do that."), nestErrHost.host);
  assert.deepEqual(nestErrHost.result(), {
    statusCode: 403,
    body: { error: "Only a manager can do that." },
  });

  const syntaxErr = Object.assign(new SyntaxError("Unexpected token"), { status: 400 });
  const syntaxHost = createMockHost();
  filter.catch(syntaxErr, syntaxHost.host);
  assert.deepEqual(syntaxHost.result(), { statusCode: 400, body: { error: "Expected JSON." } });

  const multerErr = Object.assign(new Error("File too large"), {
    name: "MulterError",
    code: "LIMIT_FILE_SIZE",
  });
  const multerHost = createMockHost();
  filter.catch(multerErr, multerHost.host);
  assert.deepEqual(multerHost.result(), {
    statusCode: 400,
    body: { error: "Image must be 1.5 MB or smaller." },
  });
});
