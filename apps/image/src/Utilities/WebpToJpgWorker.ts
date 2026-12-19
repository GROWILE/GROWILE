type ConversionRequest = {
  id: number;
  file: File;
  quality: number;
  backgroundColor: string;
};

type ConversionResponse =
  | { id: number; data: ArrayBuffer; width: number; height: number }
  | { id: number; error: string };

const MAX_PIXELS = 100_000_000;
const MAX_DIMENSION = 12_000;

self.onmessage = async (event: MessageEvent<ConversionRequest>) => {
  const { id, file, quality, backgroundColor } = event.data;
  let image: ImageBitmap | null = null;

  try {
    image = await createImageBitmap(file, { imageOrientation: "from-image" });
    if (image.width > MAX_DIMENSION || image.height > MAX_DIMENSION || image.width * image.height > MAX_PIXELS) {
      throw new Error("This image is too large to process safely in your browser. Please choose an image up to 12,000 pixels per side and 100 megapixels.");
    }

    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not prepare the image conversion canvas.");

    // JPG has no alpha channel. Paint the selected background first so transparent
    // WebP pixels are white by default instead of becoming black.
    context.fillStyle = backgroundColor;
    context.fillRect(0, 0, image.width, image.height);
    context.drawImage(image, 0, 0);

    const jpg = await canvas.convertToBlob({ type: "image/jpeg", quality });
    const response: ConversionResponse = {
      id,
      data: await jpg.arrayBuffer(),
      width: image.width,
      height: image.height,
    };
    self.postMessage(response);
  } catch (error) {
    const response: ConversionResponse = {
      id,
      error: error instanceof Error ? error.message : "WebP to JPG conversion failed.",
    };
    self.postMessage(response);
  } finally {
    image?.close();
  }
};
