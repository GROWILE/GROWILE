let nextRequestId = 0;

function convertPngInWorker(file: File, quality: number, signal?: AbortSignal): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./PngToJpgWorker.ts", import.meta.url), { type: "module" });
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

    worker.onmessage = (event: MessageEvent<{ id: number; data?: ArrayBuffer; error?: string }>) => {
      if (event.data.id !== requestId || settled) return;
      settled = true;
      cleanUp();
      if (event.data.error) reject(new Error(event.data.error));
      else if (event.data.data) resolve(new Blob([event.data.data], { type: "image/jpeg" }));
      else reject(new Error("PNG to JPG conversion returned no image data."));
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

function isPng(file: File) {
  if (file.type) return file.type.toLowerCase() === "image/png";
  return /\.png$/i.test(file.name);
}

export async function convertPngToJpg(
  file: File,
  quality = 0.92,
  signal?: AbortSignal,
): Promise<{ blob: Blob; fileName: string }> {
  if (!isPng(file)) throw new Error("Please select a PNG image to convert.");
  const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
  const blob = await convertPngInWorker(file, quality, signal);
  return { blob, fileName: `${baseName}.jpg` };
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
