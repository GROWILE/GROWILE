import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import * as ort from "onnxruntime-node";
import path from "node:path";
import sharp from "sharp";

const INPUT_SIZE = 320;
const PLANE_SIZE = INPUT_SIZE * INPUT_SIZE;
const FLAT_BACKGROUND_TOLERANCE = 44;
const BACKGROUND_COLOR_CUTOFF = 20;
const FOREGROUND_COLOR_THRESHOLD = 76;
const MIN_BACKGROUND_EDGE_COVERAGE = 0.55;
const MIN_BACKGROUND_IMAGE_COVERAGE = 0.15;
const MIN_DOMINANT_COLOR_COVERAGE = 0.2;

function detectFlatBackground(
  image: Buffer,
  width: number,
  height: number,
): [number, number, number] | undefined {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  let transparentPixels = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = image[(y * width + x) * 4 + 3];
      if (alpha < 240) {
        transparentPixels++;
      }
      if (alpha > 8) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
  }

  if (right < left || bottom < top) {
    return undefined;
  }

  const perimeter = (right - left + 1) * 2 + (bottom - top + 1) * 2;
  const stride = Math.max(1, Math.floor(perimeter / 1000));
  const edgeColors: [number, number, number][] = [];
  const addEdgeColor = (x: number, y: number) => {
    const index = (y * width + x) * 4;
    if (image[index + 3] >= 240) {
      edgeColors.push([image[index], image[index + 1], image[index + 2]]);
    }
  };

  for (let x = left; x <= right; x += stride) {
    addEdgeColor(x, top);
    if (bottom !== top) {
      addEdgeColor(x, bottom);
    }
  }
  for (let y = top + stride; y < bottom; y += stride) {
    addEdgeColor(left, y);
    if (right !== left) {
      addEdgeColor(right, y);
    }
  }

  if (edgeColors.length < 12) {
    return undefined;
  }

  const toleranceSquared = FLAT_BACKGROUND_TOLERANCE ** 2;
  let background: [number, number, number] | undefined;
  let bestEdgeCoverage = 0;
  for (const [candidateRed, candidateGreen, candidateBlue] of edgeColors) {
    let redSum = 0;
    let greenSum = 0;
    let blueSum = 0;
    let matches = 0;
    for (const [red, green, blue] of edgeColors) {
      const redDifference = red - candidateRed;
      const greenDifference = green - candidateGreen;
      const blueDifference = blue - candidateBlue;
      if (
        redDifference ** 2 + greenDifference ** 2 + blueDifference ** 2 <=
        toleranceSquared
      ) {
        redSum += red;
        greenSum += green;
        blueSum += blue;
        matches++;
      }
    }

    const edgeCoverage = matches / edgeColors.length;
    if (edgeCoverage > bestEdgeCoverage) {
      bestEdgeCoverage = edgeCoverage;
      background = [
        redSum / matches,
        greenSum / matches,
        blueSum / matches,
      ];
    }
  }

  if (!background || bestEdgeCoverage < MIN_BACKGROUND_EDGE_COVERAGE) {
    if (transparentPixels / (width * height) < 0.05) {
      return undefined;
    }

    const sampleStride = Math.max(1, Math.floor((width * height) / 100_000));
    const colorCounts = new Map<number, number>();
    const colorSums = new Map<number, [number, number, number]>();
    let sampledOpaquePixels = 0;

    for (let pixel = 0; pixel < width * height; pixel += sampleStride) {
      const index = pixel * 4;
      if (image[index + 3] < 240) {
        continue;
      }

      const bucket =
        ((image[index] >> 4) << 8) |
        ((image[index + 1] >> 4) << 4) |
        (image[index + 2] >> 4);
      colorCounts.set(bucket, (colorCounts.get(bucket) ?? 0) + 1);
      const sums = colorSums.get(bucket) ?? [0, 0, 0];
      sums[0] += image[index];
      sums[1] += image[index + 1];
      sums[2] += image[index + 2];
      colorSums.set(bucket, sums);
      sampledOpaquePixels++;
    }

    let dominantBucket = -1;
    let dominantCount = 0;
    for (const [bucket, count] of colorCounts) {
      if (count > dominantCount) {
        dominantBucket = bucket;
        dominantCount = count;
      }
    }

    const dominantColorSums = colorSums.get(dominantBucket);
    if (
      !dominantColorSums ||
      sampledOpaquePixels === 0 ||
      dominantCount / sampledOpaquePixels < MIN_DOMINANT_COLOR_COVERAGE
    ) {
      return undefined;
    }

    background = [
      dominantColorSums[0] / dominantCount,
      dominantColorSums[1] / dominantCount,
      dominantColorSums[2] / dominantCount,
    ];
  }

  let backgroundPixels = 0;
  let opaquePixels = 0;
  let contrastingPixels = 0;
  const foregroundThresholdSquared = FOREGROUND_COLOR_THRESHOLD ** 2;
  for (let pixel = 0; pixel < width * height; pixel++) {
    const index = pixel * 4;
    if (image[index + 3] < 240) {
      continue;
    }

    opaquePixels++;
    const redDifference = image[index] - background[0];
    const greenDifference = image[index + 1] - background[1];
    const blueDifference = image[index + 2] - background[2];
    const colorDistanceSquared =
      redDifference ** 2 + greenDifference ** 2 + blueDifference ** 2;
    if (colorDistanceSquared <= toleranceSquared) {
      backgroundPixels++;
    }
    if (colorDistanceSquared > foregroundThresholdSquared) {
      contrastingPixels++;
    }
  }

  if (
    opaquePixels === 0 ||
    contrastingPixels / opaquePixels < 0.005 ||
    backgroundPixels / opaquePixels < MIN_BACKGROUND_IMAGE_COVERAGE
  ) {
    return undefined;
  }

  return background;
}

function getBackgroundColorAlpha(
  image: Buffer,
  pixelIndex: number,
  background: [number, number, number],
): number {
  const index = pixelIndex * 4;
  const redDifference = image[index] - background[0];
  const greenDifference = image[index + 1] - background[1];
  const blueDifference = image[index + 2] - background[2];
  const distance = Math.sqrt(
    redDifference ** 2 + greenDifference ** 2 + blueDifference ** 2,
  );
  const foregroundStrength = Math.max(
    0,
    Math.min(
      1,
      (distance - BACKGROUND_COLOR_CUTOFF) /
        (FOREGROUND_COLOR_THRESHOLD - BACKGROUND_COLOR_CUTOFF),
    ),
  );
  return Math.round(foregroundStrength * 255);
}

function createInputTensor(data: Uint8Array): ort.Tensor {
  const tensorData = new Float32Array(3 * PLANE_SIZE);
  const channelMeans = [0.485, 0.456, 0.406];
  const channelStandardDeviations = [0.229, 0.224, 0.225];

  for (let y = 0; y < INPUT_SIZE; y++) {
    for (let x = 0; x < INPUT_SIZE; x++) {
      const pixelIndex = (y * INPUT_SIZE + x) * 3;
      const index = y * INPUT_SIZE + x;

      for (let channel = 0; channel < 3; channel++) {
        const value = data[pixelIndex + channel] / 255;
        tensorData[channel * PLANE_SIZE + index] =
          (value - channelMeans[channel]) / channelStandardDeviations[channel];
      }
    }
  }

  return new ort.Tensor("float32", tensorData, [1, 3, INPUT_SIZE, INPUT_SIZE]);
}

async function inferForegroundMask(
  session: ort.InferenceSession,
  image: Buffer,
): Promise<{ data: Buffer; width: number; height: number }> {
  const metadata = await sharp(image).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("Could not read the inference tile dimensions.");
  }

  const width = metadata.width;
  const height = metadata.height;
  const scale = Math.min(INPUT_SIZE / width, INPUT_SIZE / height);
  const contentWidth = Math.max(1, Math.round(width * scale));
  const contentHeight = Math.max(1, Math.round(height * scale));
  const paddingLeft = Math.floor((INPUT_SIZE - contentWidth) / 2);
  const paddingTop = Math.floor((INPUT_SIZE - contentHeight) / 2);
  const { data, info } = await sharp(image)
    .resize({
      width: INPUT_SIZE,
      height: INPUT_SIZE,
      fit: "contain",
      position: "centre",
      background: { r: 124, g: 116, b: 104 },
    })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (info.channels !== 3) throw new Error("Could not prepare inference tile.");
  const result = await session.run({
    [session.inputNames[0]]: createInputTensor(data),
  });
  const output = result[session.outputNames[0]];
  if (!(output?.data instanceof Float32Array)) {
    throw new Error("Background model returned an invalid tile mask.");
  }

  let min = Infinity;
  let max = -Infinity;
  for (let y = 0; y < contentHeight; y++) {
    for (let x = 0; x < contentWidth; x++) {
      const value = output.data[(y + paddingTop) * INPUT_SIZE + x + paddingLeft];
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }

  const range = max - min;
  const mask = new Uint8Array(contentWidth * contentHeight);
  for (let y = 0; y < contentHeight; y++) {
    for (let x = 0; x < contentWidth; x++) {
      const value = output.data[(y + paddingTop) * INPUT_SIZE + x + paddingLeft];
      const normalized = range === 0 ? 0 : (value - min) / range;
      const foreground = Math.max(0, (normalized - 0.05) / 0.95);
      mask[y * contentWidth + x] = Math.round(Math.pow(foreground, 0.2) * 255);
    }
  }

  const resized = await sharp(mask, {
    raw: { width: contentWidth, height: contentHeight, channels: 1 },
  })
    .resize({ width, height, fit: "fill", kernel: sharp.kernel.lanczos3 })
    .raw()
    .toBuffer();

  return { data: resized, width, height };
}

@Injectable()
export class BackgroundRemoverService implements OnModuleInit, OnModuleDestroy {
  private session: ort.InferenceSession | undefined;

  async onModuleInit(): Promise<void> {
    const modelPath = path.join(process.cwd(), "models", "u2net.onnx");
    this.session = await ort.InferenceSession.create(modelPath);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.session) {
      await this.session.release();
      this.session = undefined;
    }
  }

  async processImage(image: Buffer): Promise<Buffer> {
    const session = this.session;
    if (!session) {
      throw new Error("The U²-Net model has not been initialized.");
    }

    // Normalize EXIF orientation before inference and pixel processing.
    const normalizedImage = await sharp(image).rotate().toBuffer();
    const originalMetadata = await sharp(normalizedImage).metadata();
    if (!originalMetadata.width || !originalMetadata.height) {
      throw new Error("Could not read the original image dimensions.");
    }
    const originalImage = await sharp(normalizedImage)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { width, height, channels } = originalImage.info;
    if (channels !== 4 || originalImage.data.length !== width * height * channels) {
      throw new Error("Could not decode the original image as RGBA.");
    }
    // The color-based fallback is useful for simple studio backgrounds, but
    // it can mistake a road/grass edge for the background in busy photos and
    // restore pixels that the segmentation model correctly removed.
    const flatBackground = undefined;

    const resizeScale = Math.min(INPUT_SIZE / width, INPUT_SIZE / height);
    const contentWidth = Math.max(1, Math.round(width * resizeScale));
    const contentHeight = Math.max(1, Math.round(height * resizeScale));
    const paddingLeft = Math.floor((INPUT_SIZE - contentWidth) / 2);
    const paddingTop = Math.floor((INPUT_SIZE - contentHeight) / 2);

    const { data, info } = await sharp(normalizedImage)
      .resize({
        width: INPUT_SIZE,
        height: INPUT_SIZE,
        fit: "contain",
        position: "centre",
        background: { r: 124, g: 116, b: 104 },
      })
      .removeAlpha()
      .toColourspace("srgb")
      .raw()
      .toBuffer({ resolveWithObject: true });

    if (info.width !== INPUT_SIZE || info.height !== INPUT_SIZE || info.channels !== 3) {
      throw new Error(
        `Expected a ${INPUT_SIZE}x${INPUT_SIZE} RGB image, received ${info.width}x${info.height} with ${info.channels} channels.`,
      );
    }

    const results = await session.run({
      [session.inputNames[0]]: createInputTensor(data),
    });
    const output = results[session.outputNames[0]];
    if (!output) {
      throw new Error(`Model did not return the expected output "${session.outputNames[0]}".`);
    }

    const outputData = output.data;
    if (
      !(outputData instanceof Float32Array) ||
      outputData.length !== PLANE_SIZE ||
      outputData.some((value) => !Number.isFinite(value))
    ) {
      throw new Error(`Model output must contain ${INPUT_SIZE}x${INPUT_SIZE} finite float values.`);
    }

    let min = Infinity;
    let max = -Infinity;
    for (let y = 0; y < contentHeight; y++) {
      for (let x = 0; x < contentWidth; x++) {
        const value = outputData[(y + paddingTop) * INPUT_SIZE + x + paddingLeft];
        min = Math.min(min, value);
        max = Math.max(max, value);
      }
    }

    if (min === Infinity || max === -Infinity) {
      throw new Error("Model output does not contain any finite values.");
    }

    const range = max - min;
    const backgroundCutoff = 0.05;
    // U²-Net often assigns weaker saliency to secondary subjects in a group
    // photo. A lower gamma restores those subjects instead of making them
    // appear semi-transparent in the final PNG.
    const maskGamma = 0.45;
    const maskData = new Uint8Array(contentWidth * contentHeight);
    for (let y = 0; y < contentHeight; y++) {
      for (let x = 0; x < contentWidth; x++) {
        const outputValue = outputData[
          (y + paddingTop) * INPUT_SIZE + x + paddingLeft
        ];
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

    const resizedMask = await sharp(maskData, {
      raw: {
        width: contentWidth,
        height: contentHeight,
        channels: 1,
      },
    })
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

    const combinedMask = new Uint8Array(resizedMask);

    for (let pixel = 0; pixel < width * height; pixel++) {
      const alphaIndex = pixel * channels + 3;
      const modelAlpha = combinedMask[pixel];
      const refinedAlpha = modelAlpha < 84
        ? 0
        : Math.min(255, Math.round((modelAlpha - 84) * 1.5));
      const maskAlpha = flatBackground
        ? Math.max(
            refinedAlpha,
            getBackgroundColorAlpha(originalImage.data, pixel, flatBackground),
          )
        : refinedAlpha;
      originalImage.data[alphaIndex] = Math.round(
        (originalImage.data[alphaIndex] * maskAlpha) / 255,
      );
    }

    return sharp(originalImage.data, {
      raw: {
        width,
        height,
        channels: 4,
      },
    })
      .png()
      .toBuffer();
  }
}
