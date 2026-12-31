// The letter network, by hand: two convolutions (5x5, stride 2), two dense layers, 26 votes.
export async function loadNet(url) {
  const res = await fetch(url); if (!res.ok) throw new Error(`letters.json: ${res.status}`);
  return makeNet(await res.json());
}
export function makeNet(d) {
  const L = d.layers.map(l => Float32Array.from(new Int8Array(Uint8Array.from(atob(l.w), c => c.charCodeAt(0)).buffer), v => v * l.scale));
  function conv(x, n, cin, w, b, cout) {
    const m = n / 2, out = new Float32Array(m * m * cout);
    for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) for (let o = 0; o < cout; o++) {
      let s = b[o];
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
        const y = r * 2 + i - 2, z = c * 2 + j - 2; if (y < 0 || z < 0 || y >= n || z >= n) continue;
        for (let q = 0; q < cin; q++) s += x[(y * n + z) * cin + q] * w[((i * 5 + j) * cin + q) * cout + o];
      }
      out[(r * m + c) * cout + o] = Math.max(0, s);
    }
    return out;
  }
  function dense(x, w, b, relu) {
    const k = b.length, out = Float32Array.from(b);
    for (let i = 0; i < x.length; i++) if (x[i]) for (let o = 0; o < k; o++) out[o] += x[i] * w[i * k + o];
    return relu ? out.map(v => Math.max(0, v)) : out;
  }
  return {
    test: d.test, confusion: d.confusion,
    /** x: 784 values from 0 to 1. Returns raw votes and the first layer's 14x14x12 maps. */
    run(x) {
      const maps = conv(x, 28, 1, L[0], L[1], 12), z = conv(maps, 14, 12, L[2], L[3], 24);
      return { maps, votes: dense(dense(z, L[4], L[5], true), L[6], L[7]) };
    }
  };
}
export function softmax(v) { const m = Math.max(...v), e = Array.from(v, x => Math.exp(x - m)), s = e.reduce((a, b) => a + b); return e.map(x => x / s); }
