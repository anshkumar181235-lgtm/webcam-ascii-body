// Webcam -> ASCII Body Mirror (Pure Eco Edition + Neon Motion Trails, Edge Outline, Fire/Prism & Audio Glow)
// Keeps laptop cool & quiet: 24 FPS cap, 1x DPR, 320x240 camera, auto-pause when hidden.

const video = document.getElementById('webcam');
const asciiCanvas = document.getElementById('ascii-canvas');
const asciiCtx = asciiCanvas.getContext('2d', { alpha: false });
const sampleCanvas = document.getElementById('sample-canvas');
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

const stage = document.getElementById('stage');
const statusBadge = document.getElementById('status-badge');
const fpsLabel = document.getElementById('fps-label');
const camOverlay = document.getElementById('cam-overlay');
const camMsg = document.getElementById('cam-msg');
const retryCamBtn = document.getElementById('retry-cam-btn');

const camToggleBtn = document.getElementById('cam-toggle-btn');
const layoutBtn = document.getElementById('layout-btn');
const copyBtn = document.getElementById('copy-btn');
const snapBtn = document.getElementById('snap-btn');
const mirrorBtn = document.getElementById('mirror-btn');
const trailsBtn = document.getElementById('trails-btn');
const outlineBtn = document.getElementById('outline-btn');
const audioBtn = document.getElementById('audio-btn');
const modeBtns = document.querySelectorAll('.mode-btn');
const detailSlider = document.getElementById('detail-slider');
const contrastSlider = document.getElementById('contrast-slider');
const cutoffSlider = document.getElementById('cutoff-slider');

const RAMP_STANDARD = " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
const RAMP_MATRIX = " .,:;01i!|+=*#%01$@";
const SPARK_CHARS = ['*', '+', '✧', '•', '°', '✦'];

const TARGET_FPS = 24;
const FRAME_INTERVAL_MS = 1000 / TARGET_FPS;

const state = {
  mode: 'color',       // 'color' | 'matrix' | 'cyber' | 'fire' | 'rainbow' | 'mono'
  cols: 90,
  contrast: 1.3,
  cutoff: 22,
  mirrored: true,
  splitView: true,
  motionTrails: true,
  edgeOutline: false,
  audioGlow: false,
  cameraReady: false,
  cameraStream: null,
  lastAsciiText: ''
};

let demoTime = 0;
let lastFrameRender = 0;
let prevLuma = null;
const particles = [];
const MAX_PARTICLES = 120;

// Optional lightweight Audio-Reactive Glow state
let audioCtx = null;
let audioStream = null;
let audioAnalyser = null;
let audioData = null;
let audioPulse = 0;

function resizeAsciiCanvas() {
  const rect = asciiCanvas.parentElement.getBoundingClientRect();
  asciiCanvas.width = Math.max(320, Math.floor(rect.width));
  asciiCanvas.height = Math.max(240, Math.floor(rect.height));
}
window.addEventListener('resize', resizeAsciiCanvas);
resizeAsciiCanvas();

// ==================== AUDIO-REACTIVE GLOW ====================
async function toggleAudioGlow() {
  if (state.audioGlow) {
    state.audioGlow = false;
    audioPulse = 0;
    audioBtn.classList.remove('active');
    if (audioStream) {
      audioStream.getTracks().forEach((t) => t.stop());
      audioStream = null;
    }
    if (audioCtx) {
      try { audioCtx.close(); } catch (_) {}
      audioCtx = null;
    }
    audioAnalyser = null;
    return;
  }

  try {
    audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioCtx();
    const src = audioCtx.createMediaStreamSource(audioStream);
    audioAnalyser = audioCtx.createAnalyser();
    audioAnalyser.fftSize = 128;
    src.connect(audioAnalyser);
    audioData = new Uint8Array(audioAnalyser.frequencyBinCount);
    state.audioGlow = true;
    audioBtn.classList.add('active');
  } catch (_) {
    state.audioGlow = false;
    audioBtn.classList.remove('active');
  }
}

function sampleAudioPulse() {
  if (!state.audioGlow || !audioAnalyser || !audioData) {
    audioPulse *= 0.85;
    return 0;
  }
  audioAnalyser.getByteTimeDomainData(audioData);
  let sum = 0;
  for (let i = 0; i < audioData.length; i++) {
    const v = (audioData[i] - 128) / 128;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / audioData.length);
  const target = Math.min(1.0, rms * 4.2);
  audioPulse = audioPulse * 0.65 + target * 0.35;
  return audioPulse;
}

// ==================== LIGHTWEIGHT CAMERA CONTROL ====================
async function startCamera() {
  statusBadge.textContent = 'STARTING CAM...';
  camOverlay.classList.add('hidden');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 320 },
        height: { ideal: 240 },
        frameRate: { ideal: 24, max: 24 },
        facingMode: 'user'
      },
      audio: false
    });
    state.cameraStream = stream;
    video.srcObject = stream;
    await video.play();
    state.cameraReady = true;
    statusBadge.textContent = 'ECO LIVE CAM (24 FPS)';
    camToggleBtn.textContent = '⏹ Stop Cam';
  } catch (_) {
    state.cameraReady = false;
    statusBadge.textContent = 'DEMO BODY (ECO)';
    camMsg.textContent = 'Camera off or unavailable — click "Enable Camera" (showing animated demo body).';
    camOverlay.classList.remove('hidden');
    camToggleBtn.textContent = '🎥 Start Cam';
  }
}

function stopCamera() {
  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach((t) => t.stop());
    state.cameraStream = null;
  }
  video.srcObject = null;
  state.cameraReady = false;
  statusBadge.textContent = 'CAMERA STOPPED (ECO)';
  camToggleBtn.textContent = '🎥 Start Cam';
  camMsg.textContent = 'Camera stopped — laptop fan stays cool & quiet.';
  camOverlay.classList.remove('hidden');
}

function drawDemoBody(ctx, w, h, t) {
  ctx.fillStyle = '#06080d';
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5 + Math.sin(t * 1.4) * w * 0.08;
  const cy = h * 0.52;
  const waveL = Math.sin(t * 3.1) * 0.6;
  const waveR = Math.cos(t * 2.6) * 0.6;

  const grad = ctx.createLinearGradient(0, h * 0.15, 0, h * 0.9);
  grad.addColorStop(0, '#ffd8a8');
  grad.addColorStop(0.45, '#5ce1e6');
  grad.addColorStop(1, '#9d4edd');
  ctx.strokeStyle = grad;
  ctx.fillStyle = grad;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.arc(cx, cy - h * 0.28, h * 0.095, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = h * 0.14;
  ctx.beginPath();
  ctx.moveTo(cx, cy - h * 0.14);
  ctx.lineTo(cx, cy + h * 0.16);
  ctx.stroke();

  ctx.lineWidth = h * 0.055;
  ctx.beginPath();
  ctx.moveTo(cx - h * 0.09, cy - h * 0.11);
  ctx.lineTo(cx - h * 0.28, cy - h * 0.17 + waveL * h * 0.16);
  ctx.moveTo(cx + h * 0.09, cy - h * 0.11);
  ctx.lineTo(cx + h * 0.28, cy - h * 0.17 + waveR * h * 0.16);
  ctx.stroke();

  ctx.lineWidth = h * 0.065;
  ctx.beginPath();
  ctx.moveTo(cx - h * 0.05, cy + h * 0.16);
  ctx.lineTo(cx - h * 0.11, cy + h * 0.42);
  ctx.moveTo(cx + h * 0.05, cy + h * 0.16);
  ctx.lineTo(cx + h * 0.11, cy + h * 0.42);
  ctx.stroke();
}

function getSparkColor(mode, hueShift) {
  if (mode === 'matrix') return '#5cff9d';
  if (mode === 'fire') return '#ffae34';
  if (mode === 'cyber') return hueShift > 0.5 ? '#00f5d4' : '#ff3ca6';
  if (mode === 'rainbow') return `hsl(${Math.round(hueShift * 360)}, 95%, 68%)`;
  return '#72efdd';
}

let fpsSmooth = 24;

function renderFrame(now) {
  requestAnimationFrame(renderFrame);
  if (document.hidden) return;

  const elapsed = now - lastFrameRender;
  if (elapsed < FRAME_INTERVAL_MS) return;
  lastFrameRender = now;

  const dt = Math.min(0.1, elapsed / 1000);
  demoTime += dt;
  fpsSmooth = fpsSmooth * 0.88 + (1 / Math.max(0.01, dt)) * 0.12;
  fpsLabel.textContent = `${Math.round(fpsSmooth)} FPS (ECO)`;

  const w = asciiCanvas.width;
  const h = asciiCanvas.height;
  if (w < 10 || h < 10) return;

  const cols = state.cols;
  const cellW = w / cols;
  const cellH = cellW * 1.68;
  const rows = Math.max(16, Math.floor(h / cellH));

  if (sampleCanvas.width !== cols || sampleCanvas.height !== rows) {
    sampleCanvas.width = cols;
    sampleCanvas.height = rows;
    prevLuma = new Float32Array(cols * rows);
  }

  sampleCtx.save();
  if (state.cameraReady && video.readyState >= 2) {
    if (state.mirrored) {
      sampleCtx.translate(cols, 0);
      sampleCtx.scale(-1, 1);
    }
    sampleCtx.drawImage(video, 0, 0, cols, rows);
  } else {
    drawDemoBody(sampleCtx, cols, rows, demoTime);
  }
  sampleCtx.restore();

  const imgData = sampleCtx.getImageData(0, 0, cols, rows).data;
  const pulse = sampleAudioPulse();

  // Compute current luma grid once (fast for Edge Outline + Motion Trails)
  const currLuma = new Float32Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) {
    const p = i * 4;
    currLuma[i] = 0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2];
  }

  // Clear ASCII canvas (subtle audio-reactive tint if active)
  asciiCtx.fillStyle = pulse > 0.15 ? `rgb(${Math.round(4 + pulse * 18)},${Math.round(6 + pulse * 10)},${Math.round(12 + pulse * 26)})` : '#030508';
  asciiCtx.fillRect(0, 0, w, h);
  asciiCtx.textBaseline = 'top';
  asciiCtx.font = `700 ${Math.max(7, Math.round(cellH * 0.95))}px "Cascadia Code", "Consolas", monospace`;

  const ramp = state.mode === 'matrix' ? RAMP_MATRIX : RAMP_STANDARD;
  const rampMax = ramp.length - 1;
  const contrast = state.contrast + pulse * 0.45;
  const cutoff = state.cutoff;

  const lines = [];
  let spawnedThisFrame = 0;

  for (let y = 0; y < rows; y++) {
    let lineStr = '';
    const py = y * cellH;
    for (let x = 0; x < cols; x++) {
      const cellIdx = y * cols + x;
      const idx = cellIdx * 4;

      // Spawn neon motion trail particle on significant pixel movement!
      if (state.motionTrails && prevLuma && spawnedThisFrame < 10 && particles.length < MAX_PARTICLES) {
        const diff = Math.abs(currLuma[cellIdx] - prevLuma[cellIdx]);
        if (diff > 34 && Math.random() < 0.22) {
          particles.push({
            x: x * cellW,
            y: py,
            vx: (Math.random() - 0.5) * 2.2,
            vy: -0.9 - Math.random() * 1.8,
            life: 1.0,
            ch: SPARK_CHARS[Math.floor(Math.random() * SPARK_CHARS.length)],
            color: getSparkColor(state.mode, (x / cols + demoTime * 0.3) % 1)
          });
          spawnedThisFrame++;
        }
      }

      let r = imgData[idx];
      let g = imgData[idx + 1];
      let b = imgData[idx + 2];

      let lum;
      if (state.edgeOutline) {
        // Fast Sobel-lite edge outline for hacker silhouette mode
        const right = x + 1 < cols ? currLuma[cellIdx + 1] : currLuma[cellIdx];
        const down = y + 1 < rows ? currLuma[cellIdx + cols] : currLuma[cellIdx];
        const edge = (Math.abs(currLuma[cellIdx] - right) + Math.abs(currLuma[cellIdx] - down)) * 2.4;
        lum = Math.min(255, edge * contrast);
      } else {
        r = Math.max(0, Math.min(255, (r - 128) * contrast + 128));
        g = Math.max(0, Math.min(255, (g - 128) * contrast + 128));
        b = Math.max(0, Math.min(255, (b - 128) * contrast + 128));
        lum = 0.299 * r + 0.587 * g + 0.114 * b;
      }

      if (lum < cutoff) {
        lineStr += ' ';
        continue;
      }

      const norm = Math.min(1, (lum - cutoff) / Math.max(1, 255 - cutoff) + pulse * 0.18);
      const ch = ramp[Math.min(rampMax, Math.floor(norm * rampMax))];
      lineStr += ch;

      if (state.mode === 'color') {
        if (state.edgeOutline) {
          asciiCtx.fillStyle = `rgb(${Math.min(255, Math.round(r * 1.3 + 40))},${Math.min(255, Math.round(g * 1.3 + 40))},${Math.min(255, Math.round(b * 1.3 + 40))})`;
        } else {
          asciiCtx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
        }
      } else if (state.mode === 'matrix') {
        asciiCtx.fillStyle = `rgb(${Math.round(norm * 65)},${Math.min(255, Math.round(75 + norm * 180))},${Math.round(norm * 90)})`;
      } else if (state.mode === 'cyber') {
        asciiCtx.fillStyle = `rgb(${Math.min(255, Math.round(65 + (1 - norm) * 190))},${Math.min(255, Math.round(norm * 245))},${Math.min(255, Math.round(165 + norm * 90))})`;
      } else if (state.mode === 'fire') {
        const fr = Math.min(255, Math.round(120 + norm * 135));
        const fg = Math.min(255, Math.round(Math.pow(norm, 1.4) * 235));
        const fb = Math.min(255, Math.round(Math.pow(norm, 3.0) * 180));
        asciiCtx.fillStyle = `rgb(${fr},${fg},${fb})`;
      } else if (state.mode === 'rainbow') {
        const hue = Math.round(((x / cols) * 240 + (y / rows) * 90 + demoTime * 65) % 360);
        asciiCtx.fillStyle = `hsl(${hue}, 92%, ${Math.round(32 + norm * 42)}%)`;
      } else {
        const v = Math.min(255, Math.round(65 + norm * 190));
        asciiCtx.fillStyle = `rgb(${v},${v},${v})`;
      }

      asciiCtx.fillText(ch, x * cellW, py);
    }
    lines.push(lineStr);
  }
  state.lastAsciiText = lines.join('\n');
  prevLuma = currLuma;

  // Draw & update glowing Neon Motion Trail particles
  if (particles.length > 0) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life -= 0.075;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      asciiCtx.globalAlpha = pt.life;
      asciiCtx.fillStyle = pt.color;
      asciiCtx.fillText(pt.ch, pt.x, pt.y);
    }
    asciiCtx.globalAlpha = 1.0;
  }
}

// ==================== UI EVENTS ====================
modeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    modeBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.mode = btn.dataset.mode;
  });
});

trailsBtn.addEventListener('click', () => {
  state.motionTrails = !state.motionTrails;
  trailsBtn.classList.toggle('active', state.motionTrails);
});

outlineBtn.addEventListener('click', () => {
  state.edgeOutline = !state.edgeOutline;
  outlineBtn.classList.toggle('active', state.edgeOutline);
});

audioBtn.addEventListener('click', toggleAudioGlow);

camToggleBtn.addEventListener('click', () => {
  if (state.cameraReady) {
    stopCamera();
  } else {
    startCamera();
  }
});

detailSlider.addEventListener('input', (e) => { state.cols = Number(e.target.value); });
contrastSlider.addEventListener('input', (e) => { state.contrast = Number(e.target.value) / 100; });
cutoffSlider.addEventListener('input', (e) => { state.cutoff = Number(e.target.value); });

mirrorBtn.addEventListener('click', () => {
  state.mirrored = !state.mirrored;
  mirrorBtn.classList.toggle('active', state.mirrored);
  video.classList.toggle('unmirrored', !state.mirrored);
});

layoutBtn.addEventListener('click', () => {
  state.splitView = !state.splitView;
  stage.classList.toggle('split', state.splitView);
  stage.classList.toggle('ascii-only', !state.splitView);
  layoutBtn.textContent = state.splitView ? '◫ Split View' : '⬜ Full ASCII';
  setTimeout(resizeAsciiCanvas, 40);
});

copyBtn.addEventListener('click', async () => {
  if (!state.lastAsciiText) return;
  try {
    await navigator.clipboard.writeText(state.lastAsciiText);
    const old = copyBtn.textContent;
    copyBtn.textContent = '✅ Copied!';
    setTimeout(() => { copyBtn.textContent = old; }, 1400);
  } catch (_) {}
});

snapBtn.addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = `ascii-body-${Date.now()}.png`;
  link.href = asciiCanvas.toDataURL('image/png');
  link.click();
});

retryCamBtn.addEventListener('click', startCamera);

startCamera();
requestAnimationFrame(renderFrame);
