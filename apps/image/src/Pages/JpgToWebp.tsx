import { useCallback, useEffect, useRef, useState } from "react";
import Divider from "../../../../packages/ui/src/Divider";
import DownloadPopup from "../../../../packages/ui/src/DownloadPopup";
import FAQ from "../../../../packages/ui/src/FAQ";
import FileUploadBox from "../../../../packages/ui/src/toolsUi/fileUploadBox";
import Footer from "../../../../packages/ui/src/Footer";
import H2Section from "../../../../packages/ui/src/H2Section";
import Hero from "../../../../packages/ui/src/Hero";
import HowToUse from "../../../../packages/ui/src/HowToUse";
import PageMeta from "../../../../packages/ui/src/PageMeta";
import ImageNavBar from "./NavBar";
import ImageToolsFooter from "./ImageToolsFooter";
import { convertJpgToWebp, downloadConvertedImage } from "../Utilities/JpgToWebpProcessing";
import "./ImageCompressor.css";

const steps = [
  { number: "1", title: "Upload a JPG image", description: "Select a JPG or JPEG image from your device." },
  { number: "2", title: "Choose quality and convert", description: "Set quality from 60% to 100%. The default 75% setting gives a smaller file while preserving the original dimensions." },
  { number: "3", title: "Compare and download", description: "Review the before/after previews, actual file sizes, and download your WebP." },
];

const seoBlocks = [
  { heading: "Convert JPG to WebP Online for Free", description: "Convert JPG and JPEG images to WebP in your browser with adjustable quality and original dimensions preserved." },
  { heading: "Private Local JPG to WebP Conversion", description: "Your image is processed locally in your browser and is never uploaded to a server for conversion." },
];

const faqs = [
  { question: "Can I choose the WebP quality?", answer: "Yes. Choose any quality from 60% to 100%. The default is 75%, and the output size shown is the actual result." },
  { question: "Will dimensions change?", answer: "No. The converted WebP keeps the original image width and height." },
  { question: "What if WebP is larger than the JPG?", answer: "The conversion is not blocked. The actual size comparison will clearly show when the WebP is larger." },
  { question: "Are my images uploaded?", answer: "No. Conversion happens locally in your browser." },
];

const contentSchema = { "@context": "https://schema.org", "@type": "WebPage", name: "JPG to WebP", hasPart: seoBlocks.map((block) => ({ "@type": "WebPageElement", name: block.heading, text: block.description })) };

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatSavings(originalSize: number, convertedSize: number) {
  const percent = Math.round(((originalSize - convertedSize) / originalSize) * 100);
  return percent >= 0 ? `Saved ${percent}%` : `${Math.abs(percent)}% larger`;
}

function ImageIcon() {
  return <svg viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden="true"><rect x="3" y="4" width="26" height="24" rx="4" stroke="currentColor" strokeWidth="2" /><circle cx="11" cy="12" r="2.5" fill="currentColor" /><path d="m5 24 7-7 5 5 3-3 7 7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>;
}

export default function JpgToWebp() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [convertedPreviewUrl, setConvertedPreviewUrl] = useState("");
  const [quality, setQuality] = useState(75);
  const [isConverting, setIsConverting] = useState(false);
  const [conversionError, setConversionError] = useState("");
  const [pendingImage, setPendingImage] = useState<{ blob: Blob; fileName: string } | null>(null);
  const [convertedSize, setConvertedSize] = useState<number | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [isDownloadPopupOpen, setIsDownloadPopupOpen] = useState(false);
  const conversionRun = useRef(0);
  const conversionAbort = useRef<AbortController | null>(null);

  useEffect(() => () => {
    conversionAbort.current?.abort();
    if (preview) URL.revokeObjectURL(preview.url);
    if (convertedPreviewUrl) URL.revokeObjectURL(convertedPreviewUrl);
  }, [preview, convertedPreviewUrl]);

  const handleSelectionChange = (files: File[]) => {
    conversionRun.current += 1;
    conversionAbort.current?.abort();
    if (convertedPreviewUrl) URL.revokeObjectURL(convertedPreviewUrl);
    const file = files[0] ?? null;
    setSelectedFile(file);
    setPreview(file ? { file, url: URL.createObjectURL(file) } : null);
    setConvertedPreviewUrl("");
    setConversionError("");
    setConvertedSize(null);
    setDimensions(null);
    setPendingImage(null);
    setIsDownloadPopupOpen(false);
  };

  const handleAction = async (file: File) => {
    const runId = ++conversionRun.current;
    const controller = new AbortController();
    conversionAbort.current?.abort();
    conversionAbort.current = controller;
    setIsConverting(true);
    setConversionError("");
    try {
      const result = await convertJpgToWebp(file, quality / 100, controller.signal);
      if (runId !== conversionRun.current) return;
      setPendingImage(result);
      setConvertedSize(result.blob.size);
      setDimensions({ width: result.width, height: result.height });
      setConvertedPreviewUrl(URL.createObjectURL(result.blob));
      setIsDownloadPopupOpen(true);
    } catch (error) {
      if (runId === conversionRun.current && !(error instanceof DOMException && error.name === "AbortError")) setConversionError(error instanceof Error ? error.message : "JPG to WebP conversion failed.");
    } finally {
      if (runId === conversionRun.current) {
        conversionAbort.current = null;
        setIsConverting(false);
      }
    }
  };

  const triggerDownload = useCallback(() => {
    if (pendingImage) downloadConvertedImage(pendingImage.blob, pendingImage.fileName);
  }, [pendingImage]);

  return <>
    <PageMeta title="JPG to WebP Converter Online Free | Growile" description="Convert JPG and JPEG images to WebP online with adjustable quality, real file-size comparison, and private browser-side processing." canonicalPath="/image/jpg-to-webp" />
    <ImageNavBar />
    <Hero kicker="Image Conversion" title="Convert JPG to WebP Online for Free" subtitle="Choose quality, compare the real output size, and convert your JPG locally in the browser." ctaText="Upload JPG" ctaHref="#jpg-to-webp-upload" />
    <Divider />
    <main className="image-compressor-page">
      <section className="image-compressor-upload-section" id="jpg-to-webp-upload">
        <div className="image-compressor-upload-layout jpg-to-webp-upload-layout">
          <FileUploadBox className="image-compressor-upload-box" icon={<ImageIcon />} title="JPG to WebP" description="Choose a JPG or JPEG image. Your image stays on your device during conversion." buttonLabel="Select image" actionLabel={isConverting ? "Converting..." : `Convert to WebP (${quality}%)`} actionDisabled={isConverting || !selectedFile} accept=".jpg,.jpeg,image/jpeg" onAction={handleAction} onSelectionChange={handleSelectionChange} dropHint="or drop one JPG image here" selectedContent={selectedFile ? <div className="image-compressor-options">
            {preview?.file === selectedFile && <div className="jpg-to-webp-comparison"><div><span>Before</span><img className="image-compressor-preview" src={preview.url} alt="Original JPG preview" /></div>{convertedPreviewUrl && <div><span>After</span><img className="image-compressor-preview" src={convertedPreviewUrl} alt="Converted WebP preview" /></div>}</div>}
            <label className="jpg-to-webp-quality" htmlFor="jpg-to-webp-quality">Quality: <strong>{quality}%</strong><input id="jpg-to-webp-quality" type="range" min="60" max="100" step="1" value={quality} onChange={(event) => { if (convertedPreviewUrl) URL.revokeObjectURL(convertedPreviewUrl); setQuality(Number(event.target.value)); setPendingImage(null); setConvertedSize(null); setConvertedPreviewUrl(""); }} disabled={isConverting} /></label>
            <p className="image-compressor-file-size">Original: <strong>{formatFileSize(selectedFile.size)}</strong></p>
            {convertedSize !== null && <><p className="image-compressor-file-size">Converted WebP: <strong>{formatFileSize(convertedSize)}</strong></p><p className="image-compressor-note" role="status"><strong>{formatSavings(selectedFile.size, convertedSize)}</strong>{dimensions && ` · ${dimensions.width} × ${dimensions.height}px`}</p></>}
          </div> : null} />
        </div>
        {conversionError && <p className="image-compressor-error" role="alert">{conversionError}</p>}
      </section>
      <HowToUse heading="How to Convert JPG to WebP" steps={steps} />
      <Divider /><H2Section blocks={seoBlocks} /><Divider /><FAQ heading="JPG to WebP FAQs" faqs={faqs} /><Divider />
    </main>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contentSchema) }} />
    <ImageToolsFooter /><Footer />
    <DownloadPopup isOpen={isDownloadPopupOpen} onClose={() => { setIsDownloadPopupOpen(false); setPendingImage(null); }} onTriggerDownload={triggerDownload} itemName="WebP image" />
  </>;
}
