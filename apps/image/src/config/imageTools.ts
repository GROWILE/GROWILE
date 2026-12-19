export type ImageToolCategory =
  | "Conversion"
  | "Edit"
  | "Compression";

export type ImageToolIcon =
  | "compress"
  | "resize"
  | "convert"
  | "crop"
  | "rotate"
  | "flip"
  | "pdf"
  | "backgroundRemove";

export type ImageTool = {
  id: string;
  title: string;
  description: string;
  category: ImageToolCategory;
  href: string;
  popular?: boolean;
  available?: boolean;
  visible?: boolean;
  icon: ImageToolIcon;
};

export const imageToolCategories: Array<"All" | ImageToolCategory> = [
  "All",
  "Conversion",
  "Edit",
  "Compression",
];

export const imageTools: ImageTool[] = [
  { id: "background-remover", title: "Background Remover", description: "Remove image backgrounds with on-device AI and download transparent PNGs.", category: "Edit", href: "/image/background-remover", popular: true, available: true, visible: false, icon: "backgroundRemove" },
  { id: "image-compressor", title: "Image Compressor", description: "Reduce image file size and compare the result before downloading.", category: "Compression", href: "/image/image-compressor", popular: true, available: true, icon: "compress" },
  { id: "image-resizer", title: "Image Resizer", description: "Resize images to the dimensions you need.", category: "Edit", href: "/image/image-resizer", popular: true, available: true, icon: "resize" },
  { id: "jpg-to-png", title: "JPG to PNG", description: "Convert JPG images to PNG format.", category: "Conversion", href: "/image/jpg-to-png", popular: true, available: true, icon: "convert" },
  { id: "png-to-jpg", title: "PNG to JPG", description: "Convert PNG images to JPG format with white background fill for transparency.", category: "Conversion", href: "/image/png-to-jpg", popular: true, available: true, icon: "convert" },
  { id: "jpg-to-webp", title: "JPG to WebP", description: "Convert JPG images to WebP with quality control and real file-size comparison.", category: "Conversion", href: "/image/jpg-to-webp", popular: true, available: true, icon: "convert" },
  { id: "png-to-webp", title: "PNG to WebP", description: "Convert PNG images to WebP with transparency and quality control.", category: "Conversion", href: "/image/png-to-webp", popular: true, available: true, icon: "convert" },
  { id: "webp-to-jpg", title: "WebP to JPG", description: "Convert WebP images to JPG with quality and background color control.", category: "Conversion", href: "/image/webp-to-jpg", available: true, icon: "convert" },
  { id: "webp-to-png", title: "WebP to PNG", description: "Convert WebP images to lossless PNG with transparency preserved.", category: "Conversion", href: "/image/webp-to-png", available: true, icon: "convert" },
  { id: "image-cropper", title: "Image Cropper", description: "Crop images to focus on the area you want.", category: "Edit", href: "/image/image-cropper", popular: true, available: true, icon: "crop" },
  { id: "image-rotator", title: "Image Rotator", description: "Rotate images to the correct orientation.", category: "Edit", href: "/image/image-rotator", available: true, icon: "rotate" },
  { id: "image-flipper", title: "Image Flipper", description: "Flip images horizontally or vertically.", category: "Edit", href: "/image/image-flipper", available: true, icon: "flip" },
  { id: "image-converter", title: "Image Converter", description: "Convert images to WebP, JPG, or PNG with transparency and quality controls.", category: "Conversion", href: "/image/image-converter", available: true, icon: "convert" },
  { id: "image-to-pdf", title: "Image to PDF", description: "Turn one or more images into a PDF.", category: "Conversion", href: "/pdf/jpg-to-pdf", popular: true, available: true, icon: "pdf" },
];

export const imageToolCardThemes = ["blue", "orange", "green", "purple", "teal"] as const;
