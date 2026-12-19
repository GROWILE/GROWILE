// Renders a file upload control and its selected-file actions.
import { useId, useRef, useState } from "react";
import type { ChangeEvent, DragEvent, ReactNode } from "react";
import ConfirmPopUp from "../ConfirmPopUp";
import CloseIcon from "./CloseIcon";
import FileCheckIcon from "./FileCheckIcon";
import FilePreview from "./FilePreview";
import "./fileUploadBox.css";

export type FileUploadSource = {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
};

type SelectedContentRenderer = ReactNode | ((openFilePicker: () => void) => ReactNode);

function UploadIcon() {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M12 16V4m0 0 4 4m-4-4L8 8M5 13v5h14v-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function ActionIcon({ title, label }: { title: string; label: string }) {
  const text = `${title} ${label}`.toLowerCase();
  const path = text.includes("download") ? "M12 3v12m0 0 4-4m-4 4-4-4M5 20h14" : text.includes("rotate") ? "M15 5h5v5m0 0a8 8 0 1 1-2-5" : text.includes("crop") ? "M5 9V5h4m6 0h4v4m0 6v4h-4m-6 0H5v-4" : text.includes("resize") ? "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5" : text.includes("compress") ? "M8 3v5H3m13 8v5h5M3 8l5-5m8 13 5-5" : text.includes("convert") ? "M4 7h15m0 0-4-4m4 4-4 4M20 17H5m0 0 4-4m-4 4 4 4" : "M12 5v14m-7-7h14";
  return <svg className="file-action-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d={path} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export type FileUploadBoxProps = {
  icon: ReactNode;
  title: string;
  description: string;
  buttonLabel: string;
  actionLabel: string;
  actionDisabled?: boolean;
  hideAction?: boolean;
  accept: string;
  onAction: (file: File) => void;
  onFilesAction?: (files: File[]) => void;
  onSelectionChange?: (files: File[]) => void;
  selectedContent?: SelectedContentRenderer;
  initialFiles?: File[];
  hideSelectedHeader?: boolean;
  hideReadyMessage?: boolean;
  multiple?: boolean;
  maxFiles?: number;
  sources?: FileUploadSource[];
  dropHint?: string;
  className?: string;
};

// Gets tool theme.
function getToolTheme(title: string) {
  const themeByTitle: Record<string, "blue" | "orange" | "green" | "purple" | "teal"> = {
    "JPG to PDF": "blue",
    "PNG to PDF": "orange",
    "PDF to JPG": "green",
    "PDF to PNG": "purple",
    "PDF to Text": "teal",
    "Merge PDF": "blue",
    "Split PDF": "orange",
    "Extract PDF Pages": "green",
    "Delete PDF Pages": "purple",
    "Reorder PDF Pages": "teal",
    "Rotate PDF": "blue",
    "Compress PDF": "orange",
    "Add Text to PDF": "green",
    "Add Image to PDF": "purple",
    "Highlight PDF": "teal",
    "Add Signature": "blue",
    "Add Watermark": "orange",
    "Add Page Numbers": "green",
    "Protect PDF": "purple",
    "Unlock PDF": "teal",
  };
  return themeByTitle[title] ?? "default";
}

// Renders the file upload box interface.
export default function FileUploadBox({
  icon,
  title,
  description,
  buttonLabel,
  actionLabel,
  actionDisabled = false,
  hideAction = false,
  accept,
  onAction,
  onFilesAction,
  onSelectionChange,
  selectedContent,
  initialFiles = [],
  hideSelectedHeader = false,
  hideReadyMessage = false,
  multiple = false,
  maxFiles = 50,
  sources = [],
  dropHint = "or drop files here",
  className = "",
}: FileUploadBoxProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>(initialFiles);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [isRemoveAllConfirmationOpen, setIsRemoveAllConfirmationOpen] = useState(false);
  const selectedFile = selectedFiles[0] ?? null;
  const toolTheme = getToolTheme(title);
  const hideImageToolHeader = className.includes("image-");

  const selectFiles = /* Selects files. */ (files: File[], append = false) => {
    const existingFiles = append && multiple ? selectedFiles : [];
    const existingKeys = new Set(
      existingFiles.map(/* Builds a value for each item in the collection. */ (file) => `${file.name}-${file.size}-${file.lastModified}`),
    );
    const newFiles = files.filter(
      // Keeps items that match the condition.
      (file) => !existingKeys.has(`${file.name}-${file.size}-${file.lastModified}`),
    );
    const nextFiles = [...existingFiles, ...newFiles].slice(0, multiple ? maxFiles : 1);
    if (nextFiles.length > 0) {
      setSelectedFiles(nextFiles);
      onSelectionChange?.(nextFiles);
    }
  };

  const handleFileChange = /* Handles file change work. */ (event: ChangeEvent<HTMLInputElement>) => {
    selectFiles(Array.from(event.target.files ?? []), selectedFiles.length > 0);
    event.target.value = "";
  };

  const handleDrop = /* Handles drop work. */ (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length > 0) {
      selectFiles(files, selectedFiles.length > 0);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemove = /* Removes. */ () => {
    setSelectedFiles([]);
    onSelectionChange?.([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setIsRemoveAllConfirmationOpen(false);
  };

  const handleRemoveFile = /* Removes file. */ (fileToRemove: File) => {
    setSelectedFiles(/* Removes file. */ (files) => {
      const nextFiles = files.filter(/* Keeps items that match the condition. */ (file) => file !== fileToRemove);
      onSelectionChange?.(nextFiles);
      return nextFiles;
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const moveFile = /* Moves file. */ (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= selectedFiles.length || fromIndex === toIndex) return;
    setSelectedFiles(/* Moves file. */ (files) => {
      const nextFiles = [...files];
      const [movedFile] = nextFiles.splice(fromIndex, 1);
      nextFiles.splice(toIndex, 0, movedFile);
      return nextFiles;
    });
  };

  const handleFileReorder = /* Handles file reorder work. */ (targetIndex: number) => {
    if (draggedIndex === null) return;
    moveFile(draggedIndex, targetIndex);
    setDraggedIndex(null);
  };

  return (
    <div className={`file-upload-wrapper file-upload-theme-${toolTheme} ${className}`.trim()}>
      <input
        ref={fileInputRef}
        id={inputId}
        name="file"
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={handleFileChange}
        className="file-upload-input"
      />

      {!selectedFile && (
        <div
          className={`file-upload-box ${isDragging ? "dragging" : ""}`}
          onDragOver={/* Runs when the user triggers drag over. */ (event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={/* Runs when the user triggers drag leave. */ () => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <div className="file-upload-header">
            <span className="file-upload-icon">{icon}</span>
            <h2 className="file-upload-title">{title}</h2>
          </div>

          <p className="file-upload-description">{description}</p>

          <button
            type="button"
            className="file-upload-button"
            onClick={/* Runs when the user triggers click. */ () => fileInputRef.current?.click()}
          >
            <UploadIcon /> {buttonLabel}
          </button>

          {sources.length > 0 && (
            <div className="file-upload-sources" aria-label="Other upload sources">
              {sources.map(/* Builds a value for each item in the collection. */ (source) => (
                <button
                  key={source.label}
                  type="button"
                  className="file-upload-source"
                  onClick={source.onSelect}
                  aria-label={`Choose from ${source.label}`}
                >
                  {source.icon}
                </button>
              ))}
            </div>
          )}

          <p className="file-upload-hint">{dropHint}</p>
        </div>
      )}

      {selectedFiles.length > 0 && (
        <div className="file-upload-box file-upload-box-selected">
          {!hideSelectedHeader && !hideImageToolHeader && (
            <div className="file-selected-header">
              <span className="file-selected-icon" aria-hidden="true">
                <FileCheckIcon width={28} height={28} />
              </span>
              <div>
                <p className="file-selected-eyebrow">
                  {selectedFiles.length} {selectedFiles.length === 1 ? "file" : "files"} selected
                </p>
                <h2 className="file-upload-title">{title}</h2>
              </div>
            </div>
          )}

          {typeof selectedContent === "function" ? selectedContent(() => fileInputRef.current?.click()) : selectedContent}

          <div className={`file-selected-grid ${multiple ? "file-selected-grid-multiple" : ""}`}>
            {selectedFiles.map(/* Builds a value for each item in the collection. */ (file) => (
              <FilePreview
                key={`${file.name}-${file.lastModified}`}
                file={file}
                index={selectedFiles.indexOf(file)}
                isDragging={draggedIndex === selectedFiles.indexOf(file)}
                onDragStart={/* Runs when the user triggers drag start. */ () => setDraggedIndex(selectedFiles.indexOf(file))}
                onDragOver={/* Runs when the user triggers drag over. */ (event) => event.preventDefault()}
                onDrop={/* Runs when the user triggers drop. */ () => handleFileReorder(selectedFiles.indexOf(file))}
                onMoveUp={/* Runs when the user triggers move up. */ () => moveFile(selectedFiles.indexOf(file), selectedFiles.indexOf(file) - 1)}
                onMoveDown={/* Runs when the user triggers move down. */ () => moveFile(selectedFiles.indexOf(file), selectedFiles.indexOf(file) + 1)}
                canMoveUp={selectedFiles.indexOf(file) > 0}
                canMoveDown={selectedFiles.indexOf(file) < selectedFiles.length - 1}
                onRemove={/* Runs when the user triggers remove. */ () => handleRemoveFile(file)}
                isReorderable={multiple}
              />
            ))}
          </div>

          {!hideReadyMessage && (
            <p className="file-selected-ready">
              {selectedFiles.length === 1
                ? "Your file is ready. You can convert it or choose a different file."
                : `${selectedFiles.length} JPG images are ready to convert.`}
            </p>
          )}

          {!hideAction && (
            <button
              type="button"
              className="file-action-button"
              disabled={actionDisabled}
              onClick={/* Runs when the user triggers click. */ () => {
                if (multiple && onFilesAction) {
                  onFilesAction(selectedFiles);
                } else {
                  onAction(selectedFiles[0]);
                }
              }}
            >
              <ActionIcon title={title} label={actionLabel} />
              <span>{actionLabel}</span>
            </button>
          )}

          <div className="file-upload-secondary-actions">
            {multiple && selectedFiles.length < maxFiles && (
              <button
                type="button"
                className="file-add-button"
                onClick={/* Runs when the user triggers click. */ () => fileInputRef.current?.click()}
              >
                <span className="file-upload-plus">+</span>
                Add more files
                <span className="file-add-limit">
                  {maxFiles - selectedFiles.length} remaining
                </span>
              </button>
            )}

            <button
              type="button"
              className="file-selected-remove-all"
              onClick={/* Runs when the user triggers click. */ () => setIsRemoveAllConfirmationOpen(true)}
            >
              <CloseIcon width={15} height={15} aria-hidden="true" />
              Remove all files
            </button>
          </div>
        </div>
      )}
      <ConfirmPopUp
        isOpen={isRemoveAllConfirmationOpen}
        title="Remove all files?"
        description={`Are you sure you want to remove all ${selectedFiles.length} selected files?`}
        confirmLabel="Remove all"
        cancelLabel="Keep files"
        onConfirm={handleRemove}
        onCancel={/* Runs when the user triggers cancel. */ () => setIsRemoveAllConfirmationOpen(false)}
      />
    </div>
  );
}
