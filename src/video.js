// Renders the solution to an MP4 (1080x1350, 60 fps, no sound) on the visitor's own device.
const VIDEO = { W: 1080, H: 1350, FPS: 60, HOLD: .4, END: 2.2 };

async function videoConfig(seconds) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  const bitrate = Math.round(Math.min(12e6, 60e6 * 8 / seconds)); // keeps long videos near 60 MB
  for (const codec of ['avc1.64002a', 'avc1.4d002a', 'avc1.42002a']) {
    const c = { codec, width: VIDEO.W, height: VIDEO.H, bitrate, framerate: VIDEO.FPS, avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch { /* try the next one */ }
  }
  return null;
}

// Returns an MP4 Blob, or null if cancelled() became true.
async function makeVideo(sol, palette, seconds, onProgress, cancelled) {
  const { W, H, FPS, HOLD, END } = VIDEO, canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const player = new Player(canvas, palette, () => {}), g = player.g;
  player.load(sol.N, sol.faceColors, sol.moves, sol.centreMoves);
  const line = player.timeline(seconds), length = HOLD + line.D + REVEAL + END, frames = Math.round(length * FPS);
  const config = await videoConfig(length);
  if (!config) throw new Error("This browser can't make videos. Try an up-to-date Safari, Chrome or Edge.");
  const muxer = new Mp4Muxer.Muxer({
    target: new Mp4Muxer.ArrayBufferTarget(), fastStart: 'in-memory',
    video: { codec: 'avc', width: W, height: H, frameRate: FPS },
  });
  let failed = null;
  const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { failed = e; } });
  encoder.configure(config);
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1b1e26'); sky.addColorStop(1, '#0c0d11');
  const font = (px) => `700 ${px}px Inter, -apple-system, system-ui, sans-serif`;
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  let rested = performance.now();
  try {
    for (let i = 0; i < frames; i++) {
      player.showAt(line, Math.max(0, i / FPS - HOLD));
      const q = player.reveal, end = player.at === player.steps.length;
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = sky; g.fillRect(0, 0, W, H);
      player.drawCube(g, W / 2, 680 + 20 * q, (630 + 290 * q) / 2);
      g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center';
      g.fillStyle = '#fff'; g.font = font(58); g.fillText(`${sol.N}x${sol.N} rubik’s cube`, W / 2, 128);
      g.fillStyle = end ? '#ffd500' : '#fff'; g.font = font(54);
      g.fillText(end ? `${player.total.toLocaleString()} moves later` : `Move ${player.moves.toLocaleString()}`, W / 2, 1252);
      const part = player.turn ? player.steps[player.at].length * player.turn : 0;
      g.fillStyle = '#2c303b'; g.fillRect(140, 1290, 800, 8);
      g.fillStyle = '#ffd500'; g.fillRect(140, 1290, 800 * (player.moves + part) / player.total, 8);
      const frame = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      encoder.encode(frame, { keyFrame: i % (2 * FPS) === 0 });
      frame.close();
      // Let the encoder catch up and keep the page responsive.
      while (encoder.encodeQueueSize > 6 && !failed) await pause(2);
      if (performance.now() - rested > 30) { onProgress(i / frames); await pause(0); rested = performance.now(); }
      if (failed) throw failed;
      if (cancelled()) return null;
    }
    await encoder.flush();
    if (failed) throw failed;
  } finally { if (encoder.state !== 'closed') encoder.close(); }
  muxer.finalize();
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}
