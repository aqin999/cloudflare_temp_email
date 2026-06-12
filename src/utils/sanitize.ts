import DOMPurify from "dompurify";

const SAFE_DATA_IMAGE = /^data:image\//i;
const SAFE_URI = /^(?:(?:https?|mailto|tel|blob):|cid:|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i;

function isSafeUri(value: string) {
  const trimmed = value.trim();
  if (trimmed.toLowerCase().startsWith("data:image/")) return SAFE_DATA_IMAGE.test(trimmed);
  return SAFE_URI.test(trimmed);
}

export function sanitizeHtml(html: string) {
  if (typeof window === "undefined") return html;
  const clean = DOMPurify.sanitize(html, {
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form", "input", "button", "textarea", "select", "template", "noscript"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "onmouseenter", "onmouseleave", "onfocus", "onblur", "onchange", "onsubmit"],
    ADD_ATTR: ["target", "rel", "src", "srcset", "width", "height", "alt", "title", "loading", "decoding", "referrerpolicy", "background", "poster", "href"],
    ADD_URI_SAFE_ATTR: ["src", "srcset", "background", "poster", "href"],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel|blob):|data:image\/|cid:|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i,
    ALLOW_UNKNOWN_PROTOCOLS: false,
  });
  const template = document.createElement("template");
  template.innerHTML = clean;
  template.content.querySelectorAll("a[href]").forEach((node) => {
    const href = node.getAttribute("href") || "";
    if (!isSafeUri(href)) node.removeAttribute("href");
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noreferrer noopener");
  });
  template.content.querySelectorAll("img[src],source[src],td[background],table[background],v\\:fill[src],*[poster]").forEach((node) => {
    for (const attrName of ["src", "background", "poster"]) {
      const value = node.getAttribute(attrName) || "";
      if (value && !isSafeUri(value)) node.removeAttribute(attrName);
    }
  });
  template.content.querySelectorAll("*[srcset]").forEach((node) => {
    const srcset = node.getAttribute("srcset") || "";
    const allSafe = srcset.split(",").every((part) => {
      const url = part.trim().split(/\s+/)[0] || "";
      return !url || isSafeUri(url);
    });
    if (!allSafe) node.removeAttribute("srcset");
  });
  template.content.querySelectorAll("*").forEach((node) => {
    for (const attr of Array.from(node.attributes)) {
      if (/^on/i.test(attr.name)) node.removeAttribute(attr.name);
    }
  });
  return template.innerHTML;
}

export function stripHtml(html: string) {
  if (typeof window === "undefined") return html.replace(/<[^>]+>/g, " ");
  const el = document.createElement("div");
  el.innerHTML = html;
  el.querySelectorAll("script,style,noscript,template").forEach((node) => node.remove());
  return (el.textContent || "").replace(/\s+/g, " ").trim();
}
