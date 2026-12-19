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
import { convertPngToJpg, downloadConvertedImage } from "../Utilities/PngToJpgProcessing";
import "./ImageCompressor.css";

const steps = [
  { number: "1", title: "Upload a PNG image", description: "Select a PNG image from your device." },
  { number: "2", title: "Convert to JPG", description: "We convert the image locally in your browser. Transparent pixels become white." },
  { number: "3", title: "Download your JPG", description: "Download the converted JPG image when it is ready." },
];

const seoBlocks = [
  { heading: "Convert PNG to JPG Online for Free", description: "Convert PNG images to JPG files directly in your browser. Transparent areas are filled with a clean white background because JPG does not support transparency." },
  { heading: "Private PNG to JPG Conversion", description: "Your PNG is converted locally on your device and is not uploaded to a server." },
];

const faqs = [
  { question: "What happens to transparent pixels?", answer: "Transparent areas in the PNG are filled with white before the image is exported as JPG." },
  { question: "Are my images uploaded?", answer: "No. PNG to JPG conversion happens locally in your browser." },
  { question: "Does JPG support transparency?", answer: "No. JPG does not support an alpha channel, so transparent pixels need a background color." },
];

const contentSchema = { "@context": "https://schema.org", "@type": "WebPage", name: "PNG to JPG", hasPart: seoBlocks.map((block) => ({ "@type": "WebPageElement", name: block.heading, text: block.description })) };

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function ImageIcon() {
  return <svg viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden="true"><rect x="3" y="4" width="26" height="24" rx="4" stroke="currentColor" strokeWidth="2" /><circle cx="11" cy="12" r="2.5" fill="currentColor" /><path d="m5 24 7-7 5 5 3-3 7 7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>;
}

export default function PngToJpg() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [isConverting, setIsConverting] = useState(false);
  const [conversionError, setConversionError] = useState("");
  const [convertedSize, setConvertedSize] = useState<number | null>(null);
  const [pendingImage, setPendingImage] = useState<{ blob: Blob; fileName: string } | null>(null);
  const [isDownloadPopupOpen, setIsDownloadPopupOpen] = useState(false);
  const conversionRun = useRef(0);
  const conversionAbort = useRef<AbortController | null>(null);

  useEffect(() => () => {
    conversionAbort.current?.abort();
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);

  const handleSelectionChange = (files: File[]) => {
    conversionRun.current += 1;
    conversionAbort.current?.abort();
    const file = files[0] ?? null;
    setSelectedFile(file);
    setPreview(file ? { file, url: URL.createObjectURL(file) } : null);
    setConversionError("");
    setConvertedSize(null);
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
      const result = await convertPngToJpg(file, 0.92, controller.signal);
      if (runId !== conversionRun.current) return;
      setPendingImage(result);
      setConvertedSize(result.blob.size);
      setIsDownloadPopupOpen(true);
    } catch (error) {
      if (runId === conversionRun.current && !(error instanceof DOMException && error.name === "AbortError")) setConversionError(error instanceof Error ? error.message : "PNG to JPG conversion failed.");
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
    <PageMeta title="PNG to JPG Converter Online Free | Growile" description="Convert PNG images to JPG online for free. Transparent pixels are filled white and conversion happens privately in your browser." canonicalPath="/image/png-to-jpg" />
    <ImageNavBar />
    <Hero kicker="Image Conversion" title="Convert PNG to JPG Online for Free" subtitle="Convert PNG images to JPG in your browser. Transparent areas are filled with a white background." ctaText="Upload PNG" ctaHref="#png-to-jpg-upload" />
    <Divider />
    <main className="image-compressor-page">
      <section className="image-compressor-upload-section" id="png-to-jpg-upload">
        <div className="image-compressor-upload-layout png-to-jpg-upload-layout">
          <FileUploadBox className="image-compressor-upload-box" icon={<ImageIcon />} title="PNG to JPG" description="Choose a PNG image to convert to JPG. Transparent pixels will become white." buttonLabel="Select image" actionLabel={isConverting ? "Converting..." : "Convert to JPG"} actionDisabled={isConverting || !selectedFile} accept=".png,image/png" onAction={handleAction} onSelectionChange={handleSelectionChange} dropHint="or drop one PNG image here" selectedContent={selectedFile ? <div className="image-compressor-options">
            {preview?.file === selectedFile && <img className="image-compressor-preview" src={preview.url} alt="Selected PNG preview" />}
            <p className="image-compressor-file-size">Original size: <strong>{formatFileSize(selectedFile.size)}</strong></p>
            <p className="image-compressor-note">Transparent background: <strong>White fill</strong></p>
            {convertedSize !== null && <p className="image-compressor-file-size" role="status">Converted JPG size: <strong>{formatFileSize(convertedSize)}</strong></p>}
          </div> : null} />
        </div>
        {conversionError && <p className="image-compressor-error" role="alert">{conversionError}</p>}
      </section>
      <HowToUse heading="How to Convert PNG to JPG" steps={steps} />
      <Divider /><H2Section blocks={seoBlocks} /><Divider /><FAQ heading="PNG to JPG FAQs" faqs={faqs} /><Divider />
    </main>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contentSchema) }} />
    <ImageToolsFooter /><Footer />
    <DownloadPopup isOpen={isDownloadPopupOpen} onClose={() => { setIsDownloadPopupOpen(false); setPendingImage(null); }} onTriggerDownload={triggerDownload} itemName="JPG image" />
  </>;
}
