(() => {
  'use strict';

  const TARGET_SAMPLE_RATE = 44100;
  const FRAME_SIZE = 4096;
  const HOP_SIZE = 2048;
  const CHUNK_SECONDS = 60;
  const CHUNK_OVERLAP_SECONDS = 2;
  const WAVEFORM_BARS = 110;

  // DOM References
  const engineStatus = document.getElementById('engineStatus');
  const engineStatusText = document.getElementById('engineStatusText');
  const retryEngineBtn = document.getElementById('retryEngineBtn');

  const dropZone = document.getElementById('dropZone');
  const audioFileInput = document.getElementById('audioFileInput');
  const selectedFileBar = document.getElementById('selectedFileBar');
  const fileNameLabel = document.getElementById('fileNameLabel');
  const fileInfoLabel = document.getElementById('fileInfoLabel');
  const analyzeBtn = document.getElementById('analyzeBtn');
  const clearFileBtn = document.getElementById('clearFileBtn');

  const analysisLoading = document.getElementById('analysisLoading');
  const loadingStage = document.getElementById('loadingStage');
  const loadingProgressBar = document.getElementById('loadingProgressBar');
  const loadingHint = document.getElementById('loadingHint');
  const analysisError = document.getElementById('analysisError');
  const analysisErrorText = document.getElementById('analysisErrorText');

  // Detailed Custom Audio Player DOM
  const audioPlayerWrapper = document.getElementById('audioPlayerWrapper');
  const audioPlayer = document.getElementById('audioPlayer');
  const playerTrackTitle = document.getElementById('playerTrackTitle');
  const playerTechSpecs = document.getElementById('playerTechSpecs');
  const playerChordLive = document.getElementById('playerChordLive');
  const playerChordLiveText = document.getElementById('playerChordLiveText');
  const waveformWrap = document.getElementById('waveformWrap');
  const waveformCanvas = document.getElementById('waveformCanvas');
  const waveformHoverTime = document.getElementById('waveformHoverTime');
  const skipBackBtn = document.getElementById('skipBackBtn');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const playIcon = document.getElementById('playIcon');
  const pauseIcon = document.getElementById('pauseIcon');
  const skipFwdBtn = document.getElementById('skipFwdBtn');
  const playerTimeDisplay = document.getElementById('playerTimeDisplay');
  const playerRemainDisplay = document.getElementById('playerRemainDisplay');
  const speedButtons = document.querySelectorAll('.speed-btn');
  const muteBtn = document.getElementById('muteBtn');
  const volIcon = document.getElementById('volIcon');
  const muteIcon = document.getElementById('muteIcon');
  const volumeSlider = document.getElementById('volumeSlider');

  // Results DOM
  const resultsSection = document.getElementById('resultsSection');
  const analysisDurationBadge = document.getElementById('analysisDurationBadge');
  const bpmValue = document.getElementById('bpmValue');
  const bpmMeta = document.getElementById('bpmMeta');
  const keyValue = document.getElementById('keyValue');
  const keyMeta = document.getElementById('keyMeta');
  const segmentCountValue = document.getElementById('segmentCountValue');
  const chordDiagramsGrid = document.getElementById('chordDiagramsGrid');
  const chordTimeline = document.getElementById('chordTimeline');
  const chordSegmentsEmpty = document.getElementById('chordSegmentsEmpty');
  const activeChordReadout = document.getElementById('activeChordReadout');
  const activeChordName = document.getElementById('activeChordName');

  // YouTube DOM
  const youtubeForm = document.getElementById('youtubeForm');
  const youtubeUrlInput = document.getElementById('youtubeUrlInput');
  const clearYoutubeBtn = document.getElementById('clearYoutubeBtn');
  const youtubeError = document.getElementById('youtubeError');
  const youtubeErrorText = document.getElementById('youtubeErrorText');
  const youtubeEmbedContainer = document.getElementById('youtubeEmbedContainer');
  const youtubeIframe = document.getElementById('youtubeIframe');
  const youtubeIdLabel = document.getElementById('youtubeIdLabel');

  // Application State
  let essentiaInstance = null;
  let engineInitPromise = null;
  let selectedFile = null;
  let selectionToken = 0;
  let currentObjectUrl = null;
  let isAnalyzing = false;
  let currentSegments = [];
  let lastActiveIndex = -1;
  let syncRafId = null;
  let syncOffsetSec = 0;

  let cachedDecodedAudio = null;
  let waveformPeaks = [];
  let isScrubbingWaveform = false;
  let lastVolumeBeforeMute = 1;

  // Standard beginner guitar chord voicings [E2, A2, D3, G3, B3, E4] (-1 = muted, 0 = open)
  const GUITAR_VOICINGS = {
    C:     { frets: [-1, 3, 2, 0, 1, 0], baseFret: 1 },
    Cm:    { frets: [-1, 3, 5, 5, 4, 3], baseFret: 3, barre: 3 },
    'C#':  { frets: [-1, 4, 6, 6, 6, 4], baseFret: 4, barre: 4 },
    'C#m': { frets: [-1, 4, 6, 6, 5, 4], baseFret: 4, barre: 4 },
    Db:    { frets: [-1, 4, 6, 6, 6, 4], baseFret: 4, barre: 4 },
    Dbm:   { frets: [-1, 4, 6, 6, 5, 4], baseFret: 4, barre: 4 },
    D:     { frets: [-1, -1, 0, 2, 3, 2], baseFret: 1 },
    Dm:    { frets: [-1, -1, 0, 2, 3, 1], baseFret: 1 },
    Eb:    { frets: [-1, 6, 8, 8, 8, 6], baseFret: 6, barre: 6 },
    Ebm:   { frets: [-1, 6, 8, 8, 7, 6], baseFret: 6, barre: 6 },
    'D#':  { frets: [-1, 6, 8, 8, 8, 6], baseFret: 6, barre: 6 },
    'D#m': { frets: [-1, 6, 8, 8, 7, 6], baseFret: 6, barre: 6 },
    E:     { frets: [0, 2, 2, 1, 0, 0], baseFret: 1 },
    Em:    { frets: [0, 2, 2, 0, 0, 0], baseFret: 1 },
    F:     { frets: [1, 3, 3, 2, 1, 1], baseFret: 1, barre: 1 },
    Fm:    { frets: [1, 3, 3, 1, 1, 1], baseFret: 1, barre: 1 },
    'F#':  { frets: [2, 4, 4, 3, 2, 2], baseFret: 2, barre: 2 },
    'F#m': { frets: [2, 4, 4, 2, 2, 2], baseFret: 2, barre: 2 },
    Gb:    { frets: [2, 4, 4, 3, 2, 2], baseFret: 2, barre: 2 },
    Gbm:   { frets: [2, 4, 4, 2, 2, 2], baseFret: 2, barre: 2 },
    G:     { frets: [3, 2, 0, 0, 0, 3], baseFret: 1 },
    Gm:    { frets: [3, 5, 5, 3, 3, 3], baseFret: 3, barre: 3 },
    Ab:    { frets: [4, 6, 6, 5, 4, 4], baseFret: 4, barre: 4 },
    Abm:   { frets: [4, 6, 6, 4, 4, 4], baseFret: 4, barre: 4 },
    'G#':  { frets: [4, 6, 6, 5, 4, 4], baseFret: 4, barre: 4 },
    'G#m': { frets: [4, 6, 6, 4, 4, 4], baseFret: 4, barre: 4 },
    A:     { frets: [-1, 0, 2, 2, 2, 0], baseFret: 1 },
    Am:    { frets: [-1, 0, 2, 2, 1, 0], baseFret: 1 },
    Bb:    { frets: [-1, 1, 3, 3, 3, 1], baseFret: 1, barre: 1 },
    Bbm:   { frets: [-1, 1, 3, 3, 2, 1], baseFret: 1, barre: 1 },
    'A#':  { frets: [-1, 1, 3, 3, 3, 1], baseFret: 1, barre: 1 },
    'A#m': { frets: [-1, 1, 3, 3, 2, 1], baseFret: 1, barre: 1 },
    B:     { frets: [-1, 2, 4, 4, 4, 2], baseFret: 2, barre: 2 },
    Bm:    { frets: [-1, 2, 4, 4, 3, 2], baseFret: 2, barre: 2 }
  };

  // Relative Major <-> Minor pairs (share 2/3 triad notes, common cause of 1-beat false jerks)
  const RELATIVE_PAIRS = new Set([
    'C|Am', 'Am|C', 'G|Em', 'Em|G', 'D|Bm', 'Bm|D',
    'A|F#m', 'F#m|A', 'A|Gbm', 'Gbm|A',
    'E|C#m', 'C#m|E', 'E|Dbm', 'Dbm|E',
    'B|G#m', 'G#m|B', 'B|Abm', 'Abm|B',
    'F#|D#m', 'D#m|F#', 'F#|Ebm', 'Ebm|F#', 'Gb|Ebm', 'Ebm|Gb',
    'C#|A#m', 'A#m|C#', 'Db|Bbm', 'Bbm|Db',
    'Ab|Fm', 'Fm|Ab', 'G#|Fm', 'Fm|G#',
    'Eb|Cm', 'Cm|Eb', 'D#|Cm', 'Cm|D#',
    'Bb|Gm', 'Gm|Bb', 'A#|Gm', 'Gm|A#',
    'F|Dm', 'Dm|F'
  ]);

  // --- Sync Offset Fine-Tuner UI ---
  function mountSyncFineTuner() {
    const timelineHeader = activeChordReadout?.parentElement;
    if (!timelineHeader || document.getElementById('syncOffsetControls')) return;

    const wrap = document.createElement('div');
    wrap.id = 'syncOffsetControls';
    wrap.style.display = 'inline-flex';
    wrap.style.alignItems = 'center';
    wrap.style.gap = '0.35rem';
    wrap.style.fontSize = '0.82rem';
    wrap.style.color = 'var(--muted)';

    const label = document.createElement('span');
    label.id = 'syncOffsetLabel';
    label.textContent = 'Sync: 0ms';

    const minusBtn = document.createElement('button');
    minusBtn.type = 'button';
    minusBtn.className = 'btn btn-secondary';
    minusBtn.textContent = '-50ms';
    minusBtn.style.minHeight = '32px';
    minusBtn.style.padding = '0.2rem 0.55rem';
    minusBtn.style.fontSize = '0.78rem';
    minusBtn.title = 'Shift highlight earlier';

    const plusBtn = document.createElement('button');
    plusBtn.type = 'button';
    plusBtn.className = 'btn btn-secondary';
    plusBtn.textContent = '+50ms';
    plusBtn.style.minHeight = '32px';
    plusBtn.style.padding = '0.2rem 0.55rem';
    plusBtn.style.fontSize = '0.78rem';
    plusBtn.title = 'Shift highlight later (helpful for Bluetooth latency)';

    const updateOffset = (deltaMs) => {
      const nextMs = Math.max(-500, Math.min(500, Math.round(syncOffsetSec * 1000) + deltaMs));
      syncOffsetSec = nextMs / 1000;
      label.textContent = `Sync: ${nextMs > 0 ? `+${nextMs}` : nextMs}ms`;
      highlightActiveChordAtTime(audioPlayer.currentTime, true);
    };

    minusBtn.addEventListener('click', () => updateOffset(-50));
    plusBtn.addEventListener('click', () => updateOffset(50));

    wrap.appendChild(label);
    wrap.appendChild(minusBtn);
    wrap.appendChild(plusBtn);
    timelineHeader.appendChild(wrap);
  }

  mountSyncFineTuner();

  // --- Utilities ---

  function yieldToUi() {
    return new Promise((resolve) => setTimeout(resolve, 25));
  }

  function formatTime(seconds) {
    const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function setEngineBadge(state, text, showRetry = false) {
    engineStatus.classList.remove('engine-loading', 'engine-ready', 'engine-error');
    engineStatus.classList.add(state);
    engineStatusText.textContent = text;
    retryEngineBtn.classList.toggle('hidden', !showRetry);
  }

  function showAnalysisError(message) {
    analysisErrorText.textContent = message;
    analysisError.classList.remove('hidden');
  }

  function hideAnalysisError() {
    analysisError.classList.add('hidden');
    analysisErrorText.textContent = '';
  }

  function setLoadingState(active, stage = '', percent = 0, hint = '') {
    analysisLoading.classList.toggle('hidden', !active);
    if (active) {
      loadingStage.textContent = stage;
      loadingProgressBar.style.width = `${Math.min(100, Math.max(0, percent))}%`;
      loadingHint.textContent = hint || 'Processing stays 100% local in your browser.';
    }
    analyzeBtn.disabled = active || !selectedFile;
    clearFileBtn.disabled = active;
  }

  function vectorToJsArray(vec) {
    if (!vec) return [];
    if (Array.isArray(vec) || ArrayBuffer.isView(vec)) {
      return Array.from(vec);
    }
    if (typeof vec.size === 'function' && typeof vec.get === 'function') {
      const length = vec.size();
      const result = new Array(length);
      for (let i = 0; i < length; i++) {
        result[i] = vec.get(i);
      }
      return result;
    }
    return [];
  }

  function deleteEssentiaResult(obj) {
    if (!obj || typeof obj !== 'object') return;
    for (const value of Object.values(obj)) {
      if (value && typeof value.delete === 'function') {
        try {
          value.delete();
        } catch {
          // Ignore already-freed WASM handles
        }
      }
    }
  }

  // --- Detailed Custom Audio Player Controls & Waveform ---

  function preserveAudioPitch(el) {
    if ('preservesPitch' in el) el.preservesPitch = true;
    else if ('mozPreservesPitch' in el) el.mozPreservesPitch = true;
    else if ('webkitPreservesPitch' in el) el.webkitPreservesPitch = true;
  }

  preserveAudioPitch(audioPlayer);

  function computeWaveformPeaks(samples, barCount = WAVEFORM_BARS) {
    if (!samples || samples.length === 0) return [];
    const blockSize = Math.max(1, Math.floor(samples.length / barCount));
    const peaks = new Array(barCount);
    let maxPeak = 0.001;

    for (let i = 0; i < barCount; i++) {
      const start = i * blockSize;
      const end = Math.min(samples.length, start + blockSize);
      const step = Math.max(1, Math.floor((end - start) / 64));
      let peak = 0;
      for (let j = start; j < end; j += step) {
        const abs = Math.abs(samples[j]);
        if (abs > peak) peak = abs;
      }
      peaks[i] = peak;
      if (peak > maxPeak) maxPeak = peak;
    }

    // Normalize nicely for clear visual dynamics
    return peaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
  }

  function drawWaveform() {
    const rect = waveformWrap.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);

    if (waveformCanvas.width !== targetW || waveformCanvas.height !== targetH) {
      waveformCanvas.width = targetW;
      waveformCanvas.height = targetH;
    }

    const ctx = waveformCanvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    const duration = Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0
      ? audioPlayer.duration
      : cachedDecodedAudio?.duration || 0;
    const progress = duration > 0 ? Math.max(0, Math.min(1, audioPlayer.currentTime / duration)) : 0;

    waveformWrap.setAttribute('aria-valuenow', String(Math.round(progress * 100)));

    const bars = waveformPeaks.length > 0
      ? waveformPeaks
      : Array.from({ length: WAVEFORM_BARS }, (_, i) => 0.18 + 0.12 * Math.sin(i * 0.45));

    const totalBars = bars.length;
    const slotW = w / totalBars;
    const barW = Math.max(2, slotW * 0.62);
    const centerY = h / 2;
    const maxBarH = h - 14;

    for (let i = 0; i < totalBars; i++) {
      const barCenterRatio = (i + 0.5) / totalBars;
      const barH = Math.max(4, bars[i] * maxBarH);
      const x = i * slotW + (slotW - barW) / 2;
      const y = centerY - barH / 2;

      ctx.fillStyle = barCenterRatio <= progress ? '#f59e0b' : '#3a485c';
      if (typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, Math.min(3, barW / 2));
        ctx.fill();
      } else {
        ctx.fillRect(x, y, barW, barH);
      }
    }

    // Playhead needle
    if (duration > 0) {
      const playX = Math.max(1, Math.min(w - 1, progress * w));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(playX - 1, 4, 2, h - 8);
    }
  }

  function updatePlayerTimeReadout() {
    const current = audioPlayer.currentTime || 0;
    const duration = Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0
      ? audioPlayer.duration
      : cachedDecodedAudio?.duration || 0;
    const remaining = Math.max(0, duration - current);

    playerTimeDisplay.textContent = `${formatTime(current)} / ${formatTime(duration)}`;
    playerRemainDisplay.textContent = `-${formatTime(remaining)}`;
  }

  function updatePlayPauseIcons() {
    const isPlaying = !audioPlayer.paused && !audioPlayer.ended;
    playIcon.classList.toggle('hidden', isPlaying);
    pauseIcon.classList.toggle('hidden', !isPlaying);
    playPauseBtn.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
  }

  function updateVolumeIcons() {
    const muted = audioPlayer.muted || audioPlayer.volume === 0;
    volIcon.classList.toggle('hidden', muted);
    muteIcon.classList.toggle('hidden', !muted);
  }

  function renderTechSpecChips(chips) {
    playerTechSpecs.innerHTML = '';
    for (const text of chips) {
      const span = document.createElement('span');
      span.className = 'spec-chip';
      span.textContent = text;
      playerTechSpecs.appendChild(span);
    }
  }

  function seekToClientX(clientX) {
    const duration = Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0
      ? audioPlayer.duration
      : cachedDecodedAudio?.duration || 0;
    if (duration <= 0) return;

    const rect = waveformWrap.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    audioPlayer.currentTime = ratio * duration;
    updatePlayerTimeReadout();
    drawWaveform();
    highlightActiveChordAtTime(audioPlayer.currentTime, true);
  }

  waveformWrap.addEventListener('pointerdown', (e) => {
    isScrubbingWaveform = true;
    waveformWrap.setPointerCapture(e.pointerId);
    seekToClientX(e.clientX);
  });

  waveformWrap.addEventListener('pointermove', (e) => {
    const rect = waveformWrap.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const duration = Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0
      ? audioPlayer.duration
      : cachedDecodedAudio?.duration || 0;

    if (duration > 0) {
      waveformHoverTime.textContent = formatTime(ratio * duration);
      waveformHoverTime.style.left = `${Math.max(24, Math.min(rect.width - 24, e.clientX - rect.left))}px`;
      waveformHoverTime.classList.remove('hidden');
    }

    if (isScrubbingWaveform) {
      seekToClientX(e.clientX);
    }
  });

  waveformWrap.addEventListener('pointerup', (e) => {
    if (isScrubbingWaveform) {
      isScrubbingWaveform = false;
      waveformWrap.releasePointerCapture(e.pointerId);
    }
  });

  waveformWrap.addEventListener('pointerleave', () => {
    waveformHoverTime.classList.add('hidden');
  });

  waveformWrap.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      audioPlayer.currentTime = Math.max(0, audioPlayer.currentTime - 5);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      audioPlayer.currentTime = Math.min(audioPlayer.duration || 0, audioPlayer.currentTime + 5);
    }
  });

  playPauseBtn.addEventListener('click', () => {
    if (!audioPlayer.src) return;
    if (audioPlayer.paused || audioPlayer.ended) {
      audioPlayer.play().catch(() => {});
    } else {
      audioPlayer.pause();
    }
  });

  skipBackBtn.addEventListener('click', () => {
    audioPlayer.currentTime = Math.max(0, (audioPlayer.currentTime || 0) - 5);
    updatePlayerTimeReadout();
    drawWaveform();
    highlightActiveChordAtTime(audioPlayer.currentTime, true);
  });

  skipFwdBtn.addEventListener('click', () => {
    const dur = audioPlayer.duration || cachedDecodedAudio?.duration || 0;
    audioPlayer.currentTime = Math.min(dur, (audioPlayer.currentTime || 0) + 5);
    updatePlayerTimeReadout();
    drawWaveform();
    highlightActiveChordAtTime(audioPlayer.currentTime, true);
  });

  speedButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const speed = Number(btn.dataset.speed) || 1;
      audioPlayer.playbackRate = speed;
      preserveAudioPitch(audioPlayer);
      speedButtons.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  volumeSlider.addEventListener('input', () => {
    const val = Number(volumeSlider.value);
    audioPlayer.volume = val;
    audioPlayer.muted = val === 0;
    if (val > 0) lastVolumeBeforeMute = val;
    updateVolumeIcons();
  });

  muteBtn.addEventListener('click', () => {
    if (audioPlayer.muted || audioPlayer.volume === 0) {
      audioPlayer.muted = false;
      audioPlayer.volume = lastVolumeBeforeMute || 1;
      volumeSlider.value = String(audioPlayer.volume);
    } else {
      lastVolumeBeforeMute = audioPlayer.volume || 1;
      audioPlayer.muted = true;
      volumeSlider.value = '0';
    }
    updateVolumeIcons();
  });

  // Spacebar play/pause when player is visible and user isn't typing in an input
  document.addEventListener('keydown', (e) => {
    if (
      e.code === 'Space' &&
      !audioPlayerWrapper.classList.contains('hidden') &&
      !['INPUT', 'TEXTAREA', 'BUTTON'].includes(document.activeElement?.tagName)
    ) {
      e.preventDefault();
      playPauseBtn.click();
    }
  });

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => drawWaveform()).observe(waveformWrap);
  } else {
    window.addEventListener('resize', drawWaveform);
  }

  // --- Essentia.js WASM Initialization ---

  async function initEssentia() {
    if (essentiaInstance) return essentiaInstance;
    if (engineInitPromise) return engineInitPromise;

    setEngineBadge('engine-loading', 'Loading Essentia.js WASM…', false);

    engineInitPromise = (async () => {
      try {
        if (typeof EssentiaWASM === 'undefined' || typeof Essentia === 'undefined') {
          throw new Error(
            'Essentia.js scripts could not be loaded. Check your internet connection or reload the page.'
          );
        }

        const wasmModule =
          typeof EssentiaWASM === 'function' ? await EssentiaWASM() : await EssentiaWASM;
        essentiaInstance = new Essentia(wasmModule);
        setEngineBadge('engine-ready', 'Essentia WASM Ready', false);
        return essentiaInstance;
      } catch (err) {
        engineInitPromise = null;
        setEngineBadge('engine-error', 'WASM Engine Error', true);
        throw err;
      }
    })();

    return engineInitPromise;
  }

  retryEngineBtn.addEventListener('click', () => {
    initEssentia().catch((err) => showAnalysisError(err.message));
  });

  // --- Audio Decoding, Downmixing & 44.1 kHz Resampling ---

  async function decodeAndPrepareMono44100(file) {
    const arrayBuffer = await file.arrayBuffer();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('Web Audio API is not supported in this browser.');
    }

    const audioCtx = new AudioCtx();
    let decoded;
    try {
      decoded = await audioCtx.decodeAudioData(arrayBuffer);
    } catch {
      throw new Error(
        'Could not decode this audio file. Make sure it is a valid, uncorrupted MP3 or WAV file.'
      );
    } finally {
      await audioCtx.close().catch(() => {});
    }

    if (!decoded || decoded.duration < 1) {
      throw new Error('Audio is too short to analyze (minimum ~1 second required).');
    }

    const channels = decoded.numberOfChannels;
    const origSampleRate = decoded.sampleRate;
    const mono = new Float32Array(decoded.length);
    for (let ch = 0; ch < channels; ch++) {
      const channelData = decoded.getChannelData(ch);
      for (let i = 0; i < decoded.length; i++) {
        mono[i] += channelData[i] / channels;
      }
    }

    if (origSampleRate === TARGET_SAMPLE_RATE) {
      return {
        file,
        samples: mono,
        duration: decoded.duration,
        sampleRate: TARGET_SAMPLE_RATE,
        origSampleRate,
        channels
      };
    }

    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const targetLength = Math.max(1, Math.round(decoded.duration * TARGET_SAMPLE_RATE));
    const offlineCtx = new OfflineCtx(1, targetLength, TARGET_SAMPLE_RATE);
    const monoBuffer = offlineCtx.createBuffer(1, mono.length, origSampleRate);
    monoBuffer.getChannelData(0).set(mono);

    const src = offlineCtx.createBufferSource();
    src.buffer = monoBuffer;
    src.connect(offlineCtx.destination);
    src.start(0);

    const resampledBuffer = await offlineCtx.startRendering();
    return {
      file,
      samples: resampledBuffer.getChannelData(0),
      duration: decoded.duration,
      sampleRate: TARGET_SAMPLE_RATE,
      origSampleRate,
      channels
    };
  }

  async function preparePlayerPreview(file, token) {
    try {
      const decoded = await decodeAndPrepareMono44100(file);
      if (token !== selectionToken) return;

      cachedDecodedAudio = decoded;
      waveformPeaks = computeWaveformPeaks(decoded.samples, WAVEFORM_BARS);

      const ext = file.name.split('.').pop().toUpperCase();
      const chLabel = decoded.channels === 1 ? 'Mono' : decoded.channels === 2 ? 'Stereo' : `${decoded.channels}ch`;
      const srLabel = `${(decoded.origSampleRate / 1000).toFixed(1)} kHz`;
      renderTechSpecChips([ext, formatBytes(file.size), chLabel, srLabel, formatTime(decoded.duration)]);

      updatePlayerTimeReadout();
      drawWaveform();
    } catch {
      if (token !== selectionToken) return;
      renderTechSpecChips([file.name.split('.').pop().toUpperCase(), formatBytes(file.size)]);
      drawWaveform();
    }
  }

  // --- File Selection & Validation ---

  function isSupportedAudioFile(file) {
    if (!file) return false;
    const name = file.name.toLowerCase();
    const validExt = name.endsWith('.mp3') || name.endsWith('.wav');
    const validMime =
      file.type === 'audio/mpeg' ||
      file.type === 'audio/mp3' ||
      file.type === 'audio/wav' ||
      file.type === 'audio/x-wav' ||
      file.type === 'audio/wave' ||
      file.type === '';
    return validExt && validMime;
  }

  function stopSyncLoop() {
    if (syncRafId !== null) {
      cancelAnimationFrame(syncRafId);
      syncRafId = null;
    }
  }

  function clearSelectedFile() {
    if (isAnalyzing) return;
    selectionToken++;
    stopSyncLoop();
    selectedFile = null;
    cachedDecodedAudio = null;
    waveformPeaks = [];
    lastActiveIndex = -1;
    audioFileInput.value = '';
    selectedFileBar.classList.add('hidden');
    audioPlayerWrapper.classList.add('hidden');
    playerChordLive.classList.add('hidden');
    resultsSection.classList.add('hidden');
    activeChordReadout.classList.add('hidden');
    chordDiagramsGrid.innerHTML = '';
    chordTimeline.innerHTML = '';
    currentSegments = [];
    hideAnalysisError();

    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
      currentObjectUrl = null;
    }
    audioPlayer.pause();
    audioPlayer.playbackRate = 1;
    speedButtons.forEach((b) => b.classList.toggle('active', b.dataset.speed === '1'));
    audioPlayer.removeAttribute('src');
    audioPlayer.load();
    updatePlayPauseIcons();
    updatePlayerTimeReadout();
    drawWaveform();
  }

  function handleFileSelection(file) {
    if (isAnalyzing) return;
    stopSyncLoop();
    hideAnalysisError();

    if (!isSupportedAudioFile(file)) {
      showAnalysisError('Please choose a valid .mp3 or .wav audio file.');
      return;
    }

    if (file.size === 0) {
      showAnalysisError('The selected file is empty.');
      return;
    }

    const token = ++selectionToken;
    selectedFile = file;
    cachedDecodedAudio = null;
    waveformPeaks = [];
    lastActiveIndex = -1;

    fileNameLabel.textContent = file.name;
    fileInfoLabel.textContent = `${formatBytes(file.size)} • Ready to analyze locally`;
    selectedFileBar.classList.remove('hidden');
    analyzeBtn.disabled = false;

    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
    }
    currentObjectUrl = URL.createObjectURL(file);
    audioPlayer.src = currentObjectUrl;
    audioPlayer.playbackRate = 1;
    preserveAudioPitch(audioPlayer);
    speedButtons.forEach((b) => b.classList.toggle('active', b.dataset.speed === '1'));

    playerTrackTitle.textContent = file.name;
    renderTechSpecChips([file.name.split('.').pop().toUpperCase(), formatBytes(file.size), 'Loading waveform…']);
    playerChordLive.classList.add('hidden');
    audioPlayerWrapper.classList.remove('hidden');

    resultsSection.classList.add('hidden');
    activeChordReadout.classList.add('hidden');
    currentSegments = [];

    updatePlayPauseIcons();
    updatePlayerTimeReadout();
    drawWaveform();
    preparePlayerPreview(file, token);
  }

  dropZone.addEventListener('click', () => {
    if (!isAnalyzing) audioFileInput.click();
  });

  dropZone.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !isAnalyzing) {
      e.preventDefault();
      audioFileInput.click();
    }
  });

  audioFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelection(file);
  });

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (!isAnalyzing) dropZone.classList.add('drag-over');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drag-over');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    if (isAnalyzing) return;
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileSelection(file);
  });

  clearFileBtn.addEventListener('click', clearSelectedFile);

  function computeRms(samples) {
    if (!samples || samples.length === 0) return 0;
    const stride = Math.max(1, Math.floor(samples.length / 200000));
    let sumSq = 0;
    let count = 0;
    for (let i = 0; i < samples.length; i += stride) {
      const v = samples[i];
      sumSq += v * v;
      count++;
    }
    return Math.sqrt(sumSq / Math.max(1, count));
  }

  function getCenteredExcerpt(samples, maxSeconds, sampleRate) {
    const maxSamples = maxSeconds * sampleRate;
    if (samples.length <= maxSamples) return samples;
    const start = Math.floor((samples.length - maxSamples) / 2);
    return samples.subarray(start, start + maxSamples);
  }

  // --- Clean Beat Tick Grid Preparation ---

  function prepareBeatTicks(rawTicks, sliceDuration) {
    const sorted = rawTicks
      .filter((t) => Number.isFinite(t) && t >= 0.02 && t <= sliceDuration - 0.05)
      .sort((a, b) => a - b);

    const clean = [];
    for (const t of sorted) {
      if (clean.length === 0 || t - clean[clean.length - 1] >= 0.22) {
        clean.push(t);
      }
    }

    if (clean.length < 4) return [];

    const diffs = [];
    for (let i = 1; i < clean.length; i++) {
      const d = clean[i] - clean[i - 1];
      if (d >= 0.25 && d <= 1.8) diffs.push(d);
    }
    if (diffs.length === 0) return [];
    diffs.sort((a, b) => a - b);
    const medianBeat = diffs[Math.floor(diffs.length / 2)];

    while (clean[0] - medianBeat >= 0.02) {
      clean.unshift(clean[0] - medianBeat);
    }
    if (clean[0] > 0.15) {
      clean.unshift(0);
    }

    while (clean[clean.length - 1] + medianBeat <= sliceDuration - 0.05) {
      clean.push(clean[clean.length - 1] + medianBeat);
    }
    if (sliceDuration - clean[clean.length - 1] > 0.15) {
      clean.push(sliceDuration);
    }

    return clean;
  }

  // --- Anti-Jerk Beat & Frame Stabilization ---

  function stabilizeAndMergeSegments(rawUnits, totalDuration) {
    if (rawUnits.length === 0) return [];

    const ordered = rawUnits
      .slice()
      .sort((a, b) => a.startTime - b.startTime)
      .map((u) => ({ ...u }));

    ordered[0].startTime = 0;
    for (let i = 1; i < ordered.length; i++) {
      ordered[i].startTime = ordered[i - 1].endTime;
    }
    ordered[ordered.length - 1].endTime = totalDuration;

    const stabilized = ordered.map((u) => ({ ...u }));
    for (let i = 1; i < stabilized.length - 1; i++) {
      const prev = stabilized[i - 1];
      const curr = stabilized[i];
      const next = stabilized[i + 1];

      if (prev.chord === next.chord && curr.chord !== prev.chord) {
        const dur = curr.endTime - curr.startTime;
        const neighborAvgStrength = (prev.strength + next.strength) / 2;
        const isRelative = RELATIVE_PAIRS.has(`${prev.chord}|${curr.chord}`);

        if (
          dur < 0.85 &&
          (curr.strength <= neighborAvgStrength * 1.1 || isRelative || curr.chord === 'N.C.')
        ) {
          curr.chord = prev.chord;
          curr.strength = neighborAvgStrength;
        }
      }
    }

    const merged = [];
    for (const unit of stabilized) {
      const last = merged[merged.length - 1];
      if (last && last.chord === unit.chord) {
        last.endTime = unit.endTime;
      } else {
        merged.push({
          chord: unit.chord,
          startTime: unit.startTime,
          endTime: unit.endTime,
          strength: unit.strength
        });
      }
    }

    const finalSegments = [];
    for (let i = 0; i < merged.length; i++) {
      const seg = merged[i];
      const dur = seg.endTime - seg.startTime;
      if (dur < 0.3 && finalSegments.length > 0) {
        finalSegments[finalSegments.length - 1].endTime = seg.endTime;
      } else {
        finalSegments.push(seg);
      }
    }

    if (finalSegments.length > 0) {
      finalSegments[0].startTime = 0;
      finalSegments[finalSegments.length - 1].endTime = totalDuration;
    }

    return finalSegments;
  }

  function smoothFrameFallback(frameUnits, startSec, endSec) {
    if (frameUnits.length === 0) return [];
    const radius = 3;
    const units = [];
    for (let i = 0; i < frameUnits.length; i++) {
      const weights = new Map();
      const s = Math.max(0, i - radius);
      const e = Math.min(frameUnits.length - 1, i + radius);
      for (let j = s; j <= e; j++) {
        const f = frameUnits[j];
        const w = f.chord === 'N.C.' ? 0.3 : Math.max(0.15, f.strength);
        weights.set(f.chord, (weights.get(f.chord) || 0) + w);
      }
      let bestChord = frameUnits[i].chord;
      let bestW = -1;
      for (const [ch, w] of weights.entries()) {
        if (w > bestW) {
          bestW = w;
          bestChord = ch;
        }
      }
      const uStart = i === 0 ? startSec : frameUnits[i].time;
      const uEnd = i + 1 < frameUnits.length ? frameUnits[i + 1].time : endSec;
      units.push({
        chord: bestChord,
        startTime: uStart,
        endTime: uEnd,
        strength: frameUnits[i].strength
      });
    }
    return units;
  }

  // --- Essentia.js Beat-Locked Analysis Pipeline ---

  async function runEssentiaAnalysis(file) {
    isAnalyzing = true;
    stopSyncLoop();
    lastActiveIndex = -1;
    hideAnalysisError();
    resultsSection.classList.add('hidden');
    activeChordReadout.classList.add('hidden');

    try {
      setLoadingState(true, 'Loading Essentia.js WASM engine…', 8);
      await yieldToUi();
      const essentia = await initEssentia();

      let prepared = cachedDecodedAudio?.file === file ? cachedDecodedAudio : null;
      if (!prepared) {
        setLoadingState(true, 'Decoding audio in browser…', 16);
        await yieldToUi();
        prepared = await decodeAndPrepareMono44100(file);
        cachedDecodedAudio = prepared;
        waveformPeaks = computeWaveformPeaks(prepared.samples, WAVEFORM_BARS);
        drawWaveform();
      }

      const { samples, duration, sampleRate } = prepared;

      if (computeRms(samples) < 1e-5) {
        throw new Error('The audio file appears to be silent.');
      }

      setLoadingState(true, 'Calibrating tuning, BPM & song key…', 28);
      await yieldToUi();

      const excerptSamples = getCenteredExcerpt(samples, 150, sampleRate);
      let excerptVec = null;
      let rhythmOut = null;
      let keyOut = null;
      let tuningOut = null;
      let bpmResult = null;
      let keyResult = null;
      let detectedTuningHz = 440;

      try {
        excerptVec = essentia.arrayToVector(excerptSamples);

        if (typeof essentia.TuningFrequencyExtractor === 'function') {
          try {
            tuningOut = essentia.TuningFrequencyExtractor(excerptVec, FRAME_SIZE, HOP_SIZE);
            const tf = tuningOut?.tuningFrequency;
            if (Number.isFinite(tf) && tf >= 415 && tf <= 465) {
              detectedTuningHz = tf;
            }
          } catch {
            detectedTuningHz = 440;
          }
        }

        rhythmOut = essentia.RhythmExtractor2013(excerptVec);
        bpmResult = {
          bpm: Number.isFinite(rhythmOut.bpm) && rhythmOut.bpm > 0 ? rhythmOut.bpm : null,
          confidence: Number.isFinite(rhythmOut.confidence) ? rhythmOut.confidence : null
        };

        keyOut = essentia.KeyExtractor(excerptVec);
        keyResult = {
          key: keyOut.key || null,
          scale: keyOut.scale || null,
          strength: Number.isFinite(keyOut.strength) ? keyOut.strength : null
        };
      } finally {
        if (excerptVec) excerptVec.delete();
        deleteEssentiaResult(tuningOut);
        deleteEssentiaResult(rhythmOut);
        deleteEssentiaResult(keyOut);
      }

      const stepSamples = CHUNK_SECONDS * sampleRate;
      const padSamples = CHUNK_OVERLAP_SECONDS * sampleRate;
      const totalChunks = Math.max(1, Math.ceil(samples.length / stepSamples));
      const allRawUnits = [];
      let usedBeatSyncCount = 0;

      for (let chunkIdx = 0; chunkIdx < totalChunks; chunkIdx++) {
        const coreStart = chunkIdx * stepSamples;
        const coreEnd = Math.min(samples.length, coreStart + stepSamples);
        if (coreEnd - coreStart < FRAME_SIZE) break;

        const readStart = Math.max(0, coreStart - padSamples);
        const readEnd = Math.min(samples.length, coreEnd + padSamples);
        const slice = samples.subarray(readStart, readEnd);
        const sliceDuration = slice.length / sampleRate;

        const readStartSec = readStart / sampleRate;
        const coreStartSec = coreStart / sampleRate;
        const coreEndSec = coreEnd / sampleRate;

        const pct = 38 + Math.round(((chunkIdx + 1) / totalChunks) * 57);
        setLoadingState(
          true,
          `Detecting beat-synced chords (${chunkIdx + 1}/${totalChunks})…`,
          pct,
          `Analyzing ${formatTime(coreStartSec)} – ${formatTime(coreEndSec)} • Tuning ${detectedTuningHz.toFixed(1)} Hz`
        );
        await yieldToUi();

        let chunkVec = null;
        let tonalOut = null;
        let chunkRhythmOut = null;
        let ticksVec = null;
        let beatChordsOut = null;
        let tightChordsOut = null;

        try {
          chunkVec = essentia.arrayToVector(slice);
          tonalOut = essentia.TonalExtractor(chunkVec, FRAME_SIZE, HOP_SIZE, detectedTuningHz);

          if (!keyResult?.key && tonalOut.key_key) {
            keyResult = {
              key: tonalOut.key_key,
              scale: tonalOut.key_scale || '',
              strength: Number.isFinite(tonalOut.key_strength) ? tonalOut.key_strength : null
            };
          }

          chunkRhythmOut = essentia.RhythmExtractor2013(chunkVec);
          const rawTicks = vectorToJsArray(chunkRhythmOut.ticks);
          const cleanTicks = prepareBeatTicks(rawTicks, sliceDuration);

          let chunkSucceededBeatSync = false;

          if (
            cleanTicks.length >= 4 &&
            tonalOut.hpcp &&
            typeof essentia.ChordsDetectionBeats === 'function'
          ) {
            try {
              ticksVec = essentia.arrayToVector(new Float32Array(cleanTicks));
              beatChordsOut = essentia.ChordsDetectionBeats(
                tonalOut.hpcp,
                ticksVec,
                'interbeat_median',
                HOP_SIZE,
                sampleRate
              );

              const beatChords = vectorToJsArray(beatChordsOut.chords);
              const beatStrengths = vectorToJsArray(beatChordsOut.strength);
              const pairCount = Math.min(beatChords.length, cleanTicks.length - 1);

              if (pairCount > 0) {
                for (let b = 0; b < pairCount; b++) {
                  const absStart = readStartSec + cleanTicks[b];
                  const absEnd = readStartSec + cleanTicks[b + 1];
                  const mid = (absStart + absEnd) / 2;

                  if (mid < coreStartSec || mid >= coreEndSec) continue;

                  const rawChord = typeof beatChords[b] === 'string' ? beatChords[b].trim() : '';
                  const strength = Number.isFinite(beatStrengths[b]) ? beatStrengths[b] : 0;
                  const label = !rawChord || rawChord === 'N' || strength <= 0 ? 'N.C.' : rawChord;

                  allRawUnits.push({
                    chord: label,
                    startTime: Math.max(coreStartSec, absStart),
                    endTime: Math.min(coreEndSec, absEnd),
                    strength
                  });
                }
                chunkSucceededBeatSync = true;
                usedBeatSyncCount++;
              }
            } catch {
              chunkSucceededBeatSync = false;
            }
          }

          if (!chunkSucceededBeatSync) {
            let chordsArr = [];
            let strengthsArr = [];

            if (tonalOut.hpcp && typeof essentia.ChordsDetection === 'function') {
              tightChordsOut = essentia.ChordsDetection(tonalOut.hpcp, HOP_SIZE, sampleRate, 0.8);
              chordsArr = vectorToJsArray(tightChordsOut.chords);
              strengthsArr = vectorToJsArray(tightChordsOut.strength);
            } else {
              chordsArr = vectorToJsArray(tonalOut.chords_progression);
              strengthsArr = vectorToJsArray(tonalOut.chords_strength);
            }

            const frameUnits = [];
            for (let i = 0; i < chordsArr.length; i++) {
              const t = readStartSec + (i * HOP_SIZE + FRAME_SIZE / 2) / sampleRate;
              if (t < coreStartSec || t >= coreEndSec) continue;
              const rawChord = typeof chordsArr[i] === 'string' ? chordsArr[i].trim() : '';
              const strength = Number.isFinite(strengthsArr[i]) ? strengthsArr[i] : 0;
              const label = !rawChord || rawChord === 'N' || strength <= 0 ? 'N.C.' : rawChord;
              frameUnits.push({ time: t, chord: label, strength });
            }

            allRawUnits.push(...smoothFrameFallback(frameUnits, coreStartSec, coreEndSec));
          }
        } finally {
          if (chunkVec) chunkVec.delete();
          if (ticksVec) ticksVec.delete();
          deleteEssentiaResult(chunkRhythmOut);
          deleteEssentiaResult(beatChordsOut);
          deleteEssentiaResult(tightChordsOut);
          deleteEssentiaResult(tonalOut);
        }
      }

      const segments = stabilizeAndMergeSegments(allRawUnits, duration);
      renderAnalysisResults({
        duration,
        bpmResult,
        keyResult,
        detectedTuningHz,
        beatLocked: usedBeatSyncCount > 0,
        segments
      });
    } catch (err) {
      console.error(err);
      showAnalysisError(err?.message || 'An unexpected error occurred while analyzing the audio.');
    } finally {
      isAnalyzing = false;
      setLoadingState(false);
    }
  }

  analyzeBtn.addEventListener('click', () => {
    if (selectedFile && !isAnalyzing) {
      runEssentiaAnalysis(selectedFile);
    }
  });

  // --- SVG Guitar Chord Diagram Renderer ---

  function createChordSvg(voicing) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 110 120');
    svg.setAttribute('class', 'diagram-svg');
    svg.setAttribute('aria-hidden', 'true');

    const left = 22;
    const top = 22;
    const width = 70;
    const height = 80;
    const stringGap = width / 5;
    const fretGap = height / 4;

    if (voicing.baseFret === 1) {
      const nut = document.createElementNS(svgNS, 'rect');
      nut.setAttribute('x', left);
      nut.setAttribute('y', top - 3);
      nut.setAttribute('width', width);
      nut.setAttribute('height', 4);
      nut.setAttribute('fill', '#eef2f7');
      svg.appendChild(nut);
    } else {
      const fretLabel = document.createElementNS(svgNS, 'text');
      fretLabel.setAttribute('x', left - 8);
      fretLabel.setAttribute('y', top + fretGap * 0.65);
      fretLabel.setAttribute('text-anchor', 'end');
      fretLabel.setAttribute('fill', '#f59e0b');
      fretLabel.setAttribute('font-size', '11');
      fretLabel.setAttribute('font-weight', '700');
      fretLabel.textContent = `${voicing.baseFret}fr`;
      svg.appendChild(fretLabel);
    }

    for (let f = 0; f <= 4; f++) {
      const line = document.createElementNS(svgNS, 'line');
      const y = top + f * fretGap;
      line.setAttribute('x1', left);
      line.setAttribute('y1', y);
      line.setAttribute('x2', left + width);
      line.setAttribute('y2', y);
      line.setAttribute('stroke', '#475569');
      line.setAttribute('stroke-width', '1.4');
      svg.appendChild(line);
    }

    for (let s = 0; s < 6; s++) {
      const line = document.createElementNS(svgNS, 'line');
      const x = left + s * stringGap;
      line.setAttribute('x1', x);
      line.setAttribute('y1', top);
      line.setAttribute('x2', x);
      line.setAttribute('y2', top + height);
      line.setAttribute('stroke', '#94a3b8');
      line.setAttribute('stroke-width', s < 3 ? '1.8' : '1.2');
      svg.appendChild(line);
    }

    if (voicing.barre) {
      const firstIdx = voicing.frets.findIndex((f) => f >= voicing.barre);
      const lastIdx = voicing.frets.length - 1;
      if (firstIdx !== -1 && lastIdx > firstIdx) {
        const relFret = voicing.barre - voicing.baseFret + 1;
        const y = top + (relFret - 0.5) * fretGap;
        const x1 = left + firstIdx * stringGap;
        const x2 = left + lastIdx * stringGap;
        const bar = document.createElementNS(svgNS, 'rect');
        bar.setAttribute('x', x1 - 5);
        bar.setAttribute('y', y - 5);
        bar.setAttribute('width', x2 - x1 + 10);
        bar.setAttribute('height', 10);
        bar.setAttribute('rx', 5);
        bar.setAttribute('fill', '#f59e0b');
        svg.appendChild(bar);
      }
    }

    voicing.frets.forEach((fret, idx) => {
      const x = left + idx * stringGap;
      if (fret === -1) {
        const txt = document.createElementNS(svgNS, 'text');
        txt.setAttribute('x', x);
        txt.setAttribute('y', top - 8);
        txt.setAttribute('text-anchor', 'middle');
        txt.setAttribute('fill', '#9aa8bc');
        txt.setAttribute('font-size', '11');
        txt.textContent = '×';
        svg.appendChild(txt);
      } else if (fret === 0) {
        const circ = document.createElementNS(svgNS, 'circle');
        circ.setAttribute('cx', x);
        circ.setAttribute('cy', top - 11);
        circ.setAttribute('r', 3.5);
        circ.setAttribute('fill', 'none');
        circ.setAttribute('stroke', '#eef2f7');
        circ.setAttribute('stroke-width', '1.4');
        svg.appendChild(circ);
      } else {
        const relFret = fret - voicing.baseFret + 1;
        if (relFret >= 1 && relFret <= 4) {
          const y = top + (relFret - 0.5) * fretGap;
          const dot = document.createElementNS(svgNS, 'circle');
          dot.setAttribute('cx', x);
          dot.setAttribute('cy', y);
          dot.setAttribute('r', 5);
          dot.setAttribute('fill', '#f59e0b');
          svg.appendChild(dot);
        }
      }
    });

    return svg;
  }

  // --- Render Analysis Results ---

  function renderAnalysisResults({
    duration,
    bpmResult,
    keyResult,
    detectedTuningHz,
    beatLocked,
    segments
  }) {
    currentSegments = segments;
    lastActiveIndex = -1;
    const modeLabel = beatLocked ? 'Beat-Synced' : 'Frame-Synced';
    analysisDurationBadge.textContent = `${formatTime(duration)} • ${modeLabel} • A=${detectedTuningHz.toFixed(1)}Hz`;

    if (bpmResult?.bpm) {
      bpmValue.textContent = `${Math.round(bpmResult.bpm)} BPM`;
      bpmMeta.textContent =
        bpmResult.confidence !== null
          ? `Exact: ${bpmResult.bpm.toFixed(1)} • Confidence: ${bpmResult.confidence.toFixed(2)}`
          : `Exact: ${bpmResult.bpm.toFixed(1)}`;
    } else {
      bpmValue.textContent = 'Not detected';
      bpmMeta.textContent = 'No steady rhythmic pulse found';
    }

    if (keyResult?.key) {
      keyValue.textContent = `${keyResult.key} ${keyResult.scale}`.trim();
      keyMeta.textContent =
        keyResult.strength !== null
          ? `Key strength: ${(keyResult.strength * 100).toFixed(0)}%`
          : 'Estimated tonal center';
    } else {
      keyValue.textContent = 'Not detected';
      keyMeta.textContent = 'Insufficient tonal content';
    }

    const harmonicSegments = segments.filter((s) => s.chord !== 'N.C.');
    segmentCountValue.textContent = String(harmonicSegments.length);

    chordDiagramsGrid.innerHTML = '';
    const uniqueChords = [...new Set(harmonicSegments.map((s) => s.chord))];

    if (uniqueChords.length === 0) {
      chordDiagramsGrid.innerHTML =
        '<p class="muted">No guitar chord diagrams to show for this audio.</p>';
    } else {
      for (const chordName of uniqueChords) {
        const card = document.createElement('div');
        card.className = 'diagram-card';
        card.dataset.chord = chordName;

        const title = document.createElement('div');
        title.className = 'diagram-title';
        title.textContent = chordName;
        card.appendChild(title);

        const voicing = GUITAR_VOICINGS[chordName];
        if (voicing) {
          card.appendChild(createChordSvg(voicing));
        } else {
          const fallback = document.createElement('p');
          fallback.className = 'muted';
          fallback.textContent = 'Voicing unavailable';
          card.appendChild(fallback);
        }

        chordDiagramsGrid.appendChild(card);
      }
    }

    chordTimeline.innerHTML = '';
    const hasHarmonic = harmonicSegments.length > 0;
    chordSegmentsEmpty.classList.toggle('hidden', hasHarmonic);

    if (hasHarmonic) {
      segments.forEach((seg, index) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chord-segment';
        btn.setAttribute('role', 'listitem');
        btn.dataset.index = String(index);

        const chordEl = document.createElement('span');
        chordEl.className = seg.chord === 'N.C.' ? 'segment-chord no-chord' : 'segment-chord';
        chordEl.textContent = seg.chord;

        const timeEl = document.createElement('span');
        timeEl.className = 'segment-time';
        timeEl.textContent = `${formatTime(seg.startTime)} – ${formatTime(seg.endTime)}`;

        btn.appendChild(chordEl);
        btn.appendChild(timeEl);

        btn.addEventListener('click', () => {
          audioPlayer.currentTime = seg.startTime;
          audioPlayer.play().catch(() => {});
          updatePlayerTimeReadout();
          drawWaveform();
          highlightActiveChordAtTime(seg.startTime, true);
        });

        chordTimeline.appendChild(btn);
      });

      highlightActiveChordAtTime(audioPlayer.currentTime, true);
    }

    resultsSection.classList.remove('hidden');
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // --- 60fps High-Precision Chord & Waveform Sync ---

  function findSegmentIndexAtTime(queryTime) {
    let low = 0;
    let high = currentSegments.length - 1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      const seg = currentSegments[mid];
      if (queryTime < seg.startTime) {
        high = mid - 1;
      } else if (queryTime >= seg.endTime) {
        low = mid + 1;
      } else {
        return mid;
      }
    }
    return -1;
  }

  function scrollActiveButtonIntoView(activeButton) {
    if (!activeButton || chordTimeline.scrollHeight <= chordTimeline.clientHeight) return;

    const containerRect = chordTimeline.getBoundingClientRect();
    const btnRect = activeButton.getBoundingClientRect();
    const pad = 24;

    if (btnRect.top < containerRect.top + pad || btnRect.bottom > containerRect.bottom - pad) {
      const relativeTop = btnRect.top - containerRect.top + chordTimeline.scrollTop;
      const centeredTop = relativeTop - chordTimeline.clientHeight / 2 + btnRect.height / 2;
      chordTimeline.scrollTo({
        top: Math.max(0, centeredTop),
        behavior: 'smooth'
      });
    }
  }

  function highlightActiveChordAtTime(rawTime, forceUpdate = false) {
    if (currentSegments.length === 0) return;

    const adjustedTime = Math.max(0, rawTime - syncOffsetSec);
    const activeIdx = findSegmentIndexAtTime(adjustedTime);
    if (activeIdx === lastActiveIndex && !forceUpdate) return;
    lastActiveIndex = activeIdx;

    const segmentButtons = chordTimeline.querySelectorAll('.chord-segment');
    let activeButton = null;

    segmentButtons.forEach((btn) => {
      const isMatch = Number(btn.dataset.index) === activeIdx;
      btn.classList.toggle('active', isMatch);
      if (isMatch) activeButton = btn;
    });

    if (activeButton) {
      scrollActiveButtonIntoView(activeButton);
    }

    const activeSeg = activeIdx >= 0 ? currentSegments[activeIdx] : null;
    const nextSeg =
      activeIdx >= 0 && activeIdx + 1 < currentSegments.length
        ? currentSegments[activeIdx + 1]
        : null;

    if (activeSeg) {
      const displayStr = nextSeg
        ? `${activeSeg.chord}  →  Next: ${nextSeg.chord}`
        : activeSeg.chord;
      activeChordReadout.classList.remove('hidden');
      activeChordName.textContent = displayStr;

      playerChordLive.classList.remove('hidden');
      playerChordLiveText.textContent = displayStr;
    }

    const diagramCards = chordDiagramsGrid.querySelectorAll('.diagram-card');
    diagramCards.forEach((card) => {
      card.classList.toggle('active', Boolean(activeSeg && card.dataset.chord === activeSeg.chord));
    });
  }

  function startSyncLoop() {
    stopSyncLoop();
    const tick = () => {
      updatePlayerTimeReadout();
      drawWaveform();
      highlightActiveChordAtTime(audioPlayer.currentTime);

      if (!audioPlayer.paused && !audioPlayer.ended) {
        syncRafId = requestAnimationFrame(tick);
      } else {
        syncRafId = null;
        updatePlayPauseIcons();
      }
    };
    syncRafId = requestAnimationFrame(tick);
  }

  audioPlayer.addEventListener('loadedmetadata', () => {
    updatePlayerTimeReadout();
    drawWaveform();
  });

  audioPlayer.addEventListener('play', () => {
    updatePlayPauseIcons();
    startSyncLoop();
  });

  audioPlayer.addEventListener('playing', () => {
    updatePlayPauseIcons();
    startSyncLoop();
  });

  audioPlayer.addEventListener('pause', () => {
    stopSyncLoop();
    updatePlayPauseIcons();
  });

  audioPlayer.addEventListener('ended', () => {
    stopSyncLoop();
    updatePlayPauseIcons();
    updatePlayerTimeReadout();
    drawWaveform();
  });

  audioPlayer.addEventListener('seeked', () => {
    updatePlayerTimeReadout();
    drawWaveform();
    highlightActiveChordAtTime(audioPlayer.currentTime, true);
  });

  audioPlayer.addEventListener('timeupdate', () => {
    if (audioPlayer.paused) {
      updatePlayerTimeReadout();
      drawWaveform();
      highlightActiveChordAtTime(audioPlayer.currentTime);
    }
  });

  // --- YouTube URL Parser & Official Embed Only ---

  function extractYouTubeVideoId(rawInput) {
    const trimmed = rawInput.trim();
    if (!trimmed) return null;

    let url;
    try {
      url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    } catch {
      return null;
    }

    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    const validId = /^[A-Za-z0-9_-]{11}$/;
    let candidate = null;

    if (host === 'youtu.be') {
      candidate = url.pathname.split('/').filter(Boolean)[0] || null;
    } else if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      if (url.pathname === '/watch') {
        candidate = url.searchParams.get('v');
      } else {
        const parts = url.pathname.split('/').filter(Boolean);
        if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
          candidate = parts[1];
        }
      }
    }

    return candidate && validId.test(candidate) ? candidate : null;
  }

  function clearYouTubePlayer() {
    youtubeError.classList.add('hidden');
    youtubeErrorText.textContent = '';
    youtubeEmbedContainer.classList.add('hidden');
    youtubeIframe.removeAttribute('src');
    youtubeIdLabel.textContent = '';
    clearYoutubeBtn.classList.add('hidden');
  }

  youtubeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    youtubeError.classList.add('hidden');

    const videoId = extractYouTubeVideoId(youtubeUrlInput.value);
    if (!videoId) {
      youtubeEmbedContainer.classList.add('hidden');
      youtubeIframe.removeAttribute('src');
      youtubeErrorText.textContent =
        'Could not find a valid YouTube video ID. Paste a link like https://www.youtube.com/watch?v=... or https://youtu.be/...';
      youtubeError.classList.remove('hidden');
      return;
    }

    youtubeIframe.src = `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`;
    youtubeIdLabel.textContent = videoId;
    youtubeEmbedContainer.classList.remove('hidden');
    clearYoutubeBtn.classList.remove('hidden');
  });

  clearYoutubeBtn.addEventListener('click', () => {
    youtubeUrlInput.value = '';
    clearYouTubePlayer();
  });

  window.addEventListener('beforeunload', () => {
    stopSyncLoop();
    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
    }
  });

  initEssentia().catch(() => {});
})();
