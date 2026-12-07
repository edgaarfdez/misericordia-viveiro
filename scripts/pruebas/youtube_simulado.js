// Reproductor de YouTube simulado para las pruebas (scripts/pruebas_navegador.py lo sirve en lugar de
// https://www.youtube.com/iframe_api). Imita la parte de la API que usa la web y apunta cada orden en
// window.__yt para que las pruebas comprueben reproducción, pausa y recuperación sin conexión.
// Modos: simulado (normal), lento (tarda 5 s en estar listo), error (falla al crear el reproductor),
// sin-reproducir (queda listo pero nunca pasa a «reproduciendo»: capturas estables).
(function () {
  var MODO = "__MODO__";
  var y = window.__yt = { estado: -1, llamadas: [], creado: false, opciones: null };
  function Player(hueco, op) {
    if (MODO === "error") throw new Error("YouTube simulado: fallo al crear el reproductor");
    var self = this, t0 = 0, pos = 0;
    y.creado = true; y.opciones = JSON.parse(JSON.stringify(op, function (k, v) { return typeof v === "function" ? undefined : v; }));
    var f = document.createElement("iframe");
    f.id = hueco.id || ""; f.width = op.width; f.height = op.height; f.title = "YouTube video player";
    f.setAttribute("allow", "autoplay; encrypted-media");
    hueco.replaceWith(f);
    function cambiar(e) {
      if (MODO === "sin-reproducir" && e === 1) return;
      if (y.estado === 1) pos += (Date.now() - t0) / 1000;
      if (e === 1) t0 = Date.now();
      y.estado = e;
      if (op.events && op.events.onStateChange) op.events.onStateChange({ data: e, target: self });
    }
    // Como en YouTube, los métodos del reproductor solo existen cuando está listo (antes de onReady no hay playVideo)
    function apunta(n, fn) { self[n] = function () { y.llamadas.push(n); return fn && fn.apply(self, arguments); }; }
    self.getIframe = function () { return f; };
    setTimeout(function () {
      apunta("playVideo", function () { cambiar(1); });
      apunta("pauseVideo", function () { if (y.estado === 1 || y.estado === -1 || y.estado === 3) cambiar(2); });
      apunta("mute"); apunta("setPlaybackQuality");
      apunta("seekTo", function (s) { pos = s; t0 = Date.now(); });
      self.getPlayerState = function () { return y.estado; };
      self.getCurrentTime = function () { return pos + (y.estado === 1 ? (Date.now() - t0) / 1000 : 0); };
      y.estado = 5;
      if (op.events && op.events.onReady) op.events.onReady({ target: self });
      if (op.playerVars && op.playerVars.autoplay && y.estado !== 1) cambiar(1);
    }, MODO === "lento" ? 5000 : 50);
  }
  window.YT = { Player: Player, PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } };
  setTimeout(function () { if (window.onYouTubeIframeAPIReady) window.onYouTubeIframeAPIReady(); }, 10);
})();
