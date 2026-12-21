# Transit Studio

[Open Transit Studio](https://andrewliew86.github.io/Image-video-stacker/)

Combine frames of birds, aircraft, the ISS or other objects crossing the Sun or Moon. Try the simulated Sun and Moon demos with intentional drift, or choose a short H.264 MP4 in a browser with WebCodecs support. Video processing stays on your device.

1. Step with the arrow keys or slider. Ctrl+click a thumbnail or the single-frame preview to toggle that frame without losing earlier picks. On Mac use Command+click. You can also press Space or Keep to select frames, or add numbers and ranges such as 3,9,15-18. Frame numbering starts at 1.
2. Select drift correction and the appearance of the transiting object.
3. Stack at least two frames. Tap to focus the preview zoom. Save the full-size composite PNG. The ZIP contains original selected PNGs and a CSV with frame numbers, timestamps and, after stacking, applied translations.

## Drift correction

**Auto** matches the visible bright outline to the earliest selected frame. It detects the largest connected bright region and estimates whole-pixel translations from median differences between outline samples. It does not assume a full circle or centre the target. Keep the illuminated region fully visible against a darker sky. Review the reported frame shifts and inspect the result for double edges.

**Manual** works when the outline is clipped or ambiguous. Tap the same fixed crater, sunspot or other surface feature in every selected frame. Each tap also selects the frame. A green ring marks your point. Tap again to correct it. Use Fit to find a feature that has moved outside the zoomed preview. Avoid using the moving object as the landmark.

**Off** leaves every frame in place and is useful for steady clips or comparison. Neither alignment mode corrects field rotation, scale changes, atmospheric distortion or exposure changes. Areas beyond an individual frame are ignored in the projection. Overlays such as timestamps can shift along with the image.

## Projection

Use minimum intensity for dark silhouettes, including most ISS transits. Use maximum intensity for bright objects. These operations take the lowest or highest value in each RGB channel, like ImageJ Z Projection. The web app uses JavaScript. Preview zoom and thumbnail crops do not change the export dimensions.

The browser limits extraction to 3,000 frames or 350 MB of PNGs. Mobile devices may need shorter clips.

## Video export

Select at least two frames, adjust playback speed (0.5 to 60 fps), then choose **Create video**. Watch the looping preview and use the save link to download one pass. The speed control shows the hold time for each frame and the total duration. At 2 fps, four picks play for two seconds. Changing speed clears the old preview, so choose Create video again.

Frames play in capture order with equal durations, regardless of gaps between picks. The silent file contains only your chosen frames. Enable **Apply drift correction** to use the Auto or Manual settings without making a composite first. Translated frames have black padding where no source pixels exist.

The browser uses WebCodecs to encode H.264 MP4 when supported, with WebM as a fallback. Odd image dimensions are padded to even dimensions. Encoding support varies by browser and resolution.

## Build

The published index.html includes all dependencies. To rebuild with Node.js and Bash, run

```sh
npm install --no-save mediabunny@1.66.8 fflate@0.8.4 esbuild@0.28.2
bash build.sh
```

The template is in page, browser logic in app.js and registration in align.js. [Mediabunny](https://github.com/Vanilagy/mediabunny) uses MPL 2.0. [fflate](https://github.com/101arrowz/fflate) uses MIT.
