# Popper for Claude Code

Popper's graph of Brazilian politics inside Claude Code, with its research skills one press away.

- **The Popper pane** lists Popper's research skills. Press one (or its number) to pick it: it shows above the prompt, with a ✕ to drop it. Then type your question as usual. The skills you picked go with that message, and Claude follows them. Pick one routine (how to answer) and any data guides (what Popper holds).
- **You choose the skills.** The plugin hides Popper's skill tool from Claude, so Claude gets only the skills you pick. The skills come from Popper's server each time, so you always get the current version. If you pick more than one message can carry, the plugin says so and keeps your picks.
- **`/popper`** opens the pane; **`/popper <skill>`** picks a skill by name, for example `/popper news`.
- **A Popper header and status line** in the terminal, and Popper's colors in the Claude desktop app.
- **The Popper connector** comes with the plugin: installing it connects Claude Code to Popper.

You need an active Popper subscription.

## Install

In a Claude Code terminal session:

```
/plugin install popper --marketplace poppergroup/popper-plugin
```

From a shell: `claude plugin install popper --marketplace poppergroup/popper-plugin`

Answer `y` to add the marketplace, then pick a scope (user is the usual one). Then run `/mcp`, choose **popper**, and sign in with your Popper account.

If you already use the Popper connector on claude.ai, Claude Code hides it while the plugin is installed and uses the plugin's own connection, so you sign in once here.

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `poppergroup/popper-plugin`, then **Add plugin**.

To get updates automatically, open `/plugin`, select the **popper** marketplace and turn on auto-update. Otherwise run `claude plugin update popper@popper`.

## Where it works

The pane, header and status line show in the Claude Code terminal, the desktop app's Code tab and the VS Code extension. The research skills need the plugin's code to run: in claude.ai, use the Popper connector, which has Popper's graph tools but no research skills. If your organization lets only its own managed plugins run code, the pane does not show, and Claude Code shows Claude the skill tool with an instruction to use it only when you ask for a skill by name.

## Privacy

The plugin talks only to Popper's server (`congress-mcp.poppergroup.workers.dev`), with your Popper sign-in. Popper's privacy policy: https://poppergroup.com/privacy

## License

MIT, see [LICENSE](LICENSE). The plugin is free to read and reuse; Popper's data and research skills need a Popper subscription.

`hooks/make-colors.js` is Claude Code's theme helper, included unchanged from its plugin authoring kit; it is not covered by this license.
