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
import { downloadRotatedImage, getRotateOutputExtension, getRotateOutputFormat, isSupportedRotateImage, normalizeRotation, readRotateImageDimensions, rotateImage, type RotateOutputFormat } from "../Utilities/ImageRotatorProcessing";
import "./ImageRotator.css";

const steps = [
  { number: "1", title: "Upload an image", description: "Choose a JPG, PNG, or WebP image. It stays on your device." },
  { number: "2", title: "Choose the rotation", description: "Rotate left, right, 180°, or use the angle slider for free rotation." },
  { number: "3", title: "Preview and download", description: "Check the output dimensions and download the rotated image." },
];
const faqs = [
  { question: "Which formats are supported?", answer: "JPG, JPEG, PNG, and WebP images are supported." },
  { question: "Will 90° rotation swap dimensions?", answer: "Yes. A 90° or 270° rotation swaps the output width and height, while 180° preserves them." },
  { question: "Are images uploaded?", answer: "No. Rotation uses the browser Canvas API and your image never leaves your device." },
  { question: "Is transparency preserved?", answer: "PNG and WebP transparency is preserved. Transparent pixels become white only when exporting as JPG." },
];
const seoBlocks = [
  { heading: "Rotate Images Online in Your Browser", description: "Rotate JPG, PNG, and WebP images left, right, 180 degrees, or by a custom angle without cropping the corners." },
  { heading: "Private Local Image Rotation", description: "Image processing happens locally with the browser Canvas API. No image is uploaded to a server." },
];

function ImageIcon() { return <svg viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden="true"><rect x="3" y="4" width="26" height="24" rx="4" stroke="currentColor" strokeWidth="2" /><circle cx="11" cy="12" r="2.5" fill="currentColor" /><path d="m5 24 7-7 5 5 3-3 7 7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>; }
function RotateIcon({ direction = "right" }: { direction?: "left" | "right" }) { return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true"><path d={direction === "left" ? "M9 5H4v5M4 10a8 8 0 1 0 2-5" : "M15 5h5v5m0 0a8 8 0 1 1-2-5"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>; }
function ResetIcon() { return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true"><path d="M4 5v5h5M5 10a8 8 0 1 1 2 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>; }

export default function ImageRotator() {
  const [file, setFile] = useState<File | null>(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState("");
  const [original, setOriginal] = useState<{ width: number; height: number } | null>(null);
  const [angle, setAngle] = useState(0);
  const [format, setFormat] = useState<RotateOutputFormat>("original");
  const [quality, setQuality] = useState(85);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewDimensions, setPreviewDimensions] = useState({ width: 0, height: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const previewUrlRef = useRef("");
  const requestRef = useRef(0);

  const outputFormat = file ? getRotateOutputFormat(file, format) : "png";
  useEffect(() => () => { if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl); }, [sourcePreviewUrl]);
  useEffect(() => () => { if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current); }, []);

  useEffect(() => {
    if (!file || !original) return;
    const requestId = ++requestRef.current;
    setBusy(true); setError("");
    rotateImage(file, angle, format, quality).then((rotated) => {
      if (requestId !== requestRef.current) return;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const nextUrl = URL.createObjectURL(rotated.blob);
      previewUrlRef.current = nextUrl;
      setPreviewBlob(rotated.blob); setPreviewUrl(nextUrl); setPreviewDimensions({ width: rotated.width, height: rotated.height });
    }).catch((reason) => { if (requestId === requestRef.current) setError(reason instanceof Error ? reason.message : "Image rotation failed."); }).finally(() => { if (requestId === requestRef.current) setBusy(false); });
  }, [file, original, angle, format, quality]);

  const updateAngle = (nextAngle: number) => { setAngle(normalizeRotation(nextAngle > 180 ? nextAngle - 360 : nextAngle)); };
  const handleSelection = async (files: File[]) => {
    const nextFile = files[0] ?? null;
    if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
    if (previewUrlRef.current) { URL.revokeObjectURL(previewUrlRef.current); previewUrlRef.current = ""; }
    setFile(nextFile); setSourcePreviewUrl(nextFile ? URL.createObjectURL(nextFile) : ""); setOriginal(null); setPreviewUrl(""); setPreviewBlob(null); setError(""); setAngle(0); setFormat("original"); setQuality(85);
    if (!nextFile) return;
    if (!isSupportedRotateImage(nextFile)) { setError("Unsupported format. Please choose a JPG, JPEG, PNG, or WebP image."); return; }
    try { setOriginal(await readRotateImageDimensions(nextFile)); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not read this image."); }
  };
  const reset = () => { setAngle(0); setFormat("original"); setQuality(85); setError(""); };
  const handleDownload = (selectedFile: File) => { if (previewBlob) downloadRotatedImage(previewBlob, selectedFile.name, selectedFile, format); else setError("The rotated preview is not ready yet. Please wait a moment."); };

  const selectedContent = (openFilePicker: () => void) => file && original && previewUrl ? <div className="image-rotator-editor">
    <div className="image-rotator-preview-grid"><div className="image-rotator-preview-card"><span>Original</span><img src={sourcePreviewUrl} alt="Original image" /></div><div className="image-rotator-preview-card"><span>Rotated preview</span><img src={previewUrl} alt={`${angle} degree rotated preview`} /></div></div>
    <div className="image-rotator-controls"><button type="button" className="image-rotator-control" onClick={() => updateAngle(angle - 90)} disabled={busy}><RotateIcon direction="left" />Rotate left</button><button type="button" className="image-rotator-control" onClick={() => updateAngle(angle + 90)} disabled={busy}><RotateIcon />Rotate right</button><button type="button" className="image-rotator-control" onClick={() => updateAngle(angle + 180)} disabled={busy}><RotateIcon />180°</button></div>
    <div className="image-rotator-angle-row"><label>Free rotation (1° steps)<input type="range" min="-180" max="180" step="1" value={angle > 180 ? angle - 360 : angle} onChange={(event) => updateAngle(Number(event.target.value))} disabled={busy} /></label><span className="image-rotator-angle-value">{angle}°</span></div>
    <div className="image-rotator-format-row"><label>Output format<select value={format} onChange={(event) => setFormat(event.target.value as RotateOutputFormat)} disabled={busy}><option value="original">Original ({getRotateOutputExtension(file, "original").toUpperCase()})</option><option value="jpeg">JPG</option><option value="png">PNG</option><option value="webp">WebP</option></select></label>{outputFormat !== "png" && <label>Quality: <strong>{quality}%</strong><input type="range" min="50" max="100" step="1" value={quality} onChange={(event) => setQuality(Number(event.target.value))} disabled={busy} /></label>}</div>
    <div className="image-rotator-stats"><span>Rotation: <strong>{angle}°</strong></span><span>Output dimensions: <strong>{previewDimensions.width} × {previewDimensions.height}px</strong></span></div>
    <div className="image-rotator-actions"><button type="button" className="image-rotator-reset" onClick={reset} disabled={busy}><ResetIcon />Reset</button><button type="button" className="image-rotator-choose" onClick={openFilePicker} disabled={busy}>＋ Choose another image</button>{busy && <span className="image-rotator-loading" role="status">Processing locally…</span>}</div>
    <div className="image-rotator-result" role="status"><p><strong>{previewDimensions.width} × {previewDimensions.height}px</strong> · {outputFormat.toUpperCase()} · {previewBlob ? `${Math.round(previewBlob.size / 1024)} KB` : "Preparing…"}</p></div>
  </div> : null;

  return <><PageMeta title="Rotate Images Online Free - Image Rotator | Growile" description="Rotate JPG, PNG, and WebP images privately in your browser with accurate dimensions and free-angle rotation." canonicalPath="/image/image-rotator" /><ImageNavBar /><Hero kicker="Image Editing" title="Rotate Images Online for Free" subtitle="Rotate JPG, PNG, and WebP images left, right, 180°, or by a custom angle. Everything runs privately in your browser." ctaText="Upload Image" ctaHref="#image-rotator-upload" /><Divider /><main className="image-rotator-page"><section className="image-rotator-upload-section" id="image-rotator-upload"><FileUploadBox className="image-rotator-upload-box" icon={<ImageIcon />} title="Rotate Image" description="Choose a JPG, JPEG, PNG, or WebP image. Your file is processed locally and never uploaded." buttonLabel="Select image" actionLabel={busy ? "Processing…" : "Download image"} actionDisabled={busy || !file || !original || !previewBlob} accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onAction={handleDownload} onSelectionChange={handleSelection} dropHint="or drop one image file here" selectedContent={selectedContent} initialFiles={file ? [file] : []} /></section>{error && <p className="image-rotator-error" role="alert">{error}</p>}<HowToUse heading="How to Rotate an Image" steps={steps} /><Divider /><H2Section blocks={seoBlocks} /><Divider /><FAQ heading="Image Rotator FAQs" faqs={faqs} /><Divider /></main><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "WebPage", name: "Image Rotator" }) }} /><ImageToolsFooter /><Footer /></>;
}
