// `bun --preload` процессов мира: запустивший их умер — выходят сами, а не
// висят сиротами. Живой мир держит их часами, и убрать за ним больше некому.
const parent = Number(process.env.WORLD_PARENT);

setInterval(() => {
  try {
    process.kill(parent, 0);
  } catch {
    process.exit(1);
  }
}, 1000).unref();
