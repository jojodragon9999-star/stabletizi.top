const carousel = document.querySelector<HTMLElement>(".carousel")!;
const track = carousel.querySelector<HTMLElement>(".track")!;
const slots = Array.from(track.querySelectorAll<HTMLElement>(".slot"));
const dots = Array.from(
  carousel.querySelectorAll<HTMLButtonElement>(".dots button"),
);

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let index = 0,
  visible = true,
  down = false,
  moved = false,
  start = 0,
  startTime = 0;
const count = slots.length;
const radius = Math.floor(count / 2);
const wrap = (n: number) => ((n % count) + count) % count;
function go(n: number) {
  const next = wrap(n);
  if (next === index) return;
  const animate = !reduce.matches;
  const centerHasFocus = slots[index].contains(document.activeElement);
  index = next;
  // Sample interrupted transitions together, before changing any positions.
  const from = animate
    ? slots.map((slot) => {
        const style = getComputedStyle(slot);
        return {
          transform: style.transform,
          opacity: style.opacity,
          pos: Number(slot.dataset.pos),
        };
      })
    : [];
  slots.forEach((slot, i) => {
    slot.getAnimations().forEach((anim) => {
      if (anim.id === "brand-step") anim.cancel();
    });
    slot.dataset.pos = String(wrap(i - index + radius) - radius);
    slot.querySelector("a")!.tabIndex = i === index ? 0 : -1;
    dots[i].setAttribute("aria-pressed", String(i === index));
  });
  if (centerHasFocus)
    slots[index].querySelector("a")!.focus({ preventScroll: true });
  if (!animate) return;
  const targets = slots.map((slot) => getComputedStyle(slot).transform);
  slots.forEach((slot, i) => {
    const { transform, opacity, pos } = from[i];
    const frames: Keyframe[] = [{ transform, opacity }];
    // Only cards crossing the ends pass behind the visible row.
    if (Math.abs(Number(slot.dataset.pos) - pos) > radius) {
      frames.push({
        transform: "translate3d(0,-5%,-650px) scale(.55)",
        opacity: 0,
        offset: 0.5,
      });
    }
    frames.push({ transform: targets[i], opacity: 1 });
    slot.animate(frames, {
      id: "brand-step",
      duration: 540,
      easing: "cubic-bezier(.26,.68,.26,1)",
    });
  });
}
slots.forEach((s, i) => {
  s.querySelector("a")!.tabIndex = i === 0 ? 0 : -1;
  s.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || down || reduce.matches) return;
    const r = s.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width,
      y = (e.clientY - r.top) / r.height;
    s.style.setProperty("--mx", x * 100 + "%");
    s.style.setProperty("--my", y * 100 + "%");
    s.style.setProperty(
      "--tilt",
      `rotateY(${(x - 0.5) * 11}deg) rotateX(${(0.5 - y) * 11}deg)`,
    );
  });
  s.addEventListener("pointerleave", () => s.style.removeProperty("--tilt"));
  s.onclick = (e) => {
    if (moved || index !== i) e.preventDefault();
    if (!moved && index !== i) go(i);
  };
  dots[i].onclick = () => go(i);
});
carousel.onpointerdown = (e) => {
  if (e.button !== 0 || (e.target as Element).closest(".controls")) return;
  down = true;
  moved = false;
  start = e.clientX;
  startTime = performance.now();
};
track.ondragstart = (e) => e.preventDefault();
window.addEventListener("pointermove", (e) => {
  if (down && Math.abs(e.clientX - start) > 8) moved = true;
});
window.addEventListener("pointerup", (e) => {
  if (!down) return;
  down = false;
  const d = e.clientX - start;
  if (
    Math.abs(d) > 38 ||
    (Math.abs(d) > 14 && Math.abs(d) / (performance.now() - startTime) > 0.45)
  ) {
    moved = true;
    go(index + Math.sign(-d));
  }

  setTimeout(() => {
    if (!down) moved = false;
  }, 350);
});
window.addEventListener("pointercancel", () => {
  down = false;
  moved = false;
});
document.getElementById("next")!.onclick = () => go(index + 1);
document.getElementById("prev")!.onclick = () => go(index - 1);
document.addEventListener("keydown", (e) => {
  if (
    !visible ||
    document.hidden ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    (e.target as Element).closest("input,textarea,select,dialog,header")
  )
    return;
  if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
    e.preventDefault();
    go(index + (e.key === "ArrowRight" ? 1 : -1));
  }
});
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
}).observe(track);
document.querySelector<HTMLFormElement>(".quick")!.onsubmit = (e) => {
  e.preventDefault();
  location.href =
    "/tools/plan-finder/#" +
    encodeURIComponent(
      document.querySelector<HTMLInputElement>(".quick input")!.value,
    );
};
