(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const fpsEl = document.getElementById('fps-counter');
  const sizeEl = document.getElementById('canvas-size');

  const state = {
    width: 960,
    height: 540,
    dpr: 1,
    time: 0,
    lastFrameTime: 0,
    fpsFrames: 0,
    fpsElapsed: 0,
    pointer: {
      x: 480,
      y: 270,
      active: false,
    },
    emitters: [
      { xRatio: 0.34, yRatio: 0.5, phase: 0 },
      { xRatio: 0.66, yRatio: 0.5, phase: Math.PI * 0.5 },
    ],
  };

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    state.width = width;
    state.height = height;
    state.dpr = dpr;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!state.pointer.active) {
      state.pointer.x = width * 0.5;
      state.pointer.y = height * 0.5;
    }

    sizeEl.textContent = `${width} × ${height}`;
  }

  function bindEvents() {
    window.addEventListener('resize', resizeCanvas);

    canvas.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      state.pointer.x = event.clientX - rect.left;
      state.pointer.y = event.clientY - rect.top;
      state.pointer.active = true;
    });

    canvas.addEventListener('pointerleave', () => {
      state.pointer.active = false;
    });
  }

  function update(dt) {
    state.time += dt;

    state.fpsFrames += 1;
    state.fpsElapsed += dt;
    if (state.fpsElapsed >= 0.5) {
      const fps = Math.round(state.fpsFrames / state.fpsElapsed);
      fpsEl.textContent = `FPS: ${fps}`;
      state.fpsFrames = 0;
      state.fpsElapsed = 0;
    }
  }

  function drawBackground(width, height) {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#0a2232');
    gradient.addColorStop(0.55, '#071824');
    gradient.addColorStop(1, '#040d14');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Subtle measurement grid
    const gridSize = 40;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = gridSize; x < width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = gridSize; y < height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  function drawWaveRings(cx, cy, time, phaseOffset, color) {
    const maxRadius = Math.hypot(state.width, state.height) * 0.45;
    const spacing = 36;
    const speed = 42;
    const offset = ((time * speed) + phaseOffset * 18) % spacing;

    for (let r = offset; r < maxRadius; r += spacing) {
      const alpha = Math.max(0, 1 - r / maxRadius) * 0.38;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = color.replace('ALPHA', alpha.toFixed(3));
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Emitter node marker
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = color.replace('ALPHA', '0.9');
    ctx.fill();
  }

  function render() {
    const { width, height, time, pointer, emitters } = state;

    drawBackground(width, height);

    // Preview concentric interference rings from two placeholder emitters
    for (const emitter of emitters) {
      const ex = width * emitter.xRatio;
      const ey = height * emitter.yRatio;
      drawWaveRings(ex, ey, time, emitter.phase, 'rgba(92, 225, 230, ALPHA)');
    }

    // Interactive pointer reticle to confirm input responsiveness
    if (pointer.active) {
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 10, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(230, 244, 250, 0.55)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    // Subtle status label inside canvas
    ctx.fillStyle = 'rgba(230, 244, 250, 0.65)';
    ctx.font = '12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Game loop active · Ready for Phase 2 mechanics', 16, height - 16);
  }

  function gameLoop(timestamp) {
    if (state.lastFrameTime === 0) {
      state.lastFrameTime = timestamp;
    }

    const rawDt = (timestamp - state.lastFrameTime) / 1000;
    const dt = Math.min(rawDt, 0.05);
    state.lastFrameTime = timestamp;

    update(dt);
    render();

    window.requestAnimationFrame(gameLoop);
  }

  function init() {
    if (!ctx) {
      console.error('Could not initialize 2D canvas context.');
      return;
    }

    resizeCanvas();
    bindEvents();
    window.requestAnimationFrame(gameLoop);
  }

  init();
})();
