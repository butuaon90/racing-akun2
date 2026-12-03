// Tiny generated sounds, no audio files: a soft engine hum that follows the player's
// speed, a chime at each checkpoint and a thud off the snowbank. Everything is
// guarded, so a browser with no audio (or a headless one) plays silent.

export function createSound() {
  let context = null;
  let hum = null;
  let humGain = null;
  let enabled = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      const oscillator = context.createOscillator();
      oscillator.type = 'sawtooth';
      oscillator.frequency.value = 55;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      humGain = context.createGain();
      humGain.gain.value = 0;
      oscillator.connect(filter);
      filter.connect(humGain);
      humGain.connect(context.destination);
      oscillator.start();
      hum = oscillator;
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  function blip(frequency, seconds, volume, type) {
    if (!ensure() || !enabled) return;
    try {
      const oscillator = context.createOscillator();
      oscillator.type = type || 'sine';
      oscillator.frequency.value = frequency;
      const gain = context.createGain();
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + seconds);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    /** Call from a real user gesture: browsers unlock audio only then. */
    unlock() {
      enabled = true;
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    /** The hum follows speed 0..1 and the boost state. */
    engine(speed, boosting) {
      if (!ensure() || !enabled || humGain === null) return;
      try {
        hum.frequency.value = 50 + speed * 130 + (boosting ? 40 : 0);
        humGain.gain.value = 0.015 + speed * 0.03 + (boosting ? 0.02 : 0);
      } catch {
        // Never let sound break the game.
      }
    },
    checkpoint() {
      blip(880, 0.18, 0.06, 'sine');
    },
    crash() {
      blip(90, 0.25, 0.09, 'square');
    },
    finish() {
      blip(523, 0.16, 0.07, 'sine');
      setTimeout(() => blip(659, 0.16, 0.07, 'sine'), 140);
      setTimeout(() => blip(784, 0.3, 0.07, 'sine'), 280);
    },
  };
}
