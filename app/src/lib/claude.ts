/**
 * Typed access to window.claude (runtime contract 0.2.103).
 * Every use() can return null: callers must design for absence (CLAUDE.md).
 * Shapes below are deliberately minimal. Unverified shapes are marked UNVERIFIED
 * and are checked on first real run in the artifact.
 */
export interface DocRef {
  get(): Promise<{ exists?: boolean; data?: () => unknown } | unknown>;
  set(value: unknown): Promise<unknown>;
}
export interface Db {
  doc(path: string): DocRef;
  collection(path: string): { doc(id: string): DocRef; get?(): Promise<unknown> }; // collection.get() shape UNVERIFIED
}
export interface Profile { name?: string; email?: string; title?: string }
export interface UserCap {
  id(): Promise<string>;
  isOwner?(): Promise<boolean>;
  me?(): Promise<Profile & { id?: string }>;
  profiles?(ids: string[]): Promise<Record<string, Profile>>;
}
export interface McpCap {
  callTool(server: string, tool: string, input?: unknown): Promise<{ payload?: unknown } & Record<string, unknown>>;
  listTools?(server?: string): Promise<unknown>; // UNVERIFIED shape
}
export interface DownloadsCap { save(file: { filename: string; data: string }): Promise<unknown> } // data type UNVERIFIED
export interface SampleOpts { signal?: AbortSignal; modelTier?: "quick" | "default" | "complex"; cache?: boolean }
export interface SampleError { code: string; message?: string; text?: string }
/** `sample` asks Claude on the viewer's own account (runtime contract 0.2.103). It rejects with a SampleError. */
export interface SampleCap {
  (input: string, o?: SampleOpts): Promise<{ text: string; truncated: boolean }>;
  json<T = unknown>(input: string, o?: SampleOpts): Promise<T>;
}
interface Caps { db: Db; user: UserCap; mcp: McpCap; downloads: DownloadsCap; sample: SampleCap }

declare global {
  interface Window { claude?: { use<K extends keyof Caps>(name: K): Promise<Caps[K] | null> } }
}

export async function use<K extends keyof Caps>(name: K): Promise<Caps[K] | null> {
  try {
    return (await window.claude?.use(name)) ?? null;
  } catch {
    return null;
  }
}

/** Salesforce display name as declared in the manifest (4.6). Confirm with listTools(). */
export const SALESFORCE = "Salesforce (Read only)";

/** Connector display names as declared in the manifest (4.6). Confirm with listTools() before publishing. */
export const GMAIL = "Gmail";
