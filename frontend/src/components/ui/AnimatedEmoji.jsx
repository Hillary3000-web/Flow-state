import { useEffect, useRef, useState } from 'react';

/*
 * Animated emoji from Google's Noto Emoji Animation set (Lottie), licensed CC BY 4.0:
 * https://googlefonts.github.io/noto-emoji-animation/
 * The player and each animation are loaded on first use, so pages without an
 * animated emoji don't download them.
 */
const EMOJI = {
  fire: { char: '🔥', load: () => import('../../assets/emoji/fire.json') },
  party: { char: '🎉', load: () => import('../../assets/emoji/party.json') },
};

const loadPlayer = () => import('lottie-web/build/player/lottie_light').then((m) => m.default);

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Shows an emoji that plays its animation (once, or on a loop). Until the animation
 * loads, if it fails, or when the person prefers reduced motion, the plain emoji
 * character is shown instead. `playKey` replays the animation when it changes.
 */
export default function AnimatedEmoji({ name, size = 16, loop = false, playKey, label, className = '' }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  const emoji = EMOJI[name];

  useEffect(() => {
    if (!emoji || prefersReducedMotion()) return undefined;
    let anim;
    let cancelled = false;
    Promise.all([loadPlayer(), emoji.load()])
      .then(([lottie, data]) => {
        if (cancelled || !ref.current) return;
        anim = lottie.loadAnimation({
          container: ref.current,
          renderer: 'svg',
          loop,
          autoplay: true,
          // Lottie mutates the data it's given; give it a copy so replays start clean.
          animationData: structuredClone(data.default ?? data),
        });
        setReady(true);
      })
      .catch(() => {}); // keep showing the plain emoji
    return () => {
      cancelled = true;
      anim?.destroy();
      setReady(false);
    };
  }, [emoji, loop, playKey]);

  if (!emoji) return null;

  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      {!ready && (
        <span style={{ fontSize: size * 0.85, lineHeight: 1 }}>{emoji.char}</span>
      )}
      <span ref={ref} className="absolute inset-0" />
    </span>
  );
}
