# Forma — visual preference discovery

A local furniture discovery prototype for the Scour design brief. The twelve original concept photographs are AI-generated studies, with procedural Three.js interpretations. They are an illustrative catalog, not listings from Scour.

## Run

Use Node 22.19+ and npm. Install the frontend with `npm ci`, then run `npm run dev` and open http://127.0.0.1:3037. For the production server run `npm run build` followed by `npm start`. Use a WebGL 2 browser with WebM support. The desktop wrapper starts its own production server with `npm run desktop` after the build. Stop the standalone server first.

Strapi is optional. The studio has a local starter catalog when the CMS is offline. To run the editable catalog, use these commands from the repository root:

```
npm ci --prefix cms --legacy-peer-deps
node cms/setup.mjs
npm run develop --prefix cms
```

Run setup once. It creates local secrets and the upload folder. Strapi seeds the twelve pieces and exposes read-only catalog access on loopback. Open http://127.0.0.1:1337/admin to administer names, materials and finishes. Keep the slot numbers fixed. The frontend fetches this catalog through the Next.js API.

## Electron and local Codex

Choose **Combine** on the reference board, select up to three images and choose **Generate preview**. The animation simulates generation. The demo matches the selected furniture shapes to one of three prebuilt 3D studies. Rotate the result, try different references or save the study to the local board.

Live generation requires the Electron window and a local Codex CLI connection.

1. Install Node.js, npm and the Codex CLI. Run `codex login` and check `codex login status`.
2. From the repository root, run `npm ci` and `npm run build`.
3. Stop any standalone server on port 3037. Run `npm run desktop` to start Electron and its local server.
4. Open a reference, choose **Explore in 3D**, then **Generate**. Choose an image or a 3D variation. Set `FORMA_CODEX_MODEL` if your account uses a different model.

## Explore

- Drag the background to pan, scroll to zoom, and move individual references by dragging them. Select a reference to inspect, resize, save or remove it. Use Compare to pick either image, both or neither. Direction and palette choices are optional.
- Taste profile shows recommendations, lets you remove individual signals and supports resetting the session. Selections are saved in browser local storage.
- Explore in 3D lets you rotate a study, change its proportions and finish, or record a six-second WebM. Reels animate the model and play a recorded loop when ready. Swipe right to save and left to pass.
- Generate calls the local Codex CLI on demand. Install and sign into Codex first. Set `FORMA_CODEX_MODEL` to a model available in your account. Image generation requires the CLI's built-in image tool. The 3D path uses the selected image and a constrained JSON description of one of the twelve shapes. The renderer builds the geometry locally without evaluating generated JavaScript. Generated images and intermediate files stay under the ignored .local directory. Generation transmits the selected reference and brief to Codex. Run this service only on a trusted local machine.

## Ranking experiment

The browser samples a 32×32 image and computes a 49-component descriptor from spatial RGB contrast and local luminance changes. The background estimate comes from the top-left cell. This is a deliberately small visual baseline. It can confuse the lighting or background with the furniture.

The mean baseline uses a normalized signed sum of preference vectors. The hybrid uses 45% mean similarity and 55% similarity to the nearest positive example. This preserves distinct tastes when a designer likes two visually different pieces. Choices have weights of +1 and −0.75. Saves get +1.4, passes −1 and watch time contributes at most +0.35 per reel. Palette, text and 3D finish/shape contribute small additional signals. The pair selector favors unseen pieces, periodically contrasting the leading match with a distant example.

Run `npm test` for the behavior checks and `node tests/compare.mjs` for a leave-one-out comparison on four synthetic profiles. Both models returned the withheld item in the top three in 8 of 15 trials. That small test does not establish a preference accuracy improvement. The hybrid is useful for retaining distinct examples. A larger experiment would compare image embeddings against this baseline, using held-out pairwise choices from actual designers, ranking diversity and latency after each interaction.

This is a local concept. A production deployment would require real product data, authenticated project storage, a background generation queue and an evaluation set linked to designer decisions.
