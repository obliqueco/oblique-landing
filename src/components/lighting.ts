// Local clock hours. Hold each look through its peak, then blend into the next.
const looks = {
  morning: { key: [.86, 1.14, 1.35], fill: [.39, .78, 1.55], angle: -.12, brightness: 1 },
  sunset: { key: [1.75, .55, .19], fill: [1.32, .36, .19], angle: .16, brightness: 1 },
  night: { key: [.29, .3, .58], fill: [.12, .21, .61], angle: -.03, brightness: .63 },
};

const schedule = [
  [5, looks.night],
  [8, looks.morning],
  [13, looks.morning],
  [18, looks.sunset],
  [19, looks.sunset],
  [22, looks.night],
] as const;

function lightingAt(date: Date) {
  const hour = date.getHours() + date.getMinutes() / 60;
  const next = schedule.findIndex(([start]) => start > hour);
  if (next <= 0) return looks.night;
  const [start, from] = schedule[next - 1];
  const [end, to] = schedule[next];
  const t = (hour - start) / (end - start);
  const blend = (a: number, b: number) => a + (b - a) * t * t * (3 - 2 * t);
  return {
    key: from.key.map((value, i) => blend(value, to.key[i])),
    fill: from.fill.map((value, i) => blend(value, to.fill[i])),
    angle: blend(from.angle, to.angle),
    brightness: blend(from.brightness, to.brightness),
  };
}

type Lighting = ReturnType<typeof lightingAt>;

export function watchLighting(apply: (light: Lighting) => void, signal?: AbortSignal) {
  const update = () => {
    if (!document.hidden) apply(lightingAt(new Date()));
  };
  update();
  document.addEventListener("visibilitychange", update, { signal });
  const timer = window.setInterval(update, 60000);
  signal?.addEventListener("abort", () => clearInterval(timer));
}

export function startCSS(lens: HTMLElement) {
  lens.dataset.renderer = "css";
  watchLighting((light) => {
    const peak = Math.max(...light.fill);
    const channels = light.fill.map(value => Math.round(255 * value / peak));
    lens.style.setProperty("--glass-tint", channels.join(" "));
    lens.style.setProperty("--glass-brightness", String(light.brightness));
  });
}
