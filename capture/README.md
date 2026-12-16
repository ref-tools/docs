# Capture specs

One JSON spec per docs image that the capture runner can re-shoot. A spec holds the Settings pane, the clicks that open its state, the theme and scale, the crop box and frame that reproduce the committed image, mask regions, and the output path (relative to this folder).

The runner lives in ref-tools/ref at `plan-app/e2e/docsCapture`. With the dev stack up:

```bash
cd plan-app
pnpm exec tsx --tsconfig tsconfig.scripts.json e2e/docsCapture.e2e.ts --specs-dir <this repo>/capture [--only id,id]
```

Report mode compares a fresh render with the committed image and writes `old`, `new` and `diff` under `.proof/docs-capture/`. Never pass `--write` outside a reviewed docs PR.

| Spec | Image | Size | Notes |
| --- | --- | --- | --- |
| `harnesses-settings-list` | `plans/integrations/images/harnesses-settings-list.png` | 1600×1260 at 2x | Credits line masked |
| `harnesses-claude-code` | `plans/integrations/images/harnesses-claude-code.png` | 1600×1456 at 2x | Opens the first harness's "Set up" detail. Credits line masked |
| `machines-settings-list` | `plans/integrations/images/machines-settings-list.png` | 800×574 at 1x | Needs a paired online and offline machine on the account |

`machines-launch-dialog.png` has no spec. It is the launch dialog, not a Settings pane, and the runner only shoots panes.
