import { lazy, Suspense } from "react";
import LoadingScreen from "../../../packages/ui/src/LoadingScreen";
import ImageCompressor from "./Pages/ImageCompressor";

const Home = lazy(() => import("./Pages/Home"));
const JpgToPng = lazy(() => import("./Pages/JpgToPng"));
const PngToJpg = lazy(() => import("./Pages/PngToJpg"));
const JpgToWebp = lazy(() => import("./Pages/JpgToWebp"));
const PngToWebp = lazy(() => import("./Pages/PngToWebp"));
const WebpToJpg = lazy(() => import("./Pages/WebpToJpg"));
const WebpToPng = lazy(() => import("./Pages/WebpToPng"));
const ImageConverter = lazy(() => import("./Pages/ImageConverter"));
const BackgroundRemover = lazy(() => import("./Pages/BackgroundRemover"));
const BACKGROUND_REMOVER_ENABLED = false;
const ImageResizer = lazy(() => import("./Pages/ImageResizer"));
const ImageCropper = lazy(() => import("./Pages/ImageCropper"));
const ImageRotator = lazy(() => import("./Pages/ImageRotator"));
const ImageFlipper = lazy(() => import("./Pages/ImageFlipper"));

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const Page = path === "/image/image-compressor" || path === "/image-compressor"
    ? ImageCompressor
    : path === "/image/jpg-to-png" || path === "/jpg-to-png"
      ? JpgToPng
      : path === "/image/png-to-jpg" || path === "/png-to-jpg"
        ? PngToJpg
      : path === "/image/jpg-to-webp" || path === "/jpg-to-webp"
        ? JpgToWebp
      : path === "/image/png-to-webp" || path === "/png-to-webp"
        ? PngToWebp
      : path === "/image/webp-to-jpg" || path === "/webp-to-jpg"
        ? WebpToJpg
      : path === "/image/webp-to-png" || path === "/webp-to-png"
        ? WebpToPng
      : path === "/image/image-converter" || path === "/image-converter"
        ? ImageConverter
      : BACKGROUND_REMOVER_ENABLED && (path === "/image/background-remover" || path === "/background-remover")
        ? BackgroundRemover
      : path === "/image/image-resizer" || path === "/image-resizer"
        ? ImageResizer
      : path === "/image/image-cropper" || path === "/image-cropper"
        ? ImageCropper
      : path === "/image/image-rotator" || path === "/image-rotator"
        ? ImageRotator
      : path === "/image/image-flipper" || path === "/image-flipper"
        ? ImageFlipper
        : Home;

  return (
    <Suspense fallback={<LoadingScreen label="Loading image tool" />}>
      <Page />
    </Suspense>
  );
}
