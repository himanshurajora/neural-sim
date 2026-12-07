// ---------- Step 1: training data ----------

// A random number between min and max.
function rand(min, max) {
  return min + Math.random() * (max - min);
}

// A ring. closed = true is a "0"; closed = false has a piece cut out.
// A ring. closed = true is a "0"; closed = false has a piece cut out.
function makeRing(closed) {
  const pixels = new Float32Array(PIXELS); // starts as all zeros
  const cx = rand(30, 34); // centre, near the middle
  const cy = rand(30, 34);
  const radius = rand(18, 22);
  const thickness = rand(2, 4);
  const squash = rand(0.8, 1.25); // below 1 = tall oval, above 1 = wide oval
  const gapCentre = rand(-Math.PI, Math.PI); // direction of the gap
  const gapWidth = rand(0.45, 2.1); // radians, about 25 to 120 degrees
  const lumpSize = [rand(0, 0.15), rand(0, 0.15), rand(0, 0.08)]; // strength of 2, 3 and 4 lumps
  const lumpTurn = [rand(0, 6.28), rand(0, 6.28), rand(0, 6.28)]; // where the lumps sit
  // The furthest the ring's ink can be from the plain circle.
  const reach =
    radius * (lumpSize[0] + lumpSize[1] + lumpSize[2]) + thickness / 2;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = (x - cx) / squash;
      const dy = y - cy;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (Math.abs(distance - radius) > reach) continue; // too far away to matter

      const angle = Math.atan2(y - cy, x - cx);
      let r = radius; // the radius varies with the angle
      for (let k = 0; k < 3; k++)
        r += radius * lumpSize[k] * Math.sin((k + 2) * angle + lumpTurn[k]);
      if (Math.abs(distance - r) > thickness / 2) continue; // not on the ring

      if (!closed) {
        let diff = Math.abs(angle - gapCentre);
        if (diff > Math.PI) diff = 2 * Math.PI - diff;
        if (diff < gapWidth / 2) continue; // inside the gap
      }
      pixels[y * SIZE + x] = 1;
    }
  }
  return pixels;
}

// Draw one random straight line into an existing image.
function addLine(pixels) {
  const x1 = rand(5, 59),
    y1 = rand(5, 59);
  const x2 = rand(5, 59),
    y2 = rand(5, 59);
  const thickness = rand(2, 4);
  const vx = x2 - x1,
    vy = y2 - y1;
  const lengthSquared = vx * vx + vy * vy + 1e-9;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let t = ((x - x1) * vx + (y - y1) * vy) / lengthSquared;
      t = Math.max(0, Math.min(1, t));
      const distance = Math.hypot(x - (x1 + t * vx), y - (y1 + t * vy));
      if (distance < thickness / 2) pixels[y * SIZE + x] = 1;
    }
  }
}

// One training example: an image plus the correct answer.
// label 1 = closed zero (true), label 0 = anything else (false).
function makeExample() {
  if (Math.random() < 0.5) {
    return { pixels: makeRing(true), label: 1 };
  }
  const kind = Math.random();
  if (kind < 0.5) {
    return { pixels: makeRing(false), label: 0 }; // open ring
  }
  const pixels = new Float32Array(PIXELS);
  addLine(pixels); // one line...
  if (kind > 0.75) addLine(pixels); // ...or two
  return { pixels, label: 0 };
}

const HIDDEN = 16;

// The weights: everything the network knows lives in these numbers.
const w1 = new Float32Array(HIDDEN * PIXELS); // hidden neuron j, pixel i: w1[j * PIXELS + i]
const b1 = new Float32Array(HIDDEN);
const w2 = new Float32Array(HIDDEN);
let b2 = 0;

for (let k = 0; k < w1.length; k++) w1[k] = rand(-0.035, 0.035);
for (let j = 0; j < HIDDEN; j++) w2[j] = rand(-0.17, 0.17);

const hidden = new Float32Array(HIDDEN); // the hidden neurons' latest outputs

// Forward pass: 4,096 pixels in, one probability out.
function forward(pixels) {
  for (let j = 0; j < HIDDEN; j++) {
    let sum = b1[j];
    for (let i = 0; i < PIXELS; i++) sum += pixels[i] * w1[j * PIXELS + i];
    hidden[j] = Math.max(0, sum); // ReLU
  }
  let z = b2;
  for (let j = 0; j < HIDDEN; j++) z += hidden[j] * w2[j];
  return 1 / (1 + Math.exp(-z)); // sigmoid
}

// Show a fresh example, its label, and the network's output for it.
// function showExample() {
//   const example = makeExample();
//   showPixels(example.pixels);
//   document.getElementById("sampleLabel").textContent =
//     "Label: " + example.label + "   Network output: " + forward(example.pixels).toFixed(3);
// }
// document.getElementById("sample").addEventListener("click", showExample);
// showExample();
// ------------
// ---------- Step 3: learning from one example ----------

const RATE = 0.01; // learning rate: how big each correction is

// Look at one example, then nudge every weight to make the output less wrong.
// Returns the loss: how wrong the network was before the nudge.
function learn(pixels, label) {
  const output = forward(pixels);
  const error = output - label; // positive = too high, negative = too low

  for (let j = 0; j < HIDDEN; j++) {
    if (hidden[j] === 0) continue; // a silent neuron had no say, so no blame
    const hiddenError = error * w2[j]; // this neuron's share of the error
    w2[j] -= RATE * error * hidden[j];
    b1[j] -= RATE * hiddenError;
    for (let i = 0; i < PIXELS; i++)
      w1[j * PIXELS + i] -= RATE * hiddenError * pixels[i];
  }
  b2 -= RATE * error;

  return -Math.log((label === 1 ? output : 1 - output) + 1e-7);
}

// Show an example, its label, and the network's output for it.
let current = makeExample();

function showCurrent() {
  showPixels(current.pixels);
  document.getElementById("sampleLabel").textContent =
    "Label: " +
    current.label +
    "   Network output: " +
    forward(current.pixels).toFixed(3);
}

document.getElementById("sample").addEventListener("click", () => {
  current = makeExample();
  showCurrent();
});
document.getElementById("learn").addEventListener("click", () => {
  learn(current.pixels, current.label);
  showCurrent();
});
showCurrent();

// ---------- Step 4: training ----------

// Fraction of fresh, never-seen examples the network gets right.
function accuracy(count) {
  let correct = 0;
  for (let n = 0; n < count; n++) {
    const example = makeExample();
    if (forward(example.pixels) > 0.5 === (example.label === 1)) correct++;
  }
  return correct / count;
}

const trainButton = document.getElementById("train");
const lossHistory = [];
let seen = 0;

// Learn from 500 fresh examples, report, then schedule the next 500.
function trainChunk() {
  let loss = 0;
  for (let n = 0; n < 500; n++) {
    const example = makeExample();
    loss += learn(example.pixels, example.label);
  }
  seen += 500;
  lossHistory.push(loss / 500);
  drawLossChart(lossHistory, 500); // from canvas.js
  drawWeights(w1, w2); // from canvas.js
  let text =
    "Examples seen: " + seen + "   Average loss: " + (loss / 500).toFixed(3);

  if (seen % 40000 !== 0) {
    requestAnimationFrame(trainChunk); // let the page redraw, then continue
  } else {
    text +=
      "   Accuracy on 1,000 new examples: " +
      (accuracy(1000) * 100).toFixed(1) +
      "%";
    trainButton.disabled = false;
    showCurrent();
  }
  document.getElementById("status").textContent = text;
}

trainButton.addEventListener("click", () => {
  trainButton.disabled = true;
  trainChunk();
});

// ---------- Step 5: predicting a hand-drawn image ----------

document.getElementById("predict").addEventListener("click", () => {
  const pixels = getDrawnPixels();
  const output = forward(pixels);
  document.getElementById("result").textContent =
    (output > 0.5 ? "true" : "false") + "   (output " + output.toFixed(3) + ")";
  showPixels(pixels); // show what the network actually received
  document.getElementById("sampleLabel").textContent =
    "Your drawing, as the network saw it";
});

// ---------- Step 6: show the visualisation before any training ----------

drawLossChart(lossHistory, 500);
drawWeights(w1, w2);