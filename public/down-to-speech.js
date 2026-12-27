/*
 * Runs beside the page's audio, for src/infrastructure/voice/cartesia-listener.web.ts: takes the
 * microphone's sound at whatever rate the browser uses, brings it to 16 kHz, and hands it over as
 * 16-bit numbers about every tenth of a second. A file of its own because the web app's
 * Content-Security-Policy runs only scripts served from its own address.
 */
/* global AudioWorkletProcessor, registerProcessor, sampleRate */
class Down extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.step = sampleRate / options.processorOptions.rate;
    this.at = 0;
    this.out = new Int16Array(options.processorOptions.rate / 10);
    this.filled = 0;
  }
  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input) return true;
    while (this.at < input.length) {
      const index = Math.floor(this.at);
      const next = Math.min(index + 1, input.length - 1);
      const sample = input[index] + (input[next] - input[index]) * (this.at - index);
      const clamped = Math.max(-1, Math.min(1, sample));
      this.out[this.filled++] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
      if (this.filled === this.out.length) {
        this.port.postMessage(this.out.buffer.slice(0));
        this.filled = 0;
      }
      this.at += this.step;
    }
    this.at -= input.length;
    return true;
  }
}
registerProcessor('down-to-speech', Down);
