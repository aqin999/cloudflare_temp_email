export function formatDate(value?: string) {
  if (!value) return "";
  const date = new Date(`${value} UTC`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function getInitial(value?: string) {
  return (value || "?").trim().charAt(0).toUpperCase() || "?";
}

export function extractAddress(source?: string) {
  if (!source) return "";
  return source.match(/<([^>]+)>/)?.[1] || source;
}

export function extractName(source?: string) {
  if (!source) return "Unknown";
  const match = source.match(/^\s*(.*?)\s*<([^>]+)>/);
  const name = match?.[1]?.replace(/^"|"$/g, "").trim();
  return name || match?.[2] || source;
}
