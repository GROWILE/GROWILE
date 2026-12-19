type OutputFormat = "webp" | "jpg" | "png";

type ConversionRequest = {
  id: number;
  file: File;
  outputFormat: OutputFormat;
  quality: number;
  backgroundColor: string;
};

type ConversionResponse =
  | { id: number; data: ArrayBuffer; width: number; height: number; mimeType: string }
  | { id: number; error: string };

const MAX_PIXELS = 100_000_000;
const MAX_DIMENSION = 12_000;
const MIME_TYPES: Record<OutputFormat, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  png: "image/png",
};

self.onmessage = async (event: MessageEvent<ConversionRequest>) => {
  const { id, file, outputFormat, quality, backgroundColor } = event.data;
  let image: ImageBitmap | null = null;

  try {
    image = await createImageBitmap(file, { imageOrientation: "from-image" });
    if (image.width > MAX_DIMENSION || image.height > MAX_DIMENSION || image.width * image.height > MAX_PIXELS) {
      throw new Error("This image is too large to process safely in your browser. Please choose an image up to 12,000 pixels per side and 100 megapixels.");
    }

    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not prepare the image conversion canvas.");

    const mimeType = MIME_TYPES[outputFormat];
    if (outputFormat === "jpg") {
      // JPEG has no alpha channel, so transparent pixels use the selected color.
      context.fillStyle = backgroundColor;
      context.fillRect(0, 0, image.width, image.height);
    }
    context.drawImage(image, 0, 0);

    const blob = await canvas.convertToBlob({ type: mimeType, ...(outputFormat === "png" ? {} : { quality }) });
    if (blob.type !== mimeType) {
      throw new Error(`Your browser does not support ${outputFormat.toUpperCase()} conversion.`);
    }

    const response: ConversionResponse = {
      id,
      data: await blob.arrayBuffer(),
      width: image.width,
      height: image.height,
      mimeType: blob.type,
    };
    self.postMessage(response);
  } catch (error) {
    const response: ConversionResponse = {
      id,
      error: error instanceof Error ? error.message : "Image conversion failed.",
    };
    self.postMessage(response);
  } finally {
    image?.close();
  }
};
