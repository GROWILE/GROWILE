let nextRequestId = 0;

function convertJpgInWorker(file: File, signal?: AbortSignal): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("./JpgToPngWorker.ts", import.meta.url),
      { type: "module" },
    );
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

      if (event.data.error) {
        reject(new Error(event.data.error));
      } else if (event.data.data) {
        resolve(new Blob([event.data.data], { type: "image/png" }));
      } else {
        reject(new Error("JPG to PNG conversion returned no image data."));
      }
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

function isJpeg(file: File) {
  const mimeType = file.type.toLowerCase();
  const jpegMimeTypes = ["image/jpeg", "image/jpg", "image/pjpeg"];
  if (mimeType) return jpegMimeTypes.includes(mimeType);
  return /\.jpe?g$/i.test(file.name);
}

export async function convertJpgToPng(
  file: File,
  signal?: AbortSignal,
): Promise<{ blob: Blob; fileName: string }> {
  if (!isJpeg(file)) {
    throw new Error("Please select a JPG or JPEG image to convert.");
  }

  const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
  const blob = await convertJpgInWorker(file, signal);

  return {
    blob,
    fileName: `${baseName}.png`,
  };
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
