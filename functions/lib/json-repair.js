/**
 * Gemini's JSON mode still emits LaTeX with single backslashes. "\cos" is invalid JSON, and
 * "\frac" / "\times" / "\beta" / "\right" parse "fine" but turn into control characters.
 * Keep every real JSON escape; double the backslash for anything that is really LaTeX.
 * \n is always treated as a newline (so \nu, \neq written unescaped stay broken; rare).
 */
function repairJsonEscapes(s) {
  return s.replace(/\\(u[0-9a-fA-F]{4}|[\s\S])/g, (m, e, i) => {
    if (e.length === 5 || e === "\\" || e === '"' || e === "/" || e === "n") return m;
    if ("bfrt".includes(e) && !/[a-zA-Z]/.test(s[i + 2] || "")) return m; // a real \t, \r, ...
    return "\\" + m;
  });
}

/** Returns parse-safe JSON text, or null if it still is not valid JSON. */
function cleanJsonText(raw) {
  const fixed = repairJsonEscapes(String(raw).trim());
  try {
    JSON.parse(fixed);
    return fixed;
  } catch {
    return null;
  }
}

module.exports = { repairJsonEscapes, cleanJsonText };
