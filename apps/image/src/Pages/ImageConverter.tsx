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
import { convertImage, downloadConvertedImage, type ImageOutputFormat } from "../Utilities/ImageConverterProcessing";
import "./ImageCompressor.css";

const steps = [
  { number: "1", title: "Upload an image", description: "Select a JPG, PNG, WebP, GIF, BMP, or AVIF image." },
  { number: "2", title: "Choose an output format", description: "WebP is selected by default. PNG stays lossless, while WebP and JPG offer quality control." },
  { number: "3", title: "Compare and download", description: "Review the real file sizes and download the converted image." },
];

const seoBlocks = [
  { heading: "Convert Images Online for Free", description: "Convert images to WebP, JPG, or PNG directly in your browser while preserving the original dimensions." },
  { heading: "Private Browser-Side Image Conversion", description: "Your image is processed locally on your device and is never uploaded to a Growile server." },
];

const faqs = [
  { question: "Why is WebP the default output?", answer: "WebP is often a useful choice for reducing website image size, but the converter lets you freely choose JPG or PNG when they better suit your image." },
  { question: "Does quality mean the same percentage of size reduction?", answer: "No. Quality controls encoder quality; it does not mean the file size will be reduced by the same percentage." },
  { question: "What happens to transparency?", answer: "PNG and WebP can preserve transparency. JPG cannot, so transparent pixels are filled with the selected background color." },
  { question: "Are my images uploaded?", answer: "No. Conversion happens locally in your browser." },
];

const contentSchema = { "@context": "https://schema.org", "@type": "WebPage", name: "Image Converter", hasPart: seoBlocks.map((block) => ({ "@type": "WebPageElement", name: block.heading, text: block.description })) };

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatSavings(originalSize: number, convertedSize: number) {
  const percent = Math.round(((originalSize - convertedSize) / originalSize) * 100);
  return percent >= 0 ? `Saved ${percent}%` : `${Math.abs(percent)}% larger`;
}

function getSourceFormat(file: File): ImageOutputFormat | null {
  const type = file.type.toLowerCase();
  if (["image/jpeg", "image/jpg", "image/pjpeg"].includes(type) || /\.jpe?g$/i.test(file.name)) return "jpg";
  if (type === "image/png" || /\.png$/i.test(file.name)) return "png";
  if (type === "image/webp" || /\.webp$/i.test(file.name)) return "webp";
  return null;
}

function getAvailableFormats(file: File | null): ImageOutputFormat[] {
  const formats: ImageOutputFormat[] = ["webp", "jpg", "png"];
  const sourceFormat = file ? getSourceFormat(file) : null;
  return sourceFormat ? formats.filter((format) => format !== sourceFormat) : formats;
}

function ImageIcon() {
  return <svg viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden="true"><rect x="3" y="4" width="26" height="24" rx="4" stroke="currentColor" strokeWidth="2" /><circle cx="11" cy="12" r="2.5" fill="currentColor" /><path d="m5 24 7-7 5 5 3-3 7 7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>;
}

export default function ImageConverter() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [convertedPreviewUrl, setConvertedPreviewUrl] = useState("");
  const [outputFormat, setOutputFormat] = useState<ImageOutputFormat>("webp");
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

  const clearResult = () => {
    if (convertedPreviewUrl) URL.revokeObjectURL(convertedPreviewUrl);
    setConvertedPreviewUrl("");
    setPendingImage(null);
    setConvertedSize(null);
    setDimensions(null);
    setIsDownloadPopupOpen(false);
  };

  const handleSelectionChange = (files: File[]) => {
    conversionRun.current += 1;
    conversionAbort.current?.abort();
    clearResult();
    const file = files[0] ?? null;
    const availableFormats = getAvailableFormats(file);
    setOutputFormat(availableFormats[0] ?? "webp");
    setSelectedFile(file);
    setPreview(file ? { file, url: URL.createObjectURL(file) } : null);
    setConversionError("");
  };

  const handleAction = async (file: File) => {
    const runId = ++conversionRun.current;
    const controller = new AbortController();
    conversionAbort.current?.abort();
    conversionAbort.current = controller;
    setIsConverting(true);
    setConversionError("");
    try {
      const result = await convertImage(file, outputFormat, quality / 100, backgroundColor, controller.signal);
      if (runId !== conversionRun.current) return;
      setPendingImage(result);
      setConvertedSize(result.blob.size);
      setDimensions({ width: result.width, height: result.height });
      setConvertedPreviewUrl(URL.createObjectURL(result.blob));
      setIsDownloadPopupOpen(true);
    } catch (error) {
      if (runId === conversionRun.current && !(error instanceof DOMException && error.name === "AbortError")) setConversionError(error instanceof Error ? error.message : "Image conversion failed.");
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

  const outputLabel = outputFormat === "webp" ? "WebP" : outputFormat === "jpg" ? "JPG" : "PNG";
  const availableFormats = getAvailableFormats(selectedFile);

  return <>
    <PageMeta title="Image Converter Online Free | Growile" description="Convert images to WebP, JPG, or PNG online with quality control, transparency handling, real file-size comparison, and private browser-side processing." canonicalPath="/image/image-converter" />
    <ImageNavBar />
    <Hero kicker="Image Conversion" title="Convert Images Online for Free" subtitle="Convert your image to WebP, JPG, or PNG in the browser with real size comparison and no server upload." ctaText="Upload image" ctaHref="#image-converter-upload" />
    <Divider />
    <main className="image-compressor-page">
      <section className="image-compressor-upload-section" id="image-converter-upload">
        <div className="image-compressor-upload-layout image-converter-upload-layout">
          <FileUploadBox className="image-compressor-upload-box" icon={<ImageIcon />} title="Image Converter" description="Choose an image and select the format you want to download." buttonLabel="Select image" actionLabel={isConverting ? "Converting..." : `Convert to ${outputLabel}`} actionDisabled={isConverting || !selectedFile} accept="image/*" onAction={handleAction} onSelectionChange={handleSelectionChange} dropHint="or drop one image here" selectedContent={selectedFile ? <div className="image-compressor-options">
            {preview?.file === selectedFile && <div className="jpg-to-webp-comparison"><div><span>Before</span><img className="image-compressor-preview" src={preview.url} alt="Original image preview" /></div>{convertedPreviewUrl && <div><span>After</span><img className="image-compressor-preview" src={convertedPreviewUrl} alt={`Converted ${outputLabel} preview`} /></div>}</div>}
            <div className="image-converter-format-options"><label htmlFor="image-converter-format">Output format<select id="image-converter-format" value={outputFormat} onChange={(event) => { setOutputFormat(event.target.value as ImageOutputFormat); clearResult(); }} disabled={isConverting}>{availableFormats.map((format) => <option key={format} value={format}>{format === "webp" ? "WebP" : format === "jpg" ? "JPG" : "PNG"}</option>)}</select></label>{outputFormat !== "png" && <label className="jpg-to-webp-quality" htmlFor="image-converter-quality">Quality: <strong>{quality}%</strong><input id="image-converter-quality" type="range" min="50" max="100" step="1" value={quality} onChange={(event) => { setQuality(Number(event.target.value)); clearResult(); }} disabled={isConverting} /></label>}{outputFormat === "jpg" && <label className="webp-to-jpg-background" htmlFor="image-converter-background">Transparent background <input id="image-converter-background" type="color" value={backgroundColor} onChange={(event) => { setBackgroundColor(event.target.value); clearResult(); }} disabled={isConverting} /><strong>{backgroundColor.toUpperCase()}</strong></label>}</div>
            <p className="image-compressor-file-size">Original: <strong>{formatFileSize(selectedFile.size)}</strong></p>
            {convertedSize !== null && <><p className="image-compressor-file-size">Converted {outputLabel}: <strong>{formatFileSize(convertedSize)}</strong></p><p className="image-compressor-note" role="status"><strong>{formatSavings(selectedFile.size, convertedSize)}</strong>{dimensions && ` · ${dimensions.width} × ${dimensions.height}px`}</p></>}
          </div> : null} />
        </div>
        {conversionError && <p className="image-compressor-error" role="alert">{conversionError}</p>}
      </section>
      <HowToUse heading="How to Use the Image Converter" steps={steps} />
      <Divider /><H2Section blocks={seoBlocks} /><Divider /><FAQ heading="Image Converter FAQs" faqs={faqs} /><Divider />
    </main>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contentSchema) }} />
    <ImageToolsFooter /><Footer />
    <DownloadPopup isOpen={isDownloadPopupOpen} onClose={() => { setIsDownloadPopupOpen(false); setPendingImage(null); }} onTriggerDownload={triggerDownload} itemName={`${outputLabel} image`} />
  </>;
}
