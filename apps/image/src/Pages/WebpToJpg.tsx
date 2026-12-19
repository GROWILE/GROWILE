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
import { convertWebpToJpg, downloadConvertedImage } from "../Utilities/WebpToJpgProcessing";
import "./ImageCompressor.css";

const steps = [
  { number: "1", title: "Upload a WebP image", description: "Select a WebP image from your device." },
  { number: "2", title: "Choose quality and background", description: "Set JPG quality from 50% to 100% and choose a background color for transparent areas." },
  { number: "3", title: "Compare and download", description: "Review the actual file sizes and download the JPG image." },
];

const seoBlocks = [
  { heading: "Convert WebP to JPG Online for Free", description: "Convert WebP images to JPG in your browser with adjustable quality, preserved dimensions, and a selectable background for transparent areas." },
  { heading: "Private Local WebP to JPG Conversion", description: "Your WebP is processed locally in your browser and is never uploaded to a server for conversion." },
];

const faqs = [
  { question: "What happens to transparent areas?", answer: "JPG does not support transparency, so transparent WebP pixels are filled with white by default. You can choose another background color before converting." },
  { question: "Can I choose the JPG quality?", answer: "Yes. Choose any quality from 50% to 100%. The default is 85%, and the output size shown is the actual result." },
  { question: "Will the JPG always be smaller?", answer: "No. Depending on the source image, the JPG can be larger. The actual size change is shown clearly after conversion." },
  { question: "Are my images uploaded?", answer: "No. Conversion happens locally in your browser." },
];

const contentSchema = { "@context": "https://schema.org", "@type": "WebPage", name: "WebP to JPG", hasPart: seoBlocks.map((block) => ({ "@type": "WebPageElement", name: block.heading, text: block.description })) };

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

export default function WebpToJpg() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [convertedPreviewUrl, setConvertedPreviewUrl] = useState("");
  const [quality, setQuality] = useState(85);
  const [backgroundColor, setBackgroundColor] = useState("#ffffff");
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
      const result = await convertWebpToJpg(file, quality / 100, backgroundColor, controller.signal);
      if (runId !== conversionRun.current) return;
      setPendingImage(result);
      setConvertedSize(result.blob.size);
      setDimensions({ width: result.width, height: result.height });
      setConvertedPreviewUrl(URL.createObjectURL(result.blob));
      setIsDownloadPopupOpen(true);
    } catch (error) {
      if (runId === conversionRun.current && !(error instanceof DOMException && error.name === "AbortError")) setConversionError(error instanceof Error ? error.message : "WebP to JPG conversion failed.");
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
    <PageMeta title="WebP to JPG Converter Online Free | Growile" description="Convert WebP images to JPG online with adjustable quality, white background for transparency, real file-size comparison, and private browser-side processing." canonicalPath="/image/webp-to-jpg" />
    <ImageNavBar />
    <Hero kicker="Image Conversion" title="Convert WebP to JPG Online for Free" subtitle="Choose quality and a background color, compare the real output size, and convert your WebP locally in the browser." ctaText="Upload WebP" ctaHref="#webp-to-jpg-upload" />
    <Divider />
    <main className="image-compressor-page">
      <section className="image-compressor-upload-section" id="webp-to-jpg-upload">
        <div className="image-compressor-upload-layout webp-to-jpg-upload-layout">
          <FileUploadBox className="image-compressor-upload-box" icon={<ImageIcon />} title="WebP to JPG" description="Choose a WebP image. Transparent areas become white by default, or choose another background color." buttonLabel="Select image" actionLabel={isConverting ? "Converting..." : `Convert to JPG (${quality}%)`} actionDisabled={isConverting || !selectedFile} accept=".webp,image/webp" onAction={handleAction} onSelectionChange={handleSelectionChange} dropHint="or drop one WebP image here" selectedContent={selectedFile ? <div className="image-compressor-options">
            {preview?.file === selectedFile && <div className="jpg-to-webp-comparison"><div><span>Before</span><img className="image-compressor-preview" src={preview.url} alt="Original WebP preview" /></div>{convertedPreviewUrl && <div><span>After</span><img className="image-compressor-preview" src={convertedPreviewUrl} alt="Converted JPG preview" /></div>}</div>}
            <label className="jpg-to-webp-quality" htmlFor="webp-to-jpg-quality">Quality: <strong>{quality}%</strong><input id="webp-to-jpg-quality" type="range" min="50" max="100" step="1" value={quality} onChange={(event) => { if (convertedPreviewUrl) URL.revokeObjectURL(convertedPreviewUrl); setQuality(Number(event.target.value)); setPendingImage(null); setConvertedSize(null); setConvertedPreviewUrl(""); }} disabled={isConverting} /></label>
            <label className="webp-to-jpg-background" htmlFor="webp-to-jpg-background">Transparent background <input id="webp-to-jpg-background" type="color" value={backgroundColor} onChange={(event) => { setBackgroundColor(event.target.value); setPendingImage(null); setConvertedSize(null); }} disabled={isConverting} /><strong>{backgroundColor.toUpperCase()}</strong></label>
            <p className="image-compressor-file-size">Original: <strong>{formatFileSize(selectedFile.size)}</strong></p>
            {convertedSize !== null && <><p className="image-compressor-file-size">Converted JPG: <strong>{formatFileSize(convertedSize)}</strong></p><p className="image-compressor-note" role="status"><strong>{formatSavings(selectedFile.size, convertedSize)}</strong>{dimensions && ` · ${dimensions.width} × ${dimensions.height}px`}</p></>}
          </div> : null} />
        </div>
        {conversionError && <p className="image-compressor-error" role="alert">{conversionError}</p>}
      </section>
      <HowToUse heading="How to Convert WebP to JPG" steps={steps} />
      <Divider /><H2Section blocks={seoBlocks} /><Divider /><FAQ heading="WebP to JPG FAQs" faqs={faqs} /><Divider />
    </main>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contentSchema) }} />
    <ImageToolsFooter /><Footer />
    <DownloadPopup isOpen={isDownloadPopupOpen} onClose={() => { setIsDownloadPopupOpen(false); setPendingImage(null); }} onTriggerDownload={triggerDownload} itemName="JPG image" />
  </>;
}
