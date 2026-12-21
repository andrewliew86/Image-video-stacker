# Transit Studio

[Open the app](https://andrewliew86.github.io/Image-video-stacker/index.html)

Review a short solar transit video and combine selected silhouettes at the original resolution. Try the simulated satellite demo or choose an H.264 MP4 in a WebCodecs-capable browser such as Chrome or Edge. Video processing stays on your device.

- Use the slider or arrow keys to move through frames. Press Space or Keep to select the current frame. Frame numbering starts at 1.
- Add individual numbers or ranges with the selection box. Zoom changes the preview only.
- Stack two or more frames using the minimum value of each RGB channel across the selection. This implements the same operation as ImageJ’s Min Intensity projection in JavaScript.
- Export the composite PNG or download selected PNGs and a CSV together.

Use short, steady clips. There is no automatic alignment. The browser version limits extraction to 3,000 frames or 350 MB of decoded PNGs, and mobile devices may need shorter clips.

## Build

The published index.html includes all dependencies. To rebuild in this directory with Node.js and Bash, run

```sh
npm install --no-save mediabunny@1.66.8 fflate@0.8.4 esbuild@0.28.2
bash build.sh
```

The HTML template is in page and the source logic is in app.js. [Mediabunny](https://github.com/Vanilagy/mediabunny) uses MPL 2.0. [fflate](https://github.com/101arrowz/fflate) uses MIT.
