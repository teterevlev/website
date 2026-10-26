import { mountCompare } from "./compare.js";

document.querySelectorAll(".fc").forEach((el) => mountCompare(el));

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.querySelectorAll("video.media").forEach((video) => {
  video.muted = true;
  video.playsInline = true;
  if (reduce) return;
  const io = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    },
    { threshold: 0.35 },
  );
  io.observe(video);
});
