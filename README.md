# Popper for Claude Code

Popper's graph of Brazilian politics inside Claude Code, with its research skills one press away.

- **The Popper pane** lists Popper's research skills. Press one (or its number) and Claude loads it, then waits for your question. The skills come from Popper's server, so you always get the current version.
- **`/popper`** opens the pane; **`/popper <skill>`** loads a skill by name, for example `/popper news`.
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

The pane, header and status line show in the Claude Code terminal, the desktop app's Code tab and the VS Code extension. In claude.ai chat the plugin adds the Popper connector only.

## Privacy

The plugin talks only to Popper's server (`congress-mcp.poppergroup.workers.dev`), with your Popper sign-in. Popper's privacy policy: https://poppergroup.com/privacy

## License

MIT, see [LICENSE](LICENSE). The plugin is free to read and reuse; Popper's data and research skills need a Popper subscription.

`hooks/make-colors.js` is Claude Code's theme helper, included unchanged from its plugin authoring kit; it is not covered by this license.
