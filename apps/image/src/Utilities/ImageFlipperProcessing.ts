export const FLIP_SUPPORTED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_FLIP_DIMENSION = 12000;
export const MAX_FLIP_PIXELS = 100_000_000;

export type FlipOutputFormat = "original" | "jpeg" | "png" | "webp";

const MIME_BY_FORMAT: Record<Exclude<FlipOutputFormat, "original">, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export function isSupportedFlipImage(file: File) {
  return FLIP_SUPPORTED_TYPES.includes(file.type.toLowerCase() as (typeof FLIP_SUPPORTED_TYPES)[number]) || /\.(jpe?g|png|webp)$/i.test(file.name);
}

export function getFlipSourceFormat(file: File): Exclude<FlipOutputFormat, "original"> {
  const type = file.type.toLowerCase();
  if (type === "image/png" || /\.png$/i.test(file.name)) return "png";
  if (type === "image/webp" || /\.webp$/i.test(file.name)) return "webp";
  return "jpeg";
}

export function getFlipOutputFormat(file: File, format: FlipOutputFormat) {
  return format === "original" ? getFlipSourceFormat(file) : format;
}

export function getFlipOutputMimeType(file: File, format: FlipOutputFormat) {
  return MIME_BY_FORMAT[getFlipOutputFormat(file, format)];
}

export function getFlipOutputExtension(file: File, format: FlipOutputFormat) {
  const outputFormat = getFlipOutputFormat(file, format);
  return outputFormat === "jpeg" ? "jpg" : outputFormat;
}

export async function readFlipImageDimensions(file: File) {
  if (!isSupportedFlipImage(file)) throw new Error("Please choose a JPG, JPEG, PNG, or WebP image.");
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const dimensions = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    if (dimensions.width > MAX_FLIP_DIMENSION || dimensions.height > MAX_FLIP_DIMENSION || dimensions.width * dimensions.height > MAX_FLIP_PIXELS) {
      throw new Error("This image is too large to flip safely in the browser. Please use an image below 100 megapixels.");
    }
    return dimensions;
  } catch (reason) {
    if (reason instanceof Error && reason.message.includes("too large")) throw reason;
    throw new Error("This image is invalid or could not be decoded by the browser.");
  }
}

export async function flipImage(file: File, horizontal: boolean, vertical: boolean, format: FlipOutputFormat, quality: number, backgroundColor = "#ffffff") {
  const dimensions = await readFlipImageDimensions(file);
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { throw new Error("This image is invalid or could not be decoded by the browser."); }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = dimensions.width; canvas.height = dimensions.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not create an image canvas.");
    const mime = getFlipOutputMimeType(file, format);
    if (mime === "image/jpeg") { context.fillStyle = backgroundColor; context.fillRect(0, 0, canvas.width, canvas.height); }
    context.translate(canvas.width / 2, canvas.height / 2);
    context.scale(horizontal ? -1 : 1, vertical ? -1 : 1);
    context.drawImage(bitmap, -dimensions.width / 2, -dimensions.height / 2, dimensions.width, dimensions.height);
    return { blob: await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The browser could not encode this flipped image.")), mime, mime === "image/png" ? undefined : Math.min(100, Math.max(1, quality)) / 100)), width: dimensions.width, height: dimensions.height };
  } finally { bitmap.close(); }
}

export function downloadFlippedImage(blob: Blob, sourceName: string, file: File, format: FlipOutputFormat) {
  const baseName = sourceName.replace(/\.[^.]+$/, "") || "image";
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = `${baseName}-flipped.${getFlipOutputExtension(file, format)}`;
  document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
