const IMAGE_API_BASE_URL =
  import.meta.env.VITE_IMAGE_API_URL?.trim().replace(/\/+$/, "") ||
  "http://localhost:3001/api";
const BACKGROUND_REMOVAL_ENDPOINT = `${IMAGE_API_BASE_URL}/image/background-remover`;

export async function removeImageBackground(
  imageBlob: Blob,
  sourceFileName: string,
  onModelProgress?: (progress: number) => void,
  onModelReady?: () => void,
): Promise<{ blob: Blob; fileName: string }> {
  if (!imageBlob.type.startsWith("image/")) {
    throw new Error("The current preview is not a supported image.");
  }

  const formData = new FormData();
  formData.append("image", imageBlob, sourceFileName);

  const response = await fetch(BACKGROUND_REMOVAL_ENDPOINT, {
    method: "POST",
    body: formData,
  });
  if (!response.ok) {
    const responseBody = await response.text();
    let errorMessage = `Background removal failed with status ${response.status}.`;
    if (responseBody) {
      try {
        const errorResponse: unknown = JSON.parse(responseBody);
        if (
          typeof errorResponse === "object" &&
          errorResponse !== null &&
          "message" in errorResponse
        ) {
          const { message } = errorResponse;
          if (typeof message === "string") {
            errorMessage = message;
          } else if (
            Array.isArray(message) &&
            message.every((item): item is string => typeof item === "string")
          ) {
            errorMessage = message.join(" ");
          }
        }
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        errorMessage = responseBody;
      }
    }
    throw new Error(errorMessage);
  }

  const blob = await response.blob();
  onModelProgress?.(100);
  onModelReady?.();

  const baseName = sourceFileName.replace(/\.[^.]+$/, "") || "image";
  return { blob, fileName: `${baseName}-no-background.png` };
}

export function downloadBackgroundRemovedImage(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
