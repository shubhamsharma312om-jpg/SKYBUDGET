/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';

function checkReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Accessible, performance-conscious ambient hero/banner video component.
 * - Automatically falls back to a crisp static poster image when prefers-reduced-motion is enabled.
 * - Pauses when scrolled out of viewport or when browser tab becomes hidden.
 * - Always renders muted, playsInline, and non-blocking for foreground UI interaction.
 */
export default function AmbientVideo({
  src,
  poster,
  alt = '',
  className = '',
  imgClassName = '',
  preload = 'metadata',
  playbackRate = 1,
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const [reducedMotion, setReducedMotion] = useState(checkReducedMotion);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setReducedMotion(mq.matches);
    handleChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || reducedMotion || videoFailed) return undefined;

    videoEl.playbackRate = playbackRate;

    const tryPlay = () => {
      if (!document.hidden && videoEl.paused) {
        const p = videoEl.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {});
        }
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        videoEl.pause();
      } else {
        tryPlay();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    let observer = null;
    if (typeof IntersectionObserver === 'function' && containerRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              tryPlay();
            } else {
              videoEl.pause();
            }
          });
        },
        { threshold: 0.1 }
      );
      observer.observe(containerRef.current);
    } else {
      tryPlay();
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (observer) observer.disconnect();
    };
  }, [reducedMotion, videoFailed, playbackRate]);

  if (reducedMotion || videoFailed || !src) {
    return (
      <div ref={containerRef} className={className} aria-hidden="true">
        {poster && (
          <img
            src={poster}
            alt={alt}
            loading="lazy"
            className={`w-full h-full object-cover ${imgClassName}`}
          />
        )}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={className} aria-hidden="true">
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        muted
        autoPlay
        loop
        playsInline
        preload={preload}
        onError={() => setVideoFailed(true)}
        className={`w-full h-full object-cover ${imgClassName}`}
      />
    </div>
  );
}
