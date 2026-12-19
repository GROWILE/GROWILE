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
import { convertWebpToPng, downloadConvertedImage } from "../Utilities/WebpToPngProcessing";
import "./ImageCompressor.css";

const steps = [
  { number: "1", title: "Upload a WebP image", description: "Select a WebP image from your device." },
  { number: "2", title: "Convert to PNG", description: "We decode the image and save the pixels as a lossless PNG without a quality setting." },
  { number: "3", title: "Compare and download", description: "Review the actual file sizes and download the PNG image." },
];

const seoBlocks = [
  { heading: "Convert WebP to PNG Online for Free", description: "Convert WebP images to PNG in your browser with original dimensions and transparent backgrounds preserved." },
  { heading: "Private Local WebP to PNG Conversion", description: "Your WebP is processed locally in your browser and is never uploaded to a server for conversion." },
];

const faqs = [
  { question: "Will transparent backgrounds stay transparent?", answer: "Yes. PNG supports transparency, so transparent WebP pixels remain transparent in the converted PNG." },
  { question: "Is there a quality slider?", answer: "No. PNG uses lossless encoding, so a quality slider is not needed. WebP details already lost before conversion cannot be restored." },
  { question: "Will the PNG be larger?", answer: "It can be. PNG files are often larger than WebP files. The actual size change is shown after conversion." },
  { question: "Will dimensions change?", answer: "No. The converted PNG keeps the original image width and height." },
  { question: "Are my images uploaded?", answer: "No. Conversion happens locally in your browser." },
];

const contentSchema = { "@context": "https://schema.org", "@type": "WebPage", name: "WebP to PNG", hasPart: seoBlocks.map((block) => ({ "@type": "WebPageElement", name: block.heading, text: block.description })) };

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

export default function WebpToPng() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [convertedPreviewUrl, setConvertedPreviewUrl] = useState("");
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
      const result = await convertWebpToPng(file, controller.signal);
      if (runId !== conversionRun.current) return;
      setPendingImage(result);
      setConvertedSize(result.blob.size);
      setDimensions({ width: result.width, height: result.height });
      setConvertedPreviewUrl(URL.createObjectURL(result.blob));
      setIsDownloadPopupOpen(true);
    } catch (error) {
      if (runId === conversionRun.current && !(error instanceof DOMException && error.name === "AbortError")) setConversionError(error instanceof Error ? error.message : "WebP to PNG conversion failed.");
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
    <PageMeta title="WebP to PNG Converter Online Free | Growile" description="Convert WebP images to PNG online with lossless encoding, transparency preservation, real file-size comparison, and private browser-side processing." canonicalPath="/image/webp-to-png" />
    <ImageNavBar />
    <Hero kicker="Image Conversion" title="Convert WebP to PNG Online for Free" subtitle="Preserve transparency and original dimensions while converting your WebP to a lossless PNG in the browser." ctaText="Upload WebP" ctaHref="#webp-to-png-upload" />
    <Divider />
    <main className="image-compressor-page">
      <section className="image-compressor-upload-section" id="webp-to-png-upload">
        <div className="image-compressor-upload-layout webp-to-png-upload-layout">
          <FileUploadBox className="image-compressor-upload-box" icon={<ImageIcon />} title="WebP to PNG" description="Choose a WebP image. Transparency and original dimensions will be preserved." buttonLabel="Select image" actionLabel={isConverting ? "Converting..." : "Convert to PNG"} actionDisabled={isConverting || !selectedFile} accept=".webp,image/webp" onAction={handleAction} onSelectionChange={handleSelectionChange} dropHint="or drop one WebP image here" selectedContent={selectedFile ? <div className="image-compressor-options">
            {preview?.file === selectedFile && <div className="jpg-to-webp-comparison"><div><span>Before</span><img className="image-compressor-preview" src={preview.url} alt="Original WebP preview" /></div>{convertedPreviewUrl && <div><span>After</span><img className="image-compressor-preview" src={convertedPreviewUrl} alt="Converted PNG preview" /></div>}</div>}
            <p className="image-compressor-file-size">Original: <strong>{formatFileSize(selectedFile.size)}</strong></p>
            {convertedSize !== null && <><p className="image-compressor-file-size">Converted PNG: <strong>{formatFileSize(convertedSize)}</strong></p><p className="image-compressor-note" role="status"><strong>{formatSavings(selectedFile.size, convertedSize)}</strong>{dimensions && ` · ${dimensions.width} × ${dimensions.height}px`}</p></>}
          </div> : null} />
        </div>
        {conversionError && <p className="image-compressor-error" role="alert">{conversionError}</p>}
      </section>
      <HowToUse heading="How to Convert WebP to PNG" steps={steps} />
      <Divider /><H2Section blocks={seoBlocks} /><Divider /><FAQ heading="WebP to PNG FAQs" faqs={faqs} /><Divider />
    </main>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contentSchema) }} />
    <ImageToolsFooter /><Footer />
    <DownloadPopup isOpen={isDownloadPopupOpen} onClose={() => { setIsDownloadPopupOpen(false); setPendingImage(null); }} onTriggerDownload={triggerDownload} itemName="PNG image" />
  </>;
}
