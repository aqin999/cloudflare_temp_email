import { sanitizeHtml } from "./sanitize";

export type RemoteImageMode = "allow" | "block";

const TRANSPARENT_PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";

function escapeScriptJson(value: string) {
  return JSON.stringify(value).replace(/<\/script/gi, "<\\/script");
}

function buildImageFallbackScript() {
  return `<script id="frontend-next-mail-image-fallback">
(function(){
  function toHttps(url){ return typeof url === "string" && url.indexOf("http://") === 0 ? "https://" + url.slice(7) : ""; }
  function bind(img){
    if (!img || img.__mailImageFallbackBound) return;
    img.__mailImageFallbackBound = true;
    var triedHttps = false;
    img.addEventListener("error", function(){
      var src = img.getAttribute("src") || "";
      var original = img.getAttribute("data-original-src") || src;
      var httpsUrl = toHttps(original || src);
      if (httpsUrl && !triedHttps && src !== httpsUrl) {
        triedHttps = true;
        img.removeAttribute("srcset");
        img.setAttribute("src", httpsUrl);
      }
    });
  }
  function init(){ Array.prototype.forEach.call(document.images || [], bind); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
</script>`;
}

function isRemoteImageUrl(value: string) {
  return /^(?:https?:)?\/\//i.test(value.trim());
}

function normalizeUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  // 只补全协议相对地址。不要把 http 强制改 https，也不要默认走代理；
  // 邮件 CDN 经常依赖原始 URL，过度改写会导致原本能显示的图片失效。
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  return trimmed;
}

function normalizeSrcset(value: string, remoteImages: RemoteImageMode) {
  if (remoteImages === "block") return "";
  return value
    .split(",")
    .map((part) => {
      const tokens = part.trim().split(/\s+/);
      if (!tokens[0]) return part;
      tokens[0] = normalizeUrl(tokens[0]);
      return tokens.join(" ");
    })
    .join(", ");
}

function normalizeCssUrls(value: string, remoteImages: RemoteImageMode) {
  return value.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (_match, quote: string, rawUrl: string) => {
    const nextUrl = normalizeUrl(rawUrl.trim());
    if (remoteImages === "block" && isRemoteImageUrl(nextUrl)) return "none";
    const safeQuote = quote || "'";
    return `url(${safeQuote}${nextUrl}${safeQuote})`;
  });
}

function normalizeMailImageSources(html: string, remoteImages: RemoteImageMode) {
  if (typeof window === "undefined") {
    return html
      .replace(/(<(?:img|source)\b[^>]*?\s(?:src|srcset)=["'])\/\//gi, "$1https://")
      .replace(/url\((['"]?)\/\//gi, "url($1https://");
  }

  const template = document.createElement("template");
  template.innerHTML = html;

  template.content.querySelectorAll<HTMLImageElement | HTMLSourceElement>("img,source").forEach((node) => {
    const src = node.getAttribute("src");
    if (src) {
      const nextSrc = normalizeUrl(src);
      if (remoteImages === "block" && isRemoteImageUrl(nextSrc)) {
        node.setAttribute("data-remote-src", nextSrc);
        node.setAttribute("src", TRANSPARENT_PIXEL);
      } else {
        node.setAttribute("src", nextSrc);
      }
    }

    const srcset = node.getAttribute("srcset");
    if (srcset) {
      const nextSrcset = normalizeSrcset(srcset, remoteImages);
      if (nextSrcset) node.setAttribute("srcset", nextSrcset);
      else node.removeAttribute("srcset");
    }
  });

  template.content.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
    if (!img.getAttribute("alt")) img.setAttribute("alt", "");
  });

  template.content.querySelectorAll<HTMLAnchorElement | HTMLAreaElement>("a[href],area[href]").forEach((node) => {
    const href = node.getAttribute("href");
    if (href) node.setAttribute("href", normalizeUrl(href));
  });

  template.content.querySelectorAll<HTMLElement>("*[background],*[poster]").forEach((node) => {
    for (const attrName of ["background", "poster"]) {
      const value = node.getAttribute(attrName);
      if (!value) continue;
      const nextUrl = normalizeUrl(value);
      if (remoteImages === "block" && isRemoteImageUrl(nextUrl)) node.removeAttribute(attrName);
      else node.setAttribute(attrName, nextUrl);
    }
  });

  template.content.querySelectorAll<HTMLElement>("[style]").forEach((node) => {
    const style = node.getAttribute("style");
    if (style && /url\(/i.test(style)) node.setAttribute("style", normalizeCssUrls(style, remoteImages));
  });

  return template.innerHTML;
}

function normalizeProtocolRelativeUrls(html: string) {
  return html
    .replace(/(<(?:img|source|script|link)\b[^>]*?\s(?:src|href|srcset)=["'])\/\//gi, "$1https://")
    .replace(/url\((["']?)\/\//gi, "url($1https://");
}

function annotateOriginalImageSources(html: string) {
  return html.replace(/<img\b[^>]*>/gi, (tag) => {
    if (/\sdata-original-src\s*=/i.test(tag)) return tag;
    const src = tag.match(/\ssrc\s*=\s*(["'])(.*?)\1/i);
    if (!src?.[2]) return tag;
    const original = src[2].startsWith("//") ? `https:${src[2]}` : src[2];
    return tag.replace(/>$/, ` data-original-src=${escapeScriptJson(original)}>`);
  });
}

function injectHead(html: string, fitWidth = false, darkMode = false, compat = false, imageFallback = false) {
  const fitStyle = fitWidth
    ? compat
      ? `<style id="frontend-next-mail-fit">
html,body{overflow-x:auto!important;}
pre{white-space:pre-wrap!important;word-break:break-word!important;}
</style>`
      : `<style id="frontend-next-mail-fit">
html,body{max-width:100%!important;overflow-x:auto!important;}
img,video,canvas,svg{max-width:100%!important;height:auto!important;}
table{max-width:100%!important;}
pre{white-space:pre-wrap!important;word-break:break-word!important;}
</style>`
    : "";
  const themeStyle = darkMode ? `<style id="frontend-next-mail-theme">
html,body{background:#020617!important;color:#e5e7eb!important;color-scheme:dark!important;}
a{color:#7dd3fc!important;}
pre,code{background:#0f172a!important;color:#e5e7eb!important;}
blockquote{border-left-color:#334155!important;color:#cbd5e1!important;}
table,td,th{border-color:#334155!important;}
</style>` : `<style id="frontend-next-mail-theme">html,body{background:#fff;color-scheme:light;}</style>`;
  const imageStyle = compat ? "" : `<style id="frontend-next-mail-image-compat">
img{border:0!important;outline:none!important;text-decoration:none!important;max-width:100%;height:auto;object-fit:contain;}
img[width][height]{height:auto!important;}
img[style*="width"][style*="height"]{object-fit:contain!important;}
img[data-remote-src]{display:inline-block;min-width:1px;min-height:1px;background:transparent;border:0!important;}
img[src^="cid:"]{min-width:1px;min-height:1px;}
</style>`;
  const fallbackScript = imageFallback ? buildImageFallbackScript() : "";
  const headPatch = `<meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><base target="_blank" />${themeStyle}${imageStyle}${fitStyle}${fallbackScript}`;
  if (/<head[\s>]/i.test(html)) {
    return html.replace(/<head([^>]*)>/i, `<head$1>${headPatch}`);
  }
  if (/<html[\s>]/i.test(html)) {
    return html.replace(/<html([^>]*)>/i, `<html$1><head>${headPatch}</head>`);
  }
  return `<!doctype html><html><head>${headPatch}</head><body>${html}</body></html>`;
}

export function buildMailHtmlDocument(html: string, options: { fitWidth?: boolean; darkMode?: boolean; remoteImages?: RemoteImageMode } = {}) {
  const remoteImages = options.remoteImages || "allow";
  return injectHead(normalizeMailImageSources(sanitizeHtml(html || ""), remoteImages), Boolean(options.fitWidth), Boolean(options.darkMode), false, remoteImages === "allow");
}

export function buildMailHtmlCompatDocument(html: string, options: { fitWidth?: boolean; darkMode?: boolean } = {}) {
  // 兼容旧版渲染：默认加载远程图片时不清洗、不重组邮件 DOM。
  // 仍注入最小 head/base，保持 srcDoc 中远程图片加载稳定；但 compat 模式不覆盖邮件自己的图片尺寸。
  const source = annotateOriginalImageSources(normalizeProtocolRelativeUrls(html || ""));
  return injectHead(source, Boolean(options.fitWidth), Boolean(options.darkMode), true, true);
}
