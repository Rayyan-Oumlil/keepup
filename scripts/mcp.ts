// MCP server over stdio, so a coding agent can read your screens. Read-only.
// Register once (use the full path of this folder):
//   claude mcp add keepup -- node <keepup>/node_modules/tsx/dist/cli.mjs --tsconfig <keepup>/tsconfig.json <keepup>/scripts/mcp.ts
import { fileURLToPath } from "node:url";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createMcpServer } from "@/lib/mcp/server";
import { createProjectStore } from "@/lib/server/projects";

// The agent starts this from its own project, so the data folder cannot be relative to that.
const data = process.env.KEEPUP_DATA_DIR || fileURLToPath(new URL("../data", import.meta.url));

await createMcpServer(createProjectStore(data)).connect(new StdioServerTransport());
