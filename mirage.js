// Órdenes y control del aparato, sin interfaz. Son las mismas que usa la app de Windows.

export const packets = {
  speed: (speed, vibration = 0) => Uint8Array.of(0xa0, 0x03, speed, 0x00, 0x00, vibration, 0xaa),
  right: () => Uint8Array.of(0xa0, 0x08, 0x02, 0x00, 0x01, 0xff),
  modeStop: () => Uint8Array.of(0xa0, 0x08, 0x00, 0x00, 0x00, 0xff),
  suction: level => Uint8Array.of(0xa0, 0x0d, 0x00, 0x00, level, 0xff),
};

const TEST_SPEED = 100;

export function createController(write) {
  let queue = Promise.resolve();
  let generation = 0;
  let wake = () => {};

  // Bluetooth no admite dos escrituras a la vez: se envían en fila.
  function send(bytes) {
    const result = queue.then(() => write(bytes));
    queue = result.catch(() => {});
    return result;
  }

  // Intenta las tres paradas aunque falle alguna.
  async function stopAll() {
    const results = await Promise.allSettled(
      [packets.speed(0), packets.modeStop(), packets.suction(0)].map(send));
    const failed = results.find(r => r.status === 'rejected');
    if (failed) throw failed.reason;
  }

  function cancel() {
    generation += 1;
    wake();
  }

  return {
    stop() {
      cancel();
      return stopAll();
    },

    // direction: 'left' o 'right'. Siempre acaba parando.
    async move(direction, milliseconds) {
      cancel();
      const mine = generation;
      await stopAll();
      if (mine !== generation) return;
      try {
        await send(direction === 'right' ? packets.right() : packets.speed(TEST_SPEED));
        if (mine !== generation) return;
        await new Promise(resolve => {
          const timer = setTimeout(resolve, milliseconds);
          wake = () => { clearTimeout(timer); resolve(); };
        });
      } finally {
        await stopAll();
      }
    },
  };
}
