import {
  BadRequestException,
  Controller,
  Headers,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import sharp, { type Metadata } from "sharp";
import { BackgroundRemoverService } from "./service";

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MIME_TYPE_FORMATS = new Map([
  ["image/jpeg", "jpeg"],
  ["image/jpg", "jpeg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
const SUPPORTED_FORMATS = new Set(["jpeg", "png", "webp"]);

@Controller("image/background-remover")
export class BackgroundRemoverController {
  constructor(private readonly backgroundRemoverService: BackgroundRemoverService) {}

  @Post()
  @UseInterceptors(FileInterceptor("image"))
  async upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Headers("content-type") contentType = "missing",
    @Res()
    response: {
      type(contentType: string): {
        send(body: Buffer): unknown;
      };
    },
  ): Promise<void> {
    if (!file) {
      if (!contentType.toLowerCase().startsWith("multipart/form-data")) {
        throw new BadRequestException(
          `Expected multipart/form-data but received "${contentType}". Remove any manually set Content-Type header and let the client set it.`,
        );
      }

      throw new BadRequestException('Upload an image using the "image" file field.');
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException("File size must not exceed 20 MB.");
    }

    const expectedFormat = MIME_TYPE_FORMATS.get(file.mimetype.toLowerCase());
    if (!expectedFormat) {
      throw new BadRequestException("Only JPG, PNG, and WebP files are allowed.");
    }

    let metadata: Metadata;
    try {
      metadata = await sharp(file.buffer).metadata();
    } catch {
      throw new BadRequestException("The uploaded file is not a valid JPG, PNG, or WebP image.");
    }

    if (!metadata.format || !SUPPORTED_FORMATS.has(metadata.format) || metadata.format !== expectedFormat) {
      throw new BadRequestException("The uploaded file content does not match its image type.");
    }

    if (metadata.width === undefined || metadata.height === undefined) {
      throw new BadRequestException("Could not read the uploaded image dimensions.");
    }

    const png = await this.backgroundRemoverService.processImage(file.buffer);
    response.type("image/png").send(png);
  }
}