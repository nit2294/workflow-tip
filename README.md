# workflow-tip

A mod for Claude Code. It adds a quiet bar above the prompt with one short tip, based on your recent chat, on how to work faster with Claude Code.

- A new tip comes about every 5 of your turns.
- Type `/tip` to ask for one now, or to bring the bar back after closing it.
- Click `⋯` on the bar for **New tip** or **Close**.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install workflow-tip --marketplace nit2294/workflow-tip
```

Answer `y` to add the marketplace, then press Enter to install it for your user.

Or from a shell:

```
claude plugin install workflow-tip --marketplace nit2294/workflow-tip
```

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `nit2294/workflow-tip`, then **Add plugin**.

Use a recent version of Claude Code. Older versions do not have the floating `⋯` menu.

## What it reads

For each tip, the mod sends a short digest of your current chat (up to the last 40 messages, at most 8,000 characters, including the names and short details of tools Claude used) to Claude Haiku, through your own Claude Code. The mod sends it nowhere else. Each tip is one small model call.

## Change it

The settings are at the top of `hooks/register.tsx`: how often tips come, how much chat is read, and which model writes them.
