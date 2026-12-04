import { BadRequestException } from "@nestjs/common";

export const MAX_IMAGE_BYTES = 1_500_000;

export function imageUploadToDataUrl(file: Express.Multer.File | undefined): string {
  if (!file || !file.buffer) {
    throw new BadRequestException("Choose an image.");
  }
  if (file.mimetype !== "image/jpeg" && file.mimetype !== "image/png") {
    throw new BadRequestException("Use a JPG or PNG image.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new BadRequestException("Image must be 1.5 MB or smaller.");
  }
  return `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
}
