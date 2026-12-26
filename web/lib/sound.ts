/** A pentatonic scale, in semitones. Any of its notes sound well together, whatever order they land in. */
const SCALE = [0, 2, 4, 7, 9];

let context: AudioContext | undefined;

/** Plays a note for each API, always the same one, so the tune is the order they finished in. */
export function play(notes: { note: number; after: number }[]) {
  context ??= new AudioContext();
  void context.resume();
  const volume = context.createGain();
  volume.gain.value = 0.16;
  volume.connect(context.destination);

  for (const { note, after } of notes) {
    const start = context.currentTime + 0.01 + after / 1000;
    const pitch = 261.63 * 2 ** (Math.floor(note / SCALE.length) + SCALE[note % SCALE.length] / 12);
    // The second, quieter tone fades sooner, which makes it sound struck, like glass.
    for (const [multiple, loudness, length] of [
      [1, 1, 1.1],
      [2.76, 0.22, 0.35],
    ]) {
      const tone = context.createOscillator();
      const envelope = context.createGain();
      tone.frequency.value = pitch * multiple;
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(loudness, start + 0.006);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
      tone.connect(envelope).connect(volume);
      tone.start(start);
      tone.stop(start + length);
    }
  }
  return () => volume.disconnect();
}
