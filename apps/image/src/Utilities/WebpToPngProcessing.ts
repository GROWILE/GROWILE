let nextRequestId = 0;

function convertWebpInWorker(file: File, signal?: AbortSignal): Promise<{ blob: Blob; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./WebpToPngWorker.ts", import.meta.url), { type: "module" });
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
      if (event.data.error) reject(new Error(event.data.error));
      else if (event.data.data && event.data.width && event.data.height) resolve({ blob: new Blob([event.data.data], { type: "image/png" }), width: event.data.width, height: event.data.height });
      else reject(new Error("WebP to PNG conversion returned no image data."));
    };

    worker.onerror = (event) => {
      if (settled) return;
      settled = true;
      cleanUp();
      reject(new Error(event.message || "Image conversion worker failed."));
    };

    worker.postMessage({ id: requestId, file });
  });
}

function isWebp(file: File) {
  if (file.type) return file.type.toLowerCase() === "image/webp";
  return /\.webp$/i.test(file.name);
}

export async function convertWebpToPng(file: File, signal?: AbortSignal): Promise<{ blob: Blob; fileName: string; width: number; height: number }> {
  if (!isWebp(file)) throw new Error("Please select a WebP image to convert.");
  const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
  const result = await convertWebpInWorker(file, signal);
  return { ...result, fileName: `${baseName}.png` };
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
