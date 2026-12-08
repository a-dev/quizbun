# Host adapters: Codex and Claude Code

Use this adapter only when you install or verify the skills for a host. The portable methodology does not depend on these paths or commands.

| Host        | `--agent`     | Project skills    | User (`--global`) skills |
| ----------- | ------------- | ----------------- | ------------------------ |
| Codex       | `codex`       | `.agents/skills/` | `~/.codex/skills/`       |
| Claude Code | `claude-code` | `.claude/skills/` | `~/.claude/skills/`      |

## Install and verify

```sh
npx skills add a-dev/skills \
  --skill css-modules-setup \
  --skill css-modules \
  --agent <host> \
  --yes
```

Add `--global` for a user-level installation. Then verify the installer view and the actual skill catalog of the host:

```sh
npx skills list --agent <host>
node <skills-dir>/css-modules-setup/scripts/verify-installation.mjs \
  --host <host> \
  --scope <project|global> \
  --project-root . \
  --scan .
```

`<skills-dir>` is the directory of the host in the table above.

## Host-specific behavior

- Start `css-modules-setup` explicitly through the skill mechanism of the host. Do not assume that a slash command exists. The daily `css-modules` skill can activate only after its adoption gate passes.
- `disable-model-invocation` tells the host that the author intends setup to be manual. The host controls the support and the UI behavior. Check the behavior of the installed skill in the host catalog.
- Do not keep a project copy and a user copy with the same name and rely on precedence. The verifier reports that state as ambiguous. This prevents an old copy from silently shadowing an update.
- The repository tests the documented discovery directories, the canonical-copy comparison, and shadow detection. You must still inspect the actual catalog of the host yourself.
