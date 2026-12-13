import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

import { gsap, reducedMotion, ScrollTrigger } from './motion';

/** Smooths wheel scrolling with Lenis, on GSAP's clock so pinned and scrubbed parts move with it. A page opened at an anchor is
moved there again once every pin has added its height, since the browser's own jump happens before the pins exist. */
export function startSmoothScroll() {
  if (reducedMotion()) return;
  const lenis = new Lenis({ duration: 1.1, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((seconds) => lenis.raf(seconds * 1000));
  gsap.ticker.lagSmoothing(0);
  const target = location.hash && document.getElementById(location.hash.slice(1));
  if (!target) return;
  const moveToTarget = () => {
    ScrollTrigger.refresh();
    lenis.scrollTo(target, { immediate: true });
  };
  addEventListener('load', moveToTarget, { once: true });
}
