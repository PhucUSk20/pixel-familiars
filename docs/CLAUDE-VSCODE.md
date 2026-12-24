# Claude Code in the VS Code extension

The **Companion** panel and the **Spark** can follow a Claude Code session as well as a
Codex one. This works for the Claude Code VS Code extension, where the terminal mod in
[CLAUDE.md](CLAUDE.md) cannot draw, and needs no hooks, MCP server or change to Claude Code's
settings.

## How it works

Claude Code appends every session to a JSONL transcript:

```text
<CLAUDE_CONFIG_DIR or ~/.claude>/projects/<cwd with non-alphanumerics as "-">/<session id>.jsonl
```

`extensions/codex/claude.ts` finds the transcripts whose `cwd` is inside an open workspace folder
and reads them incrementally with the same bounded `SessionTail` the Codex observer uses.
`ClaudeReducer` turns each row into the hook events `SessionReducer` already handles, so workers,
subagent minis, turns and errors behave as they do for Codex:

| Transcript row | Event |
| --- | --- |
| User prompt (not meta, not a `/command`) | `UserPromptSubmit` |
| Assistant `tool_use` | `PreToolUse`, classified by the mod's `toolMode` / `targetOf` |
| `Agent` or `Task` tool use, and its result | `SubagentStart` / `SubagentStop` |
| `tool_result` (`is_error` marks a failure) | `PostToolUse` |
| Assistant reply with `stop_reason` `end_turn` and no tool use | `Stop` |
| `[Request interrupted by user…]` | `Interrupt` |
| API error message | error flash and `Stop` |

## What is tracked

- **HP**: context left, from the last response's `input + cache_creation + cache_read` tokens over
  the context window.
- **Model, context, output tokens, turns and tool calls**: in the Companion status line and the
  Arena header, for example `Claude Code · Opus 5.5 · ctx 273k/1M · out 69k · 3 turns · 67 tools`.
- **MP / ST** (5-hour and weekly limits): transcripts don't carry them; Claude Code sends them to its
  own panel over an internal channel. Turn on `pixelPet.claudeRateLimits` to fetch them (see below);
  otherwise they stay `—`.

Like the Codex observer it keeps tool kinds, short targets, token counts, the model name and the
session title. It never keeps prompts, replies, reasoning or tool output; `test/claude.test.ts`
checks this.

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `pixelPet.assistant` | `auto` | `auto` follows the most recently active Codex or Claude Code session; `codex` or `claude` restricts it. |
| `pixelPet.claudeHome` | empty | Claude Code config directory; empty uses `CLAUDE_CONFIG_DIR` or `~/.claude`. |
| `pixelPet.claudeContextWindow` | `0` | Tokens HP is measured against. `0` picks 1M for `[1m]` and Claude 5 Opus/Sonnet models, or once a session passes 200k; otherwise 200k. |
| `pixelPet.claudeRateLimits` | `false` | Fetch MP/ST from `api.anthropic.com/api/oauth/usage` with the access token in `<claudeHome>/.credentials.json` or the macOS Keychain, at most once a minute while a panel is open. |
| `pixelPet.includeCli` | `false` | Also follow sessions started from the CLI, not only `claude-vscode`. |

**Pixel Pet: Select AI Session (Codex or Claude Code)** pins a session; **Auto** follows the latest.

## Rate limits (opt-in)

Spark shows separate 5-hour and weekly quota rows for Codex and Claude Code.
Codex uses the latest session log in the workspace, and Claude Code uses the opt-in
account usage reader. Both rows update independently of the selected assistant.
The Context row applies to the session being followed. Missing or expired quota
readings show a dash until a fresh reading arrives.

`extensions/codex/claude-usage.ts` asks the usage endpoint the Claude Code client uses. That endpoint
is not a published API and may change; a failure keeps the last reading and retries after five
minutes. The token is read per request and sent only to `api.anthropic.com`. It is never logged,
stored, refreshed or posted to a webview, and neither token store is written; an expired token
skips the request until Claude Code refreshes it.

On macOS, Claude Code keeps its sign-in in the login Keychain (`Claude Code-credentials`). Spark reads
it with `/usr/bin/security` when `.credentials.json` is missing, for the default `~/.claude` home only.
Without a usable token or answer, Spark shows the reading Claude Code cached in `.claude.json` if it is
under an hour old. The reason appears in the Pixel Pet output channel.

## Check it

Open a folder where you use Claude Code, run **Pixel Pet: Open Companion** or **Pixel Familiars:
Open Spark**, and send Claude a prompt. The status reads `Following latest Claude Code
session · <id> · Transcript · …` and the pet acts out each tool.
