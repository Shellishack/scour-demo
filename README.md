# Forma — visual preference discovery

An independent prototype exploring how designers discover furniture. [Try the mobile demo](https://www.ellisshang.me/demos/forma) or [open the full studio](https://www.ellisshang.me/forma/index.html).

Explore the gallery, swipe through Three.js reels and save a shape, texture or color to a project board. The library includes 38 procedural furniture studies. The room previews let you try pieces in two interiors. The prototype is unaffiliated with Scour.

For local mobile testing, open /mobile on the development server. A fresh checkout uses a small sample of external product links alongside the bundled concept studies. The hosted demo's downloaded marketplace photos are excluded from Git. An optional local public/market/items.json array overrides the sample. See public/market-sample.json for the format.

## Room study

Open Room on the board, or choose View in room from a 3D study. Switch between Paris and Kyoto, drag a piece on the floor, and use Rotate to turn it. Drag empty space for limited camera parallax. Choose a furniture thumbnail to add it. Changes last until the room closes.

Each original generated interior uses a single view. The browser estimates depth from the back wall corners and projects a 448 × 448 grid of planar Gaussian splats into the room. The camera is constrained because the source has no coverage behind visible surfaces. This is a visual layout preview with approximate dimensions. It does not measure clearances, enforce furniture collisions, or use a trained multi-view scan.

## Run

Use Node 22.19+ and npm. Install the frontend with `npm ci`, then run `npm run dev` and open http://127.0.0.1:3037. For the production server run `npm run build` followed by `npm start`. Use a WebGL 2 browser with WebM support. The desktop wrapper starts its own production server with `npm run desktop` after the build. Stop the standalone server first.

Strapi is optional. The studio has a local starter catalog when the CMS is offline. To run the editable catalog, use these commands from the repository root:

```
npm ci --prefix cms --legacy-peer-deps
node cms/setup.mjs
npm run develop --prefix cms
```

Run setup once. It creates local secrets and the upload folder. Strapi seeds the 28 pieces and exposes read-only catalog access on loopback. Open http://127.0.0.1:1337/admin to administer names, materials and finishes. Keep the slot numbers fixed. The frontend fetches this catalog through the Next.js API.

## Electron and local Codex

Each project has its own local board, saved items and taste history. Switch or create projects from the project name. In **Explore**, collect a whole item or tap **Shape**, **Texture** or **Color** to collect that reference and remember what you like. These preferences influence suggestions using category, image detail and color similarity.

Open **Combine** to choose a catalog reference for each trait. Try the Cloud chair shape with the Dusk bed texture and the Reed sideboard color. Forma applies a sampled surface and tint to the model’s primary finish, keeping structural details where possible. Rotate the preview and save it as a separate item. The source choices stay with the remix. This runs locally without generating new geometry or calling a model. Custom imported designs are not yet supported as trait sources.

Live generation requires the Electron window and a local Codex CLI connection.

1. Install Node.js, npm and the Codex CLI. Run `codex login` and check `codex login status`.
2. From the repository root, run `npm ci` and `npm run build`.
3. Run `npm run desktop` to start Electron and its local server on port 3038. The web preview can stay on port 3037.
4. Choose **Design** on the board, or **Generate** on an existing reference. Enter a brief, choose a PNG, JPEG or WebP, or use both. Click **Generate image** to create a new reference. Click **Generate 3D** with an image selected to build a textured study.

## Explore

Open [the phone-sized preview](http://127.0.0.1:3037/mobile) on desktop or use the studio directly on a phone. Pan the board, pinch to zoom, and tap a piece for its resize handle and 3D controls. In Reels, swipe up or down to move between pieces. Save a piece to your collection or add it directly to the board.

- Drag the background to pan, scroll to zoom, and move individual references by dragging them. Select a reference to inspect, resize, save or remove it. Use Compare to pick either image, both or neither. Direction and palette choices are optional.
- Taste profile shows recommendations, lets you remove individual signals and supports resetting the session. Selections are saved in browser local storage.
- Explore in 3D lets you rotate a study or record a six-second WebM. Generated studies can be exported as textured GLB files. Catalog studies have editable proportions and finishes. Reels animate the model and play a recorded loop when ready. Swipe right to save and left to pass.
- Electron invokes the project's [image skill](.agents/skills/forma-image/SKILL.md) and [model skill](.agents/skills/forma-model/SKILL.md) with the local Codex CLI. Set `FORMA_CODEX_MODEL` to override the default `gpt-6-astra`. The image skill uses the built-in image tool. The model skill returns a validated part layout with material crops, which Three.js renders as textured meshes. A single view requires estimating hidden surfaces and depth.
- The selected reference and brief go to Codex. The app shows progress while each job runs. It stores images in the ignored `.local` directory and keeps board entries in Electron's local storage. Generated designs remain separate from the original catalog.

## Ranking experiment

The browser samples a 32×32 image and computes a 49-component descriptor from spatial RGB contrast and local luminance changes. The background estimate comes from the top-left cell. This is a deliberately small visual baseline. It can confuse the lighting or background with the furniture.

The mean baseline uses a normalized signed sum of preference vectors. The hybrid uses 45% mean similarity and 55% similarity to the nearest positive example. This preserves distinct tastes when a designer likes two visually different pieces. Choices have weights of +1 and −0.75. Saves get +1.4, passes −1 and watch time contributes at most +0.35 per reel. Palette, text and 3D finish/shape contribute small additional signals. The pair selector favors unseen pieces, periodically contrasting the leading match with a distant example.

Run `npm test` for the behavior checks and `node tests/compare.mjs` for a leave-one-out comparison on four synthetic profiles. With the expanded catalog, both models returned the withheld item in the top three in 6 of 15 trials. A larger experiment would compare image embeddings against this baseline, using held-out pairwise choices from actual designers, ranking diversity and latency after each interaction.

This is a local concept. A production deployment would require real product data, authenticated project storage, a background generation queue and an evaluation set linked to designer decisions.
