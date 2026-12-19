import { useCallback, useEffect, useRef, useState } from "react";
import AdSpace from "../../../../packages/ui/src/AdSpace";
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
  compressImage,
  downloadCompressedImage,
} from "../Utilities/ImageCompressorProcessing";
import "./ImageCompressor.css";
import ImageToolsFooter from "./ImageToolsFooter";

const steps = [
  { number: "1", title: "Upload an image", description: "Select an image or drag it into the upload area." },
  { number: "2", title: "Compress your image", description: "We optimize the image while keeping its original format." },
  { number: "3", title: "Compare and download", description: "Review the new file size and download your image." },
];

const seoBlocks = [
  {
    heading: "Compress Images Online for Free",
    description:
      "Reduce the size of supported image files in your browser. PNG files are optimized losslessly, and every compressed download keeps the original image format.",
  },
  {
    heading: "Your Images Stay on Your Device",
    description:
      "Image compression runs locally in your browser. Your selected image is not uploaded to a server, and the compressed result is only downloaded when you choose to save it.",
  },
];

const faqs = [
  {
    question: "Which image formats can I compress?",
    answer:
      "You can select image formats supported by your browser. The compressor keeps the original file format. If your browser cannot encode that format, it will show an error rather than convert your image to another format.",
  },
  {
    question: "Will the compressed image always be smaller?",
    answer:
      "Not always. Images that are already optimized or very small may not shrink further. In that case, the compressor will tell you the original is ready to download instead of returning a larger file.",
  },
  {
    question: "What happens to transparent areas?",
    answer:
      "Transparency is preserved when it is supported by the original format, such as PNG and WebP.",
  },
  {
    question: "Are my images uploaded?",
    answer:
      "No. The image is processed locally in your browser and is not sent to Growile servers.",
  },
];

const contentSchema = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "Image Compressor",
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

export default function ImageCompressor() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressError, setCompressError] = useState("");
  const [compressionResult, setCompressionResult] = useState<{
    blob: Blob;
    targetMet: boolean;
    reduced: boolean;
  } | null>(null);
  const [pendingImage, setPendingImage] = useState<{
    blob: Blob;
    fileName: string;
  } | null>(null);
  const [isDownloadPopupOpen, setIsDownloadPopupOpen] = useState(false);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const compressionRun = useRef(0);
  const compressionAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      compressionAbort.current?.abort();
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const handleSelectionChange = (files: File[]) => {
    compressionRun.current += 1;
    compressionAbort.current?.abort();
    compressionAbort.current = null;
    setIsCompressing(false);
    const file = files[0] ?? null;
    setSelectedFile(file);
    setPreview(file ? { file, url: URL.createObjectURL(file) } : null);
    setCompressError("");
    setCompressionResult(null);
    setPendingImage(null);
  };

  const handleAction = async (file: File) => {
    const runId = ++compressionRun.current;
    const abortController = new AbortController();
    compressionAbort.current?.abort();
    compressionAbort.current = abortController;
    setIsCompressing(true);
    setCompressError("");
    setCompressionResult(null);

    try {
      const result = await compressImage(file, abortController.signal);
      if (runId !== compressionRun.current) return;
      setPendingImage({ blob: result.blob, fileName: result.fileName });
      setCompressionResult({
        blob: result.blob,
        targetMet: result.targetMet,
        reduced: result.reduced,
      });
      setIsDownloadPopupOpen(true);
    } catch (error) {
      if (runId === compressionRun.current) {
        setCompressError(error instanceof Error ? error.message : "Image compression failed.");
      }
    } finally {
      if (runId === compressionRun.current) {
        compressionAbort.current = null;
        setIsCompressing(false);
      }
    }
  };

  const triggerDownload = useCallback(() => {
    if (pendingImage) {
      downloadCompressedImage(pendingImage.blob, pendingImage.fileName);
    }
  }, [pendingImage]);

  const closeDownloadPopup = useCallback(() => {
    setIsDownloadPopupOpen(false);
    setPendingImage(null);
  }, []);

  return (
    <>
      <PageMeta
        title="Compress Images Online Free - Image Compressor | Growile"
        description="Compress images online for free while keeping the original file format. Compare file sizes and download directly from your browser."
        canonicalPath="/image/image-compressor"
      />
      <ImageNavBar />
      <Hero
        kicker="Image Compression"
        title="Compress Images Online for Free"
        subtitle="Reduce image file size while keeping its original format. Compare the original and compressed sizes before downloading."
        ctaText="Upload Image"
        ctaHref="#image-compressor-upload"
      />
      <Divider />
      <main className="image-compressor-page">
        <section className="image-compressor-upload-section" id="image-compressor-upload">
          <div className="image-compressor-upload-layout">
            <FileUploadBox
              className="image-compressor-upload-box"
              icon={<ImageIcon />}
              title="Compress Image"
              description="Choose an image to reduce its file size. The result keeps the original format and is processed on your device."
              buttonLabel="Select image"
              actionLabel={isCompressing ? "Compressing..." : "Compress image"}
              actionDisabled={isCompressing || !selectedFile}
              accept="image/*"
              onAction={handleAction}
              onSelectionChange={handleSelectionChange}
              dropHint="or drop one image file here"
              selectedContent={
                selectedFile ? (
                  <div className="image-compressor-options">
                    {preview?.file === selectedFile && (
                      <img className="image-compressor-preview" src={preview.url} alt="Selected image preview" />
                    )}
                    <p className="image-compressor-file-size">
                      Original size: <strong>{formatFileSize(selectedFile.size)}</strong>
                    </p>
                    <p className="image-compressor-note">
                      Output format: <strong>{selectedFile.type.replace("image/", "").toUpperCase()}</strong> (same as original)
                    </p>
                    {compressionResult && (
                      <p className="image-compressor-file-size" role="status">
                        {compressionResult.reduced ? (
                          <>
                            Compressed size: <strong>{formatFileSize(compressionResult.blob.size)}</strong>
                            {" · "}
                            {Math.round((1 - compressionResult.blob.size / selectedFile.size) * 100)}% smaller
                          </>
                        ) : (
                          <>This image is already optimized. The original file is ready to download.</>
                        )}
                      </p>
                    )}
                    {compressionResult?.reduced && !compressionResult.targetMet && (
                      <p className="image-compressor-note" role="status">
                        A 45% reduction was not achievable. The output is still smaller than the original.
                      </p>
                    )}
                  </div>
                ) : null
              }
            />
            <AdSpace variant="vertical" />
          </div>
          {compressError && <p className="image-compressor-error" role="alert">{compressError}</p>}
        </section>
        <HowToUse heading="How to Compress an Image" steps={steps} />
        <Divider />
        <H2Section blocks={seoBlocks} />
        <Divider />
        <FAQ heading="Image Compressor FAQs" faqs={faqs} />
        <Divider />
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contentSchema) }} />
      <ImageToolsFooter />
      <Footer />
      <AdSpace className="footer-bottom-ad-space" />
      <DownloadPopup
        isOpen={isDownloadPopupOpen}
        onClose={closeDownloadPopup}
        onTriggerDownload={triggerDownload}
        itemName="compressed image"
      />
    </>
  );
}
