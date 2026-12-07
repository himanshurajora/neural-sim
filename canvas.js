
const SIZE = 64;
const PIXELS = SIZE * SIZE;   

const drawCanvas = document.getElementById("draw");
const drawCtx = drawCanvas.getContext("2d", { willReadFrequently: true });
const previewCtx = document.getElementById("preview").getContext("2d");

function clearDrawing() {
  drawCtx.fillStyle = "#000";
  drawCtx.fillRect(0, 0, SIZE, SIZE);
}

function getDrawnPixels() {
  const rgba = drawCtx.getImageData(0, 0, SIZE, SIZE).data;
  const pixels = new Float32Array(PIXELS);
  for (let i = 0; i < PIXELS; i++) {
    pixels[i] = rgba[i * 4] > 127 ? 1 : 0;
  }
  return pixels;
}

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
  strokeTo(lastX, lastY);
});

drawCanvas.addEventListener("pointermove", (event) => {
  if (!isDrawing) return;
  const [x, y] = pointerPosition(event);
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