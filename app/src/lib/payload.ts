/** Connector payloads may be an object, a JSON string, or MCP content blocks. Normalise to the parsed value. */
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null;
export function normalisePayload(v: unknown): unknown {
  if (typeof v === "string") { try { return normalisePayload(JSON.parse(v)); } catch { return v; } }
  if (isObj(v) && Array.isArray(v.content)) {
    const t = v.content.find((c): c is Obj => isObj(c) && typeof c.text === "string");
    if (t) return normalisePayload(t.text);
  }
  return v;
}
