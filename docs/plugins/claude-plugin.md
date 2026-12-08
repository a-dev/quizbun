# Quizbun Claude Code plugin

The Claude Code plugin is the same package as the
[ChatGPT plugin](chatgpt-plugin.md). It uses the same `plugins/quizbun/` folder
and the same two skills: **setup** and **create-quiz**. Only the manifest is
different. `plugins/quizbun/.claude-plugin/plugin.json` describes the package for
Claude Code. Two marketplaces list it:

- `.claude-plugin/marketplace.json` (name `quizbun`) is for users. It installs
  `./plugins/quizbun` from `main`.
- `plugins/.claude-plugin/marketplace.json` (name `quizbun-development`) is for
  local testing. It installs from this checkout.

Claude Code namespaces plugin skills, so they appear as `/quizbun:setup` and
`/quizbun:create-quiz`. They are separate from the standalone `create-quiz` and
`quizbun` skills under `skills/`.

## Build and install locally

The packaging step copies the launcher, references, and icons from the
standalone skills and `public/`. It builds its own validator, which checks only
the `standard` profile. Without `--profile catalog` and its Markdown stack, the
validator stays under 256 KiB. Anthropic's directory holds any larger
non-image file for manual review, and `plugin:check` fails on one. The copies are committed, so
`plugins/quizbun/` is a complete plugin on `main`. Package again after you
change a source file:

```sh
bun run plugin:package
```

Then check the shared resources and both manifests:

```sh
bun run plugin:check
claude plugin validate plugins/quizbun
claude plugin validate .claude-plugin/marketplace.json
```

`plugin:check` also checks that the Claude manifest and the marketplace entry
use the same name, version, description, and license as `plugins/chatgpt/plugin.json` (the ChatGPT manifest, kept outside the Claude plugin folder).

To try the plugin for one session without installing it:

```sh
claude --plugin-dir ./plugins/quizbun
```

To install the local build, which also works in the Code tab of the Claude
desktop app:

```sh
claude plugin marketplace add /absolute/path/to/quizbun/plugins
claude plugin install quizbun@quizbun-development
```

Claude Code reads a plugin from a local marketplace straight from
`plugins/quizbun/`. It does not copy it. After you edit a skill, package again.
The change takes effect in the next session or after `/reload-plugins`.

## Browser access

The plugin does not give Claude browser access. create-quiz uses whatever
browser tools the session already has.

create-quiz settles the destination before it writes anything:

- With no choice made, the default is a launcher file: `<id>.open.html` plus
  the quiz `.json`. The skill builds the `#qos=1.…` link with the host's code
  tool (Python `zlib` + base64url, recipe in the skill), since the directory
  accepts no scripts. Opening the file loads the quiz on `/import/`; the learner
  clicks **Save to library** in whichever browser they chose.
- Claude in Chrome drives the user's everyday Chrome profile. When it is
  available, the skill asks once whether to save there directly or hand over a
  launcher file.
- The built-in browser in the Claude desktop app has its own profile and its own
  Library. The skill does not save there unless the user names it.
- A host that cannot run code gets the `.json` file and the import page link.

## Publishing

The plugin is published from `plugins/quizbun/` on `main`. CI runs
`bun run plugin:check`, which fails when a committed copy differs from its
source. Anthropic's directory reads the same folder. Its listing icon is
`.claude-plugin/icon.png`, copied from `public/icons/icon.png`.

The plugin is listed in Anthropic's directory as
`quizbun@anthropic-plugin-directory`. The listing reads `documentationUrl`,
`supportUrl`, `privacyPolicyUrl`, and `termsOfServiceUrl` from `plugin.json`.
They point to `/docs/claude-plugin/`, GitHub Issues, `/docs/privacy/`, and
`/docs/terms/`. Users install the published plugin with:

```sh
claude plugin install quizbun@anthropic-plugin-directory
```

The repository marketplace still works:

```sh
claude plugin marketplace add a-dev/quizbun
claude plugin install quizbun@quizbun
```

## Acceptance checks in Claude Code

Everything in [the ChatGPT acceptance checks](chatgpt-plugin.md#acceptance-checks-in-chatgpt)
applies here too. On top of that:

- A normal question about learning does not start `/quizbun:create-quiz`.
- When the built-in browser is the only browser tool, the skill delivers a
  launcher file and does not save in the built-in browser.
- The launcher file opens `/import/` with all questions loaded.
