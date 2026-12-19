type ConversionRequest = {
  id: number;
  file: File;
  quality: number;
};

type ConversionResponse =
  | { id: number; data: ArrayBuffer }
  | { id: number; error: string };

self.onmessage = async (event: MessageEvent<ConversionRequest>) => {
  const { id, file, quality } = event.data;
  let image: ImageBitmap | null = null;

  try {
    image = await createImageBitmap(file);
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Your browser could not prepare the image conversion canvas.");
    }

    // JPEG has no alpha channel. A white fill keeps transparent PNG pixels
    // white instead of allowing the browser to produce an unexpected black background.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, image.width, image.height);
    context.drawImage(image, 0, 0);

    const jpg = await canvas.convertToBlob({ type: "image/jpeg", quality });
    const data = await jpg.arrayBuffer();
    const response: ConversionResponse = { id, data };
    self.postMessage(response);
  } catch (error) {
    const response: ConversionResponse = {
      id,
      error: error instanceof Error ? error.message : "PNG to JPG conversion failed.",
    };
    self.postMessage(response);
  } finally {
    image?.close();
  }
};
