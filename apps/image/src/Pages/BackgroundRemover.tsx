import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from "react";
import Divider from "../../../../packages/ui/src/Divider";
import FAQ from "../../../../packages/ui/src/FAQ";
import FileUploadBox from "../../../../packages/ui/src/toolsUi/fileUploadBox";
import Footer from "../../../../packages/ui/src/Footer";
import H2Section from "../../../../packages/ui/src/H2Section";
import Hero from "../../../../packages/ui/src/Hero";
import HowToUse from "../../../../packages/ui/src/HowToUse";
import PageMeta from "../../../../packages/ui/src/PageMeta";
import {
  downloadBackgroundRemovedImage,
  removeImageBackground,
} from "../Utilities/BackgroundRemovalProcessing";
import ImageNavBar from "./NavBar";
import ImageToolsFooter from "./ImageToolsFooter";
import "./BackgroundRemover.css";
import "../../../../packages/ui/src/LoadingScreen.css";

const steps = [
  { number: "1", title: "Upload an image", description: "Select an image or drag it into the upload area to open the editor preview." },
  { number: "2", title: "Edit the background", description: "Erase or restore areas with the brush, or optionally remove the background with AI." },
  { number: "3", title: "Preview and download", description: "Review your edits and choose when to download the transparent PNG." },
];

const seoBlocks = [
  {
    heading: "Remove Image Backgrounds Online for Free",
    description:
      "Erase image backgrounds by hand in the live preview, or send the image to our server for AI background removal. Download a transparent PNG when your edits are ready.",
  },
  {
    heading: "Image Upload and Processing",
    description:
      "Your image is sent to Growile's image service when you choose AI background removal. Manual editing continues to run locally in your browser.",
  },
];

const faqs = [
  {
    question: "Which image formats can I use?",
    answer:
      "You can select image formats supported by your browser. The edited result is downloaded as a PNG so its transparent areas are preserved.",
  },
  {
    question: "Can I remove the background manually?",
    answer:
      "Yes. Drag the erase brush over the preview to make areas transparent or restore original pixels. Use Undo and Redo to refine the preview, then remove the background again or download the result.",
  },
  {
    question: "Can I undo an edit?",
    answer:
      "Yes. Choose Undo to reverse the latest brush stroke or background removal, and Redo to apply it again. You can continue editing before downloading.",
  },
  {
    question: "Are my images uploaded?",
    answer:
      "The selected image stays in your browser until you choose AI background removal. Then it is sent to Growile's image service for processing. Manual edits run locally in your browser.",
  },
  {
    question: "Why does the first use take longer?",
    answer:
      "AI background removal runs on Growile's image service, so processing time can vary with image size and server load.",
  },
  {
    question: "Does this work for every kind of image?",
    answer:
      "The model works best when the main subject is clearly visible. Very complex images or fine details may not be separated perfectly.",
  },
];

const contentSchema = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "Background Remover",
  hasPart: seoBlocks.map((block) => ({
    "@type": "WebPageElement",
    name: block.heading,
    text: block.description,
  })),
};

type UndoSnapshot = {
  blob: Blob;
  isAiPreview: boolean;
  historyOrder: number;
};

const MAX_HISTORY_SNAPSHOTS = 15;
const MAX_HISTORY_BYTES = 100 * 1024 * 1024;

function ToolIcon({ type }: { type: "move" | "erase" | "restore" | "undo" | "redo" | "replace" }) {
  const paths = {
    move: <><path d="M12 3v18M3 12h18" /><path d="m8 7-3 5 3 5M16 7l3 5-3 5M7 8l5-3 5 3M7 16l5 3 5-3" /></>,
    erase: <><path d="m4 15 8-8a2.5 2.5 0 0 1 3.5 0l4.5 4.5a2.5 2.5 0 0 1 0 3.5l-6 6H7a3 3 0 0 1-3-3z" /><path d="m7 15 7 7" /><path d="m15 7 4 4" /></>,
    restore: <><path d="M4 12a8 8 0 1 0 3-6" /><path d="M4 5v5h5" /></>,
    undo: <><path d="M9 7 4 12l5 5" /><path d="M4 12h10a6 6 0 0 1 6 6" /></>,
    redo: <><path d="m15 7 5 5-5 5" /><path d="M20 12H10a6 6 0 0 0-6 6" /></>,
    replace: <><path d="M20 7h-9a4 4 0 0 0-4 4v2" /><path d="m17 4 3 3-3 3" /><path d="M4 17h9a4 4 0 0 0 4-4v-2" /><path d="m7 20-3-3 3-3" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type]}</svg>;
}

function ImageIcon() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="26" height="24" rx="4" stroke="currentColor" strokeWidth="2" />
      <circle cx="11" cy="12" r="2.5" fill="currentColor" />
      <path d="m5 24 7-7 5 5 3-3 7 7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M23 5v7m-3.5-3.5h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

async function normalizeImageForEditing(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the image orientation.");
    context.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error("Could not normalize the image orientation."));
      }, "image/png");
    });
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".png", {
      type: "image/png",
      lastModified: file.lastModified,
    });
  } finally {
    bitmap.close();
  }
}

export default function BackgroundRemover() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isAutoProcessing, setIsAutoProcessing] = useState(false);
  const [isAiPreview, setIsAiPreview] = useState(false);
  const [isSavingHistory, setIsSavingHistory] = useState(false);
  const [undoSteps, setUndoSteps] = useState(0);
  const [redoSteps, setRedoSteps] = useState(0);
  const [brushCursor, setBrushCursor] = useState({ x: 0, y: 0, size: 32, visible: false });
  const [brushMode, setBrushMode] = useState<"erase" | "restore">("erase");
  const [isPanMode, setIsPanMode] = useState(false);
  const [brushSize, setBrushSize] = useState(32);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [previewPan, setPreviewPan] = useState({ x: 0, y: 0 });
  const [isEditorReady, setIsEditorReady] = useState(false);
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const originalImageRef = useRef<HTMLImageElement | null>(null);
  const processedImageBlobRef = useRef<Blob | null>(null);
  const drawingRef = useRef(false);
  const previousPointRef = useRef<{ x: number; y: number } | null>(null);
  const undoHistoryRef = useRef<UndoSnapshot[]>([]);
  const redoHistoryRef = useRef<UndoSnapshot[]>([]);
  const historyBytesRef = useRef(0);
  const historyOrderRef = useRef(0);
  const removalRun = useRef(0);
  const selectionVersion = useRef(0);
  const autoProcessVersion = useRef(0);
  const panPointerRef = useRef<{ id: number; x: number; y: number; originX: number; originY: number } | null>(null);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  useEffect(() => () => {
    removalRun.current += 1;
  }, []);

  useEffect(() => {
    if (!preview) {
      originalImageRef.current = null;
      return;
    }

    const originalImage = new Image();
    originalImage.onload = () => {
      originalImageRef.current = originalImage;
    };
    originalImage.onerror = () => {
      setError("Could not load this image for editing. Try another image.");
    };
    originalImage.src = preview.url;

    return () => {
      originalImage.onload = null;
      originalImage.onerror = null;
      originalImageRef.current = null;
    };
  }, [preview]);

  useEffect(() => {
    if (!preview) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const image = new Image();
    image.onload = () => {
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) {
        setError("Your browser could not prepare the image editor.");
        return;
      }
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0);
      context.imageSmoothingQuality = "high";
      setIsEditorReady(true);
    };
    image.onerror = () => {
      setError("Could not display this image in the editor. Try another image.");
    };
    image.src = preview.url;

    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [preview]);

  const createCanvasSnapshot = (
    canvas: HTMLCanvasElement,
    type = "image/png",
    quality?: number,
  ) =>
    new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not encode the current preview as an image."));
      }, type, quality);
    });

  const createHistorySnapshot = (blob: Blob, snapshotIsAiPreview: boolean): UndoSnapshot => ({
    blob,
    isAiPreview: snapshotIsAiPreview,
    historyOrder: ++historyOrderRef.current,
  });

  const updateHistoryState = () => {
    historyBytesRef.current = [...undoHistoryRef.current, ...redoHistoryRef.current]
      .reduce((total, snapshot) => total + snapshot.blob.size, 0);
    setUndoSteps(undoHistoryRef.current.length);
    setRedoSteps(redoHistoryRef.current.length);
  };

  const enforceHistoryLimits = () => {
    while (undoHistoryRef.current.length > MAX_HISTORY_SNAPSHOTS) {
      undoHistoryRef.current.shift();
    }

    while (redoHistoryRef.current.length > MAX_HISTORY_SNAPSHOTS) {
      redoHistoryRef.current.shift();
    }

    const removeOldestSnapshot = () => {
      const oldestUndo = undoHistoryRef.current[0];
      const oldestRedo = redoHistoryRef.current[0];

      if (!oldestUndo && !oldestRedo) return false;

      if (!oldestRedo || (oldestUndo && oldestUndo.historyOrder < oldestRedo.historyOrder)) {
        undoHistoryRef.current.shift();
      } else {
        redoHistoryRef.current.shift();
      }

      return true;
    };

    updateHistoryState();
    while (historyBytesRef.current > MAX_HISTORY_BYTES && removeOldestSnapshot()) {
      updateHistoryState();
    }

    updateHistoryState();
  };

  const clearHistory = () => {
    undoHistoryRef.current = [];
    redoHistoryRef.current = [];
    historyBytesRef.current = 0;
    setUndoSteps(0);
    setRedoSteps(0);
  };

  const addUndoSnapshot = (snapshot: UndoSnapshot, clearRedo = true) => {
    if (clearRedo) redoHistoryRef.current = [];
    undoHistoryRef.current.push(snapshot);
    enforceHistoryLimits();
  };

  const addRedoSnapshot = (snapshot: UndoSnapshot) => {
    redoHistoryRef.current.push(snapshot);
    enforceHistoryLimits();
  };

  const saveUndoSnapshot = async (canvas: HTMLCanvasElement, version: number) => {
    const snapshot = await createCanvasSnapshot(canvas);
    if (selectionVersion.current === version) {
      addUndoSnapshot(createHistorySnapshot(snapshot, isAiPreview));
    }
  };

  const handleSelectionChange = async (files: File[]) => {
    const version = ++selectionVersion.current;
    autoProcessVersion.current += 1;
    removalRun.current += 1;
    processedImageBlobRef.current = null;
    setIsRemoving(false);
    setIsAutoProcessing(Boolean(files[0]));
    setBrushMode("erase");
    setIsPanMode(false);
    setIsEditorReady(false);
    clearHistory();
    setIsSavingHistory(false);
    setPreviewZoom(1);
    setPreviewPan({ x: 0, y: 0 });
    const file = files[0] ?? null;
    setSelectedFile(file);
    setPreview(null);
    setIsAiPreview(false);
    setError("");
    if (!file) return;

    try {
      const normalizedFile = await normalizeImageForEditing(file);
      if (selectionVersion.current !== version) return;
      setPreview({ file: normalizedFile, url: URL.createObjectURL(normalizedFile) });
    } catch (caughtError) {
      if (selectionVersion.current === version) {
        setIsAutoProcessing(false);
        setError(caughtError instanceof Error ? caughtError.message : "Could not prepare the image.");
      }
    }
  };

  const handleAction = async (file: File) => {
    if (file !== selectedFile) return;
    const canvas = canvasRef.current;
    if (!canvas || !selectedFile || !isEditorReady) return;
    const runId = ++removalRun.current;
    setIsRemoving(true);
    setError("");

    try {
      const currentPreview = await createCanvasSnapshot(canvas, "image/webp", 0.95);
      if (runId !== removalRun.current) return;
      const result = await removeImageBackground(
        currentPreview,
        selectedFile.name,
      );
      if (runId !== removalRun.current) return;
      const processedImage = await createImageBitmap(result.blob);
      if (runId !== removalRun.current) {
        processedImage.close();
        return;
      }
      const context = canvas.getContext("2d");
      if (!context) {
        processedImage.close();
        throw new Error("Your browser could not update the background removal preview.");
      }
      canvas.width = processedImage.width;
      canvas.height = processedImage.height;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(processedImage, 0, 0);
      processedImage.close();
      addUndoSnapshot(createHistorySnapshot(currentPreview, isAiPreview));
      processedImageBlobRef.current = result.blob;
      setIsAiPreview(true);
    } catch (caughtError) {
      if (runId === removalRun.current) {
        setError(caughtError instanceof Error ? caughtError.message : "Background removal failed.");
      }
    } finally {
      if (runId === removalRun.current) setIsRemoving(false);
    }
  };

  const getCanvasPoint = (event: Pick<PointerEvent, "clientX" | "clientY">) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;

    return {
      x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
      y: (event.clientY - bounds.top) * (canvas.height / bounds.height),
    };
  };

  const paintBrush = (event: Pick<PointerEvent, "clientX" | "clientY">) => {
    const canvas = canvasRef.current;
    const point = getCanvasPoint(event);
    const context = canvas?.getContext("2d");
    if (!canvas || !point || !context) return;

    const lineWidth = brushSize * (canvas.width / canvas.getBoundingClientRect().width);
    const previousPoint = previousPointRef.current ?? point;
    context.beginPath();
    context.lineWidth = lineWidth;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.moveTo(previousPoint.x, previousPoint.y);
    context.lineTo(point.x, point.y);

    if (brushMode === "restore") {
      const originalImage = originalImageRef.current;
      if (!originalImage) return;
      const distance = Math.hypot(point.x - previousPoint.x, point.y - previousPoint.y);
      const steps = Math.max(1, Math.ceil(distance / Math.max(lineWidth / 3, 1)));
      context.save();
      context.beginPath();
      for (let index = 0; index <= steps; index += 1) {
        const ratio = index / steps;
        const x = previousPoint.x + (point.x - previousPoint.x) * ratio;
        const y = previousPoint.y + (point.y - previousPoint.y) * ratio;
        context.moveTo(x + lineWidth / 2, y);
        context.arc(x, y, lineWidth / 2, 0, Math.PI * 2);
      }
      context.clip();
      context.globalCompositeOperation = "source-over";
      context.drawImage(originalImage, 0, 0, canvas.width, canvas.height);
      context.restore();
    } else if (brushMode === "erase") {
      context.globalCompositeOperation = "destination-out";
      context.strokeStyle = "rgba(0, 0, 0, 1)";
      context.stroke();
    }
    context.globalCompositeOperation = "source-over";
    previousPointRef.current = point;
  };

  const handlePointerDown = async (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const pointerId = event.pointerId;
    if (isPanMode || event.button === 1 || event.shiftKey) {
      setBrushCursor((cursor) => ({ ...cursor, visible: false }));
      panPointerRef.current = {
        id: pointerId,
        x: event.clientX,
        y: event.clientY,
        originX: previewPan.x,
        originY: previewPan.y,
      };
      canvas.setPointerCapture(pointerId);
      return;
    }
    if (!selectedFile || isRemoving || isSavingHistory || !isEditorReady || !getCanvasPoint(event)) return;

    const version = selectionVersion.current;
    canvas.setPointerCapture(pointerId);
    setIsSavingHistory(true);
    try {
      await saveUndoSnapshot(canvas, version);
      if (selectionVersion.current !== version) return;
      if (!canvas.hasPointerCapture(pointerId)) return;
      const point = getCanvasPoint(event);
      const context = canvas.getContext("2d");
      if (!point || !context) return;

      drawingRef.current = true;
      previousPointRef.current = point;
      processedImageBlobRef.current = null;
      paintBrush(event);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Could not create an undo point.");
      if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    } finally {
      setIsSavingHistory(false);
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const panPointer = panPointerRef.current;
    if (panPointer?.id === event.pointerId) {
      setPreviewPan({
        x: panPointer.originX + event.clientX - panPointer.x,
        y: panPointer.originY + event.clientY - panPointer.y,
      });
      return;
    }
    const canvas = event.currentTarget;
    const editor = canvas.parentElement;
    const editorBounds = editor?.getBoundingClientRect();
    const canvasBounds = canvas.getBoundingClientRect();
    if (editorBounds && canvasBounds.width) {
      setBrushCursor({
        x: event.clientX - editorBounds.left,
        y: event.clientY - editorBounds.top,
        size: brushSize * (canvasBounds.width / canvas.width),
        visible: !isPanMode,
      });
    }
    if (drawingRef.current) {
      const nativeEvent = event.nativeEvent;
      const coalescedEvents = nativeEvent.getCoalescedEvents?.() ?? [nativeEvent];
      coalescedEvents.forEach((coalescedEvent) => paintBrush(coalescedEvent));
    }
  };

  useEffect(() => {
    if (!preview || !selectedFile || !isEditorReady || !isAutoProcessing) return;
    const processVersion = autoProcessVersion.current;
    let cancelled = false;
    const minimumProcessingTime = new Promise<void>((resolve) => {
      window.setTimeout(resolve, 3000);
    });

    void Promise.all([
      handleAction(selectedFile),
      minimumProcessingTime,
    ]).then(() => {
      if (!cancelled && processVersion === autoProcessVersion.current) {
        setIsAutoProcessing(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [preview, selectedFile, isEditorReady, isAutoProcessing]);

  const handlePointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (panPointerRef.current?.id === event.pointerId) panPointerRef.current = null;
    drawingRef.current = false;
    previousPointRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handlePointerLeave = () => setBrushCursor((cursor) => ({ ...cursor, visible: false }));

  const changePreviewZoom = (delta: number) => {
    setPreviewZoom((current) => Math.min(4, Math.max(1, Number((current + delta).toFixed(2)))));
  };

  const handlePreviewWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    changePreviewZoom(event.deltaY < 0 ? 0.25 : -0.25);
  };

  const handleUndo = async () => {
    if (isSavingHistory || isRemoving) return;
    const canvas = canvasRef.current;
    const snapshot = undoHistoryRef.current[undoHistoryRef.current.length - 1];
    if (!canvas || !snapshot) return;

    try {
      setIsSavingHistory(true);
      const currentSnapshot = await createCanvasSnapshot(canvas);
      const previousImage = await createImageBitmap(snapshot.blob);
      const context = canvas.getContext("2d");
      if (!context) {
        previousImage.close();
        throw new Error("Your browser could not restore the previous preview.");
      }
      canvas.width = previousImage.width;
      canvas.height = previousImage.height;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(previousImage, 0, 0);
      previousImage.close();
      undoHistoryRef.current.pop();
      addRedoSnapshot(createHistorySnapshot(currentSnapshot, isAiPreview));
      processedImageBlobRef.current = null;
      setIsAiPreview(snapshot.isAiPreview);
      setError("");
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Could not undo the last edit.");
    } finally {
      setIsSavingHistory(false);
    }
  };

  const handleRedo = async () => {
    if (isSavingHistory || isRemoving) return;
    const canvas = canvasRef.current;
    const snapshot = redoHistoryRef.current[redoHistoryRef.current.length - 1];
    if (!canvas || !snapshot) return;
    try {
      setIsSavingHistory(true);
      const currentSnapshot = await createCanvasSnapshot(canvas);
      const nextImage = await createImageBitmap(snapshot.blob);
      const context = canvas.getContext("2d");
      if (!context) {
        nextImage.close();
        throw new Error("Your browser could not restore the next preview.");
      }
      canvas.width = nextImage.width;
      canvas.height = nextImage.height;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(nextImage, 0, 0);
      nextImage.close();
      redoHistoryRef.current.pop();
      addUndoSnapshot(createHistorySnapshot(currentSnapshot, isAiPreview), false);
      setIsAiPreview(snapshot.isAiPreview);
      setError("");
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Could not redo the last edit.");
    } finally {
      setIsSavingHistory(false);
    }
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas || !selectedFile) return;

    const baseName = selectedFile.name.replace(/\.[^.]+$/, "") || "image";
    const fileName = `${baseName}-no-background.png`;
    if (processedImageBlobRef.current) {
      downloadBackgroundRemovedImage(processedImageBlobRef.current, fileName);
      return;
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        setError("Your browser could not create the edited PNG. Please try again.");
        return;
      }
      downloadBackgroundRemovedImage(blob, fileName);
    }, "image/png");
  };

  return (
    <>
      <PageMeta
        title="Remove Image Background Online Free | Growile"
        description="Upload an image, remove its background with AI on our server, and refine the result in your browser."
        canonicalPath="/image/background-remover"
      />
      <ImageNavBar />
      <Hero
        kicker="Manual & AI Background Removal"
        title="Remove Image Backgrounds Online for Free"
        subtitle="Erase backgrounds by hand in the preview or use server-powered AI removal as a starting point. Review your edits before downloading a transparent PNG."
        ctaText="Upload Image"
        ctaHref="#background-remover-upload"
      />
      <Divider />
      <main className="background-remover-page">
        <section className="background-remover-upload-section" id="background-remover-upload">
          {!selectedFile && <div className="background-remover-upload-layout">
            <FileUploadBox
              className="background-remover-upload-box"
              icon={<ImageIcon />}
              title="Remove Image Background"
              description="Upload an image to open the preview editor. Remove the background by hand with the brush, or send it to our server for AI removal."
              buttonLabel="Select image"
              actionLabel=""
              actionDisabled
              hideAction
              accept="image/*"
              onAction={handleAction}
              onSelectionChange={handleSelectionChange}
              hideSelectedHeader
              hideReadyMessage
              dropHint="or drop one image file here"
              selectedContent={
                selectedFile ? (
                  <div className="background-remover-options">
                    <div className="background-remover-editor" onWheel={handlePreviewWheel}>
                      <canvas
                        ref={canvasRef}
                        className={`background-remover-canvas${isPanMode ? " pan-mode" : ""}`}
                        style={{ transform: `translate(${previewPan.x}px, ${previewPan.y}px) scale(${previewZoom})` }}
                        aria-label="Image editing preview. Drag to erase or restore image areas."
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerUp}
                        onPointerLeave={handlePointerLeave}
                      />
                      <span
                        className={`background-remover-brush-cursor${isPanMode ? " hidden" : ""}`}
                        style={{
                          left: brushCursor.x,
                          top: brushCursor.y,
                          width: brushCursor.size,
                          height: brushCursor.size,
                          display: brushCursor.visible ? "block" : "none",
                        }}
                        aria-hidden="true"
                      />
                      {(isAutoProcessing || isRemoving) && (
                        <div className="background-remover-processing" role="status">
                          <img
                            className="loading-screen-logo"
                            src="https://growile.com/growile-icon.png.png"
                            alt="Growile"
                          />
                          <span className="loading-screen-spinner" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className="background-remover-zoom-controls" aria-label="Preview zoom controls">
                      <button type="button" onClick={() => changePreviewZoom(-0.25)} disabled={previewZoom <= 1}>−</button>
                      <span>{Math.round(previewZoom * 100)}%</span>
                      <button type="button" onClick={() => changePreviewZoom(0.25)} disabled={previewZoom >= 4}>+</button>
                      <button type="button" onClick={() => { setPreviewZoom(1); setPreviewPan({ x: 0, y: 0 }); }} disabled={previewZoom === 1 && previewPan.x === 0 && previewPan.y === 0}>Reset view</button>
                      <button
                        type="button"
                        className={isPanMode ? "active" : ""}
                        aria-pressed={isPanMode}
                        onClick={() => setIsPanMode((current) => !current)}
                        disabled={previewZoom <= 1}
                      >
                        <ToolIcon type="move" /> {isPanMode ? "Finish moving" : "Move image"}
                      </button>
                    </div>
                    <div className="background-remover-controls" aria-label="Background editing controls">
                      <div className="background-remover-brush-modes">
                        <button
                          type="button"
                          className={brushMode === "erase" ? "active" : ""}
                          aria-pressed={brushMode === "erase"}
                          onClick={() => setBrushMode("erase")}
                          disabled={isRemoving || isSavingHistory || !isEditorReady}
                        >
                          <ToolIcon type="erase" /> Erase
                        </button>
                        <button
                          type="button"
                          className={brushMode === "restore" ? "active" : ""}
                          aria-pressed={brushMode === "restore"}
                          onClick={() => setBrushMode("restore")}
                          disabled={isRemoving || isSavingHistory || !isEditorReady}
                        >
                          <ToolIcon type="restore" /> Restore
                        </button>
                      </div>
                      <label className="background-remover-brush-size" htmlFor="background-remover-brush-size">
                        Brush size: {brushSize}px
                        <input
                          id="background-remover-brush-size"
                          type="range"
                          min="8"
                          max="96"
                          value={brushSize}
                          onChange={(event) => setBrushSize(Number(event.target.value))}
                          disabled={isRemoving || isSavingHistory || !isEditorReady}
                        />
                      </label>
                      <button
                        type="button"
                        className="background-remover-undo"
                        onClick={() => void handleUndo()}
                        disabled={isRemoving || isSavingHistory || undoSteps === 0}
                      >
                        <ToolIcon type="undo" /> Undo
                      </button>
                      <button
                        type="button"
                        className="background-remover-undo"
                        onClick={() => void handleRedo()}
                        disabled={isRemoving || isSavingHistory || redoSteps === 0}
                      >
                        <ToolIcon type="redo" /> Redo
                      </button>
                    </div>
                    {isAiPreview ? (
                      <button
                        type="button"
                        className="background-remover-download"
                        onClick={handleDownload}
                        disabled={!preview || !isEditorReady || isRemoving || isSavingHistory}
                      >
                        Download transparent PNG
                      </button>
                    ) : null}
                  </div>
                ) : null
              }
            />
          </div>}
          {selectedFile && (
            <div className="background-remover-workspace">
              <div className="background-remover-toolbar" aria-label="Background editing controls">
                <div className="background-remover-toolbar-group">
                  <button type="button" className={brushMode === "erase" ? "active" : ""} aria-pressed={brushMode === "erase"} onClick={() => setBrushMode("erase")} disabled={isRemoving || isSavingHistory || !isEditorReady}>
                    <ToolIcon type="erase" /> Erase
                  </button>
                  <button type="button" className={brushMode === "restore" ? "active" : ""} aria-pressed={brushMode === "restore"} onClick={() => setBrushMode("restore")} disabled={isRemoving || isSavingHistory || !isEditorReady}>
                    <ToolIcon type="restore" /> Restore
                  </button>
                </div>
                <label className="background-remover-brush-size" htmlFor="background-remover-brush-size-workspace">
                  Brush size: {brushSize}px
                  <input id="background-remover-brush-size-workspace" type="range" min="8" max="96" value={brushSize} onChange={(event) => setBrushSize(Number(event.target.value))} disabled={isRemoving || isSavingHistory || !isEditorReady} />
                </label>
                <div className="background-remover-toolbar-group">
                  <button type="button" onClick={() => changePreviewZoom(-0.25)} disabled={previewZoom <= 1}>−</button>
                  <span className="background-remover-zoom-value">{Math.round(previewZoom * 100)}%</span>
                  <button type="button" onClick={() => changePreviewZoom(0.25)} disabled={previewZoom >= 4}>+</button>
                  <button type="button" className={isPanMode ? "active" : ""} aria-pressed={isPanMode} onClick={() => setIsPanMode((current) => !current)} disabled={previewZoom <= 1}>
                    <ToolIcon type="move" /> {isPanMode ? "Finish moving" : "Move image"}
                  </button>
                </div>
                <div className="background-remover-toolbar-group">
                  <button type="button" onClick={() => void handleUndo()} disabled={isRemoving || isSavingHistory || undoSteps === 0}><ToolIcon type="undo" /> Undo</button>
                  <button type="button" onClick={() => void handleRedo()} disabled={isRemoving || isSavingHistory || redoSteps === 0}><ToolIcon type="redo" /> Redo</button>
                </div>
                <button type="button" className="background-remover-download background-remover-download-top" onClick={handleDownload} disabled={!preview || !isEditorReady || isRemoving || isSavingHistory}>Download PNG</button>
              </div>
              <div className="background-remover-editor" onWheel={handlePreviewWheel}>
                <canvas ref={canvasRef} className={`background-remover-canvas${isPanMode ? " pan-mode" : ""}`} style={{ transform: `translate(${previewPan.x}px, ${previewPan.y}px) scale(${previewZoom})` }} aria-label="Image editing preview. Drag to erase or restore image areas." onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp} onPointerLeave={handlePointerLeave} />
                <span className={`background-remover-brush-cursor${isPanMode ? " hidden" : ""}`} style={{ left: brushCursor.x, top: brushCursor.y, width: brushCursor.size, height: brushCursor.size, display: brushCursor.visible ? "block" : "none" }} aria-hidden="true" />
                {!preview && <p className="background-remover-editor-loading">Preparing your image…</p>}
                {(isAutoProcessing || isRemoving) && (
                  <div className="background-remover-processing" role="status">
                    <span className="loading-screen-spinner" aria-hidden="true" />
                    <span>{isRemoving ? "Removing background…" : "Preparing editor…"}</span>
                  </div>
                )}
              </div>
              <div className="background-remover-workspace-footer">
                <span>{selectedFile.name} · Edit locally in your browser</span>
                <button type="button" className="background-remover-new-image" onClick={() => void handleSelectionChange([])} disabled={isRemoving || isSavingHistory}>
                  <ToolIcon type="replace" />
                  <span>Choose another image</span>
                </button>
              </div>
            </div>
          )}
          {error && <p className="background-remover-error" role="alert">{error}</p>}
        </section>
        <HowToUse heading="How to Remove an Image Background" steps={steps} />
        <Divider />
        <H2Section blocks={seoBlocks} />
        <Divider />
        <FAQ heading="Background Remover FAQs" faqs={faqs} />
        <Divider />
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contentSchema) }} />
      <ImageToolsFooter />
      <Footer />
    </>
  );
}
