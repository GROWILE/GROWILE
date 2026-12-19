# Growile Image Service

NestJS API service for Growile Image. The background-remover endpoint validates uploaded images and returns a transparent PNG. It uses U²-Net for photographs and color-based matting for images with a dominant solid-color background, including enclosed background areas in graphics and logos.

## Development

From the repository root:

```sh
pnpm --filter @growile/image-service start:dev
```

The service listens on port `3001` by default:

- `GET http://localhost:3001/api`
- `GET http://localhost:3001/api/health`
- `POST http://localhost:3001/api/image/background-remover` (multipart form field: `image`)

The endpoint accepts JPG, PNG, and WebP images up to 20 MB and returns the processed image as `image/png`. Set `VITE_IMAGE_API_URL` in the image app environment to override the default API base URL (`http://localhost:3001/api`).

PNG uploads retain their existing transparency. Color-based matting uses a consistent edge color when the background is visible around the artwork. For PNGs that already have transparent regions, it can also use a strongly dominant image color when the background is enclosed or the edges are visually busy. The color matte is combined with the U²-Net mask so foreground pixels that resemble the background color keep their source color and opacity.

## U²-Net model

The full U²-Net ONNX model (about 176 MB) is stored at `models/u2net.onnx`. It was downloaded from the [rembg v0.0.0 model release](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net.onnx) and loaded by the background-remover service with `onnxruntime-node`. Compared with the 4.6 MB U²-NetP model, the full model uses more disk and memory and may take longer to run.

Set `PORT` to change the listening port. Set `CORS_ORIGIN` to a comma-separated list of allowed frontend origins. By default, the Vite development origins `http://localhost:5173` and `http://127.0.0.1:5173` are allowed.

## Build and production

```sh
pnpm --filter @growile/image-service build
pnpm --filter @growile/image-service start:prod
```
