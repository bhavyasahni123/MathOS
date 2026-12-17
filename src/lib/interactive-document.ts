import { startOrbit } from "./orbit-scene";
export const interactiveExample = {
  html: '<div class="stage"><div id="ball"></div></div>',
  css: ".stage { height: 220px; display: grid; place-items: center; }\n#ball { width: 36px; height: 36px; border-radius: 50%; background: #e06d3b; }",
  javascript:
    'const ball = document.querySelector("#ball");\nif (!matchMedia("(prefers-reduced-motion: reduce)").matches) {\n  ball.animate([{ transform: "translateX(-80px)" }, { transform: "translateX(80px)" }], { duration: 1600, iterations: 1, fill: "forwards", easing: "ease-in-out" });\n}',
};

// Used only inside an opaque-origin sandbox. Never insert this in the parent DOM.
export function buildInteractiveDocument(
  html: string,
  css: string,
  javascript: string,
  mode: "animation" | "orbit3d" = "animation",
) {
  const cssLiteral = JSON.stringify(css).replace(/</g, "\\u003c");
  const script = javascript.replace(/<\/script/gi, "<\\/script");
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; font-src 'none'; media-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:16px;font:14px/1.5 system-ui;background:#0b0b0e;color:#f3f3f5}*{box-sizing:border-box}canvas,svg,img{max-width:100%}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body>${mode === "orbit3d" ? '<canvas id="mathos-orbit" tabindex="0" role="img" aria-label="Interactive 3D object. Drag or use arrow keys to rotate." style="display:block;width:100%;height:calc(100vh - 32px);touch-action:none;cursor:grab"></canvas>' : ""}${html}<script>const customStyle=document.createElement('style');customStyle.textContent=${cssLiteral};document.head.append(customStyle);window.addEventListener('error',function(event){const message=document.createElement('pre');message.setAttribute('role','alert');message.textContent='Animation error: '+event.message;document.body.append(message);});</script><script>${mode === "orbit3d" ? `(${startOrbit.toString()})(document.getElementById("mathos-orbit"));` : ""}</script><script>${script}</script></body></html>`;
}
