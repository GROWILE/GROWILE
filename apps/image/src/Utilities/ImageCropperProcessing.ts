export const CROP_SUPPORTED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_CROP_DIMENSION = 12000;
export const MAX_CROP_PIXELS = 100_000_000;

export type CropOutputFormat = "original" | "jpeg" | "png" | "webp";
export type CropRectangle = { x: number; y: number; width: number; height: number };

const MIME_BY_FORMAT: Record<Exclude<CropOutputFormat, "original">, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export function isSupportedCropImage(file: File) {
  return CROP_SUPPORTED_TYPES.includes(file.type.toLowerCase() as (typeof CROP_SUPPORTED_TYPES)[number]) || /\.(jpe?g|png|webp)$/i.test(file.name);
}

export function getCropSourceFormat(file: File): Exclude<CropOutputFormat, "original"> {
  const type = file.type.toLowerCase();
  if (type === "image/png" || /\.png$/i.test(file.name)) return "png";
  if (type === "image/webp" || /\.webp$/i.test(file.name)) return "webp";
  return "jpeg";
}

export function getCropOutputFormat(file: File, format: CropOutputFormat) {
  return format === "original" ? getCropSourceFormat(file) : format;
}

export function getCropOutputMimeType(file: File, format: CropOutputFormat) {
  return MIME_BY_FORMAT[getCropOutputFormat(file, format)];
}

export function getCropOutputExtension(file: File, format: CropOutputFormat) {
  const outputFormat = getCropOutputFormat(file, format);
  return outputFormat === "jpeg" ? "jpg" : outputFormat;
}

export async function readCropImageDimensions(file: File) {
  if (!isSupportedCropImage(file)) throw new Error("Please choose a JPG, JPEG, PNG, or WebP image.");
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const dimensions = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    if (dimensions.width > MAX_CROP_DIMENSION || dimensions.height > MAX_CROP_DIMENSION || dimensions.width * dimensions.height > MAX_CROP_PIXELS) {
      throw new Error("This image is too large to crop safely in the browser. Please use an image below 100 megapixels.");
    }
    return dimensions;
  } catch (reason) {
    if (reason instanceof Error && reason.message.includes("too large")) throw reason;
    throw new Error("This image is invalid or could not be decoded by the browser.");
  }
}

export async function cropImage(file: File, crop: CropRectangle, format: CropOutputFormat, quality: number) {
  const dimensions = await readCropImageDimensions(file);
  const x = Math.round(crop.x);
  const y = Math.round(crop.y);
  const width = Math.round(crop.width);
  const height = Math.round(crop.height);
  if (width <= 0 || height <= 0) throw new Error("Select a crop area with a positive width and height.");
  if (x < 0 || y < 0 || x + width > dimensions.width || y + height > dimensions.height) throw new Error("The crop area must stay inside the image boundaries.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image is invalid or could not be decoded by the browser.");
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not create an image canvas.");
    const mime = getCropOutputMimeType(file, format);
    if (mime === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(bitmap, x, y, width, height, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The browser could not encode this cropped image.")), mime, mime === "image/png" ? undefined : Math.min(100, Math.max(1, quality)) / 100);
    });
  } finally {
    bitmap.close();
  }
}

export function downloadCroppedImage(blob: Blob, sourceName: string, file: File, format: CropOutputFormat) {
  const baseName = sourceName.replace(/\.[^.]+$/, "") || "image";
  const extension = getCropOutputExtension(file, format);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${baseName}-cropped.${extension}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
