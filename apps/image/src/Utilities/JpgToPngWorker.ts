type ConversionRequest = {
  id: number;
  file: File;
};

type ConversionResponse =
  | { id: number; data: ArrayBuffer }
  | { id: number; error: string };

self.onmessage = async (event: MessageEvent<ConversionRequest>) => {
  const { id, file } = event.data;
  let image: ImageBitmap | null = null;

  try {
    image = await createImageBitmap(file);
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Your browser could not prepare the image conversion canvas.");
    }

    context.drawImage(image, 0, 0);
    const png = await canvas.convertToBlob({ type: "image/png" });
    const data = await png.arrayBuffer();
    const response: ConversionResponse = { id, data };
    self.postMessage(response);
  } catch (error) {
    const response: ConversionResponse = {
      id,
      error: error instanceof Error ? error.message : "JPG to PNG conversion failed.",
    };
    self.postMessage(response);
  } finally {
    image?.close();
  }
};
