(() => {
  const m = "http://www.w3.org/2000/svg",
    b = navigator.userAgentData?.brands?.map((e) => e.brand).join(" ") || "",
    d =
      /Chromium|Google Chrome|Microsoft Edge|Opera|Brave/.test(b) ||
      (!!window.chrome && !/Firefox|FxiOS/.test(navigator.userAgent)),
    f = matchMedia("(prefers-reduced-motion: reduce)");
  function y() {
    const e = document.createElementNS(m, "svg");
    (e.setAttribute("aria-hidden", "true"),
      e.setAttribute("width", "0"),
      e.setAttribute("height", "0"),
      (e.style.cssText =
        "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none"));
    const a = (
        s,
        t,
        n,
        i,
      ) => `<filter id="${s}" primitiveUnits="objectBoundingBox" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
      <feImage href="${t}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="${n}" result="blur"/>
      <feDisplacementMap in="blur" in2="map" scale="${i}" xChannelSelector="R" yChannelSelector="G"/>
    </filter>`,
      r = (document.currentScript?.src || location.href).replace(/[^/]*$/, "");
    ((e.innerHTML =
      a("lg-glass", r + "lg-map.webp", "0.02", "0.32") +
      a("lg-drop", r + "lg-map-thumb.webp", "0.01", "0.5")),
      document.body.prepend(e));
  }
  function h(e, a = "button", { onClass: r = "on" } = {}) {
    if (!e || e._lg) return e?._lg;
    e.classList.add("lg-has-drop");
    const s = document.createElement("i");
    ((s.className = "lg-drop"),
      s.setAttribute("aria-hidden", "true"),
      e.prepend(s));
    let t = null,
      n = !0;
    const i = (o) => {
      const l = e.querySelector(`${a}.${r}`);
      if (!l || !l.offsetWidth) {
        s.style.opacity = "0";
        return;
      }
      s.style.opacity = "";
      const c = l.offsetLeft,
        u = l.offsetWidth,
        v = l.offsetTop,
        A = l.offsetHeight,
        $ = t && Math.abs(t.x - c) > 1;
      if (
        (!o || n || f.matches
          ? (s.style.transition = "none")
          : (s.style.transition = ""),
        (s.style.width = u + "px"),
        (s.style.height = A + "px"),
        (s.style.transform = `translate(${c}px,${v}px)`),
        o && $ && !n && !f.matches)
      ) {
        const x = Math.abs(t.x - c),
          g = Math.min(0.32, 0.1 + x / (u * 8));
        s.animate(
          [
            { scale: "1 1" },
            { scale: `${1 + g} ${1 - g * 0.35}`, offset: 0.45 },
            { scale: "1 1" },
          ],
          { duration: 320, easing: "cubic-bezier(.23,1,.32,1)" },
        );
      }
      (s.style.transition === "none" &&
        (s.offsetWidth, (s.style.transition = "")),
        (t = { x: c, w: u }),
        (n = !1));
    };
    return (
      new MutationObserver(() => i(!0)).observe(e, {
        subtree: !0,
        attributes: !0,
        attributeFilter: ["class"],
        childList: !0,
      }),
      new ResizeObserver(() => i(!1)).observe(e),
      requestAnimationFrame(() => i(!1)),
      (e._lg = { place: i }),
      e._lg
    );
  }
  function w(e, a, r, s) {
    (e.querySelectorAll(".lg-opt").forEach((t) => t.remove()),
      e.setAttribute("role", "radiogroup"));
    for (const t of a) {
      const n = document.createElement("button");
      ((n.type = "button"),
        (n.className = "lg-opt" + (t.value === r ? " on" : "")),
        n.setAttribute("role", "radio"),
        n.setAttribute("aria-checked", t.value === r ? "true" : "false"),
        (n.dataset.value = t.value),
        (n.title = t.title || t.label),
        (n.innerHTML =
          (t.swatch ? `<i class="lg-sw ${t.swatch}"></i>` : "") +
          `<span>${t.label}</span>`),
        t.color && (n.querySelector(".lg-sw").style.background = t.color),
        (n.onclick = () => {
          (e.querySelectorAll(".lg-opt").forEach((i) => {
            const o = i === n;
            (i.classList.toggle("on", o),
              i.setAttribute("aria-checked", o ? "true" : "false"));
          }),
            s?.(t.value));
        }),
        e.append(n));
    }
    (h(e, ".lg-opt"), e._lg?.place(!1));
  }
  const p = () => {
    (d && document.documentElement.classList.add("lg-refract"), y());
  };
  (document.body ? p() : document.addEventListener("DOMContentLoaded", p),
    (window.LG = { track: h, radios: w, chromium: d }));
})();
