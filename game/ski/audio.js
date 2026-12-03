export function createAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  let context = null;
  let masterGain = null;
  let windGain = null;
  let windFilter = null;
  let railOscillator = null;
  let railGain = null;
  let isMuted = false;

  function initialize() {
    if (!AudioContext) return false;
    if (context) {
      if (context.state === "suspended") void context.resume();
      return true;
    }

    context = new AudioContext();
    masterGain = context.createGain();
    masterGain.gain.value = isMuted ? 0 : 0.6;
    masterGain.connect(context.destination);

    const bufferLength = context.sampleRate * 2;
    const noiseBuffer = context.createBuffer(1, bufferLength, context.sampleRate);
    const channel = noiseBuffer.getChannelData(0);
    for (let index = 0; index < bufferLength; index += 1) {
      channel[index] = (Math.random() * 2 - 1) * 0.42;
    }
    const noise = context.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    windFilter = context.createBiquadFilter();
    windFilter.type = "lowpass";
    windFilter.frequency.value = 600;
    windGain = context.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    noise.start();

    railOscillator = context.createOscillator();
    railOscillator.type = "triangle";
    railOscillator.frequency.value = 420;
    railGain = context.createGain();
    railGain.gain.value = 0;
    railOscillator.connect(railGain);
    railGain.connect(masterGain);
    railOscillator.start();

    return true;
  }

  function setMuted(muted) {
    isMuted = Boolean(muted);
    if (context && masterGain) {
      masterGain.gain.setTargetAtTime(isMuted ? 0 : 0.6, context.currentTime, 0.06);
    }
    return isMuted;
  }

  function toggle() {
    return setMuted(!isMuted);
  }

  function update({ speed = 0, carve = 0, grinding = false } = {}) {
    if (!context || !windGain || !windFilter || !railOscillator || !railGain) return;
    const now = context.currentTime;
    const speedMix = Math.min(1, Math.max(0, speed / 38));
    const carveMix = Math.min(1, Math.max(0, carve));
    windGain.gain.setTargetAtTime(0.012 + speedMix * 0.11 + carveMix * 0.035, now, 0.12);
    windFilter.frequency.setTargetAtTime(420 + speedMix * 1250, now, 0.18);
    railGain.gain.setTargetAtTime(grinding ? 0.035 : 0, now, 0.045);
    railOscillator.frequency.setTargetAtTime(350 + speedMix * 270, now, 0.08);
  }

  return {
    initialize,
    setMuted,
    toggle,
    update,
    get muted() {
      return isMuted;
    },
    get available() {
      return Boolean(AudioContext);
    }
  };
}
