export const ROTATOR_SUPPORTED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_ROTATOR_DIMENSION = 12000;
export const MAX_ROTATOR_PIXELS = 100_000_000;

export type RotateOutputFormat = "original" | "jpeg" | "png" | "webp";

const MIME_BY_FORMAT: Record<Exclude<RotateOutputFormat, "original">, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export function isSupportedRotateImage(file: File) {
  return ROTATOR_SUPPORTED_TYPES.includes(file.type.toLowerCase() as (typeof ROTATOR_SUPPORTED_TYPES)[number]) || /\.(jpe?g|png|webp)$/i.test(file.name);
}

export function getRotateSourceFormat(file: File): Exclude<RotateOutputFormat, "original"> {
  const type = file.type.toLowerCase();
  if (type === "image/png" || /\.png$/i.test(file.name)) return "png";
  if (type === "image/webp" || /\.webp$/i.test(file.name)) return "webp";
  return "jpeg";
}

export function getRotateOutputFormat(file: File, format: RotateOutputFormat) {
  return format === "original" ? getRotateSourceFormat(file) : format;
}

export function getRotateOutputMimeType(file: File, format: RotateOutputFormat) {
  return MIME_BY_FORMAT[getRotateOutputFormat(file, format)];
}

export function getRotateOutputExtension(file: File, format: RotateOutputFormat) {
  const outputFormat = getRotateOutputFormat(file, format);
  return outputFormat === "jpeg" ? "jpg" : outputFormat;
}

export function normalizeRotation(angle: number) {
  if (!Number.isFinite(angle)) return 0;
  const normalized = ((Math.round(angle) % 360) + 360) % 360;
  return normalized === 360 ? 0 : normalized;
}

export async function readRotateImageDimensions(file: File) {
  if (!isSupportedRotateImage(file)) throw new Error("Please choose a JPG, JPEG, PNG, or WebP image.");
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const dimensions = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    if (dimensions.width > MAX_ROTATOR_DIMENSION || dimensions.height > MAX_ROTATOR_DIMENSION || dimensions.width * dimensions.height > MAX_ROTATOR_PIXELS) {
      throw new Error("This image is too large to rotate safely in the browser. Please use an image below 100 megapixels.");
    }
    return dimensions;
  } catch (reason) {
    if (reason instanceof Error && reason.message.includes("too large")) throw reason;
    throw new Error("This image is invalid or could not be decoded by the browser.");
  }
}

export function getRotatedDimensions(width: number, height: number, angle: number) {
  const normalized = normalizeRotation(angle);
  if (normalized === 90 || normalized === 270) return { width: height, height: width };
  if (normalized === 0 || normalized === 180) return { width, height };
  const radians = normalized * Math.PI / 180;
  return { width: Math.ceil(Math.abs(width * Math.cos(radians)) + Math.abs(height * Math.sin(radians))), height: Math.ceil(Math.abs(width * Math.sin(radians)) + Math.abs(height * Math.cos(radians))) };
}

export async function rotateImage(file: File, angle: number, format: RotateOutputFormat, quality: number) {
  const sourceDimensions = await readRotateImageDimensions(file);
  const normalized = normalizeRotation(angle);
  const outputDimensions = getRotatedDimensions(sourceDimensions.width, sourceDimensions.height, normalized);
  if (outputDimensions.width > MAX_ROTATOR_DIMENSION || outputDimensions.height > MAX_ROTATOR_DIMENSION || outputDimensions.width * outputDimensions.height > MAX_ROTATOR_PIXELS) {
    throw new Error("The rotated output is too large for safe browser processing.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image is invalid or could not be decoded by the browser.");
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = outputDimensions.width;
    canvas.height = outputDimensions.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not create an image canvas.");
    const mime = getRotateOutputMimeType(file, format);
    if (mime === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate(normalized * Math.PI / 180);
    if (normalized !== 0 && normalized !== 90 && normalized !== 180 && normalized !== 270) {
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
    }
    context.drawImage(bitmap, -sourceDimensions.width / 2, -sourceDimensions.height / 2, sourceDimensions.width, sourceDimensions.height);
    return { blob: await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The browser could not encode this rotated image.")), mime, mime === "image/png" ? undefined : Math.min(100, Math.max(1, quality)) / 100)), width: outputDimensions.width, height: outputDimensions.height };
  } finally {
    bitmap.close();
  }
}

export function downloadRotatedImage(blob: Blob, sourceName: string, file: File, format: RotateOutputFormat) {
  const baseName = sourceName.replace(/\.[^.]+$/, "") || "image";
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${baseName}-rotated.${getRotateOutputExtension(file, format)}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
