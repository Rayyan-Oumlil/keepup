// Stands in for the Claude Code program: the request text picks what happens.
const args = process.argv.slice(2);
const line = (event) => process.stdout.write(`${JSON.stringify(event)}\n`);
const delta = (text, type = "text_delta") =>
  line({ type: "stream_event", event: { type: "content_block_delta", delta: type === "text_delta" ? { type, text } : { type, thinking: text } }, parent_tool_use_id: null });
const init = (apiKeySource = "none") => line({ type: "system", subtype: "init", apiKeySource });
const result = (extra = {}) => line({ type: "result", subtype: "success", is_error: false, stop_reason: "end_turn", ...extra });

if (args[0] === "auth") {
  const method = process.env.FAKE_AUTH ?? "claude.ai";
  line({ loggedIn: method !== "none", authMethod: method, subscriptionType: "pro", email: "someone@example.com" });
  process.exit(method === "none" ? 1 : 0);
}

let input = "";
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  const { content } = JSON.parse(input).message;
  const request = content.find((block) => block.type === "text").text;
  if (request === "crash") {
    process.stderr.write("secret internal detail");
    process.exit(3);
  }
  init(request === "billed" ? "ANTHROPIC_API_KEY" : "none");
  if (request === "setup") {
    delta(JSON.stringify({
      args,
      kinds: content.map((block) => block.type),
      keys: Object.keys(process.env).filter((key) => /^(ANTHROPIC|CLAUDE)/.test(key)),
      thinking: process.env.MAX_THINKING_TOKENS ?? null,
      maxOutput: process.env.CLAUDE_CODE_MAX_OUTPUT_TOKENS,
      cwd: process.cwd(),
    }));
    return result();
  }
  if (request === "pid") return delta(String(process.pid)), result();
  if (request === "limit") {
    line({ type: "rate_limit_event", rate_limit_info: { status: "rejected", resetsAt: 1798402200 } });
    return result({ is_error: true, result: "You've hit your limit" });
  }
  if (request === "logged out") return result({ is_error: true, result: "Not logged in · Please run /login" });
  if (request === "cut") return delta("<p>half"), result({ stop_reason: "max_tokens" });
  if (request === "hang") {
    delta(String(process.pid));
    return void setInterval(() => {}, 1000);
  }
  delta("hmm", "thinking_delta");
  delta("<main>");
  delta("</main>");
  result();
});
