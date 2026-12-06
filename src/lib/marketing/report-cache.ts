type Entry<T> = { at: number; value: T };
export class ReportCache<T> {
  private data = new Map<string, Entry<T>>();
  private pending = new Map<string, Promise<Entry<T>>>();
  private capacity: number;
  private clock: () => number;
  constructor(capacity = 64, clock = Date.now) {
    this.capacity = capacity;
    this.clock = clock;
  }
  async read(
    key: string,
    ttl: number,
    load: () => Promise<T>,
    grace = 3600000,
    preferPrior?: (newValue: T, oldValue: T) => boolean
  ) {
    const cached = this.data.get(key),
      age = cached ? this.clock() - cached.at : Infinity;
    if (cached && age < ttl) return { ...cached, stale: false };
    let work = this.pending.get(key);
    if (!work) {
      if (this.pending.size >= this.capacity) {
        if (cached && age < ttl + grace) return { ...cached, stale: true };
        throw new Error('busy');
      }
      work = Promise.resolve()
        .then(load)
        .then((value) => {
          if (cached && age < ttl + grace && preferPrior?.(value, cached.value)) return cached;
          const e = { at: this.clock(), value };
          this.data.delete(key);
          this.data.set(key, e);
          if (this.data.size > this.capacity) this.data.delete(this.data.keys().next().value!);
          return e;
        })
        .finally(() => this.pending.delete(key));
      this.pending.set(key, work);
    }
    try {
      const entry = await work;
      return { ...entry, stale: entry === cached };
    } catch (e) {
      const code = Number(
        (e as { code?: number; response?: { status?: number } })?.response?.status ?? (e as { code?: number })?.code
      );
      if (cached && age < ttl + grace && [4, 8, 14, 429, 500, 502, 503, 504].includes(code))
        return { ...cached, stale: true };
      throw e;
    }
  }
}
