const canvas = document.querySelector("#particles");
const ctx = canvas.getContext("2d");
const spectrum = document.querySelector("#spectrum");
const spectrumCtx = spectrum.getContext("2d");
const hero = document.querySelector(".hero-media");
const leaks = document.querySelectorAll(".light-leak");
const heroCopy = document.querySelector(".hero-copy");
const musicToggle = document.querySelector(".music-toggle");
const track = document.querySelector("#track");
const cursorArrow = document.querySelector(".cursor-arrow");
const cursorTrails = document.querySelector(".cursor-trails");

let particles = [];
let width = 0;
let height = 0;
let pointerX = 0;
let pointerY = 0;
let spectrumWidth = 0;
let spectrumHeight = 0;
let spectrumMode = "idle";
let spectrumAnimating = false;
let audioContext;
let analyser;
let spectrumData;
let mediaSource;
let lastTrailTime = 0;

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  const count = Math.max(44, Math.floor((width * height) / 22000));
  particles = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    size: Math.random() * 1.8 + 0.4,
    speed: Math.random() * 0.35 + 0.12,
    alpha: Math.random() * 0.55 + 0.18,
  }));

  resizeSpectrum();
}

function resizeSpectrum() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const rect = spectrum.getBoundingClientRect();
  spectrumWidth = Math.max(1, Math.floor(rect.width));
  spectrumHeight = Math.max(1, Math.floor(rect.height));
  spectrum.width = Math.floor(spectrumWidth * ratio);
  spectrum.height = Math.floor(spectrumHeight * ratio);
  spectrumCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  for (const dot of particles) {
    dot.y -= dot.speed;
    dot.x += Math.sin((dot.y + dot.size) * 0.012) * 0.16;

    if (dot.y < -8) {
      dot.y = height + 8;
      dot.x = Math.random() * width;
    }

    ctx.beginPath();
    ctx.fillStyle = `rgba(255, 230, 174, ${dot.alpha})`;
    ctx.shadowColor = "rgba(56, 217, 255, 0.5)";
    ctx.shadowBlur = 8;
    ctx.arc(dot.x, dot.y, dot.size, 0, Math.PI * 2);
    ctx.fill();
  }

  requestAnimationFrame(draw);
}

function parallax(event) {
  pointerX = (event.clientX / window.innerWidth - 0.5) * 2;
  pointerY = (event.clientY / window.innerHeight - 0.5) * 2;

  hero.style.transform = `translate(${pointerX * -8}px, ${pointerY * -5}px) scale(1.035)`;
  leaks.forEach((leak, index) => {
    const strength = index === 0 ? 14 : -10;
    leak.style.translate = `${pointerX * strength}px ${pointerY * strength}px`;
  });

  cursorArrow.style.opacity = "1";
  cursorArrow.animate(
    {
      transform: `translate3d(${event.clientX}px, ${event.clientY}px, 0) translate(-2px, -2px)`,
    },
    { duration: 80, fill: "forwards", easing: "linear" }
  );

  spawnCursorParticle(event.clientX, event.clientY);
}

function spawnCursorParticle(x, y) {
  const now = performance.now();
  if (now - lastTrailTime < 34) {
    return;
  }

  lastTrailTime = now;
  const particle = document.createElement("span");
  particle.className = "cursor-particle";
  particle.style.setProperty("--x", `${x + Math.random() * 8 - 4}px`);
  particle.style.setProperty("--y", `${y + Math.random() * 8 - 4}px`);
  particle.style.setProperty("--dx", `${Math.random() * 26 - 13}px`);
  particle.style.setProperty("--dy", `${Math.random() * 22 - 4}px`);
  cursorTrails.appendChild(particle);
  particle.addEventListener("animationend", () => particle.remove(), { once: true });
}

function drawSpectrum() {
  spectrumAnimating = true;
  spectrumCtx.clearRect(0, 0, spectrumWidth, spectrumHeight);

  const bars = 48;
  const gap = 3;
  const barWidth = (spectrumWidth - gap * (bars - 1)) / bars;

  if (spectrumMode === "audio" && analyser) {
    analyser.getByteFrequencyData(spectrumData);
  }

  for (let index = 0; index < bars; index += 1) {
    const dataIndex = Math.floor((index / bars) * (spectrumData?.length || bars));
    const liveValue = spectrumData ? spectrumData[dataIndex] / 255 : 0;
    const fallbackValue =
      0.26 +
      Math.sin(Date.now() * 0.004 + index * 0.54) * 0.24 +
      Math.sin(Date.now() * 0.002 + index * 0.18) * 0.18;
    const value = spectrumMode === "audio" ? liveValue : Math.max(0.08, fallbackValue);
    const barHeight = Math.max(4, value * spectrumHeight * 0.9);
    const x = index * (barWidth + gap);
    const y = (spectrumHeight - barHeight) / 2;

    const gradient = spectrumCtx.createLinearGradient(0, y, 0, y + barHeight);
    gradient.addColorStop(0, "rgba(255, 232, 184, 0.95)");
    gradient.addColorStop(0.55, "rgba(214, 155, 82, 0.82)");
    gradient.addColorStop(1, "rgba(143, 199, 215, 0.55)");

    spectrumCtx.fillStyle = gradient;
    spectrumCtx.shadowColor = "rgba(255, 210, 122, 0.55)";
    spectrumCtx.shadowBlur = 10;
    spectrumCtx.fillRect(x, y, Math.max(2, barWidth), barHeight);
  }

  if (spectrumMode !== "idle") {
    requestAnimationFrame(drawSpectrum);
  } else {
    spectrumAnimating = false;
  }
}

async function toggleMusic() {
  heroCopy.classList.add("music-on");
  resizeSpectrum();

  if (!track.paused) {
    track.pause();
    musicToggle.textContent = "Play Music";
    spectrumMode = "fallback";
    return;
  }

  spectrumMode = "fallback";
  if (!spectrumAnimating) {
    drawSpectrum();
  }

  try {
    await track.play();
    musicToggle.textContent = "Pause Music";
  } catch (error) {
    spectrumMode = "fallback";
    musicToggle.textContent = "Play Music";
    return;
  }

  try {
    if (!audioContext) {
      audioContext = new AudioContext();
    }

    if (!analyser) {
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 128;
      spectrumData = new Uint8Array(analyser.frequencyBinCount);
    }

    if (!mediaSource) {
      mediaSource = audioContext.createMediaElementSource(track);
      mediaSource.connect(analyser);
      analyser.connect(audioContext.destination);
    }

    await audioContext.resume();
    spectrumMode = "audio";
  } catch (error) {
    spectrumMode = "fallback";
  }
}

document.querySelectorAll("a, button").forEach((item) => {
  item.addEventListener("pointerenter", () => cursorArrow.classList.add("is-active"));
  item.addEventListener("pointerleave", () => cursorArrow.classList.remove("is-active"));
});

track.addEventListener("ended", () => {
  musicToggle.textContent = "Play Music";
  spectrumMode = "fallback";
});

track.addEventListener("error", () => {
  spectrumMode = "fallback";
});

window.addEventListener("resize", resize);
window.addEventListener("pointermove", parallax);
musicToggle.addEventListener("click", toggleMusic);

resize();
draw();
