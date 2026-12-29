(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const fpsEl = document.getElementById('fps-counter');
  const sizeEl = document.getElementById('canvas-size');

  let audioCtx = null;
  function playSfx(type) {
    try {
      if (!audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        audioCtx = new AudioCtx();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === 'wave') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (type === 'cancel') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(990, now + 0.16);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.start(now);
        osc.stop(now + 0.34);
      } else if (type === 'crack') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.18);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
      } else if (type === 'slide') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.12);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      }
    } catch (_) {
      // Ignore audio errors when blocked by browser autoplay policy
    }
  }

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
    waveSources: [
      {
        id: 'A',
        xRatio: 0.27,
        yRatio: 0.67,
        direction: -0.08, // aimed right into the fjord channel
        phase: 0,
        strength: 1.0,
        wavelength: 34,
        speed: 52,
        color: '92, 225, 230',
      },
      {
        id: 'B',
        xRatio: 0.73,
        yRatio: 0.67,
        direction: Math.PI + 0.08, // aimed left into the fjord channel
        phase: Math.PI * 0.6,
        strength: 0.85,
        wavelength: 34,
        speed: 52,
        color: '130, 200, 255',
      },
    ],
    level: 1,
    levelTitle: 'Level 1 · Fjord Alignment',
    victory: false,
    icebergs: [],
    icebergWarnings: [],
    calvingTimer: 0,
    frictionAutoTimer: 12,
    emitters: [
      { xRatio: 0.36, yRatio: 0.62, phase: 0 },
      { xRatio: 0.64, yRatio: 0.62, phase: Math.PI * 0.5 },
    ],
    splitters: [
      { id: 1, xRatio: 0.36, yRatio: 0.62, defaultX: 0.36, defaultY: 0.62, vx: 0, vy: 0, r: 21, angle: 0, phaseMode: 0, pulse: 0 },
      { id: 2, xRatio: 0.64, yRatio: 0.62, defaultX: 0.64, defaultY: 0.62, vx: 0, vy: 0, r: 21, angle: Math.PI * 0.25, phaseMode: 1, pulse: 0 },
    ],
    selectedSplitterId: 1,
    draggingSplitterId: null,
    detector: { xRatio: 0.5, yRatio: 0.78 },
    targets: [
      { id: 1, xRatio: 0.42, yRatio: 0.63, r: 18, progress: 0, cancelled: false, flash: 0 },
      { id: 2, xRatio: 0.58, yRatio: 0.63, r: 18, progress: 0, cancelled: false, flash: 0 },
    ],
    paused: false,
    frictionMode: 'HIGH', // 'HIGH' (HIGH-FRICTION) or 'ZERO' (ZERO-FRICTION)
    frictionFlash: 0,
    statusMessage: '',
    statusTimer: 0,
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
    input: {
      left: false,
      right: false,
      jumpHeld: false,
      jumpBufferTimer: 0,
    },
    player: {
      x: 480,
      y: 320,
      vx: 0,
      vy: 0,
      w: 22,
      h: 34,
      facing: 1,
      grounded: false,
      groundedPlatform: null,
      coyoteTimer: 0,
      scaleX: 1,
      scaleY: 1,
      initialized: false,
    },
  };

  function getPlatformRect(p, width, height, time) {
    const cx = width * p.xRatio;
    const bob = Math.sin(time * 1.6 + p.bobOffset) * 3.5;
    const cy = height * p.yRatio + bob;
    return {
      cx,
      cy,
      left: cx - p.w * 0.5,
      right: cx + p.w * 0.5,
      top: cy - p.h * 0.45,
      bottom: cy + p.h * 0.45,
    };
  }

  function resetPlayerToStart() {
    const startPlat = getPlatformRect(state.platforms[1], state.width, state.height, state.time);
    state.player.x = startPlat.cx;
    state.player.y = startPlat.top - state.player.h * 0.5;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.grounded = true;
    state.player.groundedPlatform = state.platforms[1];
    state.player.coyoteTimer = 0.1;
    state.player.scaleX = 1;
    state.player.scaleY = 1;
    state.player.initialized = true;
  }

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

  function showStatus(msg) {
    state.statusMessage = msg;
    state.statusTimer = 1.6;
  }

  function toggleFrictionMode() {
    state.frictionMode = state.frictionMode === 'HIGH' ? 'ZERO' : 'HIGH';
    state.frictionFlash = 1;
    playSfx('slide');
    showStatus(
      state.frictionMode === 'HIGH'
        ? 'Room state: HIGH-FRICTION (slow, stops quickly)'
        : 'Room state: ZERO-FRICTION (continuous slide)'
    );
  }

  function loadLevel(levelNum) {
    state.level = levelNum === 3 ? 3 : levelNum === 2 ? 2 : 1;
    state.paused = false;
    state.victory = false;
    state.draggingSplitterId = null;
    state.frictionFlash = 0;
    state.icebergs = [];
    state.icebergWarnings = [];
    state.calvingTimer = 0.6;

    if (state.level === 1) {
      state.levelTitle = 'Level 1 · Fjord Alignment';
      state.waveSources = [
        { id: 'A', xRatio: 0.27, yRatio: 0.67, direction: -0.08, phase: 0, strength: 1.0, wavelength: 34, speed: 52, color: '92, 225, 230' },
        { id: 'B', xRatio: 0.73, yRatio: 0.67, direction: Math.PI + 0.08, phase: Math.PI * 0.6, strength: 0.85, wavelength: 34, speed: 52, color: '130, 200, 255' },
      ];
      state.emitters = [
        { xRatio: 0.36, yRatio: 0.62, phase: 0 },
        { xRatio: 0.64, yRatio: 0.62, phase: Math.PI * 0.5 },
      ];
      state.splitters = [
        { id: 1, xRatio: 0.36, yRatio: 0.62, defaultX: 0.36, defaultY: 0.62, vx: 0, vy: 0, r: 21, angle: 0, phaseMode: 0, pulse: 0 },
        { id: 2, xRatio: 0.64, yRatio: 0.62, defaultX: 0.64, defaultY: 0.62, vx: 0, vy: 0, r: 21, angle: Math.PI * 0.25, phaseMode: 1, pulse: 0 },
      ];
      state.targets = [
        { id: 1, xRatio: 0.42, yRatio: 0.63, r: 18, progress: 0, cancelled: false, flash: 0 },
        { id: 2, xRatio: 0.58, yRatio: 0.63, r: 18, progress: 0, cancelled: false, flash: 0 },
      ];
    } else if (state.level === 2) {
      state.levelTitle = 'Level 2 · Advanced Fjord';
      state.frictionAutoTimer = 12;
      state.waveSources = [
        { id: 'A', xRatio: 0.25, yRatio: 0.69, direction: -0.1, phase: 0, strength: 1.0, wavelength: 32, speed: 56, color: '92, 225, 230' },
        { id: 'B', xRatio: 0.75, yRatio: 0.69, direction: Math.PI + 0.1, phase: Math.PI * 0.6, strength: 0.9, wavelength: 32, speed: 56, color: '130, 200, 255' },
        { id: 'C', xRatio: 0.5, yRatio: 0.55, direction: Math.PI * 0.5, phase: Math.PI * 0.3, strength: 0.75, wavelength: 32, speed: 50, color: '116, 242, 206' },
      ];
      state.emitters = [
        { xRatio: 0.33, yRatio: 0.63, phase: 0 },
        { xRatio: 0.5, yRatio: 0.58, phase: Math.PI * 0.25 },
        { xRatio: 0.67, yRatio: 0.63, phase: Math.PI * 0.5 },
      ];
      state.splitters = [
        { id: 1, xRatio: 0.33, yRatio: 0.63, defaultX: 0.33, defaultY: 0.63, vx: 0, vy: 0, r: 20, angle: 0, phaseMode: 0, pulse: 0 },
        { id: 2, xRatio: 0.5, yRatio: 0.58, defaultX: 0.5, defaultY: 0.58, vx: 0, vy: 0, r: 20, angle: Math.PI * 0.25, phaseMode: 1, pulse: 0 },
        { id: 3, xRatio: 0.67, yRatio: 0.63, defaultX: 0.67, defaultY: 0.63, vx: 0, vy: 0, r: 20, angle: 0, phaseMode: 2, pulse: 0 },
      ];
      state.targets = [
        { id: 1, xRatio: 0.39, yRatio: 0.6, r: 18, progress: 0, cancelled: false, flash: 0 },
        { id: 2, xRatio: 0.61, yRatio: 0.6, r: 18, progress: 0, cancelled: false, flash: 0 },
        { id: 3, xRatio: 0.5, yRatio: 0.71, r: 18, progress: 0, cancelled: false, flash: 0 },
      ];
    } else {
      state.levelTitle = 'Level 3 · Master Interferometer';
      state.frictionAutoTimer = 9;
      state.waveSources = [
        { id: 'A', xRatio: 0.24, yRatio: 0.68, direction: -0.08, phase: 0, strength: 1.0, wavelength: 30, speed: 58, color: '92, 225, 230' },
        { id: 'B', xRatio: 0.76, yRatio: 0.68, direction: Math.PI + 0.08, phase: Math.PI * 0.75, strength: 0.95, wavelength: 30, speed: 58, color: '130, 200, 255' },
        { id: 'C', xRatio: 0.5, yRatio: 0.54, direction: Math.PI * 0.5, phase: Math.PI * 0.4, strength: 0.8, wavelength: 30, speed: 54, color: '116, 242, 206' },
      ];
      state.emitters = [
        { xRatio: 0.31, yRatio: 0.62, phase: 0 },
        { xRatio: 0.5, yRatio: 0.58, phase: Math.PI * 0.5 },
        { xRatio: 0.69, yRatio: 0.62, phase: Math.PI },
      ];
      state.splitters = [
        { id: 1, xRatio: 0.31, yRatio: 0.62, defaultX: 0.31, defaultY: 0.62, vx: 0, vy: 0, r: 20, angle: Math.PI * 0.25, phaseMode: 0, pulse: 0 },
        { id: 2, xRatio: 0.5, yRatio: 0.58, defaultX: 0.5, defaultY: 0.58, vx: 0, vy: 0, r: 20, angle: 0, phaseMode: 1, pulse: 0 },
        { id: 3, xRatio: 0.69, yRatio: 0.62, defaultX: 0.69, defaultY: 0.62, vx: 0, vy: 0, r: 20, angle: Math.PI * 0.5, phaseMode: 2, pulse: 0 },
      ];
      state.targets = [
        { id: 1, xRatio: 0.37, yRatio: 0.6, r: 17, progress: 0, cancelled: false, flash: 0 },
        { id: 2, xRatio: 0.63, yRatio: 0.6, r: 17, progress: 0, cancelled: false, flash: 0 },
        { id: 3, xRatio: 0.43, yRatio: 0.72, r: 17, progress: 0, cancelled: false, flash: 0 },
        { id: 4, xRatio: 0.57, yRatio: 0.72, r: 17, progress: 0, cancelled: false, flash: 0 },
      ];
    }

    state.splitters.forEach((s, idx) => {
      s.xRatio = s.defaultX;
      s.yRatio = s.defaultY;
      s.vx = 0;
      s.vy = 0;
      s.angle = idx === 1 ? Math.PI * 0.25 : 0;
      s.phaseMode = idx;
      s.pulse = 0;
      if (state.emitters[idx]) {
        state.emitters[idx].xRatio = s.xRatio;
        state.emitters[idx].yRatio = s.yRatio;
        state.emitters[idx].phase = s.phaseMode * Math.PI * 0.5;
      }
    });
    state.selectedSplitterId = 1;
    resetPlayerToStart();
    showStatus(`${state.levelTitle}`);
  }

  function spawnCalvingIceberg(index) {
    const fromLeft = index % 2 === 0;
    const laneY = index % 3 === 0 ? 0.61 : index % 3 === 1 ? 0.72 : 0.81;
    playSfx('crack');
    state.icebergs.push({
      xRatio: fromLeft ? 0.2 : 0.8,
      yRatio: laneY,
      vxRatio: fromLeft ? 0.085 : -0.085,
      w: 44 + (index % 2) * 14,
      h: 22 + (index % 2) * 6,
      flash: 1,
      fromLeft,
      phase: index * 1.4,
    });
  }

  function restartGame() {
    loadLevel(state.level);
  }

  function interactWithSplitter() {
    const splitter = state.splitters.find((s) => s.id === state.selectedSplitterId);
    if (!splitter) {
      showStatus('Click a wave splitter to select it');
      return;
    }
    splitter.angle += Math.PI * 0.25;
    splitter.phaseMode = (splitter.phaseMode + 1) % 4;
    splitter.pulse = 1;
    const emitter = state.emitters[splitter.id - 1];
    if (emitter) {
      emitter.phase = splitter.phaseMode * Math.PI * 0.5;
    }
    playSfx('wave');
    showStatus(`Splitter #${splitter.id} rotated (${Math.round(((splitter.angle * 180) / Math.PI) % 360)}°)`);
  }

  function handleCanvasClick(event) {
    if (state.paused) return;
    const rect = canvas.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;

    let hit = null;
    for (const s of state.splitters) {
      const sx = state.width * s.xRatio;
      const sy = state.height * s.yRatio;
      const dist = Math.hypot(mx - sx, my - sy);
      if (dist <= s.r + 14) {
        hit = s;
        break;
      }
    }

    if (hit) {
      state.selectedSplitterId = hit.id;
      hit.pulse = 0.8;
      showStatus(`Selected Splitter #${hit.id}`);
    } else {
      state.selectedSplitterId = null;
    }
  }

  function bindEvents() {
    window.addEventListener('resize', resizeCanvas);

    canvas.addEventListener('pointerdown', (event) => {
      if (state.paused) return;
      const rect = canvas.getBoundingClientRect();
      const mx = event.clientX - rect.left;
      const my = event.clientY - rect.top;

      // Click top-right friction badge to toggle room state
      if (mx >= state.width - 202 && mx <= state.width - 16 && my >= 16 && my <= 64) {
        toggleFrictionMode();
        return;
      }

      let hit = null;
      for (const s of state.splitters) {
        const sx = state.width * s.xRatio;
        const sy = state.height * s.yRatio;
        if (Math.hypot(mx - sx, my - sy) <= s.r + 14) {
          hit = s;
          break;
        }
      }

      if (hit) {
        state.selectedSplitterId = hit.id;
        state.draggingSplitterId = hit.id;
        hit.pulse = 0.85;
        canvas.setPointerCapture(event.pointerId);
        showStatus(`Selected Splitter #${hit.id} · Drag to move`);
      } else {
        state.selectedSplitterId = null;
        state.draggingSplitterId = null;
      }
    });

    canvas.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      const mx = event.clientX - rect.left;
      const my = event.clientY - rect.top;
      state.pointer.x = mx;
      state.pointer.y = my;
      state.pointer.active = true;

      if (state.draggingSplitterId !== null && !state.paused) {
        const splitter = state.splitters.find((s) => s.id === state.draggingSplitterId);
        if (splitter) {
          // Clamp splitter movement inside the narrow fjord channel
          const targetX = Math.max(0.24, Math.min(0.76, mx / state.width));
          const targetY = Math.max(0.55, Math.min(0.88, my / state.height));
          const follow = state.frictionMode === 'HIGH' ? 0.45 : 0.9;
          const nextX = splitter.xRatio + (targetX - splitter.xRatio) * follow;
          const nextY = splitter.yRatio + (targetY - splitter.yRatio) * follow;
          splitter.vx = (nextX - splitter.xRatio) * 18;
          splitter.vy = (nextY - splitter.yRatio) * 18;
          splitter.xRatio = nextX;
          splitter.yRatio = nextY;
          const emitter = state.emitters[splitter.id - 1];
          if (emitter) {
            emitter.xRatio = nextX;
            emitter.yRatio = nextY;
          }
        }
      }
    });

    const stopDragging = () => {
      state.draggingSplitterId = null;
    };

    canvas.addEventListener('pointerup', stopDragging);
    canvas.addEventListener('pointercancel', stopDragging);
    canvas.addEventListener('pointerleave', () => {
      state.pointer.active = false;
      state.draggingSplitterId = null;
    });

    window.addEventListener('keydown', (event) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (event.repeat && ['Escape', 'KeyR', 'KeyE', 'Space'].includes(event.code)) {
        return;
      }

      if (event.code === 'Escape') {
        state.paused = !state.paused;
        return;
      }
      if (event.code === 'KeyR') {
        restartGame();
        return;
      }
      if (state.paused) return;

      if (event.code === 'ArrowLeft' || event.code === 'KeyA') state.input.left = true;
      if (event.code === 'ArrowRight' || event.code === 'KeyD') state.input.right = true;
      if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        if (!state.input.jumpHeld) {
          state.input.jumpBufferTimer = 0.12;
        }
        state.input.jumpHeld = true;
      }
      if (event.code === 'KeyE' || event.code === 'Space') {
        interactWithSplitter();
      }
      if (event.code === 'KeyF') {
        toggleFrictionMode();
      }
      if (event.code === 'KeyN') {
        const nextLevel = state.level >= 3 ? 1 : state.level + 1;
        loadLevel(nextLevel);
      }
    });

    window.addEventListener('keyup', (event) => {
      if (event.code === 'ArrowLeft' || event.code === 'KeyA') state.input.left = false;
      if (event.code === 'ArrowRight' || event.code === 'KeyD') state.input.right = false;
      if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        state.input.jumpHeld = false;
        // Variable jump height when releasing early
        if (state.player.vy < -180) {
          state.player.vy *= 0.52;
        }
      }
    });
  }

  function updatePlayer(dt) {
    const p = state.player;
    const { width, height, input, time } = state;

    if (!p.initialized) {
      resetPlayerToStart();
      return;
    }

    const isZeroFriction = state.frictionMode === 'ZERO';
    const moveSpeed = isZeroFriction ? 310 : 145;
    const accel = isZeroFriction ? (p.grounded ? 520 : 420) : (p.grounded ? 1900 : 1200);
    const decel = isZeroFriction ? 0 : (p.grounded ? 3400 : 900);
    const gravity = 1150;
    const jumpVelocity = -440;
    const coyoteDuration = 0.11;

    // Horizontal input & smooth velocity interpolation
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveDir !== 0) {
      p.facing = moveDir;
      p.vx += moveDir * accel * dt;
      if (Math.abs(p.vx) > moveSpeed) {
        p.vx = Math.sign(p.vx) * moveSpeed;
      }
    } else {
      const drop = decel * dt;
      if (Math.abs(p.vx) <= drop) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * drop;
    }

    // Timers for responsive jumping
    if (input.jumpBufferTimer > 0) input.jumpBufferTimer = Math.max(0, input.jumpBufferTimer - dt);
    if (p.grounded) p.coyoteTimer = coyoteDuration;
    else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

    // Jump execution
    if (input.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      p.vy = jumpVelocity;
      p.grounded = false;
      p.groundedPlatform = null;
      p.coyoteTimer = 0;
      input.jumpBufferTimer = 0;
      p.scaleX = 0.82;
      p.scaleY = 1.2;
    }

    const prevBottom = p.y + p.h * 0.5;

    // Gravity
    p.vy += gravity * dt;
    if (p.vy > 720) p.vy = 720;

    // Move player
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Keep player inside single-screen horizontal bounds
    const minX = p.w * 0.5 + 8;
    const maxX = width - p.w * 0.5 - 8;
    if (p.x < minX) {
      p.x = minX;
      if (p.vx < 0) p.vx = 0;
    } else if (p.x > maxX) {
      p.x = maxX;
      if (p.vx > 0) p.vx = 0;
    }

    // Platform collision & bobbing carry
    const wasGrounded = p.grounded;
    const carriedPlatform = p.groundedPlatform;
    let landed = false;

    const newBottom = p.y + p.h * 0.5;
    for (const plat of state.platforms) {
      const rect = getPlatformRect(plat, width, height, time);
      const horizOverlap = p.x + p.w * 0.36 > rect.left && p.x - p.w * 0.36 < rect.right;
      if (!horizOverlap) continue;

      const crossingTop = p.vy >= 0 && prevBottom <= rect.top + 10 && newBottom >= rect.top;
      const stickingToCarried = wasGrounded && carriedPlatform === plat && p.vy >= 0 && Math.abs(newBottom - rect.top) < 16;

      if (crossingTop || stickingToCarried) {
        p.y = rect.top - p.h * 0.5;
        if (!wasGrounded && p.vy > 140) {
          p.scaleX = 1.22;
          p.scaleY = 0.78;
        }
        p.vy = 0;
        p.grounded = true;
        p.groundedPlatform = plat;
        landed = true;
        break;
      }
    }

    if (!landed) {
      p.grounded = false;
      p.groundedPlatform = null;
    }

    // Smoothly return squash-and-stretch to normal
    const recover = Math.min(1, dt * 12);
    p.scaleX += (1 - p.scaleX) * recover;
    p.scaleY += (1 - p.scaleY) * recover;

    // Respawn if fallen into the icy fjord
    if (p.y - p.h > height + 10) {
      resetPlayerToStart();
    }
  }

  function update(dt) {
    state.fpsFrames += 1;
    state.fpsElapsed += dt;
    if (state.fpsElapsed >= 0.5) {
      const fps = Math.round(state.fpsFrames / state.fpsElapsed);
      fpsEl.textContent = `FPS: ${fps}`;
      state.fpsFrames = 0;
      state.fpsElapsed = 0;
    }

    if (state.statusTimer > 0) {
      state.statusTimer = Math.max(0, state.statusTimer - dt);
    }

    if (state.paused) return;

    state.time += dt;

    if (state.frictionFlash > 0) {
      state.frictionFlash = Math.max(0, state.frictionFlash - dt * 2.2);
    }

    for (const s of state.splitters) {
      if (s.pulse > 0) s.pulse = Math.max(0, s.pulse - dt * 2.5);

      if (state.draggingSplitterId !== s.id) {
        if (Math.abs(s.vx) > 0.0005 || Math.abs(s.vy) > 0.0005) {
          s.xRatio += s.vx * dt;
          s.yRatio += s.vy * dt;

          // Keep sliding splitters inside the narrow fjord channel with gentle wall bounce
          if (s.xRatio < 0.24) {
            s.xRatio = 0.24;
            s.vx = Math.abs(s.vx);
          } else if (s.xRatio > 0.76) {
            s.xRatio = 0.76;
            s.vx = -Math.abs(s.vx);
          }
          if (s.yRatio < 0.55) {
            s.yRatio = 0.55;
            s.vy = Math.abs(s.vy);
          } else if (s.yRatio > 0.88) {
            s.yRatio = 0.88;
            s.vy = -Math.abs(s.vy);
          }

          if (state.frictionMode === 'HIGH') {
            const damping = Math.max(0, 1 - dt * 10);
            s.vx *= damping;
            s.vy *= damping;
            if (Math.hypot(s.vx, s.vy) < 0.005) {
              s.vx = 0;
              s.vy = 0;
            }
          }

          const emitter = state.emitters[s.id - 1];
          if (emitter) {
            emitter.xRatio = s.xRatio;
            emitter.yRatio = s.yRatio;
          }
        }
      }
    }

    for (const flake of state.snowflakes) {
      flake.y += flake.speedY * dt;
      flake.x += Math.sin(state.time * 0.6 + flake.phase) * flake.drift * dt;
      if (flake.y > 1.02) {
        flake.y = -0.02;
      }
      if (flake.x > 1.02) flake.x = -0.02;
      if (flake.x < -0.02) flake.x = 1.02;
    }

    updatePlayer(dt);

    // Moving calving icebergs (active in Level 2 & Level 3) with pre-entry warnings
    if (state.level >= 2) {
      // Alternating friction rooms (12s in Level 2, 9s in Level 3)
      state.frictionAutoTimer -= dt;
      if (state.frictionAutoTimer <= 0) {
        toggleFrictionMode();
        state.frictionAutoTimer = state.level === 3 ? 9 : 12;
      }

      state.calvingTimer -= dt;
      if (state.calvingTimer <= 0 && state.icebergs.length + state.icebergWarnings.length < 4) {
        state.calvingIndex = (state.calvingIndex || 0) + 1;
        const idx = state.calvingIndex;
        const fromLeft = idx % 2 === 0;
        const laneY = idx % 3 === 0 ? 0.61 : idx % 3 === 1 ? 0.72 : 0.81;
        state.icebergWarnings.push({
          index: idx,
          fromLeft,
          yRatio: laneY,
          timer: 1.2,
          duration: 1.2,
        });
        state.calvingTimer = 2.8;
      }

      for (let i = state.icebergWarnings.length - 1; i >= 0; i -= 1) {
        const w = state.icebergWarnings[i];
        w.timer -= dt;
        if (w.timer <= 0) {
          spawnCalvingIceberg(w.index);
          state.icebergWarnings.splice(i, 1);
        }
      }

      for (let i = state.icebergs.length - 1; i >= 0; i -= 1) {
        const berg = state.icebergs[i];
        berg.xRatio += berg.vxRatio * dt;
        if (berg.flash > 0) berg.flash = Math.max(0, berg.flash - dt * 2.2);

        const bx = state.width * berg.xRatio;
        const by = state.height * berg.yRatio + Math.sin(state.time * 1.8 + berg.phase) * 3;
        const hw = berg.w * 0.5;
        const hh = berg.h * 0.5;

        // Collision with player (gentle knockback)
        const p = state.player;
        if (
          p.x + p.w * 0.4 > bx - hw &&
          p.x - p.w * 0.4 < bx + hw &&
          p.y + p.h * 0.4 > by - hh &&
          p.y - p.h * 0.4 < by + hh
        ) {
          p.vx = Math.sign(berg.vxRatio) * 190;
          p.vy = -140;
          p.grounded = false;
        }

        // Collision with wave splitters (nudges splitter along the channel)
        for (const s of state.splitters) {
          const sx = state.width * s.xRatio;
          const sy = state.height * s.yRatio;
          if (Math.hypot(sx - bx, sy - by) < hw + s.r * 0.8) {
            s.vx = berg.vxRatio * 1.1;
            s.pulse = 0.7;
          }
        }

        // Remove once drifted past opposite glacier edge
        if (berg.xRatio < 0.14 || berg.xRatio > 0.86) {
          state.icebergs.splice(i, 1);
        }
      }
    }

    // Update destructive ripple targets when interferometer cancels unwanted ripples
    if (!state.victory) {
      const interference = computeInterference(state.width, state.height, state.time);
      for (const t of state.targets) {
        if (t.flash > 0) t.flash = Math.max(0, t.flash - dt * 1.8);
        if (t.cancelled) continue;

        if (interference.mode === 'DESTRUCTIVE') {
          t.progress = Math.min(1, t.progress + dt * 0.75);
          if (t.progress >= 1) {
            t.cancelled = true;
            t.flash = 1;
            playSfx('cancel');
            showStatus(`Target #${t.id} ripple cancelled!`);
          }
        } else {
          t.progress = Math.max(0, t.progress - dt * 0.25);
        }
      }

      if (state.targets.length > 0 && state.targets.every((t) => t.cancelled)) {
        state.victory = true;
        showStatus('All ripples cancelled! Level 1 complete!');
      }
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

  function drawPlayer(time) {
    const p = state.player;
    if (!p.initialized) return;

    ctx.save();
    // Soft contact shadow when grounded
    if (p.grounded) {
      ctx.fillStyle = 'rgba(7, 24, 38, 0.35)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + p.h * 0.5, 11, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pivot at the feet for clean squash-and-stretch
    ctx.translate(p.x, p.y + p.h * 0.5);
    ctx.scale(p.scaleX * p.facing, p.scaleY);

    // Trailing cyan scarf
    const scarfWave = Math.sin(time * 9) * 2.5;
    ctx.strokeStyle = '#5ce1e6';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -19);
    ctx.quadraticCurveTo(-11 - Math.abs(p.vx) * 0.025, -17 + scarfWave, -15 - Math.abs(p.vx) * 0.03, -12 + scarfWave);
    ctx.stroke();

    // Boots
    const stride = p.grounded && Math.abs(p.vx) > 20 ? Math.sin(time * 14) * 3 : 0;
    ctx.fillStyle = '#0f2330';
    ctx.fillRect(-7 + stride, -6, 6, 6);
    ctx.fillRect(1 - stride, -6, 6, 6);

    // Winter parka torso
    ctx.fillStyle = '#e86a4c';
    ctx.beginPath();
    ctx.roundRect(-9, -22, 18, 17, 5);
    ctx.fill();

    // Parka trim highlight
    ctx.fillStyle = '#f8f1e7';
    ctx.fillRect(-9, -10, 18, 3);

    // Hood / head
    ctx.fillStyle = '#e86a4c';
    ctx.beginPath();
    ctx.arc(0, -26, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Fur hood rim
    ctx.strokeStyle = '#f8f1e7';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(2.5, -26, 6.2, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();

    // Glowing cyan goggles visor
    ctx.fillStyle = '#5ce1e6';
    ctx.beginPath();
    ctx.roundRect(1, -29, 7.5, 4.5, 2);
    ctx.fill();

    ctx.restore();
  }

  function isSegmentBlockedByIceberg(x1, y1, x2, y2, width, height) {
    if (state.level < 2 || state.icebergs.length === 0) return false;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1) return false;

    for (const berg of state.icebergs) {
      const bx = width * berg.xRatio;
      const by = height * berg.yRatio;
      const t = Math.max(0, Math.min(1, ((bx - x1) * dx + (by - y1) * dy) / lenSq));
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;
      if (Math.hypot(bx - cx, by - cy) < berg.w * 0.48) {
        return true;
      }
    }
    return false;
  }

  function computeInterference(width, height, time) {
    const detX = width * state.detector.xRatio;
    const detY = height * state.detector.yRatio;
    const wavelength = 34;

    let realSum = 0;
    let imagSum = 0;
    let maxPossible = 0;
    let blockedCount = 0;
    const phases = [];

    for (const s of state.splitters) {
      const sx = width * s.xRatio;
      const sy = height * s.yRatio;
      const blocked = isSegmentBlockedByIceberg(sx, sy, detX, detY, width, height);
      if (blocked) {
        blockedCount += 1;
        continue;
      }
      const dist = Math.hypot(detX - sx, detY - sy);
      const src = state.waveSources[Math.min(s.id - 1, state.waveSources.length - 1)];
      const amp = (src ? src.strength : 0.8) * 0.5;
      const totalPhase =
        (dist / wavelength) * Math.PI * 2 +
        s.phaseMode * Math.PI * 0.5 +
        (src ? src.phase : 0) -
        time * 2.2;

      realSum += Math.cos(totalPhase) * amp;
      imagSum += Math.sin(totalPhase) * amp;
      maxPossible += amp;
      phases.push(((totalPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
    }

    const combinedAmp = maxPossible > 0 ? Math.hypot(realSum, imagSum) / maxPossible : 0;

    // Phase difference between first two overlapping paths (0° to 180°)
    let deltaPhiDeg = 0;
    if (phases.length >= 2) {
      let diff = Math.abs(phases[0] - phases[1]);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      deltaPhiDeg = Math.round((diff * 180) / Math.PI);
    }

    let mode = 'PARTIAL';
    let color = '92, 225, 230';
    if (combinedAmp >= 0.65) {
      mode = 'CONSTRUCTIVE';
      color = '72, 245, 198';
    } else if (combinedAmp <= 0.35) {
      mode = 'DESTRUCTIVE';
      color = '255, 138, 101';
    }

    return { amplitude: combinedAmp, deltaPhiDeg, mode, color };
  }

  function drawTargets(width, height, time) {
    for (const t of state.targets) {
      const tx = width * t.xRatio;
      const ty = height * t.yRatio;

      ctx.save();
      ctx.translate(tx, ty);

      if (!t.cancelled) {
        // Turbulent unwanted ripples radiating in the narrow channel
        for (let i = 0; i < 3; i += 1) {
          const phase = ((time * 1.4 + i * 0.33) % 1);
          const rr = t.r * (0.7 + phase * 1.4);
          const alpha = (1 - phase) * 0.55;
          ctx.beginPath();
          ctx.arc(0, 0, rr, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 138, 101, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Core warning marker
        ctx.beginPath();
        ctx.arc(0, 0, t.r * 0.68, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(72, 24, 18, 0.72)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 158, 120, 0.9)';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Cancellation progress arc while aligning to destructive interference
        if (t.progress > 0) {
          ctx.beginPath();
          ctx.arc(0, 0, t.r + 5, -Math.PI * 0.5, -Math.PI * 0.5 + t.progress * Math.PI * 2);
          ctx.strokeStyle = '#48f5c6';
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        ctx.fillStyle = '#ffd5c2';
        ctx.font = '700 10px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`T${t.id}`, 0, 3.5);
      } else {
        // Success burst ring when newly cancelled
        if (t.flash > 0) {
          const burstR = t.r + (1 - t.flash) * 34;
          ctx.beginPath();
          ctx.arc(0, 0, burstR, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(72, 245, 198, ${(t.flash * 0.85).toFixed(3)})`;
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        // Calm, cancelled target buoy
        ctx.beginPath();
        ctx.arc(0, 0, t.r * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(12, 68, 56, 0.78)';
        ctx.fill();
        ctx.strokeStyle = '#48f5c6';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Checkmark icon
        ctx.beginPath();
        ctx.moveTo(-5, 0.5);
        ctx.lineTo(-1, 4.5);
        ctx.lineTo(6, -4);
        ctx.strokeStyle = '#e8fff8';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        ctx.fillStyle = '#48f5c6';
        ctx.font = '700 9px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CANCELLED', 0, -t.r - 4);
      }

      ctx.restore();
    }
  }

  function drawInterferenceHud(width, height, info, time) {
    const x = 16;
    const y = 16;
    const w = 224;
    const h = 88;
    const cancelledCount = state.targets.filter((t) => t.cancelled).length;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 22, 34, 0.78)';
    ctx.strokeStyle = `rgba(${info.color}, 0.65)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = `rgb(${info.color})`;
    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(info.mode, x + 12, y + 20);

    ctx.fillStyle = '#dff6fc';
    ctx.font = '11px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Δφ: ${info.deltaPhiDeg}°  ·  Amp: ${Math.round(info.amplitude * 100)}%`, x + 12, y + 38);
    ctx.fillStyle = cancelledCount === state.targets.length ? '#48f5c6' : '#ffd5c2';
    ctx.fillText(`Targets cancelled: ${cancelledCount} / ${state.targets.length}`, x + 12, y + 54);

    // Live combined sine waveform strip
    const waveX = x + 12;
    const waveY = y + 71;
    const waveW = w - 24;
    const waveAmp = 9 * Math.max(0.08, info.amplitude);
    ctx.beginPath();
    for (let i = 0; i <= waveW; i += 4) {
      const px = waveX + i;
      const py = waveY + Math.sin(i * 0.11 - time * 5.2) * waveAmp;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = `rgb(${info.color})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Glowing feedback ring around the central detector buoy
    const detX = width * state.detector.xRatio;
    const detY = height * state.detector.yRatio;
    const pulseR = 19 + info.amplitude * 16 + Math.sin(time * 4.5) * 3;
    ctx.save();
    ctx.beginPath();
    ctx.arc(detX, detY, pulseR, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${info.color}, ${(0.35 + info.amplitude * 0.5).toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = `rgb(${info.color})`;
    ctx.font = '700 10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(info.mode, detX, detY + 29);
    ctx.restore();
  }

  function drawSplitWavePaths(width, height, time) {
    const splitSpread = 0.55; // radians between each divided path and the splitter axis
    const pathLength = width * 0.28;

    ctx.save();
    for (const s of state.splitters) {
      const sx = width * s.xRatio;
      const sy = height * s.yRatio;
      const selected = s.id === state.selectedSplitterId;

      // Find nearest wave source feeding this splitter
      let source = state.waveSources[0];
      let bestDist = Infinity;
      for (const src of state.waveSources) {
        const d = Math.hypot(sx - width * src.xRatio, sy - height * src.yRatio);
        if (d < bestDist) {
          bestDist = d;
          source = src;
        }
      }

      const srcX = width * source.xRatio;
      const srcY = height * source.yRatio;
      const incomingAngle = Math.atan2(sy - srcY, sx - srcX);
      const splitStrength = source.strength * 0.5;
      const baseAngle = incomingAngle + s.angle * 0.5;

      // Incoming wave segment from source to splitter
      ctx.beginPath();
      ctx.moveTo(srcX, srcY);
      ctx.lineTo(sx, sy);
      ctx.strokeStyle = `rgba(${source.color}, 0.28)`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -time * 36;
      ctx.stroke();

      // Divide incoming wave into two outgoing paths driven by splitter orientation
      const outAngles = [baseAngle - splitSpread, baseAngle + splitSpread];
      for (let i = 0; i < outAngles.length; i += 1) {
        const angle = outAngles[i];
        const ex = sx + Math.cos(angle) * pathLength;
        const ey = sy + Math.sin(angle) * pathLength;

        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = selected
          ? `rgba(140, 248, 255, ${(0.55 + splitStrength * 0.4).toFixed(2)})`
          : `rgba(${source.color}, ${(0.35 + splitStrength * 0.35).toFixed(2)})`;
        ctx.lineWidth = selected ? 2.8 : 2;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -(time * 48 + s.phaseMode * 10 + i * 7);
        ctx.stroke();

        // Moving wave crest dot along each split path
        const t = (time * 0.55 + s.phaseMode * 0.25 + i * 0.5) % 1;
        const px = sx + (ex - sx) * t;
        const py = sy + (ey - sy) * t;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = selected ? '#e9fdff' : `rgba(${source.color}, 0.9)`;
        ctx.fill();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawSplitters(width, height) {
    const detX = width * state.detector.xRatio;
    const detY = height * state.detector.yRatio;

    // Coherent beam guide lines linking each splitter to the detector
    ctx.save();
    for (const s of state.splitters) {
      const sx = width * s.xRatio;
      const sy = height * s.yRatio;
      const selected = s.id === state.selectedSplitterId;

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(detX, detY);
      ctx.strokeStyle = selected ? 'rgba(130, 245, 255, 0.72)' : 'rgba(92, 225, 230, 0.32)';
      ctx.lineWidth = selected ? 2.6 : 1.6;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -state.time * 24;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // Central interferometer detector buoy
    ctx.save();
    ctx.translate(detX, detY);
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(14, 52, 74, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 242, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 5 + Math.sin(state.time * 3) * 1.2, 0, Math.PI * 2);
    ctx.fillStyle = '#7ef3ff';
    ctx.fill();
    ctx.restore();

    // Individual movable wave splitters on floating ice-floe mounts
    for (const s of state.splitters) {
      const sx = width * s.xRatio;
      const sy = height * s.yRatio;
      const selected = s.id === state.selectedSplitterId;

      ctx.save();
      ctx.translate(sx, sy);

      // Small glacier-floe mount underneath the splitter
      ctx.beginPath();
      ctx.ellipse(0, s.r * 0.65, s.r * 1.15, s.r * 0.38, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(198, 242, 252, 0.52)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Selection ring & interaction pulse
      if (selected || s.pulse > 0) {
        const ringR = s.r + 8 + s.pulse * 12;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = selected
          ? `rgba(92, 225, 230, ${(0.75 + s.pulse * 0.25).toFixed(2)})`
          : `rgba(230, 244, 250, ${(s.pulse * 0.6).toFixed(2)})`;
        ctx.lineWidth = selected ? 2.2 : 1.5;
        ctx.stroke();
      }

      // Rotating prism diamond
      ctx.rotate(s.angle);
      ctx.beginPath();
      ctx.moveTo(0, -s.r);
      ctx.lineTo(s.r * 0.78, 0);
      ctx.lineTo(0, s.r);
      ctx.lineTo(-s.r * 0.78, 0);
      ctx.closePath();

      const grad = ctx.createLinearGradient(-s.r, -s.r, s.r, s.r);
      grad.addColorStop(0, selected ? '#e9fdff' : '#c6eef7');
      grad.addColorStop(0.5, selected ? '#5ce1e6' : '#57a8c2');
      grad.addColorStop(1, '#1c536e');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = selected ? '#ffffff' : 'rgba(220, 246, 255, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Internal beam-splitter plane line
      ctx.beginPath();
      ctx.moveTo(-s.r * 0.55, 0);
      ctx.lineTo(s.r * 0.55, 0);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawTutorialBanner(width) {
    const targetDone = state.targets.every((t) => t.cancelled);
    const text = targetDone
      ? 'LEVEL 1 COMPLETE!  Press R to replay · Try F to switch friction'
      : 'TUTORIAL: Drag splitter or press E/Space to cancel T1 · Press F to toggle friction';

    ctx.save();
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    const textW = ctx.measureText(text).width;
    const padX = 16;
    const w = textW + padX * 2;
    const h = 30;
    const x = (width - w) * 0.5;
    const y = 16;

    ctx.fillStyle = targetDone ? 'rgba(12, 68, 56, 0.86)' : 'rgba(7, 22, 34, 0.78)';
    ctx.strokeStyle = targetDone ? '#48f5c6' : 'rgba(92, 225, 230, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = targetDone ? '#e8fff8' : '#dff6fc';
    ctx.textAlign = 'center';
    ctx.fillText(text, width * 0.5, y + 19.5);
    ctx.restore();
  }

  function drawFrictionBadge(width, height) {
    const isZero = state.frictionMode === 'ZERO';
    const w = 186;
    const h = 48;
    const x = width - w - 16;
    const y = 16;
    const accent = isZero ? '92, 225, 230' : '255, 193, 102';

    // Subtle full-screen flash & border tint on state switch
    if (state.frictionFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(${accent}, ${(state.frictionFlash * 0.16).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Active room border glow matching current friction state
    ctx.save();
    ctx.strokeStyle = `rgba(${accent}, ${isZero ? '0.28' : '0.18'})`;
    ctx.lineWidth = isZero ? 4 : 2;
    ctx.strokeRect(2, 2, width - 4, height - 4);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(7, 22, 34, 0.78)';
    ctx.strokeStyle = `rgba(${accent}, 0.72)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = `rgb(${accent})`;
    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(isZero ? 'ZERO-FRICTION' : 'HIGH-FRICTION', x + w - 12, y + 20);

    ctx.fillStyle = '#c9e6f2';
    ctx.font = '10px system-ui, -apple-system, sans-serif';
    const sub =
      state.level === 2
        ? `${isZero ? 'Sliding' : 'Grippy'} · Auto: ${Math.ceil(state.frictionAutoTimer)}s`
        : `${isZero ? 'Sliding' : 'Grippy'} · Click or F`;
    ctx.fillText(sub, x + w - 12, y + 36);
    ctx.restore();
  }

  function drawIcebergs(width, height, time) {
    // Pre-entry warnings for upcoming calving icebergs
    for (const w of state.icebergWarnings) {
      const y = height * w.yRatio;
      const edgeX = w.fromLeft ? width * 0.2 : width * 0.8;
      const pulse = 0.5 + 0.5 * Math.sin(time * 14);

      ctx.save();
      // Dashed lane preview showing the route that will be blocked
      ctx.beginPath();
      ctx.moveTo(width * 0.2, y);
      ctx.lineTo(width * 0.8, y);
      ctx.strokeStyle = `rgba(255, 193, 102, ${(0.18 + pulse * 0.24).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Warning badge at glacier edge
      ctx.fillStyle = `rgba(255, 179, 71, ${(0.72 + pulse * 0.28).toFixed(3)})`;
      ctx.font = '700 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = w.fromLeft ? 'left' : 'right';
      ctx.fillText('⚠ ICEBERG', edgeX + (w.fromLeft ? 8 : -8), y - 8);
      ctx.restore();
    }

    for (const berg of state.icebergs) {
      const bx = width * berg.xRatio;
      const by = height * berg.yRatio + Math.sin(time * 1.8 + berg.phase) * 3;
      const hw = berg.w * 0.5;
      const hh = berg.h * 0.5;

      ctx.save();
      ctx.translate(bx, by);

      // Calving detachment ripple flash
      if (berg.flash > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, hw + (1 - berg.flash) * 26, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(220, 248, 255, ${(berg.flash * 0.7).toFixed(3)})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Submerged translucent base
      ctx.beginPath();
      ctx.moveTo(-hw * 0.85, hh * 0.15);
      ctx.lineTo(-hw * 0.6, hh * 1.25);
      ctx.lineTo(hw * 0.65, hh * 1.15);
      ctx.lineTo(hw * 0.88, hh * 0.15);
      ctx.closePath();
      ctx.fillStyle = 'rgba(72, 178, 210, 0.38)';
      ctx.fill();

      // Jagged calving iceberg body
      ctx.beginPath();
      ctx.moveTo(-hw, hh * 0.25);
      ctx.lineTo(-hw * 0.55, -hh);
      ctx.lineTo(0, -hh * 0.55);
      ctx.lineTo(hw * 0.48, -hh * 1.1);
      ctx.lineTo(hw, hh * 0.2);
      ctx.closePath();
      const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
      grad.addColorStop(0, '#eefaff');
      grad.addColorStop(0.55, '#9ad7ea');
      grad.addColorStop(1, '#3b7b99');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawVictoryOverlay(width, height) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 22, 24, 0.72)';
    ctx.fillRect(0, 0, width, height);

    const cardW = 420;
    const cardH = 190;
    const x = (width - cardW) * 0.5;
    const y = (height - cardH) * 0.5;

    ctx.fillStyle = 'rgba(8, 34, 42, 0.94)';
    ctx.strokeStyle = '#48f5c6';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#48f5c6';
    ctx.font = '700 30px system-ui, -apple-system, sans-serif';
    ctx.fillText('LEVEL 1 COMPLETE!', width * 0.5, y + 58);

    ctx.fillStyle = '#e6f4fa';
    ctx.font = '15px system-ui, -apple-system, sans-serif';
    ctx.fillText('All destructive fjord ripples cancelled.', width * 0.5, y + 96);

    ctx.fillStyle = '#9dd8ea';
    ctx.font = '13px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Targets: ${state.targets.length} / ${state.targets.length}  ·  Friction: ${state.frictionMode}`, width * 0.5, y + 124);

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      state.level === 1 ? 'Press N for Level 2 · Press R to replay' : 'Press R to replay · Press N for Level 1',
      width * 0.5,
      y + 158
    );
    ctx.restore();
  }

  function drawPauseOverlay(width, height) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 15, 24, 0.62)';
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#e6f4fa';
    ctx.font = '600 32px system-ui, -apple-system, sans-serif';
    ctx.fillText('PAUSED', width * 0.5, height * 0.45);

    ctx.fillStyle = '#9dd8ea';
    ctx.font = '14px system-ui, -apple-system, sans-serif';
    ctx.fillText('Press ESC to resume · Press R to restart', width * 0.5, height * 0.53);
    ctx.restore();
  }

  function drawWaveSources(width, height, time) {
    for (const src of state.waveSources) {
      const sx = width * src.xRatio;
      const sy = height * src.yRatio;
      const maxRange = width * 0.42 * src.strength;
      const phaseOffset = (src.phase / (Math.PI * 2)) * src.wavelength;
      const travel = (time * src.speed + phaseOffset) % src.wavelength;
      const spread = 0.72; // directional cone half-angle into the channel

      // Animated directional ripple crests
      for (let r = travel; r < maxRange; r += src.wavelength) {
        const falloff = Math.max(0, 1 - r / maxRange);
        const alpha = falloff * 0.58 * src.strength;
        ctx.beginPath();
        ctx.arc(sx, sy, r, src.direction - spread, src.direction + spread);
        ctx.strokeStyle = `rgba(${src.color}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.4 + falloff * 2.2 * src.strength;
        ctx.stroke();
      }

      // Direction vector indicator arrow
      const arrowLen = 22 + src.strength * 10;
      const ax = sx + Math.cos(src.direction) * arrowLen;
      const ay = sy + Math.sin(src.direction) * arrowLen;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ax, ay);
      ctx.strokeStyle = `rgba(${src.color}, 0.85)`;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Wave source buoy marker
      const pulse = Math.sin(time * 4 + src.phase) * 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 9 + pulse * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${src.color}, 0.25)`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${src.color}, 0.95)`;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Compact source label (ID + strength)
      ctx.fillStyle = '#eafaff';
      ctx.font = '600 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`S${src.id} (${Math.round(src.strength * 100)}%)`, sx, sy - 14);
    }
  }

  function render() {
    const { width, height, time, pointer, emitters } = state;

    drawBackground(width, height);

    // Clip interference preview rings and wave sources to the water channel below the horizon
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, height * 0.52, width, height * 0.48);
    ctx.clip();
    for (const emitter of emitters) {
      const ex = width * emitter.xRatio;
      const ey = height * emitter.yRatio;
      drawWaveRings(ex, ey, time, emitter.phase, 'rgba(92, 225, 230, ALPHA)');
    }
    drawWaveSources(width, height, time);
    ctx.restore();

    // Divided incoming/outgoing wave paths (live-updated on splitter move/rotate)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, height * 0.52, width, height * 0.48);
    ctx.clip();
    drawSplitWavePaths(width, height, time);
    ctx.restore();

    // Interactive wave splitters
    drawSplitters(width, height);

    // Destructive ripple targets in the narrow fjord channel
    drawTargets(width, height, time);

    // Simplified wave interference calculation & clear visual display
    const interference = computeInterference(width, height, time);
    drawInterferenceHud(width, height, interference, time);

    // Current room friction state indicator (HIGH-FRICTION / ZERO-FRICTION)
    drawFrictionBadge(width, height);

    // Level 1 tutorial guidance banner
    drawTutorialBanner(width);

    // Moving calving icebergs (Level 2)
    drawIcebergs(width, height, time);

    // Floating ice platforms sitting in the narrow fjord channel
    drawIcePlatforms(width, height, time);

    // Controllable Arctic explorer character
    drawPlayer(time);

    // Gentle drifting arctic snow
    drawSnow(width, height);

    // Interactive pointer reticle to confirm input responsiveness
    if (pointer.active && !state.paused) {
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 10, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(230, 244, 250, 0.55)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    // Subtle status label inside canvas
    ctx.fillStyle = 'rgba(230, 244, 250, 0.78)';
    ctx.font = '12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    const label =
      state.statusTimer > 0 && state.statusMessage
        ? state.statusMessage
        : 'Click a prism to select · E/Space to rotate · ESC pause · R restart';
    ctx.fillText(label, 16, height - 16);

    if (state.paused) {
      drawPauseOverlay(width, height);
    } else if (state.victory) {
      drawVictoryOverlay(width, height);
    }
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

  function initMenus() {
    const menus = {
      title: document.getElementById('menu-title'),
      levels: document.getElementById('menu-levels'),
      instructions: document.getElementById('menu-instructions'),
      pause: document.getElementById('menu-pause'),
      victory: document.getElementById('menu-victory'),
      gameover: document.getElementById('menu-gameover'),
    };

    const showMenu = (name) => {
      Object.values(menus).forEach((el) => el && el.classList.add('hidden'));
      if (name && menus[name]) menus[name].classList.remove('hidden');
    };

    const on = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };

    // Start on title screen with game paused behind it
    state.paused = true;
    showMenu('title');

    on('btn-play', () => {
      loadLevel(1);
      showMenu(null);
    });
    on('btn-levels', () => showMenu('levels'));
    on('btn-instructions', () => showMenu('instructions'));
    on('btn-levels-back', () => showMenu('title'));
    on('btn-instructions-back', () => showMenu('title'));

    on('btn-level-1', () => { loadLevel(1); showMenu(null); });
    on('btn-level-2', () => { loadLevel(2); showMenu(null); });
    on('btn-level-3', () => { loadLevel(3); showMenu(null); });

    on('btn-resume', () => {
      state.paused = false;
      showMenu(null);
    });
    on('btn-pause-restart', () => { restartGame(); showMenu(null); });
    on('btn-pause-title', () => { state.paused = true; showMenu('title'); });

    on('btn-next-level', () => {
      const next = state.level >= 3 ? 1 : state.level + 1;
      loadLevel(next);
      showMenu(null);
    });
    on('btn-victory-restart', () => { restartGame(); showMenu(null); });
    on('btn-victory-title', () => { state.paused = true; showMenu('title'); });

    on('btn-gameover-restart', () => { restartGame(); showMenu(null); });
    on('btn-gameover-title', () => { state.paused = true; showMenu('title'); });

    // Sync ESC & R keys with HTML menu overlays
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      if (event.code === 'Escape') {
        if (state.paused) showMenu('pause');
        else showMenu(null);
      } else if (event.code === 'KeyR') {
        showMenu(null);
      }
    });

    // Periodically show Victory overlay when state.victory becomes true
    setInterval(() => {
      if (state.victory && menus.victory && menus.victory.classList.contains('hidden')) {
        const titleEl = document.getElementById('victory-title');
        const nextBtn = document.getElementById('btn-next-level');
        if (titleEl) titleEl.textContent = `Level ${state.level} Complete!`;
        if (nextBtn) nextBtn.textContent = state.level >= 3 ? 'Play Again (Level 1)' : `Next Level (Level ${state.level + 1})`;
        showMenu('victory');
      }
    }, 200);
  }

  function init() {
    if (!ctx) {
      console.error('Could not initialize 2D canvas context.');
      return;
    }

    resizeCanvas();
    bindEvents();
    initMenus();
    window.requestAnimationFrame(gameLoop);
  }

  init();
})();
