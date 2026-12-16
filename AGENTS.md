# Ethio Game Zone — uni-ui & WeChat Mini Program Rules

This is a Vite CLI uni-app project (`@dcloudio/vite-plugin-uni`) building for WeChat Mini Program (`mp-weixin`) and H5.

## 1. uni-ui component usage (mandatory)

- Always prefer `@dcloudio/uni-ui` components (`<uni-card>`, `<uni-forms>`, `<uni-easyinput>`, `<uni-list>`, `<uni-popup>`, `<uni-icons>`, …) over writing custom UI or standard HTML tags (`<div>`, `<span>`, `<button>`, etc. are not valid in WeChat Mini Programs).
- Rely on `easycom` auto-importing configured in `src/pages.json`; **do not** manually import `uni-*` components in `<script setup>`.
- Use `rpx` for layout spacing (fonts can use `px`).
- Wrap WeChat-only APIs or WXS blocks in `// #ifdef MP-WEIXIN`.
- Do not use Vue 2 syntax; this project uses Vue 3 + `<script setup>`.

## 2. Install the packages

```bash
npm install @dcloudio/uni-ui@^1.5.12
npm install -D sass@^1.77.0 @uni-helper/uni-ui-types@^0.3.2
```

(The paste references `pnpm`, but this repo's lockfile is `package-lock.json`, so use `npm`.)

## 3. easycom (already configured in `src/pages.json`)

```json
{
  "easycom": {
    "autoscan": true,
    "custom": {
      "^uni-(.*)": "@dcloudio/uni-ui/lib/uni-$1/uni-$1.vue"
    }
  }
}
```

## 4. TypeScript types (already configured in `tsconfig.json`)

`"@uni-helper/uni-ui-types"` is added to `compilerOptions.types` in `tsconfig.json` so VS Code and AI agents get strict `uni-ui` prop/event autocomplete.

## 5. uni-helper Skills + MCP server (live component docs)

The skills are committed to `.agents/skills/uni-app/` and `.agents/skills/uni-helper/`. They are also installed automatically on every `npm install` via the `postinstall` script in `package.json`. They can also be installed manually:

```bash
npx skills add uni-helper/skills --skill uni-app
npx skills add uni-helper/skills --skill uni-helper
```

Add the `uniapp-docs` MCP server to your AI editor so the agent can look up exact `uni-ui` props and events from the official DCloud docs:

```json
{
  "mcpServers": {
    "uniapp-docs": {
      "command": "npx",
      "args": ["-y", "@uni-helper/mcp"]
    }
  }
}
```

- VS Code: `~/.vscode/mcp.json` or workspace `.vscode/mcp.json`
- Claude Code: `CLAUDE.md` / `~/.claude.json` per your Claude Code version
- Cursor: `~/.cursor/mcp.json` (settings → MCP)
- Gemini CLI: `~/.gemini/settings.json`

When unsure of a `uni-ui` component's props or events, query the `uniapp-docs` MCP tool first instead of guessing.

## 6. Build scripts

```bash
npm run dev:weixin    # WeChat Mini Program
npm run build:weixin
npm run dev:h5        # H5
npm run build:h5
```
