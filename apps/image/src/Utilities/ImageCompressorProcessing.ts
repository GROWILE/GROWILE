const TARGET_SIZE_RATIO = 0.55;
const LOSSY_QUALITY_PROFILES = [0.82, 0.65, 0.5] as const;

function optimizePngInWorker(file: File, signal?: AbortSignal): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("./ImageCompressionWorker.ts", import.meta.url),
      { type: "module" },
    );
    const requestId = Date.now();
    let settled = false;

    const cleanUp = () => {
      worker.terminate();
      signal?.removeEventListener("abort", handleAbort);
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      cleanUp();
      reject(new DOMException("Image compression was cancelled.", "AbortError"));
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
        reject(new Error("PNG compression returned no image data."));
      }
    };

    worker.onerror = (event) => {
      if (settled) return;
      settled = true;
      cleanUp();
      reject(new Error(event.message || "PNG compression worker failed."));
    };

    void file.arrayBuffer().then(
      (data) => {
        if (settled) return;
        worker.postMessage({ id: requestId, data }, [data]);
      },
      (error: unknown) => {
        if (settled) return;
        settled = true;
        cleanUp();
        reject(error instanceof Error ? error : new Error("Could not read this PNG file."));
      },
    );
  });
}

function getSourceFormat(file: File) {
  const format = file.type.toLowerCase();
  if (!format.startsWith("image/")) {
    throw new Error(`${file.name} is not a supported image file.`);
  }
  return format === "image/jpg" || format === "image/pjpeg" ? "image/jpeg" : format;
}

function getOutputExtension(file: File, format: string) {
  const extension = file.name.match(/\.([^.]+)$/)?.[1];
  if (extension) return extension;

  if (format === "image/jpeg") return "jpg";
  return format.slice("image/".length);
}

async function encodeImage(image: ImageBitmap, format: string, quality: number) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;

  try {
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Your browser could not prepare the image compression canvas.");
    }

    context.drawImage(image, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, format, quality);
    });

    if (!blob) {
      throw new Error("Your browser could not create the compressed image.");
    }
    if (blob.type !== format) {
      throw new Error(
        `Your browser cannot compress ${format.slice("image/".length).toUpperCase()} images without changing their format.`,
      );
    }

    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function compressImage(
  file: File,
  signal?: AbortSignal,
): Promise<{ blob: Blob; targetMet: boolean; reduced: boolean; fileName: string }> {
  const format = getSourceFormat(file);

  const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
  const fileName = `${baseName}-compressed.${getOutputExtension(file, format)}`;

  if (format === "image/png") {
    const optimizedBlob = await optimizePngInWorker(file, signal);
    const reduced = optimizedBlob.size < file.size;
    const blob = reduced ? optimizedBlob : file;

    return {
      blob,
      targetMet: blob.size <= file.size * TARGET_SIZE_RATIO,
      reduced,
      fileName,
    };
  }

  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error(`${file.name} could not be opened as an image. Try another image format.`);
  }

  const targetSize = file.size * TARGET_SIZE_RATIO;
  let smallestCandidate: Blob | null = null;
  const profiles = LOSSY_QUALITY_PROFILES;

  try {
    for (const profile of profiles) {
      const candidate = await encodeImage(image, format, profile);

      if (!smallestCandidate || candidate.size < smallestCandidate.size) {
        smallestCandidate = candidate;
      }
      if (candidate.size <= targetSize) break;
    }
  } finally {
    image.close();
  }

  if (!smallestCandidate) {
    throw new Error("Could not compress this image.");
  }
  const reduced = smallestCandidate.size < file.size;
  const blob = reduced ? smallestCandidate : file;

  return {
    blob,
    targetMet: blob.size <= targetSize,
    reduced,
    fileName,
  };
}

export function downloadCompressedImage(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
