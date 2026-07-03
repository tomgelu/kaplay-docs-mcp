// Smoke test: spawn server.js over stdio and exercise every tool.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const client = new Client({ name: "test", version: "0.0.1" });
await client.connect(
  new StdioClientTransport({ command: process.execPath, args: ["server.js"] }),
);

const tools = await client.listTools();
console.log("TOOLS:", tools.tools.map((t) => t.name).join(", "));

const show = (label, res) => {
  const text = res.content[0].text;
  console.log(`\n=== ${label} (${text.length} chars${res.isError ? ", ERROR" : ""}) ===`);
  console.log(text.slice(0, 500));
};

show("list_guides", await client.callTool({ name: "list_guides", arguments: {} }));
show(
  "search_api 'sprite'",
  await client.callTool({ name: "search_api", arguments: { query: "sprite" } }),
);
show(
  "read_guide components",
  await client.callTool({
    name: "read_guide",
    arguments: { file: "getting_started/components.mdx" },
  }),
);
show(
  "get_api_docs loadSprite",
  await client.callTool({ name: "get_api_docs", arguments: { symbol: "loadSprite" } }),
);
show(
  "read_guide bad path",
  await client.callTool({ name: "read_guide", arguments: { file: "nope.mdx" } }),
);

await client.close();
