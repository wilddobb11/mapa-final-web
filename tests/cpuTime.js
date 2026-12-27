// Times a function by the processor it uses, not by the clock: other programs running at the same time make
// it wait, but do not count. Each test file runs in a process of its own, so nothing else is measured.
export function cpuTime(fn) {
  const start = process.cpuUsage();
  const result = fn();
  const { user, system } = process.cpuUsage(start);
  return { result, ms: (user + system) / 1000 };
}
