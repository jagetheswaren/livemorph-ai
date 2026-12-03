(function () {
  var currentScript = document.currentScript;
  var hostOrigin = currentScript
    ? new URL(currentScript.src).origin
    : window.location.origin;

  function openModal(garmentImageUrl, description) {
    var existing = document.getElementById("livemorph-widget-overlay");
    if (existing) existing.remove();

    var overlay = document.createElement("div");
    overlay.id = "livemorph-widget-overlay";
    overlay.setAttribute(
      "style",
      "position:fixed;inset:0;z-index:2147483647;background:rgba(17,17,17,0.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit;"
    );

    var frameWrap = document.createElement("div");
    frameWrap.setAttribute(
      "style",
      "position:relative;width:100%;max-width:860px;height:680px;max-height:92vh;background:#ffffff;border:1px solid #e4e4e7;border-radius:4px;overflow:hidden;"
    );

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "Close";
    closeBtn.setAttribute(
      "style",
      "position:absolute;top:10px;right:10px;z-index:2;background:#ffffff;color:#111111;border:1px solid #e4e4e7;border-radius:4px;padding:4px 10px;font-size:12px;font-family:inherit;cursor:pointer;"
    );
    closeBtn.onclick = function () {
      overlay.remove();
    };

    var iframe = document.createElement("iframe");
    iframe.src = hostOrigin + "/tryon?widget=1";
    iframe.allow = "camera; microphone";
    iframe.title = "LiveMorph Virtual Try-On";
    iframe.setAttribute("style", "width:100%;height:100%;border:0;display:block;");

    iframe.onload = function () {
      try {
        iframe.contentWindow.postMessage(
          {
            type: "livemorph:select-garment",
            garmentImageUrl: garmentImageUrl,
            description: description || "",
          },
          hostOrigin
        );
      } catch (e) {}
    };

    frameWrap.appendChild(closeBtn);
    frameWrap.appendChild(iframe);
    overlay.appendChild(frameWrap);
    overlay.addEventListener("click", function (ev) {
      if (ev.target === overlay) overlay.remove();
    });
    document.body.appendChild(overlay);
  }

  function mountButtons() {
    var nodes = document.querySelectorAll("[data-livemorph-garment]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.getAttribute("data-livemorph-bound")) continue;
      el.setAttribute("data-livemorph-bound", "1");

      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "Try on";
      btn.setAttribute(
        "style",
        "margin-top:8px;padding:6px 12px;border-radius:4px;border:1px solid #2563eb;background:#2563eb;color:#ffffff;font-size:12px;font-family:inherit;cursor:pointer;"
      );

      (function (targetEl) {
        btn.addEventListener("click", function () {
          var imgUrl = targetEl.getAttribute("data-livemorph-garment");
          var desc = targetEl.getAttribute("data-livemorph-desc") || "";
          openModal(imgUrl, desc);
        });
      })(el);

      el.appendChild(btn);
    }
  }

  window.LiveMorphWidget = {
    open: openModal,
    mount: mountButtons,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountButtons);
  } else {
    mountButtons();
  }
})();
