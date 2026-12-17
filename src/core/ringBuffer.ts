export const SAMPLE_HZ = 30
export const REPLAY_SECONDS = 3

export class RingBuffer<T> {
  readonly capacity: number
  private slots: T[] = []
  private next = 0

  constructor(capacity = SAMPLE_HZ * REPLAY_SECONDS) {
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 0xffffffff)
      throw new RangeError("Invalid ring buffer capacity")
    this.capacity = capacity
  }

  get size() {
    return this.slots.length
  }

  push(value: T) {
    this.slots[this.next] = value
    this.next = (this.next + 1) % this.capacity
  }

  latest(): T | undefined {
    return this.slots.at(this.next - 1)
  }

  // An independent chronological snapshot necessarily copies O(size) entries.
  toArray(): T[] {
    if (this.size < this.capacity) return this.slots.slice()
    return this.slots.slice(this.next).concat(this.slots.slice(0, this.next))
  }

  clear() {
    this.slots = []
    this.next = 0
  }
}
