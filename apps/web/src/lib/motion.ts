import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLayoutEffect, useRef } from 'preact/hooks';

gsap.registerPlugin(ScrollTrigger);

/** True when the visitor asked for less motion: the page then shows every part in its finished state, with no pin and no smooth
scroll. */
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs `setup` once the element is in the page and before it is painted, so start states never flash; every tween and trigger it
makes is undone when the element leaves. Nothing runs for reduced motion. */
export function useMotion<T extends HTMLElement>(setup: (scope: T) => void) {
  const scope = useRef<T>(null);
  useLayoutEffect(() => {
    const element = scope.current;
    if (!element || reducedMotion()) return;
    const context = gsap.context(() => setup(element), element);
    return () => context.revert();
  }, []);
  return scope;
}

/** Raises `targets` in from below, one after another, the first time `trigger` reaches `start`: by default, when its top is 15%
up from the bottom of the screen. */
export function riseIn(targets: gsap.TweenTarget, trigger: Element, start = 'top 85%') {
  gsap.from(targets, { opacity: 0, y: 60, duration: 1, ease: 'power3.out', stagger: 0.12, scrollTrigger: { trigger, start, once: true } });
}

/** Plays a drawn picture's entrance once, when the top of `card` is 30% up from the bottom of the screen: its rows rise in, its bars grow from the
left, its chips pop, and its price line draws itself. The picture marks its parts with these classes. */
export function playPicture(card: Element) {
  const timeline = gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 70%', once: true }, delay: 0.2 });
  /** A picture without one of the parts skips its step. */
  const step = (selector: string, from: gsap.TweenVars, at: number) => {
    const parts = card.querySelectorAll(selector);
    if (parts.length) timeline.from(parts, from, at);
  };
  step('.v-row', { opacity: 0, y: 12, duration: 0.6, ease: 'power3.out', stagger: 0.08 }, 0);
  step('.v-bar', { scaleX: 0, transformOrigin: '0% 50%', duration: 0.9, ease: 'power3.out', stagger: 0.1 }, 0.15);
  step('.v-pop', { opacity: 0, scale: 0.6, duration: 0.5, ease: 'back.out(2)', stagger: 0.08 }, 0.3);
  step('.price-stroke', { strokeDashoffset: 1, duration: 1.2, ease: 'power2.inOut' }, 0.1);
  step('.price-area, .price-peak, .price-now', { opacity: 0, duration: 0.6 }, 0.8);
}

export { gsap, ScrollTrigger };
