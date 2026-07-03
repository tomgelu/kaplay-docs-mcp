#!/usr/bin/env node
/**
 * kaplay-docs-mcp — MCP server exposing KAPLAY documentation.
 *
 * Sources (see docs.md in the parent project):
 *   - Guides:  https://raw.githubusercontent.com/kaplayjs/kaplay-site/main/guides/en/<path>
 *   - API .d.ts: https://unpkg.com/kaplay@3001.0.19/dist/doc.d.ts
 *
 * Fetched content is cached on disk under ./cache next to this file.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const KAPLAY_VERSION = "3001.0.19";
const GUIDE_RAW_BASE =
  "https://raw.githubusercontent.com/kaplayjs/kaplay-site/main/guides/en/";
const DOC_DTS_URL = `https://unpkg.com/kaplay@${KAPLAY_VERSION}/dist/doc.d.ts`;

const CACHE_DIR = join(dirname(fileURLToPath(import.meta.url)), "cache");

// ---------------------------------------------------------------------------
// Guide inventory (from the official kaplay-site guides/en source tree)
// ---------------------------------------------------------------------------

const GUIDES = {
  getting_started: [
    { title: "Installation", file: "getting_started/install.mdx" },
    { title: "Basic Concepts", file: "getting_started/basic_concepts.mdx" },
    { title: "Game Objects", file: "getting_started/game_objects.mdx" },
    { title: "Components", file: "getting_started/components.mdx" },
    { title: "Tags", file: "getting_started/tags.mdx" },
    { title: "Events", file: "getting_started/events.mdx" },
    { title: "Scenes", file: "getting_started/scenes.mdx" },
    { title: "Sprites", file: "getting_started/sprites.mdx" },
    { title: "Sounds", file: "getting_started/sounds.mdx" },
    { title: "Publishing", file: "getting_started/publishing.mdx" },
  ],
  concepts: [
    { title: "Debug Mode", file: "concepts/debug_mode.mdx" },
    { title: "Fake Mouse", file: "concepts/fake_mouse.mdx" },
    { title: "Input / Buttons API", file: "concepts/input.mdx" },
    { title: "Pausing", file: "concepts/pausing.mdx" },
    { title: "Prefabs", file: "concepts/prefabs.mdx" },
    { title: "Video", file: "concepts/video.mdx" },
  ],
  advanced: [
    { title: "AI", file: "advanced/ai.mdx" },
    { title: "Animation", file: "advanced/animation.mdx" },
    { title: "Canvas", file: "advanced/canvas.mdx" },
    { title: "Optimization", file: "advanced/optimization.mdx" },
    { title: "Particles", file: "advanced/particles.mdx" },
    { title: "Pathfinding", file: "advanced/pathfinding.mdx" },
    { title: "Physics", file: "advanced/physics.mdx" },
    { title: "Picture", file: "advanced/picture.mdx" },
    { title: "Shaders", file: "advanced/shaders.mdx" },
  ],
  integrations: [
    {
      title: "Multiplayer with Colyseus",
      file: "integrations/0_multiplayer_with_colyseus.mdx",
    },
    { title: "Crew", file: "integrations/crew.mdx" },
  ],
  expanding_kaplay: [
    {
      title: "Custom Components",
      file: "expanding_kaplay/custom_components.mdx",
    },
    { title: "Plugins", file: "expanding_kaplay/plugins.mdx" },
  ],
  misc: [
    { title: "Guide on Guides", file: "misc/guide-on-guides.mdx" },
    { title: "Basic Knowledge", file: "misc/knowledge.md" },
    { title: "Migrating to v3001", file: "misc/migration-3001.md" },
    { title: "Migrating to v4000", file: "misc/migration-4000.mdx" },
  ],
  making_your_first_game: [
    {
      title: "Creating your first game",
      file: "making_your_first_game/creating_your_first_game.mdx",
    },
  ],
};

// ---------------------------------------------------------------------------
// API symbol index (from the official API Reference page for 3001.0.19)
// ---------------------------------------------------------------------------

const API_INDEX = {
  Start: ["kaplay", "quit", "KAPLAYOpt"],
  Assets: [
    "loadRoot", "loadSprite", "loadSpriteAtlas", "loadAseprite", "loadPedit",
    "loadBean", "loadJSON", "loadSound", "loadMusic", "loadFont",
    "loadBitmapFont", "loadShader", "loadShaderURL", "load", "loadProgress",
    "getSprite", "getSound", "getFont", "getBitmapFont", "getShader",
    "getAsset", "Asset", "SpriteData", "SoundData",
  ],
  "Game Obj": [
    "add", "make", "readd", "get", "query", "destroy", "destroyAll",
    "GameObjRaw", "GameObj", "GameObjID",
  ],
  Components: [
    "pos", "scale", "rotate", "color", "opacity", "sprite", "text", "polygon",
    "rect", "circle", "uvquad", "area", "anchor", "z", "outline", "particles",
    "body", "surfaceEffector", "areaEffector", "pointEffector",
    "platformEffector", "buoyancyEffector", "constantForce", "doubleJump",
    "move", "offscreen", "follow", "shader", "textInput", "timer", "fixed",
    "stay", "health", "lifespan", "named", "state", "fadeIn", "mask",
    "drawon", "tile", "agent", "animate", "serializeAnimation", "sentry",
    "patrol", "pathfinder", "Comp",
  ],
  "Component Types": [
    "CircleComp", "CircleCompOpt", "ColorComp", "MaskComp", "OpacityComp",
    "OutlineComp", "ParticlesOpt", "ParticlesComp", "PolygonComp",
    "PolygonCompOpt", "RectComp", "RectCompOpt", "ShaderComp", "SpriteComp",
    "SpriteCompOpt", "TextComp", "TextCompOpt", "UVQuadComp", "AgentComp",
    "AgentCompOpt", "FixedComp", "PosComp", "SentryComp", "SentryCompOpt",
    "TileComp", "TileCompOpt", "HealthComp", "LifespanCompOpt", "NamedComp",
    "StateComp", "StayComp", "TextInputComp", "TimerComp", "AreaComp",
    "AreaCompOpt", "BodyComp", "BodyCompOpt", "DoubleJumpComp", "AnchorComp",
    "FollowComp", "LayerComp", "OffScreenComp", "OffScreenCompOpt",
    "RotateComp", "ScaleComp", "ZComp", "MergeComps", "CompList", "EmptyComp",
    "LevelComp",
  ],
  Scene: ["getSceneName", "scene", "go", "layers"],
  Input: [
    "onGamepadConnect", "onGamepadDisconnect", "onClick", "onKeyDown",
    "onKeyPress", "onKeyPressRepeat", "onKeyRelease", "onCharInput",
    "onMouseDown", "onMousePress", "onMouseRelease", "onMouseMove",
    "onTouchStart", "onTouchMove", "onTouchEnd", "onScroll",
    "onGamepadButtonDown", "onGamepadButtonPress", "onGamepadButtonRelease",
    "onGamepadStick", "onButtonPress", "onButtonRelease", "onButtonDown",
    "isTouchscreen", "mousePos", "mouseDeltaPos", "isKeyDown", "isKeyPressed",
    "isKeyPressedRepeat", "isKeyReleased", "isMouseDown", "isMousePressed",
    "isMouseReleased", "isMouseMoved", "isGamepadButtonPressed",
    "isGamepadButtonDown", "isGamepadButtonReleased", "isButtonPressed",
    "isButtonDown", "isButtonReleased", "getButton", "setButton",
    "pressButton", "releaseButton", "getGamepadStick",
    "getLastInputDeviceType", "charInputted", "Key", "MouseButton",
    "KGamepadButton", "GamepadStick",
  ],
  Events: [
    "trigger", "on", "onFixedUpdate", "onUpdate", "onDraw", "onAdd",
    "onDestroy", "onUse", "onUnuse", "onTag", "onUntag", "onLoad",
    "onLoadError", "onLoading", "onError", "onResize", "onCleanup",
    "onCollide", "onCollideUpdate", "onHover", "onHoverUpdate", "onHoverEnd",
    "onHide", "onShow", "onSceneLeave", "KEvent", "KEventHandler",
    "KEventController", "cancel", "GameObjEventMap",
  ],
  Info: [
    "width", "getTreeRoot", "height", "center", "dt", "fixedDt", "restDt",
    "time", "isFocused", "setBackground", "getBackground", "getGamepads",
    "setCursor", "getCursor", "setCursorLocked", "isCursorLocked",
    "setFullscreen", "isFullscreen", "canvas", "VERSION",
  ],
  Timer: ["wait", "loop", "TimerController", "TweenController"],
  Math: [
    "raycast", "vec2", "rgb", "hsl2rgb", "quad", "chance", "lerp", "tween",
    "easings", "easingSteps", "easingLinear", "easingCubicBezier", "map",
    "mapc", "wave", "deg2rad", "rad2deg", "clamp", "evaluateQuadratic",
    "evaluateQuadraticFirstDerivative", "evaluateQuadraticSecondDerivative",
    "evaluateBezier", "evaluateBezierFirstDerivative",
    "evaluateBezierSecondDerivative", "evaluateCatmullRom",
    "evaluateCatmullRomFirstDerivative", "curveLengthApproximation",
    "normalizedCurve", "testLinePoint", "testLineLine", "testLineCircle",
    "testRectRect", "testRectLine", "testRectPoint", "testCirclePolygon",
    "isConvex", "triangulate", "NavMesh", "Point", "Line", "Rect", "Circle",
    "Ellipse", "Polygon", "Vec2", "Color", "Mat4", "Quad", "RNG", "Vec2Args",
    "ShapeType", "RaycastHit", "RaycastResult", "UniformValue", "UniformKey",
    "Uniform", "LerpValue", "RNGValue", "Collision", "Edge", "EaseFuncs",
    "EaseFunc",
  ],
  Layer: ["layer"],
  Physics: [
    "onCollideEnd", "setGravity", "getGravity", "setGravityDirection",
    "getGravityDirection",
  ],
  Camera: [
    "setCamPos", "getCamPos", "setCamScale", "getCamScale", "setCamRot",
    "getCamRot", "getCamTransform", "shake", "flash", "camPos", "camScale",
    "camRot", "camFlash", "camTransform", "toScreen", "toWorld",
  ],
  Audio: ["play", "burp", "setVolume", "getVolume", "volume", "audioCtx"],
  Random: ["rand", "randi", "randSeed", "choose", "chooseMultiple", "shuffle"],
  Layers: ["setLayers", "getLayers", "getDefaultLayer"],
  Level: ["addLevel"],
  Data: [
    "getData", "setData", "screenshot", "download", "downloadText",
    "downloadJSON", "downloadBlob", "record", "Recording",
  ],
  Draw: [
    "drawSprite", "drawText", "drawRect", "drawLine", "drawLines",
    "drawCurve", "drawBezier", "drawTriangle", "drawCircle", "drawEllipse",
    "drawPolygon", "drawUVQuad", "drawFormattedText", "drawMasked",
    "drawSubtracted", "pushTransform", "popTransform", "pushTranslate",
    "pushScale", "pushRotate", "pushMatrix", "usePostEffect", "formatText",
    "makeCanvas", "DrawTextOpt", "TextAlign", "Cursor", "Anchor", "Shape",
  ],
  Debug: ["debug", "Debug"],
  Plugins: ["plug", "KAPLAYPlugin"],
  Constants: [
    "ASCII_CHARS", "LEFT", "RIGHT", "UP", "DOWN", "RED", "GREEN", "BLUE",
    "YELLOW", "MAGENTA", "CYAN", "WHITE", "BLACK",
  ],
  "Button Bindings": ["ButtonBinding", "ButtonsDef", "ButtonBindingDevice"],
  GFX: ["FrameBuffer", "Shader"],
  Options: [
    "CharTransform", "BoomOpt", "LevelOpt", "GetOpt", "QueryOpt",
    "PathFindOpt",
  ],
};

// ---------------------------------------------------------------------------
// Fetch + cache helpers
// ---------------------------------------------------------------------------

async function fetchCached(url, cacheKey) {
  const cachePath = join(CACHE_DIR, cacheKey);
  try {
    return await readFile(cachePath, "utf8");
  } catch {
    // cache miss — fetch below
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Fetch failed (${res.status} ${res.statusText}): ${url}`);
  }
  const text = await res.text();
  await mkdir(dirname(cachePath), { recursive: true });
  await writeFile(cachePath, text, "utf8");
  return text;
}

function allGuides() {
  return Object.entries(GUIDES).flatMap(([category, guides]) =>
    guides.map((g) => ({ category, ...g })),
  );
}

/**
 * Extract declaration blocks mentioning `symbol` from the doc.d.ts text.
 * Returns each match with its preceding JSDoc comment for context.
 */
function extractSymbolBlocks(dts, symbol, maxBlocks) {
  const lines = dts.split("\n");
  // Declaration starts: interface/type/class/const/function/method named `symbol`.
  const declRe = new RegExp(
    `^\\s*(?:export\\s+)?(?:declare\\s+)?` +
      `(?:interface\\s+${symbol}\\b|type\\s+${symbol}\\b|class\\s+${symbol}\\b|` +
      `(?:const|let|var|function)\\s+${symbol}\\b|${symbol}\\s*[:(<])`,
  );
  const blocks = [];
  for (let i = 0; i < lines.length && blocks.length < maxBlocks; i++) {
    if (!declRe.test(lines[i])) continue;
    // Walk back to include the JSDoc comment directly above.
    let start = i;
    if (/^\s*\*\/\s*$/.test(lines[i - 1] ?? "")) {
      for (let j = i - 1; j >= 0 && i - j < 120; j--) {
        if (/^\s*\/\*\*/.test(lines[j])) {
          start = j;
          break;
        }
      }
    }
    // Walk forward to the end of the declaration (balanced braces/parens,
    // or the first line ending in ";" for one-liners).
    let depth = 0;
    let end = i;
    for (let j = i; j < lines.length && j - i < 200; j++) {
      for (const ch of lines[j]) {
        if (ch === "{" || ch === "(") depth++;
        else if (ch === "}" || ch === ")") depth--;
      }
      end = j;
      if (depth <= 0 && /[;}],?\s*$/.test(lines[j])) break;
    }
    blocks.push(lines.slice(start, end + 1).join("\n"));
    i = end;
  }
  return blocks;
}

// ---------------------------------------------------------------------------
// MCP server
// ---------------------------------------------------------------------------

const server = new McpServer({
  name: "kaplay-docs",
  version: "1.0.0",
});

server.registerTool(
  "list_guides",
  {
    title: "List KAPLAY guides",
    description:
      "List all official KAPLAY documentation guides, grouped by category. " +
      "Use the returned 'file' paths with read_guide to fetch full guide text.",
    inputSchema: {},
  },
  async () => ({
    content: [{ type: "text", text: JSON.stringify(GUIDES, null, 2) }],
  }),
);

server.registerTool(
  "read_guide",
  {
    title: "Read a KAPLAY guide",
    description:
      "Fetch the full Markdown/MDX text of an official KAPLAY guide. " +
      "Pass a guide file path from list_guides, e.g. 'getting_started/components.mdx'.",
    inputSchema: {
      file: z
        .string()
        .describe("Guide path relative to guides/en, e.g. 'advanced/physics.mdx'"),
    },
  },
  async ({ file }) => {
    const guide = allGuides().find((g) => g.file === file);
    if (!guide) {
      const suggestions = allGuides()
        .filter((g) => g.file.includes(file.replace(/\.(mdx?|md)$/, "")))
        .map((g) => g.file);
      return {
        content: [
          {
            type: "text",
            text:
              `Unknown guide '${file}'. ` +
              (suggestions.length
                ? `Did you mean: ${suggestions.join(", ")}?`
                : "Call list_guides for valid paths."),
          },
        ],
        isError: true,
      };
    }
    const text = await fetchCached(GUIDE_RAW_BASE + file, join("guides", file));
    return { content: [{ type: "text", text }] };
  },
);

server.registerTool(
  "search_api",
  {
    title: "Search the KAPLAY API index",
    description:
      "Search the KAPLAY API reference symbol index (functions, components, types) " +
      "by substring, case-insensitive. Returns matching symbols with their category. " +
      "Use get_api_docs to fetch full signatures and JSDoc for a symbol.",
    inputSchema: {
      query: z.string().describe("Substring to match, e.g. 'sprite' or 'onKey'"),
    },
  },
  async ({ query }) => {
    const q = query.toLowerCase();
    const matches = [];
    for (const [category, symbols] of Object.entries(API_INDEX)) {
      for (const s of symbols) {
        if (s.toLowerCase().includes(q)) matches.push({ symbol: s, category });
      }
    }
    return {
      content: [
        {
          type: "text",
          text: matches.length
            ? JSON.stringify(matches, null, 2)
            : `No API symbols matching '${query}'.`,
        },
      ],
    };
  },
);

server.registerTool(
  "get_api_docs",
  {
    title: "Get KAPLAY API docs for a symbol",
    description:
      "Get the TypeScript declaration(s) and JSDoc for a KAPLAY API symbol " +
      `(exact name, e.g. 'loadSprite' or 'BodyComp') from kaplay@${KAPLAY_VERSION}'s doc.d.ts. ` +
      "Includes signatures, options, and usage examples from the JSDoc.",
    inputSchema: {
      symbol: z.string().describe("Exact symbol name, e.g. 'add' or 'SpriteCompOpt'"),
      max_results: z
        .number()
        .int()
        .min(1)
        .max(20)
        .optional()
        .describe("Max declaration blocks to return (default 5)"),
    },
  },
  async ({ symbol, max_results }) => {
    const dts = await fetchCached(DOC_DTS_URL, "doc.d.ts");
    const blocks = extractSymbolBlocks(dts, symbol, max_results ?? 5);
    if (!blocks.length) {
      return {
        content: [
          {
            type: "text",
            text:
              `No declarations found for '${symbol}'. ` +
              "Symbol names are case-sensitive — try search_api to find the exact name.",
          },
        ],
        isError: true,
      };
    }
    return {
      content: [
        {
          type: "text",
          text: blocks.join("\n\n// ---\n\n"),
        },
      ],
    };
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
