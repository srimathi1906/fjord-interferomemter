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
      { xRatio: 0.36, yRatio: 0.62, phase: 0 },
      { xRatio: 0.64, yRatio: 0.62, phase: Math.PI * 0.5 },
    ],
    snowflakes: Array.from({ length: 45 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      r: 0.8 + (i % 3) * 0.65,
      speedY: 0.018 + (i % 5) * 0.006,
      drift: 0.008 + (i % 4) * 0.003,
      phase: i * 1.1,
    })),
    platforms: [
      { xRatio: 0.28, yRatio: 0.72, w: 92, h: 24, bobOffset: 0.0 },
      { xRatio: 0.5, yRatio: 0.67, w: 112, h: 26, bobOffset: 1.7 },
      { xRatio: 0.72, yRatio: 0.74, w: 88, h: 22, bobOffset: 3.1 },
      { xRatio: 0.41, yRatio: 0.84, w: 80, h: 20, bobOffset: 4.4 },
      { xRatio: 0.61, yRatio: 0.86, w: 76, h: 19, bobOffset: 2.3 },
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

    for (const flake of state.snowflakes) {
      flake.y += flake.speedY * dt;
      flake.x += Math.sin(state.time * 0.6 + flake.phase) * flake.drift * dt;
      if (flake.y > 1.02) {
        flake.y = -0.02;
      }
      if (flake.x > 1.02) flake.x = -0.02;
      if (flake.x < -0.02) flake.x = 1.02;
    }

    state.fpsFrames += 1;
    state.fpsElapsed += dt;
    if (state.fpsElapsed >= 0.5) {
      const fps = Math.round(state.fpsFrames / state.fpsElapsed);
      fpsEl.textContent = `FPS: ${fps}`;
      state.fpsFrames = 0;
      state.fpsElapsed = 0;
    }
  }

  function drawSky(width, height, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, height * 0.55);
    sky.addColorStop(0, '#071a29');
    sky.addColorStop(0.45, '#10344c');
    sky.addColorStop(0.85, '#2b6782');
    sky.addColorStop(1, '#79bfd4');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height * 0.58);

    // Pale arctic sun / moon glow
    const sunX = width * 0.5;
    const sunY = height * 0.28;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, width * 0.28);
    glow.addColorStop(0, 'rgba(235, 250, 255, 0.55)');
    glow.addColorStop(0.25, 'rgba(155, 228, 245, 0.22)');
    glow.addColorStop(1, 'rgba(155, 228, 245, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height * 0.6);

    // Soft aurora ribbons
    ctx.save();
    ctx.globalAlpha = 0.22;
    for (let i = 0; i < 2; i += 1) {
      const grad = ctx.createLinearGradient(0, 0, width, height * 0.3);
      grad.addColorStop(0, 'rgba(92, 225, 230, 0)');
      grad.addColorStop(0.35, i === 0 ? 'rgba(92, 225, 230, 0.65)' : 'rgba(116, 242, 206, 0.55)');
      grad.addColorStop(0.65, 'rgba(120, 190, 255, 0.45)');
      grad.addColorStop(1, 'rgba(92, 225, 230, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 28 - i * 8;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 24) {
        const y =
          height * (0.14 + i * 0.07) +
          Math.sin(x * 0.006 + time * 0.35 + i * 2) * 18 +
          Math.cos(x * 0.012 - time * 0.2) * 9;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMountains(width, height) {
    // Far icy range
    const farPeaks = [
      [0, 0.5], [0.1, 0.31], [0.21, 0.42], [0.34, 0.26],
      [0.45, 0.39], [0.56, 0.29], [0.69, 0.41], [0.81, 0.27],
      [0.93, 0.36], [1, 0.46],
    ];
    ctx.beginPath();
    ctx.moveTo(0, height * 0.55);
    for (const [px, py] of farPeaks) ctx.lineTo(width * px, height * py);
    ctx.lineTo(width, height * 0.55);
    ctx.closePath();
    const farGrad = ctx.createLinearGradient(0, height * 0.25, 0, height * 0.55);
    farGrad.addColorStop(0, '#cfeef7');
    farGrad.addColorStop(0.5, '#689db5');
    farGrad.addColorStop(1, '#26536b');
    ctx.fillStyle = farGrad;
    ctx.fill();

    // Mid snow-capped peaks with lit/shadow facets
    const midPeaks = [
      { left: 0.02, apex: 0.14, right: 0.28, top: 0.34 },
      { left: 0.22, apex: 0.38, right: 0.52, top: 0.33 },
      { left: 0.48, apex: 0.62, right: 0.78, top: 0.31 },
      { left: 0.72, apex: 0.87, right: 1.02, top: 0.35 },
    ];
    const baseY = height * 0.56;
    for (const peak of midPeaks) {
      const lx = width * peak.left;
      const ax = width * peak.apex;
      const rx = width * peak.right;
      const ty = height * peak.top;

      // Shadow side
      ctx.beginPath();
      ctx.moveTo(ax, ty);
      ctx.lineTo(rx, baseY);
      ctx.lineTo(ax - (ax - lx) * 0.12, baseY);
      ctx.closePath();
      ctx.fillStyle = '#1f4961';
      ctx.fill();

      // Sunlit ice side
      ctx.beginPath();
      ctx.moveTo(ax, ty);
      ctx.lineTo(lx, baseY);
      ctx.lineTo(ax - (ax - lx) * 0.12, baseY);
      ctx.closePath();
      const litGrad = ctx.createLinearGradient(lx, ty, ax, baseY);
      litGrad.addColorStop(0, '#eefaff');
      litGrad.addColorStop(0.6, '#9fd4e6');
      litGrad.addColorStop(1, '#4c88a3');
      ctx.fillStyle = litGrad;
      ctx.fill();
    }
  }

  function drawWaterChannel(width, height, time) {
    const horizonY = height * 0.52;
    const waterGrad = ctx.createLinearGradient(0, horizonY, 0, height);
    waterGrad.addColorStop(0, '#0f3f58');
    waterGrad.addColorStop(0.4, '#092b40');
    waterGrad.addColorStop(1, '#041421');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // Subtle shimmering reflection lines inside the narrow channel
    ctx.save();
    for (let i = 0; i < 18; i += 1) {
      const y = horizonY + 12 + (i / 18) * (height - horizonY - 18);
      const spread = 0.22 + (i / 18) * 0.5;
      const wobble = Math.sin(time * 1.4 + i * 0.9) * 14;
      const x1 = width * (0.5 - spread * 0.5) + wobble;
      const x2 = width * (0.5 + spread * 0.5) + wobble;
      ctx.strokeStyle = `rgba(170, 232, 248, ${(0.08 + (i % 3) * 0.03).toFixed(3)})`;
      ctx.lineWidth = 1.2 + (i / 18) * 1.1;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGlacierWalls(width, height) {
    // Left glacier cliff framing the narrow fjord channel
    ctx.beginPath();
    ctx.moveTo(0, height * 0.42);
    ctx.lineTo(width * 0.14, height * 0.44);
    ctx.lineTo(width * 0.25, height * 0.53);
    ctx.lineTo(width * 0.31, height * 0.61);
    ctx.lineTo(width * 0.22, height * 0.72);
    ctx.lineTo(width * 0.26, height * 0.86);
    ctx.lineTo(width * 0.19, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    const leftGrad = ctx.createLinearGradient(0, height * 0.42, width * 0.3, height);
    leftGrad.addColorStop(0, '#dff6fc');
    leftGrad.addColorStop(0.35, '#86c6dc');
    leftGrad.addColorStop(0.75, '#3b7b99');
    leftGrad.addColorStop(1, '#1a4259');
    ctx.fillStyle = leftGrad;
    ctx.fill();

    // Left glacier faceted crevasses
    ctx.strokeStyle = 'rgba(235, 251, 255, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(width * 0.08, height * 0.48);
    ctx.lineTo(width * 0.18, height * 0.65);
    ctx.lineTo(width * 0.12, height * 0.92);
    ctx.moveTo(width * 0.14, height * 0.44);
    ctx.lineTo(width * 0.25, height * 0.53);
    ctx.lineTo(width * 0.31, height * 0.61);
    ctx.stroke();

    // Right glacier cliff framing the narrow fjord channel
    ctx.beginPath();
    ctx.moveTo(width, height * 0.41);
    ctx.lineTo(width * 0.86, height * 0.44);
    ctx.lineTo(width * 0.75, height * 0.54);
    ctx.lineTo(width * 0.69, height * 0.62);
    ctx.lineTo(width * 0.78, height * 0.73);
    ctx.lineTo(width * 0.74, height * 0.87);
    ctx.lineTo(width * 0.82, height);
    ctx.lineTo(width, height);
    ctx.closePath();
    const rightGrad = ctx.createLinearGradient(width, height * 0.41, width * 0.7, height);
    rightGrad.addColorStop(0, '#b5e3f2');
    rightGrad.addColorStop(0.35, '#5b9db8');
    rightGrad.addColorStop(0.75, '#255c78');
    rightGrad.addColorStop(1, '#102f44');
    ctx.fillStyle = rightGrad;
    ctx.fill();

    // Right glacier ridge highlight
    ctx.strokeStyle = 'rgba(205, 242, 252, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(width * 0.86, height * 0.44);
    ctx.lineTo(width * 0.75, height * 0.54);
    ctx.lineTo(width * 0.69, height * 0.62);
    ctx.moveTo(width * 0.9, height * 0.52);
    ctx.lineTo(width * 0.82, height * 0.71);
    ctx.lineTo(width * 0.88, height * 0.94);
    ctx.stroke();

    // Snow cap rim along the top of both glacier walls
    ctx.fillStyle = 'rgba(240, 252, 255, 0.82)';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.42);
    ctx.lineTo(width * 0.14, height * 0.44);
    ctx.lineTo(width * 0.25, height * 0.53);
    ctx.lineTo(width * 0.12, height * 0.51);
    ctx.lineTo(0, height * 0.47);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(width, height * 0.41);
    ctx.lineTo(width * 0.86, height * 0.44);
    ctx.lineTo(width * 0.75, height * 0.54);
    ctx.lineTo(width * 0.87, height * 0.5);
    ctx.lineTo(width, height * 0.46);
    ctx.closePath();
    ctx.fill();
  }

  function drawIcePlatforms(width, height, time) {
    for (const p of state.platforms) {
      const cx = width * p.xRatio;
      const bob = Math.sin(time * 1.6 + p.bobOffset) * 3.5;
      const cy = height * p.yRatio + bob;
      const hw = p.w * 0.5;
      const hh = p.h * 0.5;

      // Submerged translucent ice base
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.88, cy + hh * 0.2);
      ctx.lineTo(cx - hw * 0.65, cy + hh * 1.55);
      ctx.lineTo(cx + hw * 0.62, cy + hh * 1.5);
      ctx.lineTo(cx + hw * 0.88, cy + hh * 0.2);
      ctx.closePath();
      ctx.fillStyle = 'rgba(92, 198, 224, 0.34)';
      ctx.fill();

      // Side thickness of floating floe
      ctx.beginPath();
      ctx.moveTo(cx - hw, cy);
      ctx.lineTo(cx - hw * 0.84, cy + hh * 0.95);
      ctx.lineTo(cx + hw * 0.82, cy + hh * 0.95);
      ctx.lineTo(cx + hw, cy);
      ctx.closePath();
      const sideGrad = ctx.createLinearGradient(cx, cy, cx, cy + hh);
      sideGrad.addColorStop(0, '#8ad3e8');
      sideGrad.addColorStop(1, '#3b7e9c');
      ctx.fillStyle = sideGrad;
      ctx.fill();

      // Crisp top snow surface
      ctx.beginPath();
      ctx.moveTo(cx - hw, cy);
      ctx.lineTo(cx - hw * 0.72, cy - hh * 0.72);
      ctx.lineTo(cx + hw * 0.76, cy - hh * 0.68);
      ctx.lineTo(cx + hw, cy);
      ctx.lineTo(cx + hw * 0.72, cy + hh * 0.36);
      ctx.lineTo(cx - hw * 0.74, cy + hh * 0.34);
      ctx.closePath();
      const topGrad = ctx.createLinearGradient(cx, cy - hh, cx, cy + hh * 0.4);
      topGrad.addColorStop(0, '#f4fcff');
      topGrad.addColorStop(1, '#c5ecf7');
      ctx.fillStyle = topGrad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawSnow(width, height) {
    ctx.fillStyle = 'rgba(235, 250, 255, 0.75)';
    for (const flake of state.snowflakes) {
      ctx.beginPath();
      ctx.arc(flake.x * width, flake.y * height, flake.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBackground(width, height) {
    drawSky(width, height, state.time);
    drawMountains(width, height);
    drawWaterChannel(width, height, state.time);
    drawGlacierWalls(width, height);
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

    // Clip interference preview rings to the water channel below the horizon
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, height * 0.52, width, height * 0.48);
    ctx.clip();
    for (const emitter of emitters) {
      const ex = width * emitter.xRatio;
      const ey = height * emitter.yRatio;
      drawWaveRings(ex, ey, time, emitter.phase, 'rgba(92, 225, 230, ALPHA)');
    }
    ctx.restore();

    // Floating ice platforms sitting in the narrow fjord channel
    drawIcePlatforms(width, height, time);

    // Gentle drifting arctic snow
    drawSnow(width, height);

    // Interactive pointer reticle to confirm input responsiveness
    if (pointer.active) {
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 10, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(230, 244, 250, 0.55)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    // Subtle status label inside canvas
    ctx.fillStyle = 'rgba(230, 244, 250, 0.72)';
    ctx.font = '12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Frozen fjord environment active · Single-screen stage', 16, height - 16);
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
