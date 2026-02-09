// Minimal HTMX WebSocket extension for Sentinel Zero.
// Receives server-rendered HTML fragments with OOB IDs and swaps them into the DOM.
// SECURITY NOTE: innerHTML is used here intentionally — all content comes from our own
// Go server via a same-origin WebSocket, never from user input or external sources.
(function () {
  if (!htmx) return;

  htmx.defineExtension("ws", {
    init: function () {},

    onEvent: function (name, evt) {
      if (name !== "htmx:afterProcessNode") return;
      var elt = evt.detail.elt;
      var wsUrl = elt.getAttribute("ws-connect");
      if (!wsUrl) return;

      var proto = location.protocol === "https:" ? "wss:" : "ws:";
      var url = proto + "//" + location.host + wsUrl;
      var ws = null;
      var reconnectDelay = 1000;

      function connect() {
        ws = new WebSocket(url);

        ws.onopen = function () {
          reconnectDelay = 1000;
        };

        ws.onmessage = function (event) {
          // Server-only HTML — swap OOB elements by ID.
          // This content is rendered by our Go templates, not user-supplied.
          var parser = new DOMParser();
          var doc = parser.parseFromString(event.data, "text/html");
          var elements = doc.body.children;
          for (var i = 0; i < elements.length; i++) {
            var el = elements[i];
            var id = el.id;
            if (id) {
              var target = document.getElementById(id);
              if (target) {
                target.replaceWith(el.cloneNode(true));
                // Re-process for HTMX bindings
                var newTarget = document.getElementById(id);
                if (newTarget) htmx.process(newTarget);
              }
            }
          }
        };

        ws.onclose = function () {
          setTimeout(function () {
            reconnectDelay = Math.min(reconnectDelay * 2, 30000);
            connect();
          }, reconnectDelay);
        };
      }

      connect();

      // Handle ws-send forms
      elt.addEventListener("submit", function (e) {
        var form = e.target;
        if (!form.hasAttribute("ws-send")) return;
        e.preventDefault();
        if (ws && ws.readyState === WebSocket.OPEN) {
          var data = new FormData(form);
          var msg = data.get("message") || "";
          ws.send(msg);
          form.reset();
        }
      });
    },
  });
})();
