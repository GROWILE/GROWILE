# Growile Image

Image tools app in the Growile workspace. The homepage lists the image tools catalog and links to available tools. The image compressor converts browser-supported images to WebP or JPEG locally, with adjustable quality and file-size comparison before download. The background remover opens an editable preview where users can erase, restore, or replace image areas with a brush, undo edits, optionally run the Apache-2.0 Xenova/MODNet model through Transformers.js repeatedly on the current preview, and explicitly download the finished PNG. The model is downloaded from Hugging Face on first use; uploaded images remain on the user's device.

## Development

From the repository root, run:

```sh
pnpm --filter @growile/image dev
```

Build and lint with:

```sh
pnpm --filter @growile/image build
pnpm --filter @growile/image lint
```
