// The site has one persistent footer, even when the hash route changes.
(() => {
  const art = document.querySelector('.camp-art');
  if (!art || !art.animate || !window.IntersectionObserver ||
      !(CSS.supports('mask-image', 'none') || CSS.supports('-webkit-mask-image', 'none'))) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const animations = [];
  const scene = { w: 1536, h: 1024 };
  const percent = (value, total) => (100 * value / total) + '%';
  const distance = px => (100 * px / scene.w) + 'cqw';
  const loop = (el, frames, seconds, delay = 0) => {
    animations.push(el.animate(frames, {
      duration: seconds * 1000, iterations: Infinity, delay: -delay * 1000
    }));
  };

  // Sample the original atlas directly for each soft-edged layer. Keeping the
  // head and shoulders on the same plane avoids resampling a moving layer twice.
  function layer(x, y, w, h, opaque) {
    const el = document.createElement('span');
    const mask = 'radial-gradient(ellipse closest-side,black ' + opaque + '%,transparent)';
    Object.assign(el.style, {
      left: percent(x, scene.w), top: percent(y, scene.h),
      width: percent(w, scene.w), height: percent(h, scene.h),
      backgroundSize: percent(scene.w, w) + ' ' + percent(scene.h, h),
      backgroundPosition: percent(x, scene.w - w) + ' ' + percent(y, scene.h - h),
      webkitMaskImage: mask, maskImage: mask
    });
    art.append(el);
    return el;
  }

  function survivor(bodyBox, headBox, seconds, turn, phase) {
    const body = layer(...bodyBox, 68);
    const head = layer(...headBox, 74);
    body.style.transformOrigin = '50% 91%';
    head.style.transformOrigin = '50% 77%';
    // Breathe from the waist. The longer, infrequent nod pivots at the neck.
    loop(body, [
      { transform: 'rotate(0deg) scaleY(1)', easing: 'ease-in-out' },
      { transform: 'rotate(' + turn / 7 + 'deg) scaleY(1.007)', offset: 0.41, easing: 'ease-in-out' },
      { transform: 'rotate(0deg) scaleY(1)' }
    ], seconds, phase);
    loop(head, [0, 0, turn, turn * 0.68, 0, 0, -turn * 0.32, 0].map(angle => ({
      transform: 'rotate(' + angle + 'deg)', easing: 'ease-in-out'
    })), seconds * 3.4, phase * 3);
  }

  // Reuse the luminous parts of the fire. The base stays at the logs while
  // the smaller tongues rise and fade independently of the overall flicker.
  function fire() {
    const base = layer(1014, 777, 105, 117, 69);
    base.style.transformOrigin = '50% 90%';
    const flicker = [0.45,0.28,0.62,0.35,0.5,0.77,0.54,0.96,0.68,0.48,0.56,0.25,0.15,
      0.32,0.48,0.31,0.66,0.9,0.72,0.59,0.78,0.55,0.25,0.33,0.45];
    loop(base, flicker.map((heat, i) => ({
      transform: 'skewX(' + (7 * Math.sin(i * Math.PI / 3)) + 'deg) scaleY(' + (0.75 + 0.46 * heat) + ')'
    })), 3.18);

    for (const [x, y, w, h, life, drift] of [
      [1032, 832, 31, 51, 0.83, -24], [1046, 810, 31, 68, 1.16, 29],
      [1062, 824, 33, 56, 0.71, -18], [1078, 831, 29, 48, 1.03, 35]
    ]) {
      const tongue = layer(x, y, w, h, 48);
      tongue.style.mixBlendMode = 'screen';
      tongue.style.filter = 'contrast(1.45)';
      tongue.style.transformOrigin = '50% 93%';
      loop(tongue, [
        { opacity: 0, transform: 'translate(0,8%) scale(0.8,0.55)' },
        { opacity: 0.76, transform: 'translate(0,-7%) scale(1.1,0.95)' },
        { opacity: 0.48, transform: 'translate(' + drift + '%,-33%) scale(0.8,1.08)' },
        { opacity: 0, transform: 'translate(' + (drift * 0.45) + '%,-88%) scale(0.3,0.6)' }
      ], life, life * 0.6);
    }

    const light = document.createElement('span');
    light.className = 'camp-light';
    art.append(light);
    loop(light, flicker.map(heat => ({ opacity: 0.04 + heat * 0.27 })), 3.18);
  }

  // Hot embers lift quickly, slow down and drift sideways as they cool.
  // Precompute trajectories once so the browser can play them without a frame loop.
  function sparks() {
    for (let i = 0; i < 26; i++) {
      const burst = i >= 20; // six sparks jump out of the embers together
      const el = document.createElement('span');
      el.className = 'camp-ember';
      el.style.left = percent(1037 + Math.random() * 59, scene.w);
      el.style.top = percent(863 + Math.random() * 15, scene.h);
      art.append(el);
      const rise = (burst ? 150 : 80) + Math.random() * 137;
      const wind = Math.random() * 110 - 32;
      const size = 0.65 + Math.random() * 0.7;
      const frames = [];
      for (let j = 0; j <= 16; j++) {
        const t = j / 16;
        const x = t * (wind + 13 * Math.sin(9 * t + i));
        const y = -rise * t * (1.45 - 0.45 * t);
        frames.push({
          offset: t * (burst ? 0.22 : 0.54),
          opacity: Math.min(1, j * 0.5, (1 - t) * 1.8) * (0.85 + 0.15 * Math.sin(i + j * 2)),
          transform: 'translate(' + distance(x) + ',' + distance(y) + ') rotate(' +
            (wind / 2 + 23 * Math.sin(i + j)) + 'deg) scale(' + size * (1 - 0.52 * t) + ')'
        });
      }
      frames.push({ offset: 1, opacity: 0, transform: frames.at(-1).transform });
      if (burst) loop(el, frames, 6.7, 4.5 + (i - 20) * 0.04);
      else loop(el, frames, 1.5 + rise / 88, i * 0.57);
    }
  }

  let visible = false;
  function update() {
    if (reduced.matches) {
      animations.forEach(animation => animation.cancel());
      animations.length = 0;
      art.replaceChildren();
      return;
    }
    if (!visible || document.hidden) {
      animations.forEach(animation => animation.pause());
      return;
    }
    if (!animations.length) {
      survivor([509,682,249,244], [566,643,160,143], 4.1, 2.9, 1.7);
      survivor([694,667,343,312], [798,629,153,147], 5.3, 2.4, 4.3);
      survivor([1158,657,353,318], [1212,626,157,148], 4.7, -3.3, 0);
      fire();
      if (CSS.supports('width', '1cqw')) sparks();
    } else {
      animations.forEach(animation => animation.play());
    }
  }
  new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    update();
  }).observe(art.parentElement);
  reduced.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
})();
