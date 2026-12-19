export const RESIZER_SUPPORTED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_RESIZER_DIMENSION = 12000;
export const MAX_RESIZER_PIXELS = 100_000_000;

export type ResizerOutputFormat = "jpeg" | "png" | "webp";

const MIME_BY_FORMAT: Record<ResizerOutputFormat, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export function isSupportedResizeImage(file: File) {
  return RESIZER_SUPPORTED_TYPES.includes(file.type as (typeof RESIZER_SUPPORTED_TYPES)[number]);
}

export function getOutputMimeType(file: File, format: ResizerOutputFormat) {
  void file;
  return MIME_BY_FORMAT[format];
}

export function getOutputExtension(file: File, format: ResizerOutputFormat) {
  const mime = getOutputMimeType(file, format);
  return mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
}

export async function readImageDimensions(file: File) {
  if (!isSupportedResizeImage(file)) {
    throw new Error("Please choose a JPG, JPEG, PNG, or WebP image.");
  }
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const dimensions = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return dimensions;
  } catch {
    throw new Error("This image is invalid or could not be decoded by the browser.");
  }
}

export async function resizeImage(
  file: File,
  width: number,
  height: number,
  format: ResizerOutputFormat,
  quality: number,
) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error("Width and height must be positive whole numbers.");
  }
  if (width > MAX_RESIZER_DIMENSION || height > MAX_RESIZER_DIMENSION || width * height > MAX_RESIZER_PIXELS) {
    throw new Error(`Output dimensions are too large. Keep them below ${MAX_RESIZER_DIMENSION}px and 100 megapixels.`);
  }
  const outputType = getOutputMimeType(file, format);
  if (!outputType || !RESIZER_SUPPORTED_TYPES.includes(outputType as (typeof RESIZER_SUPPORTED_TYPES)[number])) {
    throw new Error("The selected output format is not supported by this browser.");
  }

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
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    if (outputType === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error("The browser could not encode this resized image."));
      }, outputType, outputType === "image/png" ? undefined : Math.min(100, Math.max(1, quality)) / 100);
    });
    return blob;
  } finally {
    bitmap.close();
  }
}

export function downloadResizedImage(blob: Blob, sourceName: string, format: ResizerOutputFormat, sourceFile: File) {
  const baseName = sourceName.replace(/\.[^.]+$/, "") || "image";
  const extension = getOutputExtension(sourceFile, format);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${baseName}-${extension === "jpg" ? "resized.jpg" : `resized.${extension}`}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
