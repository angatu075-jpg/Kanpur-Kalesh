// One voice at a time: a line always finishes before the next one starts.
import { speak, hush } from './audio';
import type { Event } from './shared/jobs';

const QUIET = 30000; // silence required before unprompted chatter
export class Talk {
  private queue: Event[] = [];
  private current: Event | null = null;
  private freeAt = 0; private began = 0; private voiced = false; private ended = -QUIET;

  /** Returns the line to show as a subtitle, or null. */
  update(events: Event[]): Event | null {
    const t = performance.now();
    for (const e of events) {
      const ambient = e.ambient || e.cue === 'crash' || e.cue === 'call';
      if (ambient && (this.current || this.queue.length || t - this.ended < QUIET)) continue;
      if ([this.current, ...this.queue].some(q => q?.who === e.who && q.text === e.text)) continue; // no repeats
      // a pickup or drop is heard at once: forget older lines and cut off idle chatter
      if (e.cue === 'done' || e.cue === 'board') {
        this.queue = this.queue.filter(q => q.cue === 'done');
        const c = this.current;
        if (c && (c.ambient || c.cue === 'crash' || c.cue === 'call')) { this.current = null; this.ended = 0; hush(); }
      }
      // powerup news is only useful right away, so it goes next
      if (e.who === 'Powerup') this.queue.unshift(e); else this.queue.push(e);
      if (this.queue.length > 6) this.queue.splice(1, 1); // never fall far behind
    }
    // some browsers never report the end of speech: move on once the voice has gone silent
    if (this.current && this.voiced && t - this.began > 2500 && !speechSynthesis.speaking && !speechSynthesis.pending) this.freeAt = Math.min(this.freeAt, t);
    if (this.current && t > this.freeAt) { this.current = null; this.ended = t; }
    if (!this.current && this.queue.length && t - this.ended > 150) {
      const e = (this.current = this.queue.shift()!);
      const read = Math.max(3000, e.text.length * 110);
      this.freeAt = t + read;
      // with a voice, wait for it to finish; the long limit covers browsers that never say so
      this.began = t;
      const voiced = (this.voiced = speak(e.who, e.text, () => { if (this.current === e) this.freeAt = performance.now() + 150; }));
      if (voiced) this.freeAt = t + read * 2 + 3000;
    }
    return this.current;
  }
}
