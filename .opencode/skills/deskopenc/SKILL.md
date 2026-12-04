---
name: deskopenc
description: Control the remote Linux XFCE desktop. Use this whenever you need to interact with GUI applications, browse websites visually, or automate desktop tasks.
---

# DeskOpenC

You have total control over a headless Linux desktop accessible via VNC. Use the `desktop_control` tool to perform actions.

## Workflow for Visual Tasks
1. **Observe**: Always start by taking a screenshot (`action: 'screenshot'`) to see the current state of the screen.
2. **Analyze**: Identify the coordinates (X, Y) of the element you want to interact with.
3. **Act**: Perform the movement or click.
   - For buttons/links: `move` $\rightarrow$ `click`.
   - For inputs: `click` $\rightarrow$ `type`.
4. **Verify**: Take another screenshot to confirm the action had the intended effect.

## Coordinate Guide (Approximate)
- Top Bar: Y $\approx$ 0-30
- Main Window Area: Center region
- Bottom Panel: Y $\approx$ 770-800
- Screen Resolution: 1280x800

## Interaction Tips
- Use `key: 'Return'` to submit forms.
- Use `key: 'ctrl+l'` to focus the address bar in browsers.
- Combine `move` and `click` for precision.
- When typing long texts, use the `type` action.
