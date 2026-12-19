import { optimise } from "@jsquash/oxipng";

type CompressionRequest = {
  id: number;
  data: ArrayBuffer;
};

type CompressionResponse =
  | { id: number; data: ArrayBuffer }
  | { id: number; error: string };

self.onmessage = async (event: MessageEvent<CompressionRequest>) => {
  const { id, data } = event.data;

  try {
    const optimizedData = await optimise(data, { level: 2 });
    const response: CompressionResponse = { id, data: optimizedData };
    self.postMessage(response);
  } catch (error) {
    const response: CompressionResponse = {
      id,
      error: error instanceof Error ? error.message : "PNG compression failed.",
    };
    self.postMessage(response);
  }
};
