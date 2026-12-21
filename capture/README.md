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

## Specs added for the 8-tab rail

| Spec | Image | Notes |
| --- | --- | --- |
| `harnesses-default` | `harnesses-default.png` | The Default page under Harnesses, Harness set to Pi |
| `harnesses-claude-code` | `harnesses-claude-code.png` | Full window, 1600×1520, so the Use Ref inside Claude Code section shows. The install command's dev address is shown as the hosted one |
| `behaviors-settings` | `behaviors-settings.png` | Rules and Pull requests |
| `sandboxes-pane` | `sandboxes-pane.png` | The Sandboxes section of Machines, scrolled to its heading |
| `sandboxes-editor-{repos,setup,secrets,web-size,ports}` | `sandboxes-editor-*.png` | An image's page, opened from Machines › Sandboxes. Ports is 1600×1360 so the Default image switch shows |

The shots that need accounts, machines, images or secrets read them from `seed/`. Run from ref-tools/ref `plan-app` with the dev stack up (each with `pnpm exec tsx --tsconfig tsconfig.scripts.json <file>`):

1. `seed/clear-machines.mts` before the Harnesses shots, `seed/machines.mts` before the Machines shot. `seed/github-installation.mts` before the Sandboxes shots.
2. `seed/shoot.mts --specs-dir <this folder> [--only id,id] [--write] [--resize id]` is the runner with per-image page fixtures from `seed/fixtures.mts` (sandbox images, secrets and keys served to the page). `--resize` replaces an image whose size changed.
3. `seed/shoot-automations.mts` shoots the three Automations page images (the page isn't a Settings pane).
