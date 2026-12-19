/*
  A complete LSTM forward pass in plain JavaScript.

  The model is trained in Python (lab/experiments.py) and exported as JSON:
  one LSTM layer followed by a dense layer with 12 outputs. Gate order is
  input, forget, cell, output, matching Keras.

  TinyLSTM.growth(model, window)   -> next 12 monthly growth rates (percent)
  TinyLSTM.levels(model, index)    -> next 12 index levels, from recent history
*/
(function (root) {
  "use strict";

  function sigmoid(x) { return 1 / (1 + Math.exp(-x)); }

  function growth(model, window) {
    var u = model.units, K = model.kernel[0], R = model.recurrent, B = model.bias;
    var h = new Float64Array(u), c = new Float64Array(u), z = new Float64Array(4 * u), hn = new Float64Array(u);
    var t, j, k, s;
    for (t = 0; t < window.length; t++) {
      var x = (window[t] - model.mu) / model.sd;
      for (j = 0; j < 4 * u; j++) {
        s = B[j] + x * K[j];
        for (k = 0; k < u; k++) s += h[k] * R[k][j];
        z[j] = s;
      }
      for (k = 0; k < u; k++) {
        var i = sigmoid(z[k]), f = sigmoid(z[u + k]), g = Math.tanh(z[2 * u + k]), o = sigmoid(z[3 * u + k]);
        c[k] = f * c[k] + i * g;
        hn[k] = o * Math.tanh(c[k]);
      }
      h.set(hn);
    }
    var out = [], W = model.dense_w, b = model.dense_b;
    for (j = 0; j < b.length; j++) {
      s = b[j];
      for (k = 0; k < u; k++) s += h[k] * W[k][j];
      out.push(s * model.sd + model.mu);
    }
    return out;
  }

  /* index: array of index levels ending at the forecast origin */
  function levels(model, index) {
    var L = model.lookback, n = index.length, win = [], i;
    for (i = n - L; i < n; i++) win.push(100 * Math.log(index[i] / index[i - 1]));
    var g = growth(model, win), out = [], cum = 0;
    for (i = 0; i < g.length; i++) { cum += g[i]; out.push(index[n - 1] * Math.exp(cum / 100)); }
    return out;
  }

  var api = { growth: growth, levels: levels };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TinyLSTM = api;
})(typeof window !== "undefined" ? window : this);
