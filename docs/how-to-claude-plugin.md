# Use the Quizbun plugin in Claude

The Quizbun plugin lets Claude write an explanation-first Quiz on any topic and save it to your Quizbun Library. Anthropic lists it in its plugin directory.

## Install in the Claude app

1. Open the [Quizbun plugin listing](https://claude.ai/customize/plugins/id/db058a02-67d2-44f0-bd31-57a934260d00%40anthropic-plugin-directory?via=directory) in the plugin directory.
2. Select **Install**.
3. Start a new conversation.

## Install in Claude Code

Run this command in a terminal:

```sh
claude plugin install quizbun@anthropic-plugin-directory
```

You can also run `/plugin` inside Claude Code, search for **Quizbun**, and install it from there. Start a new session, or run `/reload-plugins`, to load the plugin.

## Create a Quiz

Ask Claude for a Quiz, for example:

> Create a 10-question Quiz on JavaScript arrays for a beginner and save it to Quizbun.

You can also run the skills by name:

- `/quizbun:setup` picks the Quizbun site to use and finds out which browser tools Claude has.
- `/quizbun:create-quiz` writes the Quiz, validates it, and imports it.

## How the Quiz reaches your Library

Your Library lives in your browser, so the result depends on the browser tools Claude can use:

- With Claude in Chrome, Claude opens the import page in your own Chrome profile and saves the Quiz to the Library you already use.
- With the built-in browser of the Claude desktop app, Claude saves the Quiz to a separate Library inside that browser. Claude tells you this before it saves.
- With no browser tools, Claude gives you a file. Open it in any browser and select **Save to library**, or paste the JSON on the [import page](https://quizbun.fyi/import/).

The plugin does not give Claude browser access, and it needs no Quizbun account.

## Get help

Report a problem or suggest an idea in [GitHub Issues](https://github.com/a-dev/quizbun/issues).
