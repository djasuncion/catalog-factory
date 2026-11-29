import { describe, expect, test } from "vitest";
import { buildArgs, parseStream, userMessage } from "../../src/pipeline/claude";
import { readJsonSchema, readPromptHash } from "../../src/pipeline/run";

const MODEL = "model-a";
const init = (tools: string[] = ["StructuredOutput"], mcp: unknown[] = []) => ({
  type: "system",
  subtype: "init",
  tools,
  mcp_servers: mcp,
});
const said = (...content: unknown[]) => ({ type: "assistant", message: { content } });
const done = (extra: Record<string, unknown> = {}) => ({
  type: "result",
  subtype: "success",
  is_error: false,
  structured_output: { a: 1 },
  modelUsage: { [MODEL]: {} },
  ...extra,
});
const run = (...events: unknown[]) => parseStream(events.map((e) => JSON.stringify(e)).join("\n"), MODEL);
const answer = said({ type: "tool_use", name: "StructuredOutput" });

describe("isolation", () => {
  test("the flags give the model no tools, settings, skills or MCP servers", () => {
    const args = buildArgs(MODEL, "system", "{}");
    const after = (flag: string) => args[args.indexOf(flag) + 1];
    for (const flag of ["--safe-mode", "--strict-mcp-config", "--no-session-persistence", "--disable-slash-commands"]) {
      expect(args).toContain(flag);
    }
    expect(after("--tools")).toBe("");
    expect(after("--setting-sources")).toBe("");
    expect(after("--model")).toBe(MODEL);
    expect(args).not.toContain("--mcp-config");
    expect(args).not.toContain("--add-dir");
  });

  test("a clean run returns the structured output", () => {
    expect(run(init(), answer, done())).toEqual({ ok: true, output: { a: 1 } });
  });

  test.each([
    ["a file tool in the session", [init(["Read", "StructuredOutput"]), answer, done()]],
    ["an MCP server", [init(["StructuredOutput"], [{ name: "x" }]), answer, done()]],
    ["no session report", [answer, done()]],
    ["a tool call", [init(), said({ type: "tool_use", name: "Bash" }), done()]],
    ["a server tool such as an advisor", [init(), said({ type: "server_tool_use", name: "advisor" }), done()]],
    ["a second model", [init(), answer, done({ modelUsage: { [MODEL]: {}, "model-b": {} } })]],
    ["no model report", [init(), answer, done({ modelUsage: undefined })]],
    ["an error result", [init(), done({ is_error: true })]],
    ["no structured output", [init(), done({ structured_output: undefined })]],
    ["no result", [init(), answer]],
    ["a second session report", [init(), init(["Read"]), answer, done()]],
    ["a second result", [init(), answer, done(), done()]],
    ["a result without a success flag", [init(), answer, done({ is_error: undefined })]],
  ])("fails on %s", (_, events) => {
    expect(run(...events).ok).toBe(false);
  });

  test("fails on output that is not JSON", () => {
    expect(parseStream("boom", MODEL).ok).toBe(false);
  });
});

describe("reader request", () => {
  test("sends the image before the text", () => {
    const message = JSON.parse(userMessage("hi", Buffer.from("png")));
    expect(message.message.content.map((c: { type: string }) => c.type)).toEqual(["image", "text"]);
  });

  test("the schema is plain JSON schema and the prompt hash is stable", () => {
    expect(JSON.parse(readJsonSchema())).toMatchObject({ type: "object", required: ["rows", "notes"] });
    expect(readPromptHash()).toMatch(/^[0-9a-f]{64}$/);
    expect(readPromptHash()).toBe(readPromptHash());
  });
});
