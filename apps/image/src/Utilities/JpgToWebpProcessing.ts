let nextRequestId = 0;

function convertJpgInWorker(file: File, quality: number, signal?: AbortSignal): Promise<{ blob: Blob; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./JpgToWebpWorker.ts", import.meta.url), { type: "module" });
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

    worker.onmessage = (event: MessageEvent<{ id: number; data?: ArrayBuffer; width?: number; height?: number; error?: string }>) => {
      if (event.data.id !== requestId || settled) return;
      settled = true;
      cleanUp();
      if (event.data.error) {
        reject(new Error(event.data.error));
      } else if (event.data.data && event.data.width && event.data.height) {
        resolve({ blob: new Blob([event.data.data], { type: "image/webp" }), width: event.data.width, height: event.data.height });
      } else {
        reject(new Error("JPG to WebP conversion returned no image data."));
      }
    };

    worker.onerror = (event) => {
      if (settled) return;
      settled = true;
      cleanUp();
      reject(new Error(event.message || "Image conversion worker failed."));
    };

    worker.postMessage({ id: requestId, file, quality });
  });
}

function isJpeg(file: File) {
  if (file.type) return ["image/jpeg", "image/jpg", "image/pjpeg"].includes(file.type.toLowerCase());
  return /\.jpe?g$/i.test(file.name);
}

export async function convertJpgToWebp(file: File, quality = 0.75, signal?: AbortSignal): Promise<{ blob: Blob; fileName: string; width: number; height: number }> {
  if (!isJpeg(file)) throw new Error("Please select a JPG or JPEG image to convert.");
  const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
  const result = await convertJpgInWorker(file, quality, signal);
  return { ...result, fileName: `${baseName}.webp` };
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
