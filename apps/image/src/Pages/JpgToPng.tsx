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
import {
  convertJpgToPng,
  downloadConvertedImage,
} from "../Utilities/JpgToPngProcessing";
import "./ImageCompressor.css";
import ImageToolsFooter from "./ImageToolsFooter";

const steps = [
  { number: "1", title: "Upload a JPG image", description: "Select a JPG or JPEG image from your device." },
  { number: "2", title: "Convert to PNG", description: "We convert the image to PNG in your browser." },
  { number: "3", title: "Download your PNG", description: "Review the converted image and download the PNG file." },
];

const seoBlocks = [
  {
    heading: "Convert JPG to PNG Online for Free",
    description:
      "Turn JPG and JPEG images into PNG files directly in your browser. The converted image keeps its original dimensions and is ready to download in PNG format.",
  },
  {
    heading: "Private JPG to PNG Conversion",
    description:
      "Your image is converted locally on your device and is not uploaded to a server. Choose a JPG image, convert it, and download the PNG when it is ready.",
  },
];

const faqs = [
  {
    question: "How do I convert JPG to PNG?",
    answer:
      "Select a JPG or JPEG image and choose Convert to PNG. Once conversion finishes, download the resulting PNG file.",
  },
  {
    question: "Will converting JPG to PNG restore lost image quality?",
    answer:
      "No. JPG uses lossy compression, so converting it to PNG does not restore detail that was lost when the JPG was created.",
  },
  {
    question: "Will the converted PNG have a transparent background?",
    answer:
      "No. JPG images do not support transparency, so the PNG conversion preserves the image appearance with an opaque background.",
  },
  {
    question: "Are my images uploaded?",
    answer:
      "No. Conversion happens locally in your browser and your image is not sent to Growile servers.",
  },
];

const contentSchema = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "JPG to PNG",
  hasPart: seoBlocks.map((block) => ({
    "@type": "WebPageElement",
    name: block.heading,
    text: block.description,
  })),
};

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function ImageIcon() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="26" height="24" rx="4" stroke="currentColor" strokeWidth="2" />
      <circle cx="11" cy="12" r="2.5" fill="currentColor" />
      <path d="m5 24 7-7 5 5 3-3 7 7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export default function JpgToPng() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isConverting, setIsConverting] = useState(false);
  const [conversionError, setConversionError] = useState("");
  const [convertedSize, setConvertedSize] = useState<number | null>(null);
  const [pendingImage, setPendingImage] = useState<{ blob: Blob; fileName: string } | null>(null);
  const [isDownloadPopupOpen, setIsDownloadPopupOpen] = useState(false);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const conversionRun = useRef(0);
  const conversionAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      conversionAbort.current?.abort();
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const handleSelectionChange = (files: File[]) => {
    conversionRun.current += 1;
    conversionAbort.current?.abort();
    conversionAbort.current = null;
    setIsConverting(false);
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
    const abortController = new AbortController();
    conversionAbort.current?.abort();
    conversionAbort.current = abortController;
    setIsConverting(true);
    setConversionError("");
    setConvertedSize(null);

    try {
      const result = await convertJpgToPng(file, abortController.signal);
      if (runId !== conversionRun.current) return;
      setPendingImage(result);
      setConvertedSize(result.blob.size);
      setIsDownloadPopupOpen(true);
    } catch (error) {
      if (runId === conversionRun.current) {
        setConversionError(error instanceof Error ? error.message : "JPG to PNG conversion failed.");
      }
    } finally {
      if (runId === conversionRun.current) {
        conversionAbort.current = null;
        setIsConverting(false);
      }
    }
  };

  const triggerDownload = useCallback(() => {
    if (pendingImage) {
      downloadConvertedImage(pendingImage.blob, pendingImage.fileName);
    }
  }, [pendingImage]);

  const closeDownloadPopup = useCallback(() => {
    setIsDownloadPopupOpen(false);
    setPendingImage(null);
  }, []);

  return (
    <>
      <PageMeta
        title="JPG to PNG Converter Online Free | Growile"
        description="Convert JPG and JPEG images to PNG online for free. Your images are converted privately in your browser and never uploaded."
        canonicalPath="/image/jpg-to-png"
      />
      <ImageNavBar />
      <Hero
        kicker="Image Conversion"
        title="Convert JPG to PNG Online for Free"
        subtitle="Turn JPG and JPEG images into PNG files in your browser. Your image stays on your device throughout conversion."
        ctaText="Upload JPG"
        ctaHref="#jpg-to-png-upload"
      />
      <Divider />
      <main className="image-compressor-page">
        <section className="image-compressor-upload-section" id="jpg-to-png-upload">
          <div className="image-compressor-upload-layout jpg-to-png-upload-layout">
            <FileUploadBox
              className="image-compressor-upload-box"
              icon={<ImageIcon />}
              title="JPG to PNG"
              description="Choose a JPG or JPEG image to convert to PNG. Your image is processed on your device."
              buttonLabel="Select image"
              actionLabel={isConverting ? "Converting..." : "Convert to PNG"}
              actionDisabled={isConverting || !selectedFile}
              accept=".jpg,.jpeg,image/jpeg"
              onAction={handleAction}
              onSelectionChange={handleSelectionChange}
              dropHint="or drop one JPG image here"
              selectedContent={
                selectedFile ? (
                  <div className="image-compressor-options">
                    {preview?.file === selectedFile && (
                      <img className="image-compressor-preview" src={preview.url} alt="Selected JPG preview" />
                    )}
                    <p className="image-compressor-file-size">
                      Original size: <strong>{formatFileSize(selectedFile.size)}</strong>
                    </p>
                    <p className="image-compressor-note">
                      Output format: <strong>PNG</strong>
                    </p>
                    {convertedSize !== null && (
                      <p className="image-compressor-file-size" role="status">
                        Converted PNG size: <strong>{formatFileSize(convertedSize)}</strong>
                      </p>
                    )}
                  </div>
                ) : null
              }
            />
          </div>
          {conversionError && <p className="image-compressor-error" role="alert">{conversionError}</p>}
        </section>
        <HowToUse heading="How to Convert JPG to PNG" steps={steps} />
        <Divider />
        <H2Section blocks={seoBlocks} />
        <Divider />
        <FAQ heading="JPG to PNG FAQs" faqs={faqs} />
        <Divider />
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contentSchema) }} />
      <ImageToolsFooter />
      <Footer />
      <DownloadPopup
        isOpen={isDownloadPopupOpen}
        onClose={closeDownloadPopup}
        onTriggerDownload={triggerDownload}
        itemName="PNG image"
      />
    </>
  );
}
