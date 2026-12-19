import { useEffect, useRef, useState } from "react";
import Divider from "../../../../packages/ui/src/Divider";
import FAQ from "../../../../packages/ui/src/FAQ";
import FileUploadBox from "../../../../packages/ui/src/toolsUi/fileUploadBox";
import Footer from "../../../../packages/ui/src/Footer";
import H2Section from "../../../../packages/ui/src/H2Section";
import Hero from "../../../../packages/ui/src/Hero";
import HowToUse from "../../../../packages/ui/src/HowToUse";
import PageMeta from "../../../../packages/ui/src/PageMeta";
import ImageNavBar from "./NavBar";
import ImageToolsFooter from "./ImageToolsFooter";
import {
  cropImage,
  downloadCroppedImage,
  getCropOutputFormat,
  getCropOutputExtension,
  isSupportedCropImage,
  readCropImageDimensions,
  type CropOutputFormat,
  type CropRectangle,
} from "../Utilities/ImageCropperProcessing";
import "./ImageCropper.css";

type AspectPreset = "free" | "1:1" | "4:3" | "3:2" | "16:9" | "9:16" | "custom";
type Handle = "move" | "pan" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";
type Interaction = { handle: Handle; startX: number; startY: number; startClientX: number; startClientY: number; startPanX: number; startPanY: number; crop: CropRectangle };

const steps = [
  { number: "1", title: "Upload an image", description: "Choose a JPG, PNG, or WebP image. It stays on your device." },
  { number: "2", title: "Select the crop", description: "Drag the crop area, resize its handles, or choose an aspect ratio." },
  { number: "3", title: "Crop and download", description: "Review the exact output dimensions and download the cropped image." },
];

const faqs = [
  { question: "Which formats are supported?", answer: "JPG, JPEG, PNG, and WebP images are supported." },
  { question: "Are images uploaded?", answer: "No. Cropping uses the browser Canvas API and your image never leaves your device." },
  { question: "Is the original image changed?", answer: "No. The crop is exported as a new file and the original remains untouched." },
  { question: "What happens to transparency?", answer: "PNG and WebP transparency is preserved. Transparent pixels become white only when exporting as JPG." },
];

const seoBlocks = [
  { heading: "Crop Images Online in Your Browser", description: "Crop JPG, PNG, and WebP images to a free rectangle or a precise aspect ratio with pixel-accurate output." },
  { heading: "Private Local Image Cropping", description: "Image processing happens locally with the browser Canvas API. No image is uploaded to a server." },
];

function ImageIcon() {
  return <svg viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden="true"><rect x="3" y="4" width="26" height="24" rx="4" stroke="currentColor" strokeWidth="2" /><circle cx="11" cy="12" r="2.5" fill="currentColor" /><path d="m5 24 7-7 5 5 3-3 7 7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>;
}

function ratioForPreset(preset: AspectPreset, customWidth: number, customHeight: number) {
  if (preset === "free") return null;
  if (preset === "custom") return customWidth > 0 && customHeight > 0 ? customWidth / customHeight : null;
  const [width, height] = preset.split(":").map(Number);
  return width / height;
}

function makeInitialCrop(width: number, height: number, ratio: number | null): CropRectangle {
  if (!ratio) return { x: 0, y: 0, width, height };
  let cropWidth = width;
  let cropHeight = cropWidth / ratio;
  if (cropHeight > height) { cropHeight = height; cropWidth = cropHeight * ratio; }
  return { x: (width - cropWidth) / 2, y: (height - cropHeight) / 2, width: cropWidth, height: cropHeight };
}

function clampCrop(crop: CropRectangle, dimensions: { width: number; height: number }) {
  const width = Math.max(1, Math.min(dimensions.width, crop.width));
  const height = Math.max(1, Math.min(dimensions.height, crop.height));
  return { width, height, x: Math.max(0, Math.min(dimensions.width - width, crop.x)), y: Math.max(0, Math.min(dimensions.height - height, crop.y)) };
}

export default function ImageCropper() {
  const [file, setFile] = useState<File | null>(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState("");
  const [original, setOriginal] = useState<{ width: number; height: number } | null>(null);
  const [crop, setCrop] = useState<CropRectangle>({ x: 0, y: 0, width: 0, height: 0 });
  const [initialCrop, setInitialCrop] = useState<CropRectangle>({ x: 0, y: 0, width: 0, height: 0 });
  const [aspectPreset, setAspectPreset] = useState<AspectPreset>("free");
  const [customWidth, setCustomWidth] = useState(1);
  const [customHeight, setCustomHeight] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [format, setFormat] = useState<CropOutputFormat>("original");
  const [quality, setQuality] = useState(85);
  const [result, setResult] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const stageInnerRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<Interaction | null>(null);

  const ratio = ratioForPreset(aspectPreset, customWidth, customHeight);
  const outputFormat = file ? getCropOutputFormat(file, format) : "png";
  const selectionValid = Boolean(original && crop.width >= 1 && crop.height >= 1 && crop.x >= 0 && crop.y >= 0 && crop.x + crop.width <= original.width && crop.y + crop.height <= original.height);

  useEffect(() => () => { if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl); }, [sourcePreviewUrl]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const getImagePoint = (event: React.PointerEvent) => {
    if (!original || !stageInnerRef.current) return null;
    const rect = stageInnerRef.current.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(original.width, ((event.clientX - rect.left) / rect.width) * original.width)),
      y: Math.max(0, Math.min(original.height, ((event.clientY - rect.top) / rect.height) * original.height)),
    };
  };

  const beginInteraction = (event: React.PointerEvent, handle: Handle) => {
    if (!original) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = getImagePoint(event);
    if (point) interactionRef.current = { handle, startX: point.x, startY: point.y, startClientX: event.clientX, startClientY: event.clientY, startPanX: panX, startPanY: panY, crop };
  };

  const beginPan = (event: React.PointerEvent) => {
    if (zoom <= 1) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    interactionRef.current = { handle: "pan", startX: 0, startY: 0, startClientX: event.clientX, startClientY: event.clientY, startPanX: panX, startPanY: panY, crop };
  };

  const updateInteraction = (event: React.PointerEvent) => {
    const interaction = interactionRef.current;
    if (!interaction || !original) return;
    if (interaction.handle === "pan") {
      setPanX(interaction.startPanX + event.clientX - interaction.startClientX);
      setPanY(interaction.startPanY + event.clientY - interaction.startClientY);
      return;
    }
    const point = getImagePoint(event);
    if (!point) return;
    const dx = point.x - interaction.startX;
    const dy = point.y - interaction.startY;
    const start = interaction.crop;
    if (interaction.handle === "move") {
      setCrop(clampCrop({ ...start, x: start.x + dx, y: start.y + dy }, original));
      return;
    }
    let left = start.x;
    let top = start.y;
    let right = start.x + start.width;
    let bottom = start.y + start.height;
    if (interaction.handle.includes("w")) left = Math.max(0, Math.min(right - 1, start.x + dx));
    if (interaction.handle.includes("e")) right = Math.min(original.width, Math.max(left + 1, start.x + start.width + dx));
    if (interaction.handle.includes("n")) top = Math.max(0, Math.min(bottom - 1, start.y + dy));
    if (interaction.handle.includes("s")) bottom = Math.min(original.height, Math.max(top + 1, start.y + start.height + dy));
    let next = { x: left, y: top, width: right - left, height: bottom - top };
    if (ratio) {
      const widthChanged = interaction.handle.includes("e") || interaction.handle.includes("w");
      if (widthChanged) {
        const targetHeight = next.width / ratio;
        if (interaction.handle.includes("n")) next = { ...next, y: bottom - targetHeight, height: targetHeight };
        else next = { ...next, height: targetHeight };
      } else {
        const targetWidth = next.height * ratio;
        if (interaction.handle.includes("w")) next = { ...next, x: right - targetWidth, width: targetWidth };
        else next = { ...next, width: targetWidth };
      }
      next = clampCrop(next, original);
    }
    setCrop(next);
  };

  const endInteraction = () => { interactionRef.current = null; };

  const updateAspect = (nextPreset: AspectPreset) => {
    setAspectPreset(nextPreset);
    if (original) setCrop(makeInitialCrop(original.width, original.height, ratioForPreset(nextPreset, customWidth, customHeight)));
    setResult(null);
  };

  const updateCustomRatio = (nextWidth: number, nextHeight: number) => {
    setCustomWidth(nextWidth); setCustomHeight(nextHeight); setResult(null);
    if (original && nextWidth > 0 && nextHeight > 0) setCrop(makeInitialCrop(original.width, original.height, nextWidth / nextHeight));
  };

  const handleSelection = async (files: File[]) => {
    const nextFile = files[0] ?? null;
    if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(nextFile); setSourcePreviewUrl(nextFile ? URL.createObjectURL(nextFile) : ""); setPreviewUrl(""); setResult(null); setError(""); setOriginal(null);
    if (!nextFile) return;
    if (!isSupportedCropImage(nextFile)) { setError("Unsupported format. Please choose a JPG, JPEG, PNG, or WebP image."); return; }
    try {
      const dimensions = await readCropImageDimensions(nextFile);
      const nextCrop = makeInitialCrop(dimensions.width, dimensions.height, ratioForPreset(aspectPreset, customWidth, customHeight));
      setOriginal(dimensions); setCrop(nextCrop); setInitialCrop(nextCrop); setFormat("original"); setZoom(1); setPanX(0); setPanY(0);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not read this image."); }
  };

  const resetCrop = () => {
    if (!original) return;
    const nextCrop = makeInitialCrop(original.width, original.height, ratio);
    setCrop(nextCrop); setInitialCrop(nextCrop); setAspectPreset("free"); setCustomWidth(1); setCustomHeight(1); setZoom(1); setPanX(0); setPanY(0); setFormat("original"); setQuality(85); setResult(null); setError("");
  };

  const cancelCrop = () => { setCrop(initialCrop); setResult(null); setPreviewUrl(""); setError(""); setZoom(1); setPanX(0); setPanY(0); };

  const handleCrop = async (selectedFile: File) => {
    if (!original || !selectionValid) { setError("Select a valid crop area inside the image boundaries."); return; }
    setBusy(true); setError(""); setResult(null);
    try { const blob = await cropImage(selectedFile, crop, format, quality); setResult(blob); setPreviewUrl(URL.createObjectURL(blob)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Image cropping failed."); }
    finally { setBusy(false); }
  };

  const selectedContent = file && original ? (
    <div className="image-cropper-editor">
      <div className="image-cropper-stage" onPointerDown={beginPan} onPointerMove={updateInteraction} onPointerUp={endInteraction} onPointerCancel={endInteraction}>
        <div ref={stageInnerRef} className="image-cropper-stage-inner" style={{ transform: `translate3d(${panX / zoom}px, ${panY / zoom}px, 0) scale(${zoom})` }}>
          <img className="image-cropper-image" src={sourcePreviewUrl} alt="Original image to crop" draggable={false} onPointerDown={beginPan} />
          <div className="image-cropper-selection" style={{ left: `${crop.x / original.width * 100}%`, top: `${crop.y / original.height * 100}%`, width: `${crop.width / original.width * 100}%`, height: `${crop.height / original.height * 100}%` }} onPointerDown={(event) => { event.stopPropagation(); beginInteraction(event, "move"); }}>
            {(["nw", "n", "ne", "e", "se", "s", "sw", "w"] as Handle[]).map((handle) => <span key={handle} className={`image-cropper-handle ${handle}`} onPointerDown={(event) => { event.stopPropagation(); beginInteraction(event, handle); }} />)}
          </div>
        </div>
      </div>
      <div className="image-cropper-controls">
        <label>Aspect ratio<select value={aspectPreset} onChange={(event) => updateAspect(event.target.value as AspectPreset)} disabled={busy}><option value="free">Free</option><option value="1:1">1:1</option><option value="4:3">4:3</option><option value="3:2">3:2</option><option value="16:9">16:9</option><option value="9:16">9:16</option><option value="custom">Custom</option></select></label>
        <label>Zoom: <strong>{zoom.toFixed(1)}×</strong><input type="range" min="1" max="3" step="0.1" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} disabled={busy} /></label>
        {aspectPreset === "custom" && <div className="image-cropper-custom-ratio"><label>Width<input type="number" min="1" value={customWidth} onChange={(event) => updateCustomRatio(Number(event.target.value), customHeight)} /></label><span>:</span><label>Height<input type="number" min="1" value={customHeight} onChange={(event) => updateCustomRatio(customWidth, Number(event.target.value))} /></label></div>}
        <label>Output format<select value={format} onChange={(event) => { setFormat(event.target.value as CropOutputFormat); setResult(null); }} disabled={busy}><option value="original">Original ({getCropOutputExtension(file, "original").toUpperCase()})</option><option value="jpeg">JPG</option><option value="png">PNG</option><option value="webp">WebP</option></select></label>
        {outputFormat !== "png" && <label>Quality: <strong>{quality}%</strong><input type="range" min="50" max="100" step="1" value={quality} onChange={(event) => setQuality(Number(event.target.value))} disabled={busy} /></label>}
      </div>
      <div className="image-cropper-stats"><span>Original: <strong>{original.width} × {original.height}px</strong></span><span>Crop output: <strong>{Math.round(crop.width)} × {Math.round(crop.height)}px</strong></span></div>
      <div className="image-cropper-actions"><button type="button" className="image-cropper-reset" onClick={resetCrop} disabled={busy}>Reset</button><button type="button" className="image-cropper-cancel" onClick={cancelCrop} disabled={busy}>Cancel</button>{busy && <span role="status">Cropping locally…</span>}</div>
      {result && previewUrl && <div className="image-cropper-result" role="status"><img src={previewUrl} alt="Cropped image preview" /><p><strong>{Math.round(crop.width)} × {Math.round(crop.height)}px</strong> · {outputFormat.toUpperCase()} · {Math.round(result.size / 1024)} KB</p><button type="button" className="image-cropper-download" onClick={() => downloadCroppedImage(result, file.name, file, format)}>Download cropped image</button></div>}
    </div>
  ) : null;

  return <>
    <PageMeta title="Crop Images Online Free - Image Cropper | Growile" description="Crop JPG, PNG, and WebP images privately in your browser with free and fixed aspect ratios." canonicalPath="/image/image-cropper" />
    <ImageNavBar /><Hero kicker="Image Editing" title="Crop Images Online for Free" subtitle="Crop JPG, PNG, and WebP images with precise freeform or fixed-ratio selection. Everything runs privately in your browser." ctaText="Upload Image" ctaHref="#image-cropper-upload" /><Divider />
    <main className="image-cropper-page"><section className="image-cropper-upload-section" id="image-cropper-upload"><FileUploadBox className="image-cropper-upload-box" icon={<ImageIcon />} title="Crop Image" description="Choose a JPG, JPEG, PNG, or WebP image. Your file is processed locally and never uploaded." buttonLabel="Select image" actionLabel={busy ? "Cropping…" : "Crop image"} actionDisabled={busy || !file || !original || !selectionValid} accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onAction={handleCrop} onSelectionChange={handleSelection} dropHint="or drop one image file here" selectedContent={selectedContent} initialFiles={file ? [file] : []} /></section>{error && <p className="image-cropper-error" role="alert">{error}</p>}<HowToUse heading="How to Crop an Image" steps={steps} /><Divider /><H2Section blocks={seoBlocks} /><Divider /><FAQ heading="Image Cropper FAQs" faqs={faqs} /><Divider /></main><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "WebPage", name: "Image Cropper" }) }} /><ImageToolsFooter /><Footer />
  </>;
}
