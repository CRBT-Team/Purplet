type Timer = ReturnType<typeof setTimeout>;

/**
 * Implements heartbeating logic as specified in:
 * https://docs.discord.com/developers/events/gateway#sending-heartbeats.
 */
export class Heartbeater {
  timer: Timer;
  /** Whether the last heartbeat was acknowledged. If not, the connection is a zombie. */
  acked = true;

  constructor(
    readonly interval: number,
    private readonly handler: () => void
  ) {
    this.timer = setTimeout(() => this.beat(), interval * Math.random());
  }

  beat() {
    clearTimeout(this.timer);
    this.handler();
    this.acked = false;
    this.timer = setTimeout(() => this.beat(), this.interval);
  }

  ack() {
    this.acked = true;
  }

  close() {
    clearTimeout(this.timer);
  }
}
