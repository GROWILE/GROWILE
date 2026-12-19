import * as ort from "onnxruntime-node";
import sharp from "sharp";
import path from "node:path";

async function testModel() {
  const modelPath = path.join(process.cwd(), "models", "u2netp.onnx");
  const imagePath = path.join(process.cwd(), "test.jpg");
  const maskPath = path.join(process.cwd(), "mask.png");
  const outputPath = path.join(process.cwd(), "output.png");
  const session = await ort.InferenceSession.create(modelPath);

  try {
    console.log("U²-Net model loaded successfully");

    const inputSize = 320;
    const originalMetadata = await sharp(imagePath).metadata();
    if (!originalMetadata.width || !originalMetadata.height) {
      throw new Error("Could not read the original image dimensions.");
    }

    const resizeScale = Math.min(
      inputSize / originalMetadata.width,
      inputSize / originalMetadata.height,
    );
    const contentWidth = Math.round(originalMetadata.width * resizeScale);
    const contentHeight = Math.round(originalMetadata.height * resizeScale);
    const paddingLeft = Math.floor((inputSize - contentWidth) / 2);
    const paddingTop = Math.floor((inputSize - contentHeight) / 2);

    const { data, info } = await sharp(imagePath)
      .resize({
        width: inputSize,
        height: inputSize,
        fit: "contain",
        position: "centre",
        background: { r: 124, g: 116, b: 104 },
      })
      .removeAlpha()
      .toColourspace("srgb")
      .raw()
      .toBuffer({ resolveWithObject: true });

    if (info.width !== inputSize || info.height !== inputSize || info.channels !== 3) {
      throw new Error(
        `Expected a ${inputSize}x${inputSize} RGB image, received ${info.width}x${info.height} with ${info.channels} channels.`,
      );
    }

    const planeSize = inputSize * inputSize;
    const tensorData = new Float32Array(3 * planeSize);
    // Match the channel normalization used when U²-Net was trained.
    const channelMeans = [0.485, 0.456, 0.406];
    const channelStandardDeviations = [0.229, 0.224, 0.225];

    for (let y = 0; y < inputSize; y++) {
      for (let x = 0; x < inputSize; x++) {
        const pixelIndex = (y * inputSize + x) * 3;
        const index = y * inputSize + x;

        for (let channel = 0; channel < 3; channel++) {
          const value = data[pixelIndex + channel] / 255;
          tensorData[channel * planeSize + index] =
            (value - channelMeans[channel]) / channelStandardDeviations[channel];
        }
      }
    }

    const inputTensor = new ort.Tensor("float32", tensorData, [1, 3, inputSize, inputSize]);
    console.log("Tensor created successfully");
    console.log("Tensor shape:", inputTensor.dims);
    console.log("Input name:", session.inputNames[0]);

    const results = await session.run({
      [session.inputNames[0]]: inputTensor,
    });
    const output = results[session.outputNames[0]];
    if (!output) {
      throw new Error(`Model did not return the expected output "${session.outputNames[0]}".`);
    }

    console.log("Inference successful");
    console.log("Output name:", session.outputNames[0]);
    console.log("Output shape:", output.dims);

    const outputData = output.data as Float32Array;
    if (outputData.length !== planeSize || outputData.some((value) => !Number.isFinite(value))) {
      throw new Error("Model output must contain 320x320 finite float values.");
    }

    const maskData = new Uint8Array(contentWidth * contentHeight);
    let min = Infinity;
    let max = -Infinity;

    for (let y = 0; y < contentHeight; y++) {
      for (let x = 0; x < contentWidth; x++) {
        const value = outputData[(y + paddingTop) * inputSize + x + paddingLeft];
        min = Math.min(min, value);
        max = Math.max(max, value);
      }
    }

    if (min === Infinity || max === -Infinity) {
      throw new Error("Model output does not contain any finite values.");
    }

    const range = max - min;
    const backgroundCutoff = 0.05;
    const maskGamma = 0.45;
    for (let y = 0; y < contentHeight; y++) {
      for (let x = 0; x < contentWidth; x++) {
        const outputValue = outputData[(y + paddingTop) * inputSize + x + paddingLeft];
        const normalized = range === 0 ? 0 : (outputValue - min) / range;
        const foregroundStrength = Math.max(
          0,
          (normalized - backgroundCutoff) / (1 - backgroundCutoff),
        );
        maskData[y * contentWidth + x] = Math.round(
          Math.pow(foregroundStrength, maskGamma) * 255,
        );
      }
    }

    await sharp(maskData, {
      raw: {
        width: contentWidth,
        height: contentHeight,
        channels: 1,
      },
    })
      .png()
      .toFile(maskPath);

    console.log("Mask created successfully");

    const originalImage = await sharp(imagePath)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { width, height, channels } = originalImage.info;
    if (
      channels !== 4 ||
      originalImage.data.length !== width * height * channels
    ) {
      throw new Error("Could not decode the original image as RGBA.");
    }

    const resizedMask = await sharp(maskPath)
      .greyscale()
      .resize({
        width,
        height,
        fit: "fill",
        kernel: sharp.kernel.lanczos3,
      })
      .raw()
      .toBuffer();
    if (resizedMask.length !== width * height) {
      throw new Error("Resized mask dimensions do not match the original image.");
    }

    for (let pixel = 0; pixel < width * height; pixel++) {
      originalImage.data[pixel * channels + 3] = resizedMask[pixel];
    }

    await sharp(originalImage.data, {
      raw: {
        width,
        height,
        channels: 4,
      },
    })
      .png()
      .toFile(outputPath);

    console.log("Transparent PNG created successfully");
    console.log("Output:", outputPath);
  } finally {
    await session.release();
  }
}

void testModel();
