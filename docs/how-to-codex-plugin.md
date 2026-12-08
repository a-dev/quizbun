# Use the Quizbun plugin in Codex

The Quizbun plugin lets Codex write an explanation-first Quiz on any topic and save it to your Quizbun Library. You install it from the Quizbun GitHub repository.

## Install

1. Add the Quizbun marketplace:

   ```sh
   codex plugin marketplace add a-dev/quizbun
   ```

2. Install the plugin:

   ```sh
   codex plugin add quizbun@quizbun
   ```

3. Start a new Codex session.

If `codex plugin marketplace list` shows no marketplaces, the plugins feature is probably turned off. Turn it on with `codex features enable plugins` and try again.

To get a newer version later, run `codex plugin marketplace upgrade quizbun`.

## Create a Quiz

Ask Codex for a Quiz, for example:

> Create a 10-question Quiz on JavaScript arrays for a beginner and save it to Quizbun.

The plugin has two skills:

- `setup` picks the Quizbun site to use and finds out which browser tools Codex has.
- `create-quiz` writes the Quiz, validates it, and imports it.

## How the Quiz reaches your Library

Your Library lives in your browser, so the result depends on the browser tools Codex can use:

- With local browser tools, Codex opens the import page, saves the Quiz, and makes sure the save worked. The Quiz goes to the Library of the browser those tools control.
- With no browser tools, Codex gives you a launcher file (`.html`) and the Quiz file (`.json`). Open the launcher in the browser you want: it opens Quizbun with the Quiz loaded, and you select **Save to library**.

The plugin does not give Codex browser access, and it needs no Quizbun account.

## Get help

Report a problem or suggest an idea in [GitHub Issues](https://github.com/a-dev/quizbun/issues).
