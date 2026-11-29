import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The JSON schema adds this one tool. It only returns the answer and cannot read anything.
const ALLOWED_TOOLS = new Set(["StructuredOutput"]);

export type RunResult = { ok: true; output: unknown } | { ok: false; error: string };

export function buildArgs(model: string, systemPrompt: string, jsonSchema: string): string[] {
  return [
    "-p",
    "--safe-mode",
    "--tools",
    "",
    "--strict-mcp-config",
    // User settings can add a server-side advisor tool, which safe mode leaves on.
    "--setting-sources",
    "",
    "--disable-slash-commands",
    "--no-session-persistence",
    "--model",
    model,
    "--system-prompt",
    systemPrompt,
    "--json-schema",
    jsonSchema,
    "--input-format",
    "stream-json",
    "--output-format",
    "stream-json",
    "--verbose",
  ];
}

export function userMessage(text: string, png?: Buffer): string {
  const content: unknown[] = [{ type: "text", text }];
  if (png) {
    content.unshift({
      type: "image",
      source: { type: "base64", media_type: "image/png", data: png.toString("base64") },
    });
  }
  return `${JSON.stringify({ type: "user", message: { role: "user", content } })}\n`;
}

type Event = {
  type?: string;
  subtype?: string;
  tools?: string[];
  mcp_servers?: unknown[];
  is_error?: boolean;
  structured_output?: unknown;
  modelUsage?: Record<string, unknown>;
  message?: { content?: { type?: string; name?: string }[] | string };
};

// Fails the run unless the session proves it had no way to open a file.
export function parseStream(stdout: string, model: string): RunResult {
  const events: Event[] = [];
  for (const line of stdout.split("\n")) {
    if (!line.trim()) continue;
    try {
      events.push(JSON.parse(line) as Event);
    } catch {
      return { ok: false, error: "Output line is not JSON" };
    }
  }
  const inits = events.filter((e) => e.type === "system" && e.subtype === "init");
  const results = events.filter((e) => e.type === "result");
  if (inits.length > 1 || results.length > 1) return { ok: false, error: "More than one session or result" };
  const [init] = inits;
  if (!init || !Array.isArray(init.tools) || !Array.isArray(init.mcp_servers)) {
    return { ok: false, error: "No session report of tools and MCP servers" };
  }
  const extra = init.tools.filter((t) => !ALLOWED_TOOLS.has(t));
  if (extra.length) return { ok: false, error: `Session had tools: ${extra.join(", ")}` };
  if (init.mcp_servers.length) return { ok: false, error: "Session had MCP servers" };
  for (const e of events) {
    const content = e.message?.content;
    if (!Array.isArray(content)) continue;
    const used = content.find((c) => c.type?.endsWith("tool_use") && !(c.type === "tool_use" && ALLOWED_TOOLS.has(c.name ?? "")));
    if (used) return { ok: false, error: `Model used a tool: ${used.name}` };
  }
  const [result] = results;
  if (!result || result.is_error !== false || result.structured_output === undefined) {
    return { ok: false, error: `Run failed (${result?.subtype ?? "no result"})` };
  }
  const others = Object.keys(result.modelUsage ?? {}).filter((m) => m !== model);
  if (!result.modelUsage?.[model] || others.length) {
    return { ok: false, error: `Expected only ${model}, saw: ${Object.keys(result.modelUsage ?? {}).join(", ") || "none"}` };
  }
  return { ok: true, output: result.structured_output };
}

function claudeBinary(): string {
  // npm installs a shell shim on Windows, which cannot be spawned directly.
  if (process.platform === "win32" && process.env.APPDATA) {
    const exe = join(process.env.APPDATA, "npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe");
    if (existsSync(exe)) return exe;
  }
  return "claude";
}

export async function runClaude(
  model: string,
  systemPrompt: string,
  jsonSchema: string,
  input: string,
  // Receives everything the process printed, even from a failed or timed out run.
  keep: (stdout: string) => void = () => {},
  timeoutMs = 600_000,
): Promise<RunResult> {
  const args = buildArgs(model, systemPrompt, jsonSchema);
  const cwd = await mkdtemp(join(tmpdir(), "catalog-factory-run-"));
  const env = { ...process.env };
  // Runs use the local Claude Code sign-in, never a key or another endpoint.
  for (const name of Object.keys(env)) if (name.startsWith("ANTHROPIC_")) delete env[name];
  try {
    const stdout = await new Promise<string>((resolve, reject) => {
      const child = spawn(claudeBinary(), args, { cwd, env, timeout: timeoutMs });
      let out = "";
      let err = "";
      child.stdout.setEncoding("utf8").on("data", (d: string) => (out += d));
      child.stderr.setEncoding("utf8").on("data", (d: string) => (err += d));
      child.on("error", reject);
      child.on("close", (code) => {
        try {
          keep(out);
        } catch (e) {
          console.error(`Could not keep the raw output: ${String(e)}`);
        }
        if (code === 0) resolve(out);
        else reject(new Error(`claude exited ${code}: ${err.slice(0, 500)}`));
      });
      // An early exit closes the pipe. The exit code reports the failure, so the write error is ignored.
      child.stdin.on("error", () => {});
      child.stdin.end(input);
    });
    return parseStream(stdout, model);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  } finally {
    // A busy temp folder on Windows must not replace a finished result with an error.
    await rm(cwd, { recursive: true, force: true }).catch(() => {});
  }
}
