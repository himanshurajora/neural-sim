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

// ----- training visualisation -----

// Prepare a canvas of a given size in screen pixels, sharp on any display.
function setupCanvas(id, width, height, pixelated) {
  const canvas = document.getElementById(id);
  const ratio = pixelated ? 1 : (window.devicePixelRatio || 1);
  const zoom = pixelated ? 2 : 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.width = width * zoom + "px";
  canvas.style.height = height * zoom + "px";
  canvas.style.background = "#fff";
  if (pixelated) canvas.style.imageRendering = "pixelated";
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  return ctx;
}

const CHART_W = 536, CHART_H = 200;
const lossCtx = setupCanvas("lossChart", CHART_W, CHART_H, false);
const TILE_GAP = 4, TILES_PER_ROW = 4;
const MAP_SIZE = TILES_PER_ROW * SIZE + (TILES_PER_ROW - 1) * TILE_GAP;
const weightsCtx = setupCanvas("weights", MAP_SIZE, MAP_SIZE, true);

// Line chart of the average loss. history holds one value per batch of
// examplesPerPoint examples.
function drawLossChart(history, examplesPerPoint) {
  const left = 40, right = 56, top = 12, bottom = 28;
  const plotW = CHART_W - left - right, plotH = CHART_H - top - bottom;
  const maxLoss = 0.8;
  const yOf = (loss) => top + plotH * (1 - Math.min(loss, maxLoss) / maxLoss);

  lossCtx.fillStyle = "#fff";
  lossCtx.fillRect(0, 0, CHART_W, CHART_H);
  lossCtx.font = "12px system-ui, sans-serif";
  lossCtx.textBaseline = "middle";
  lossCtx.lineWidth = 1;
  for (let step = 0; step <= 4; step++) {             // gridlines at 0, 0.2 ... 0.8
    const value = step * 0.2;
    lossCtx.strokeStyle = "#e6e6e6";
    lossCtx.beginPath();
    lossCtx.moveTo(left, yOf(value) + 0.5);
    lossCtx.lineTo(left + plotW, yOf(value) + 0.5);
    lossCtx.stroke();
    lossCtx.fillStyle = "#666";
    lossCtx.textAlign = "right";
    lossCtx.fillText(value.toFixed(1), left - 8, yOf(value));
  }
  lossCtx.textAlign = "left";
  lossCtx.fillText("0", left, CHART_H - 10);
  lossCtx.textAlign = "right";
  lossCtx.fillText((history.length * examplesPerPoint).toLocaleString() + " examples",
    left + plotW, CHART_H - 10);
  if (history.length === 0) return;

  const xOf = (n) => left + plotW * (history.length === 1 ? 1 : n / (history.length - 1));
  lossCtx.strokeStyle = "#257de0";
  lossCtx.lineWidth = 2;
  lossCtx.lineJoin = "round";
  lossCtx.beginPath();
  history.forEach((loss, n) => lossCtx.lineTo(xOf(n), yOf(loss)));
  lossCtx.stroke();

  const last = history[history.length - 1];           // mark and label the latest value
  lossCtx.fillStyle = "#257de0";
  lossCtx.beginPath();
  lossCtx.arc(left + plotW, yOf(last), 4, 0, 2 * Math.PI);
  lossCtx.fill();
  lossCtx.fillStyle = "#191919";
  lossCtx.textAlign = "left";
  lossCtx.fillText(last.toFixed(3), left + plotW + 10, yOf(last));
}

// One tile per hidden neuron. Each pixel shows what ink at that position does to
// the final answer through this neuron: red pushes toward "zero", blue pushes
// toward "not a zero", light grey means no effect.
function drawWeights(w1, w2) {
  const hiddenCount = w2.length;
  let biggest = 1e-9;
  for (let j = 0; j < hiddenCount; j++) {
    for (let i = 0; i < PIXELS; i++) {
      biggest = Math.max(biggest, Math.abs(w1[j * PIXELS + i] * w2[j]));
    }
  }

  const neutral = [239, 239, 239], red = [236, 70, 71], blue = [37, 125, 224];
  for (let j = 0; j < hiddenCount; j++) {
    const image = weightsCtx.createImageData(SIZE, SIZE);
    for (let i = 0; i < PIXELS; i++) {
      const value = w1[j * PIXELS + i] * w2[j] / biggest;        // -1 .. 1
      const strength = Math.sqrt(Math.abs(value));               // lift faint values
      const colour = value > 0 ? red : blue;
      for (let c = 0; c < 3; c++) {
        image.data[i * 4 + c] = neutral[c] + (colour[c] - neutral[c]) * strength;
      }
      image.data[i * 4 + 3] = 255;
    }
    weightsCtx.putImageData(image,
      (j % TILES_PER_ROW) * (SIZE + TILE_GAP),
      Math.floor(j / TILES_PER_ROW) * (SIZE + TILE_GAP));
  }
}