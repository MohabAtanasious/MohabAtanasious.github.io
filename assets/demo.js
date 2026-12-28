// Small MPC demo: y'' = -0.6 y' + u, |u| <= 1, solved by accelerated projected gradient
(() => {
  const N = 24, PAST = 40, dt = 0.15, damp = 0.6, ru = 0.03, rv = 0.05;
  const $ = id => document.getElementById(id), slider = $('setpoint'), svg = $('plot');
  let y = -0.8, v = 0, ref = 0.7, plan = new Array(N).fill(0), ys = [], us = [], timer = null;
  const roll = u => {
    let a = y, b = v; const Y = [], V = [];
    for (let k = 0; k < N; k++) { const nb = b + dt * (u[k] - damp * b); a += dt * b; b = nb; Y.push(a); V.push(b); }
    return [Y, V];
  };
  const grad = u => {
    const [Y, V] = roll(u), g = new Array(N); let p = 0, q = 0;
    for (let k = N - 1; k >= 0; k--) {
      p += 2 * (Y[k] - ref); q += 2 * rv * V[k];
      g[k] = q * dt + 2 * ru * u[k];
      q = p * dt + q * (1 - dt * damp);
    }
    return g;
  };
  // Lipschitz constant of the gradient, by power iteration
  const lip = (() => {
    const save = [y, v, ref]; y = v = ref = 0;
    let z = new Array(N).fill(1), L = 1;
    for (let i = 0; i < 40; i++) { const g = grad(z); L = Math.hypot(...g); z = g.map(e => e / L); }
    [y, v, ref] = save; return L * 1.05;
  })();
  const solve = () => {
    let u = plan.slice(1).concat(plan[N - 1]), z = u.slice(), t = 1;
    for (let i = 0; i < 250; i++) {
      const g = grad(z), n = z.map((e, k) => Math.max(-1, Math.min(1, e - g[k] / lip)));
      const t2 = (1 + Math.sqrt(1 + 4 * t * t)) / 2;
      z = n.map((e, k) => e + (t - 1) / t2 * (e - u[k])); u = n; t = t2;
    }
    plan = u;
  };
  const step = () => {
    solve(); ys.push(y); us.push(plan[0]);
    const nv = v + dt * (plan[0] - damp * v); y += dt * v; v = nv;
    if (ys.length > PAST) { ys.shift(); us.shift(); }
  };
  const X = k => 10 + (k + PAST) * 460 / (PAST + N), Yp = a => 118 - a * 88, Up = a => 282 - a * 30;
  const line = pts => 'M' + pts.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L');
  const stairs = (arr, k0) => line(arr.flatMap((e, i) => [[X(k0 + i), Up(e)], [X(k0 + i + 1), Up(e)]]));
  const draw = () => {
    const m = ys.length, next = plan.slice(1);
    $('ypast').setAttribute('d', line([...ys.map((e, i) => [X(i - m), Yp(e)]), [X(0), Yp(y)]]));
    $('yplan').setAttribute('d', line([[X(0), Yp(y)], ...roll(next.concat(next[N - 2]))[0].map((e, i) => [X(i + 1), Yp(e)])]));
    $('upast').setAttribute('d', stairs(us, -m));
    $('uplan').setAttribute('d', stairs(next, 0));
    $('dot').setAttribute('cx', X(0)); $('dot').setAttribute('cy', Yp(y));
    $('ref').setAttribute('y1', Yp(ref)); $('ref').setAttribute('y2', Yp(ref));
  };
  const run = () => {
    if (timer) return;
    let still = 0;
    timer = setInterval(() => {
      step(); draw();
      still = Math.abs(y - ref) < .004 && Math.abs(v) < .004 ? still + 1 : 0;
      if (still > PAST) { clearInterval(timer); timer = null; }
    }, 70);
  };
  const set = r => { ref = Math.max(-1, Math.min(1, r)); slider.value = ref; draw(); run(); };
  slider.addEventListener('input', () => set(+slider.value));
  const drag = e => { const b = svg.getBoundingClientRect(); set((118 - (e.clientY - b.top) * 330 / b.height) / 88); };
  svg.addEventListener('pointerdown', e => { svg.setPointerCapture(e.pointerId); drag(e); });
  svg.addEventListener('pointermove', e => { if (e.buttons) drag(e); });
  // Start from a still picture: settled at -0.8, then part-way through a step
  ref = -0.8; for (let i = 0; i < 28; i++) step();
  ref = 0.7; for (let i = 0; i < 9; i++) step();
  solve(); slider.value = ref; draw();
})();
