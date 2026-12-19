export type ImageOutputFormat = "webp" | "jpg" | "png";

let nextRequestId = 0;

const FORMAT_DETAILS: Record<ImageOutputFormat, { mimeType: string; extension: string }> = {
  webp: { mimeType: "image/webp", extension: "webp" },
  jpg: { mimeType: "image/jpeg", extension: "jpg" },
  png: { mimeType: "image/png", extension: "png" },
};

function convertImageInWorker(file: File, outputFormat: ImageOutputFormat, quality: number, backgroundColor: string, signal?: AbortSignal): Promise<{ blob: Blob; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./ImageConverterWorker.ts", import.meta.url), { type: "module" });
    const requestId = ++nextRequestId;
    let settled = false;

    const cleanUp = () => {
      worker.terminate();
      signal?.removeEventListener("abort", handleAbort);
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      cleanUp();
      reject(new DOMException("Image conversion was cancelled.", "AbortError"));
    };

    signal?.addEventListener("abort", handleAbort, { once: true });
    if (signal?.aborted) {
      handleAbort();
      return;
    }

    worker.onmessage = (event: MessageEvent<{ id: number; data?: ArrayBuffer; width?: number; height?: number; mimeType?: string; error?: string }>) => {
      if (event.data.id !== requestId || settled) return;
      settled = true;
      cleanUp();
      const expectedMimeType = FORMAT_DETAILS[outputFormat].mimeType;
      if (event.data.error) reject(new Error(event.data.error));
      else if (event.data.data && event.data.width && event.data.height && event.data.mimeType === expectedMimeType) resolve({ blob: new Blob([event.data.data], { type: event.data.mimeType }), width: event.data.width, height: event.data.height });
      else reject(new Error(`The browser could not create a valid ${outputFormat.toUpperCase()} image.`));
    };

    worker.onerror = (event) => {
      if (settled) return;
      settled = true;
      cleanUp();
      reject(new Error(event.message || "Image conversion worker failed."));
    };

    worker.postMessage({ id: requestId, file, outputFormat, quality, backgroundColor });
  });
}

export async function convertImage(file: File, outputFormat: ImageOutputFormat, quality = 0.85, backgroundColor = "#ffffff", signal?: AbortSignal): Promise<{ blob: Blob; fileName: string; width: number; height: number }> {
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name)) {
    throw new Error("Please select a supported image file.");
  }
  const result = await convertImageInWorker(file, outputFormat, quality, backgroundColor, signal);
  const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
  return { ...result, fileName: `${baseName}.${FORMAT_DETAILS[outputFormat].extension}` };
}

export function downloadConvertedImage(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
