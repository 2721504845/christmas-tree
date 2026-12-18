/* Page wiring and a small, original WebAudio music box.
 * Everything here is synthesised in the browser — no audio files, no libraries.
 */
(function () {
  'use strict';

  const musicBtn = document.getElementById('musicBtn');
  const replayBtn = document.getElementById('replayBtn');
  const startBtn = document.getElementById('startBtn');
  const sceneCanvas = document.getElementById('scene');
  const musicLabel = musicBtn ? musicBtn.querySelector('span') : null;
  const readyCanvasLabel = sceneCanvas ? sceneCanvas.getAttribute('aria-label') : '';
  const idleCanvasLabel = '极光下的冰湖与雪山，等待着被点亮的圣诞树';
  const treeEngine = window.SilverTree;
  let startHideTimer = 0;

  // ---------------------------------------------------------------------------
  // Intro: "light up the tree" start button and phase wiring
  // ---------------------------------------------------------------------------

  function hideStartButton(delay) {
    if (!startBtn || startBtn.hidden) return;
    startBtn.classList.add('is-leaving');
    startBtn.disabled = true;
    if (startHideTimer) return;
    startHideTimer = window.setTimeout(() => {
      startBtn.hidden = true;
      startBtn.classList.remove('is-leaving');
      startHideTimer = 0;
    }, delay);
  }

  function applyPhase(phase) {
    const p = phase || 'idle';
    if (p !== 'idle') hideStartButton(440);
    if (replayBtn) replayBtn.hidden = p !== 'ready';
    if (sceneCanvas) sceneCanvas.setAttribute('aria-label', p === 'idle' ? idleCanvasLabel : readyCanvasLabel);
  }

  if (startBtn) {
    if (!treeEngine || typeof treeEngine.start !== 'function') {
      startBtn.hidden = true;
    } else {
      startBtn.addEventListener('click', () => {
        if (startBtn.disabled || startBtn.classList.contains('is-leaving')) return;
        const started = treeEngine.start();
        if (started === false) return;
        hideStartButton(440);
      });
    }
  }

  let initialPhase = 'idle';
  if (treeEngine && typeof treeEngine.getStats === 'function') {
    try { initialPhase = treeEngine.getStats().phase || 'idle'; } catch (err) { initialPhase = 'idle'; }
  }
  applyPhase(initialPhase);

  window.addEventListener('silverphase', (ev) => {
    applyPhase(ev && ev.detail ? ev.detail.phase : 'idle');
  });

  // ---------------------------------------------------------------------------
  // Replay button
  // ---------------------------------------------------------------------------

  if (replayBtn) {
    let spinTimer = 0;
    replayBtn.addEventListener('click', () => {
      if (window.SilverTree && typeof window.SilverTree.replay === 'function') {
        window.SilverTree.replay();
      }
      replayBtn.classList.remove('spinning');
      // Force a reflow so repeated presses restart the rotation.
      void replayBtn.offsetWidth;
      replayBtn.classList.add('spinning');
      window.clearTimeout(spinTimer);
      spinTimer = window.setTimeout(() => replayBtn.classList.remove('spinning'), 760);
    });
    replayBtn.addEventListener('animationend', () => replayBtn.classList.remove('spinning'));
  }

  // ---------------------------------------------------------------------------
  // Music
  // ---------------------------------------------------------------------------

  const Music = {
    ctx: null,
    master: null,
    dry: null,
    reverb: null,
    impulse: null,
    playing: false,
    timer: 0,
    unit: 0,
    nextTime: 0,
    unitDur: 60 / 76 / 2,   // eighth note at 76 bpm
    level: 0.86
  };

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  function makeImpulse(ctx, seconds) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const white = Math.random() * 2 - 1;
        last = last * 0.72 + white * 0.28;
        const early = i < rate * 0.045 ? 0.75 : 1;
        d[i] = last * Math.pow(1 - t, 2.9) * early * (ch === 0 ? 0.92 : 1.0);
      }
    }
    return buf;
  }

  function ensureAudio() {
    if (Music.ctx) return Music.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('Web Audio is not supported in this browser.');
    const ctx = new AC();

    const master = ctx.createGain();
    master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -16;
    limiter.knee.value = 20;
    limiter.ratio.value = 3;
    limiter.attack.value = 0.012;
    limiter.release.value = 0.35;
    master.connect(limiter);
    limiter.connect(ctx.destination);

    const reverb = ctx.createConvolver();
    reverb.buffer = makeImpulse(ctx, 2.7);
    const wet = ctx.createGain();
    wet.gain.value = 0.34;
    reverb.connect(wet);
    wet.connect(master);

    const dry = ctx.createGain();
    dry.gain.value = 0.88;
    dry.connect(master);

    Music.ctx = ctx;
    Music.master = master;
    Music.dry = dry;
    Music.reverb = reverb;
    return ctx;
  }

  // Connect a voice's envelope/gain node to the dry bus and a reverb send.
  function routeVoice(ctx, outNode, pan, send) {
    let tail = outNode;
    if (pan && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
      outNode.connect(p);
      tail = p;
    }
    tail.connect(Music.dry);
    if (send > 0) {
      const sg = ctx.createGain();
      sg.gain.value = send;
      tail.connect(sg);
      sg.connect(Music.reverb);
    }
  }

  function padVoice(ctx, midis, when, dur) {
    const out = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.35;
    filter.frequency.setValueAtTime(520, when);
    filter.frequency.linearRampToValueAtTime(1250, when + 1.0);
    filter.frequency.linearRampToValueAtTime(600, when + dur + 0.8);

    out.gain.setValueAtTime(0.0001, when);
    out.gain.linearRampToValueAtTime(0.046, when + 0.85);
    out.gain.setValueAtTime(0.046, when + Math.max(0.2, dur - 0.25));
    out.gain.linearRampToValueAtTime(0.0001, when + dur + 1.35);

    filter.connect(out);
    routeVoice(ctx, out, 0, 0.30);

    for (const m of midis) {
      const f = midiToFreq(m);
      for (const det of [-2.5, 2.7]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = f;
        osc.detune.value = det;
        const g = ctx.createGain();
        g.gain.value = 0.5;
        osc.connect(g);
        g.connect(filter);
        osc.start(when);
        osc.stop(when + dur + 1.6);
      }
    }
  }

  function bassVoice(ctx, midi, when, dur) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = midiToFreq(midi);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, when);
    out.gain.linearRampToValueAtTime(0.085, when + 0.14);
    out.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.7);
    osc.connect(out);
    routeVoice(ctx, out, 0, 0.08);
    osc.start(when);
    osc.stop(when + dur + 0.8);
  }

  function melodyVoice(ctx, midi, when, ring, velocity, pan) {
    const f = midiToFreq(midi);
    const out = ctx.createGain();
    const peak = 0.066 * velocity;
    out.gain.setValueAtTime(0.0001, when);
    out.gain.linearRampToValueAtTime(peak, when + 0.008);
    out.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.35, ring));
    routeVoice(ctx, out, pan, 0.34);

    const fundamentals = [
      { type: 'sine', mult: 1, gain: 0.72 },
      { type: 'triangle', mult: 1, gain: 0.26 },
      { type: 'sine', mult: 2.004, gain: 0.19 },
      { type: 'sine', mult: 3.01, gain: 0.055 }
    ];
    for (const p of fundamentals) {
      const osc = ctx.createOscillator();
      osc.type = p.type;
      osc.frequency.value = f * p.mult;
      const g = ctx.createGain();
      g.gain.value = p.gain;
      osc.connect(g);
      g.connect(out);
      osc.start(when);
      osc.stop(when + Math.max(0.45, ring) + 0.05);
    }
  }

  function bellVoice(ctx, highMidi, when) {
    const f = midiToFreq(highMidi);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, when);
    out.gain.linearRampToValueAtTime(0.018, when + 0.006);
    out.gain.exponentialRampToValueAtTime(0.0001, when + 1.5);
    osc.connect(out);
    routeVoice(ctx, out, Math.random() * 1.4 - 0.7, 0.55);
    osc.start(when);
    osc.stop(when + 1.6);
  }

  // A 16-bar, 3/4 music-box loop. Chords change each bar; the high melody
  // arrives in gently spaced 8th-note groups with plenty of quiet between phrases.
  const CHORDS = {
    C: [48, 55, 60, 64],
    Am: [45, 52, 57, 60],
    F: [41, 48, 53, 57],
    G: [43, 50, 55, 59]
  };
  const ROOTS = { C: 36, Am: 33, F: 29, G: 31 };
  const PROGRESSION = [
    'C', 'Am', 'F', 'G',
    'C', 'Am', 'F', 'G',
    'C', 'Am', 'F', 'G',
    'C', 'F', 'G', 'C'
  ];
  // [slot in bar (8th note 0..5), midi, hold (8ths), velocity]
  const MELODY = [
    [[0, 76, 3, 0.86], [2, 79, 2, 0.72], [4, 84, 4, 0.92]],
    [[0, 84, 3, 0.88], [2, 81, 2, 0.70], [4, 76, 4, 0.86]],
    [[0, 81, 3, 0.86], [2, 77, 2, 0.70], [4, 81, 4, 0.88]],
    [[0, 83, 3, 0.88], [2, 79, 2, 0.70], [4, 74, 4, 0.86]],
    [[0, 76, 3, 0.86], [2, 79, 2, 0.72], [4, 84, 4, 0.94]],
    [[0, 88, 3, 0.90], [2, 84, 2, 0.72], [4, 81, 4, 0.84]],
    [[0, 84, 3, 0.86], [2, 81, 2, 0.70], [4, 77, 4, 0.84]],
    [[0, 79, 3, 0.82], [2, 83, 2, 0.72], [4, 86, 4, 0.90]],
    [[0, 88, 3, 0.90], [2, 84, 2, 0.72], [4, 79, 4, 0.86]],
    [[0, 76, 3, 0.84], [2, 81, 2, 0.70], [4, 84, 4, 0.90]],
    [[0, 81, 3, 0.86], [2, 84, 2, 0.72], [4, 89, 4, 0.82]],
    [[0, 83, 3, 0.88], [2, 86, 2, 0.72], [4, 79, 4, 0.86]],
    [[0, 88, 3, 0.90], [2, 84, 2, 0.74], [4, 79, 4, 0.84]],
    [[0, 81, 3, 0.86], [2, 77, 2, 0.70], [4, 81, 4, 0.88]],
    [[0, 83, 3, 0.88], [2, 79, 2, 0.70], [4, 74, 4, 0.84]],
    [[0, 76, 3, 0.84], [2, 79, 2, 0.70], [4, 84, 5, 0.94]]
  ];

  function scheduleUnit(unitPos, when) {
    const ctx = Music.ctx;
    const bar = Math.floor(unitPos / 6) % 16;
    const slot = unitPos % 6;
    const chordName = PROGRESSION[bar];
    const barDur = Music.unitDur * 6;

    if (slot === 0) {
      padVoice(ctx, CHORDS[chordName], when, barDur);
      bassVoice(ctx, ROOTS[chordName], when, barDur);
    }
    const events = MELODY[bar];
    for (const ev of events) {
      if (ev[0] === slot) {
        const ring = Math.max(0.85, ev[2] * Music.unitDur * 2.3);
        const pan = Math.max(-0.42, Math.min(0.42, (ev[1] - 81) / 24));
        melodyVoice(ctx, ev[1], when, ring, ev[3], pan);
      }
    }
    // Tiny high bell sparkles on quiet off-beats.
    if ((slot === 2 || slot === 4 || slot === 5) && Math.random() < 0.13) {
      const notes = [96, 98, 100, 103, 105];
      bellVoice(ctx, notes[Math.floor(Math.random() * notes.length)], when + 0.02);
    }
  }

  function startScheduler() {
    const ctx = Music.ctx;
    Music.unit = 0;
    Music.nextTime = ctx.currentTime + 0.18;
    window.clearInterval(Music.timer);
    Music.timer = window.setInterval(() => {
      if (!Music.playing || !Music.ctx) return;
      const horizon = Music.ctx.currentTime + 0.42;
      let guard = 0;
      while (Music.nextTime < horizon && guard < 24) {
        scheduleUnit(Music.unit, Music.nextTime);
        Music.unit = (Music.unit + 1) % 96;
        Music.nextTime += Music.unitDur;
        guard++;
      }
    }, 80);
  }

  function fadeMusic(to, seconds) {
    const ctx = Music.ctx;
    if (!ctx) return;
    const g = Music.master.gain;
    const now = ctx.currentTime;
    const current = g.value;
    g.cancelScheduledValues(now);
    g.setValueAtTime(current, now);
    g.linearRampToValueAtTime(to, now + seconds);
  }

  function refreshMusicButton() {
    if (!musicBtn) return;
    musicBtn.setAttribute('aria-pressed', Music.playing ? 'true' : 'false');
    musicBtn.setAttribute('aria-label', Music.playing ? '关闭音乐' : '开启音乐');
    musicBtn.title = Music.playing ? '关闭音乐' : '开启音乐';
    if (musicLabel) musicLabel.textContent = '音乐';
  }

  async function setMusic(on) {
    try {
      if (on) {
        const ctx = ensureAudio();
        if (ctx.state === 'suspended') {
          try { ctx.resume(); } catch (err) { /* the click will normally unlock it */ }
        }
        Music.playing = true;
        Music.master.gain.cancelScheduledValues(ctx.currentTime);
        Music.master.gain.setValueAtTime(Music.master.gain.value, ctx.currentTime);
        Music.master.gain.linearRampToValueAtTime(Music.level, ctx.currentTime + 0.8);
        startScheduler();
      } else {
        Music.playing = false;
        window.clearInterval(Music.timer);
        Music.timer = 0;
        fadeMusic(0, 0.4);
      }
    } catch (err) {
      console.error('Music:', err);
      Music.playing = false;
      refreshMusicButton();
      if (musicBtn) musicBtn.title = '此浏览器无法播放音乐';
      return;
    }
    refreshMusicButton();
  }

  if (musicBtn) {
    refreshMusicButton();
    musicBtn.addEventListener('click', () => setMusic(!Music.playing));
  }

  // A tiny read-only hook for diagnostics and automated checks.
  window.SilverMusic = {
    isPlaying() { return Music.playing; },
    contextState() { return Music.ctx ? Music.ctx.state : 'none'; }
  };
})();
