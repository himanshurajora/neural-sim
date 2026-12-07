// canvas.js: everything that touches the 2D canvas. Loads before index.js.

const SIZE = 64;              // images are 64 x 64 pixels
const PIXELS = SIZE * SIZE;   // so each image is 4,096 numbers

const drawCanvas = document.getElementById("draw");
const drawCtx = drawCanvas.getContext("2d", { willReadFrequently: true });
const previewCtx = document.getElementById("preview").getContext("2d");

// Every stroke the user drew, as a list of [x, y] points.
let strokes = [];

// A hidden canvas used to redraw the strokes at a standard size and position.
const normCanvas = document.createElement("canvas");
normCanvas.width = SIZE;
normCanvas.height = SIZE;
const normCtx = normCanvas.getContext("2d", { willReadFrequently: true });

// Wipe the drawing area back to black.
function clearDrawing() {
  strokes = [];
  drawCtx.fillStyle = "#000";
  drawCtx.fillRect(0, 0, SIZE, SIZE);
}

// What the user drew, as 4,096 numbers: 1 = ink, 0 = empty.
// The drawing is first moved to the centre and resized to 40 pixels across,
// so it has the same position and size as the training images.
function getDrawnPixels() {
  const pixels = new Float32Array(PIXELS);
  const points = strokes.flat();
  if (points.length === 0) return pixels;

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  let scaleX = 40 / Math.max(maxX - minX, 1);
  let scaleY = 40 / Math.max(maxY - minY, 1);
  scaleX = Math.min(scaleX, 3 * scaleY);      // do not stretch thin shapes too far
  scaleY = Math.min(scaleY, 3 * scaleX);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  normCtx.fillStyle = "#000";
  normCtx.fillRect(0, 0, SIZE, SIZE);
  normCtx.strokeStyle = "#fff";
  normCtx.lineWidth = 3;
  normCtx.lineCap = "round";
  normCtx.lineJoin = "round";
  for (const stroke of strokes) {
    normCtx.beginPath();
    for (const [x, y] of stroke) {
      normCtx.lineTo(SIZE / 2 + (x - midX) * scaleX, SIZE / 2 + (y - midY) * scaleY);
    }
    normCtx.stroke();
  }

  const rgba = normCtx.getImageData(0, 0, SIZE, SIZE).data;
  for (let i = 0; i < PIXELS; i++) {
    pixels[i] = rgba[i * 4] > 127 ? 1 : 0;
  }
  return pixels;
}

// Display any 4,096-number image on the preview canvas.
function showPixels(pixels) {
  const image = previewCtx.createImageData(SIZE, SIZE);
  for (let i = 0; i < PIXELS; i++) {
    const v = pixels[i] * 255;
    image.data[i * 4] = v;
    image.data[i * 4 + 1] = v;
    image.data[i * 4 + 2] = v;
    image.data[i * 4 + 3] = 255;
  }
  previewCtx.putImageData(image, 0, 0);
}

// ----- drawing with mouse, pen or finger -----
let isDrawing = false;
let lastX = 0;
let lastY = 0;

function pointerPosition(event) {
  const rect = drawCanvas.getBoundingClientRect();
  return [
    (event.clientX - rect.left) * SIZE / rect.width,
    (event.clientY - rect.top) * SIZE / rect.height,
  ];
}

function strokeTo(x, y) {
  drawCtx.strokeStyle = "#fff";
  drawCtx.lineWidth = 3;
  drawCtx.lineCap = "round";
  drawCtx.beginPath();
  drawCtx.moveTo(lastX, lastY);
  drawCtx.lineTo(x, y);
  drawCtx.stroke();
  lastX = x;
  lastY = y;
}

drawCanvas.addEventListener("pointerdown", (event) => {
  isDrawing = true;
  drawCanvas.setPointerCapture(event.pointerId);
  [lastX, lastY] = pointerPosition(event);
  strokes.push([[lastX, lastY]]);
  strokeTo(lastX, lastY);
});

drawCanvas.addEventListener("pointermove", (event) => {
  if (!isDrawing) return;
  const [x, y] = pointerPosition(event);
  strokes[strokes.length - 1].push([x, y]);
  strokeTo(x, y);
});

function stopDrawing() {
  if (!isDrawing) return;
  isDrawing = false;
  // index.js may define onDrawEnd() later to react to a finished stroke.
  if (typeof onDrawEnd === "function") onDrawEnd();
}
drawCanvas.addEventListener("pointerup", stopDrawing);
drawCanvas.addEventListener("pointercancel", stopDrawing);

document.getElementById("clear").addEventListener("click", clearDrawing);
clearDrawing();