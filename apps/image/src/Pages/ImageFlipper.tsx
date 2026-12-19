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
import { downloadFlippedImage, flipImage, getFlipOutputExtension, getFlipOutputFormat, isSupportedFlipImage, readFlipImageDimensions, type FlipOutputFormat } from "../Utilities/ImageFlipperProcessing";
import "./ImageFlipper.css";

const steps = [
  { number: "1", title: "Upload an image", description: "Choose a JPG, PNG, or WebP image. It stays on your device." },
  { number: "2", title: "Choose a flip direction", description: "Mirror horizontally, flip vertically, or combine both directions." },
  { number: "3", title: "Preview and download", description: "Review the mirrored result and download the flipped image." },
];
const faqs = [
  { question: "Which formats are supported?", answer: "JPG, JPEG, PNG, and WebP images are supported." },
  { question: "Can I apply both flip directions?", answer: "Yes. Horizontal and vertical flips can be enabled together, and applying the same direction twice returns to the original orientation." },
  { question: "Are images uploaded?", answer: "No. Flipping uses the browser Canvas API and your image never leaves your device." },
  { question: "Is transparency preserved?", answer: "PNG and WebP transparency is preserved. JPG output uses the selected background color." },
];
const seoBlocks = [
  { heading: "Flip Images Online in Your Browser", description: "Mirror JPG, PNG, and WebP images horizontally, vertically, or in both directions without changing their dimensions." },
  { heading: "Private Local Image Flipping", description: "Image processing happens locally with the browser Canvas API. No image is uploaded to a server." },
];

function ImageIcon() { return <svg viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden="true"><rect x="3" y="4" width="26" height="24" rx="4" stroke="currentColor" strokeWidth="2" /><circle cx="11" cy="12" r="2.5" fill="currentColor" /><path d="m5 24 7-7 5 5 3-3 7 7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>; }
function FlipIcon({ vertical = false }: { vertical?: boolean }) { return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">{vertical ? <path d="M5 4v16m0 0 3-3m-3 3-3-3M19 20V4m0 0-3 3m3-3 3 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M4 5h16m0 0-3-3m3 3-3 3M20 19H4m0 0 3-3m-3 3 3 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}</svg>; }
function ResetIcon() { return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true"><path d="M4 5v5h5M5 10a8 8 0 1 1 2 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>; }

export default function ImageFlipper() {
  const [file, setFile] = useState<File | null>(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState("");
  const [original, setOriginal] = useState<{ width: number; height: number } | null>(null);
  const [horizontal, setHorizontal] = useState(false);
  const [vertical, setVertical] = useState(false);
  const [format, setFormat] = useState<FlipOutputFormat>("original");
  const [quality, setQuality] = useState(85);
  const [backgroundColor, setBackgroundColor] = useState("#ffffff");
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewDimensions, setPreviewDimensions] = useState({ width: 0, height: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const previewUrlRef = useRef("");
  const requestRef = useRef(0);
  const outputFormat = file ? getFlipOutputFormat(file, format) : "png";

  useEffect(() => () => { if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl); }, [sourcePreviewUrl]);
  useEffect(() => () => { if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current); }, []);
  useEffect(() => {
    if (!file || !original) return;
    const requestId = ++requestRef.current;
    setBusy(true); setError("");
    flipImage(file, horizontal, vertical, format, quality, backgroundColor).then((flipped) => {
      if (requestId !== requestRef.current) return;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const nextUrl = URL.createObjectURL(flipped.blob);
      previewUrlRef.current = nextUrl;
      setPreviewBlob(flipped.blob); setPreviewUrl(nextUrl); setPreviewDimensions({ width: flipped.width, height: flipped.height });
    }).catch((reason) => { if (requestId === requestRef.current) setError(reason instanceof Error ? reason.message : "Image flipping failed."); }).finally(() => { if (requestId === requestRef.current) setBusy(false); });
  }, [file, original, horizontal, vertical, format, quality, backgroundColor]);

  const handleSelection = async (files: File[]) => {
    const nextFile = files[0] ?? null;
    if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
    if (previewUrlRef.current) { URL.revokeObjectURL(previewUrlRef.current); previewUrlRef.current = ""; }
    setFile(nextFile); setSourcePreviewUrl(nextFile ? URL.createObjectURL(nextFile) : ""); setOriginal(null); setPreviewUrl(""); setPreviewBlob(null); setError(""); setHorizontal(false); setVertical(false); setFormat("original"); setQuality(85); setBackgroundColor("#ffffff");
    if (!nextFile) return;
    if (!isSupportedFlipImage(nextFile)) { setError("Unsupported format. Please choose a JPG, JPEG, PNG, or WebP image."); return; }
    try { setOriginal(await readFlipImageDimensions(nextFile)); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not read this image."); }
  };
  const reset = () => { setHorizontal(false); setVertical(false); setFormat("original"); setQuality(85); setBackgroundColor("#ffffff"); setError(""); };
  const handleDownload = (selectedFile: File) => { if (previewBlob) downloadFlippedImage(previewBlob, selectedFile.name, selectedFile, format); else setError("The flipped preview is not ready yet. Please wait a moment."); };

  const selectedContent = (openFilePicker: () => void) => file && original && previewUrl ? <div className="image-flipper-editor">
    <div className="image-flipper-preview-grid"><div className="image-flipper-preview-card"><span>Original</span><img src={sourcePreviewUrl} alt="Original image" /></div><div className="image-flipper-preview-card"><span>Flipped preview</span><img src={previewUrl} alt="Flipped image preview" /></div></div>
    <div className="image-flipper-controls"><button type="button" className={`image-flipper-control ${horizontal ? "active" : ""}`} onClick={() => setHorizontal((value) => !value)} disabled={busy}><FlipIcon />Horizontal flip</button><button type="button" className={`image-flipper-control ${vertical ? "active" : ""}`} onClick={() => setVertical((value) => !value)} disabled={busy}><FlipIcon vertical />Vertical flip</button></div>
    <div className="image-flipper-format-row"><label>Output format<select value={format} onChange={(event) => setFormat(event.target.value as FlipOutputFormat)} disabled={busy}><option value="original">Original ({getFlipOutputExtension(file, "original").toUpperCase()})</option><option value="jpeg">JPG</option><option value="png">PNG</option><option value="webp">WebP</option></select></label>{outputFormat !== "png" && <label>Quality: <strong>{quality}%</strong><input type="range" min="50" max="100" step="1" value={quality} onChange={(event) => setQuality(Number(event.target.value))} disabled={busy} /></label>}</div>
    {outputFormat === "jpeg" && <div className="image-flipper-format-row"><label>JPG background<input type="color" value={backgroundColor} onChange={(event) => setBackgroundColor(event.target.value)} disabled={busy} /></label></div>}
    <div className="image-flipper-stats"><span>Flip: <strong>{horizontal && vertical ? "Horizontal + Vertical" : horizontal ? "Horizontal" : vertical ? "Vertical" : "None"}</strong></span><span>Output dimensions: <strong>{previewDimensions.width} × {previewDimensions.height}px</strong></span></div>
    <div className="image-flipper-actions"><button type="button" className="image-flipper-reset" onClick={reset} disabled={busy}><ResetIcon />Reset</button><button type="button" className="image-flipper-reset" onClick={openFilePicker} disabled={busy}>＋ Choose another image</button>{busy && <span className="image-flipper-loading" role="status">Processing locally…</span>}</div>
  </div> : null;

  return <><PageMeta title="Flip Images Online Free - Image Flipper | Growile" description="Flip JPG, PNG, and WebP images horizontally or vertically in your browser while preserving quality and transparency." canonicalPath="/image/image-flipper" /><ImageNavBar /><Hero kicker="Image Editing" title="Flip Images Online for Free" subtitle="Mirror JPG, PNG, and WebP images horizontally, vertically, or in both directions. Everything runs privately in your browser." ctaText="Upload Image" ctaHref="#image-flipper-upload" /><Divider /><main className="image-flipper-page"><section className="image-flipper-upload-section" id="image-flipper-upload"><FileUploadBox className="image-flipper-upload-box" icon={<ImageIcon />} title="Flip Image" description="Choose a JPG, JPEG, PNG, or WebP image. Your file is processed locally and never uploaded." buttonLabel="Select image" actionLabel={busy ? "Processing…" : "Download image"} actionDisabled={busy || !file || !original || !previewBlob} accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onAction={handleDownload} onSelectionChange={handleSelection} dropHint="or drop one image file here" selectedContent={selectedContent} initialFiles={file ? [file] : []} /></section>{error && <p className="image-flipper-error" role="alert">{error}</p>}<HowToUse heading="How to Flip an Image" steps={steps} /><Divider /><H2Section blocks={seoBlocks} /><Divider /><FAQ heading="Image Flipper FAQs" faqs={faqs} /><Divider /></main><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "WebPage", name: "Image Flipper" }) }} /><ImageToolsFooter /><Footer /></>;
}
