---
name: setup
description: >
  Set up the Quizbun plugin when the user runs plugin onboarding or asks how
  to connect their assistant to their Quizbun library. Do not generate a quiz during
  setup unless requested.
---

# Set up Quizbun

Use a Quizbun address already selected in this conversation. If none is known,
ask whether to use `https://quizbun.fyi/` or a local address. Keep this address
as the destination for this conversation; do not promise it is remembered across
new chats. For an unavailable local address, report the failure instead of
switching to the production site.

Explain that each browser keeps its own library on this device; another browser,
profile, or installed app may have a separate library.

## Explain the two ways to import

Check which browser capabilities this host exposes. Then tell the user, in a few short lines, that a quiz can reach their
library in two ways, and which of them work here:

1. **Launcher file.** The assistant gives an HTML file and the quiz JSON. The
   user opens the HTML file in any browser on this device; it opens the import
   page with the quiz loaded, and the user clicks **Save to library**. This
   needs no browser tools, and the quiz lands in exactly the browser the user
   picks. Hosts that cannot run code give the JSON file and the import page link
   instead.
2. **Browser control.** With a browser tool that controls the user's everyday
   browser, the assistant opens the import page, validates the quiz, saves it,
   and checks the result. If available, open the selected site's library now.

A browser isolated from the user's everyday profile, such as an in-app,
built-in, automation, or remote browser, has its own library. Say so, and do not
offer it as a destination unless the user asks for it by name.

Ask which way the user prefers and use it for quizzes in this conversation. The
launcher file always works, so it is the default and the fallback whenever
browser control does not. The plugin needs no account, API key, or MCP server.

Offer this example prompt: "Create a 10-question quiz about what we've discussed
and save it to my Quizbun library." Do not modify browser permissions or generate
sample content merely to complete onboarding.
