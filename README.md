# kaplay-docs-mcp

MCP server exposing the KAPLAY (v3001.0.19) documentation described in `../docs.md`.
Content is fetched live from the official sources and cached on disk in `./cache`.

## Tools

| Tool | Purpose |
|---|---|
| `list_guides` | List all official guides grouped by category, with file paths. |
| `read_guide` | Fetch the full MDX/Markdown text of a guide (e.g. `getting_started/components.mdx`). |
| `search_api` | Case-insensitive substring search over the API reference symbol index. |
| `get_api_docs` | Extract the TypeScript declaration + JSDoc (with examples) for an exact symbol name from `doc.d.ts`. |

## Run / test

```sh
node server.js          # runs on stdio (normally launched by the MCP client)
node test-client.mjs    # smoke test that exercises every tool
```

Registered in the project's `.mcp.json` as `kaplay-docs`. To refresh cached docs
(e.g. after a KAPLAY release), delete the `cache/` folder and bump
`KAPLAY_VERSION` in `server.js` if needed.
