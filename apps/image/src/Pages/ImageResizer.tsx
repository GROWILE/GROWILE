import { useEffect, useLayoutEffect, useState } from "react";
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
  MAX_RESIZER_DIMENSION,
  MAX_RESIZER_PIXELS,
  downloadResizedImage,
  getOutputMimeType,
  isSupportedResizeImage,
  readImageDimensions,
  resizeImage,
  type ResizerOutputFormat,
} from "../Utilities/ImageResizerProcessing";
import "./ImageResizer.css";

const steps = [
  { number: "1", title: "Upload an image", description: "Choose a JPG, PNG, or WebP image. It stays on your device." },
  { number: "2", title: "Set dimensions", description: "Resize by pixels or percentage while preserving the aspect ratio." },
  { number: "3", title: "Compare and download", description: "Review the actual output and download the resized copy." },
];

const faqs = [
  { question: "Which formats are supported?", answer: "JPG, JPEG, PNG, and WebP images are supported. The output can be kept in the original format or saved as JPG, PNG, or WebP." },
  { question: "Are images uploaded?", answer: "No. Resizing uses the browser Canvas API. Your image never leaves your device." },
  { question: "Will the output always be smaller?", answer: "No. The actual resized file size is shown, even when encoding produces a larger file." },
  { question: "What happens to transparency?", answer: "PNG and WebP transparency is preserved. When exporting as JPG, transparent areas become white." },
];

const seoBlocks = [
  { heading: "Resize Images Online in Your Browser", description: "Resize JPG, PNG, and WebP images by exact pixel dimensions or percentage while preserving quality and transparency where supported." },
  { heading: "Private Local Image Resizing", description: "Image processing happens locally with the browser Canvas API. No image is uploaded to a server." },
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function ImageIcon() {
  return <svg viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden="true"><rect x="3" y="4" width="26" height="24" rx="4" stroke="currentColor" strokeWidth="2" /><circle cx="11" cy="12" r="2.5" fill="currentColor" /><path d="m5 24 7-7 5 5 3-3 7 7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>;
}

export default function ImageResizer() {
  const [file, setFile] = useState<File | null>(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState("");
  const [original, setOriginal] = useState<{ width: number; height: number } | null>(null);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [aspectLocked, setAspectLocked] = useState(true);
  const [percentage, setPercentage] = useState(100);
  const [format, setFormat] = useState<ResizerOutputFormat>("webp");
  const [quality, setQuality] = useState(85);
  const [result, setResult] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleBrowserBack = () => {
      if (!result) return;
      setResult(null);
      setPreviewUrl("");
      setError("");
    };
    window.addEventListener("popstate", handleBrowserBack);
    return () => window.removeEventListener("popstate", handleBrowserBack);
  }, [result]);

  useLayoutEffect(() => {
    if (result) window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [result]);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);
  useEffect(() => () => {
    if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
  }, [sourcePreviewUrl]);

  const outputMime = file ? getOutputMimeType(file, format) : "image/png";
  const outputExtension = outputMime === "image/png" ? "PNG" : outputMime === "image/webp" ? "WebP" : "JPG";
  const reduction = file && result ? Math.round((1 - result.size / file.size) * 100) : null;
  const outputPixels = width * height;
  const dimensionsValid = Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0 && width <= MAX_RESIZER_DIMENSION && height <= MAX_RESIZER_DIMENSION && outputPixels <= MAX_RESIZER_PIXELS;

  const getSourceFormat = (selectedFile: File): ResizerOutputFormat | null => {
    const type = selectedFile.type.toLowerCase();
    if (type === "image/jpeg" || type === "image/jpg" || /\.jpe?g$/i.test(selectedFile.name)) return "jpeg";
    if (type === "image/png" || /\.png$/i.test(selectedFile.name)) return "png";
    if (type === "image/webp" || /\.webp$/i.test(selectedFile.name)) return "webp";
    return null;
  };

  const getAvailableFormats = (selectedFile: File | null): ResizerOutputFormat[] => {
    const formats: ResizerOutputFormat[] = ["webp", "jpeg", "png"];
    const sourceFormat = selectedFile ? getSourceFormat(selectedFile) : null;
    return sourceFormat ? formats.filter((candidate) => candidate !== sourceFormat) : formats;
  };

  const setDimensionsFromWidth = (nextWidth: number) => {
    setWidth(nextWidth);
    if (aspectLocked && original && original.width > 0) setHeight(Math.max(1, Math.round(nextWidth * original.height / original.width)));
    setPercentage(0);
    setResult(null);
  };
  const setDimensionsFromHeight = (nextHeight: number) => {
    setHeight(nextHeight);
    if (aspectLocked && original && original.height > 0) setWidth(Math.max(1, Math.round(nextHeight * original.width / original.height)));
    setPercentage(0);
    setResult(null);
  };
  const applyPercentage = (value: number) => {
    if (!original) return;
    setPercentage(value);
    setWidth(Math.max(1, Math.round(original.width * value / 100)));
    setHeight(Math.max(1, Math.round(original.height * value / 100)));
    setResult(null);
  };

  const resetSettings = () => {
    if (!original) return;
    setWidth(original.width); setHeight(original.height); setPercentage(100); setAspectLocked(true); setFormat(getAvailableFormats(file)[0] ?? "webp"); setQuality(85); setResult(null); setError("");
  };

  const handleSelection = async (files: File[]) => {
    const nextFile = files[0] ?? null;
    if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(nextFile); setResult(null); setError(""); setPreviewUrl(""); setSourcePreviewUrl(nextFile ? URL.createObjectURL(nextFile) : "");
    if (!nextFile) { setOriginal(null); setWidth(0); setHeight(0); return; }
    if (!isSupportedResizeImage(nextFile)) { setOriginal(null); setError("Unsupported format. Please choose a JPG, JPEG, PNG, or WebP image."); return; }
    try {
      const dimensions = await readImageDimensions(nextFile);
      setOriginal(dimensions); setWidth(dimensions.width); setHeight(dimensions.height); setPercentage(100); setAspectLocked(true); setFormat(getAvailableFormats(nextFile)[0] ?? "webp"); setQuality(85);
    } catch (reason) { setOriginal(null); setError(reason instanceof Error ? reason.message : "Could not read this image."); }
  };

  const handleResize = async () => {
    if (!file || !dimensionsValid) { setError("Enter positive whole-number dimensions within the allowed limit."); return; }
    setBusy(true); setError(""); setResult(null);
    try {
      const blob = await resizeImage(file, width, height, format, quality);
      window.history.pushState({ ...(window.history.state ?? {}), imageResizerResult: true }, "", window.location.href);
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      setResult(blob); setPreviewUrl(URL.createObjectURL(blob));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Image resizing failed."); }
    finally { setBusy(false); }
  };

  const selectedContent = file ? (
    <div className="image-resizer-options">
        <img className="image-resizer-source-preview" src={sourcePreviewUrl} alt="Original image preview" />
      <div className="image-resizer-stat-grid"><span>Original dimensions<strong>{original ? `${original.width} × ${original.height}px` : "Reading…"}</strong></span><span>Original file size<strong>{formatBytes(file.size)}</strong></span></div>
      {original && <>
        <div className="image-resizer-percentage"><span>Resize by percentage</span>{[25, 50, 75, 100].map((value) => <button key={value} type="button" className={percentage === value ? "active" : ""} onClick={() => applyPercentage(value)}>{value}%</button>)}</div>
        <div className="image-resizer-dimensions"><label>Width (px)<input type="number" min="1" step="1" value={width || ""} onChange={(event) => setDimensionsFromWidth(Number(event.target.value))} /></label><button type="button" className={`image-resizer-lock ${aspectLocked ? "active" : ""}`} aria-pressed={aspectLocked} onClick={() => setAspectLocked((locked) => !locked)} title="Toggle aspect ratio lock">{aspectLocked ? "🔒" : "🔓"}</button><label>Height (px)<input type="number" min="1" step="1" value={height || ""} onChange={(event) => setDimensionsFromHeight(Number(event.target.value))} /></label></div>
        <p className="image-resizer-dimension-note">Output dimensions: <strong>{width || "—"} × {height || "—"} px</strong>{!dimensionsValid && <em> Enter valid dimensions.</em>}</p>
        <div className="image-resizer-format-row"><label>Output format<select value={format} onChange={(event) => { setFormat(event.target.value as ResizerOutputFormat); setResult(null); }} disabled={busy}>{getAvailableFormats(file).map((candidate) => <option key={candidate} value={candidate}>{candidate === "webp" ? "WebP" : candidate === "jpeg" ? "JPG" : "PNG"}</option>)}</select></label>{format !== "png" && <label>Quality: <strong>{quality}%</strong><input type="range" min="50" max="100" step="1" value={quality} onChange={(event) => { setQuality(Number(event.target.value)); setResult(null); }} disabled={busy} /></label>}</div>
        <div className="image-resizer-actions"><button type="button" className="image-resizer-reset" onClick={resetSettings}>Reset</button>{busy && <span className="image-resizer-loading" role="status">Processing locally…</span>}</div>
        {result && previewUrl && <div className="image-resizer-result" role="status"><div className="image-resizer-compare"><div><span>Original</span><img src={sourcePreviewUrl} alt="Original" /></div><div><span>Resized</span><img src={previewUrl} alt="Resized" /></div></div><p><strong>{width} × {height}px</strong> · {outputExtension} · {formatBytes(result.size)}</p>{reduction !== null && reduction > 0 && <p className="is-reduced">{reduction}% smaller</p>}<button type="button" className="image-resizer-download" onClick={() => downloadResizedImage(result, file.name, format, file)}>Download {outputExtension}</button></div>}
      </>}
    </div>
  ) : null;

  if (result && previewUrl && file) {
    return <>
      <PageMeta title="Resize Images Online Free - Image Resizer | Growile" description="Resize JPG, PNG, and WebP images by pixels or percentage privately in your browser." canonicalPath="/image/image-resizer" />
      <ImageNavBar />
      <main className="image-resizer-page"><section className="image-resizer-upload-section image-resizer-result-only" id="image-resizer-result"><div className="image-resizer-result" role="status"><div className="image-resizer-compare"><div><span>Original</span><img src={sourcePreviewUrl} alt="Original" /></div><div><span>Resized</span><img src={previewUrl} alt="Resized" /></div></div><p><strong>{width} × {height}px</strong> · {outputExtension} · {formatBytes(result.size)}</p>{reduction !== null && reduction > 0 && <p className="is-reduced">{reduction}% smaller</p>}<button type="button" className="image-resizer-download" onClick={() => downloadResizedImage(result, file.name, format, file)}>Download {outputExtension}</button></div></section></main>
      <ImageToolsFooter /><Footer />
    </>;
  }

  return <>
    <PageMeta title="Resize Images Online Free - Image Resizer | Growile" description="Resize JPG, PNG, and WebP images by pixels or percentage privately in your browser." canonicalPath="/image/image-resizer" />
    <ImageNavBar /><Hero kicker="Image Editing" title="Resize Images Online for Free" subtitle="Resize JPG, PNG, and WebP images by exact dimensions or percentage. Everything runs privately in your browser." ctaText="Upload Image" ctaHref="#image-resizer-upload" /><Divider />
    <main className="image-resizer-page"><section className="image-resizer-upload-section" id="image-resizer-upload"><FileUploadBox className="image-resizer-upload-box" icon={<ImageIcon />} title="Resize Image" description="Choose a JPG, JPEG, PNG, or WebP image. Your file is processed locally and never uploaded." buttonLabel="Select image" actionLabel={busy ? "Resizing…" : "Resize image"} actionDisabled={busy || !file || !original || !dimensionsValid} accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onAction={handleResize} onSelectionChange={handleSelection} dropHint="or drop one image file here" selectedContent={selectedContent} initialFiles={file ? [file] : []} /></section>{error && <p className="image-resizer-error" role="alert">{error}</p>}<HowToUse heading="How to Resize an Image" steps={steps} /><Divider /><H2Section blocks={seoBlocks} /><Divider /><FAQ heading="Image Resizer FAQs" faqs={faqs} /><Divider /></main><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "WebPage", name: "Image Resizer" }) }} /><ImageToolsFooter /><Footer />
  </>;
}
