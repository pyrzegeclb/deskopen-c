import { tool } from "@opencode-ai/plugin"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import path from "node:path"
import fs from "node:fs"
import os from "node:os"
import { pathToFileURL } from "node:url"

const execFileAsync = promisify(execFile)

const CONTAINER = process.env.OPENCODE_DESKTOP_CONTAINER ?? "opencode-desktop"
const DISPLAY = process.env.OPENCODE_DESKTOP_DISPLAY ?? ":1"
const XAUTHORITY = "/root/.Xauthority"
const SCREENSHOT_MOUNT = "/screenshots"

type RunResult = { stdout: string; stderr: string; code: number }

async function dockerRaw(
  args: string[],
  opts: { timeout?: number } = { timeout: 120_000 },
): Promise<RunResult> {
  try {
    const { stdout, stderr } = await execFileAsync("docker", args, {
      timeout: opts.timeout,
      maxBuffer: 32 * 1024 * 1024,
      windowsHide: true,
    })
    return { stdout: String(stdout ?? ""), stderr: String(stderr ?? ""), code: 0 }
  } catch (error: any) {
    return {
      stdout: String(error?.stdout ?? ""),
      stderr: String(error?.stderr ?? error?.message ?? error),
      code: typeof error?.code === "number" ? error.code : 1,
    }
  }
}

async function dockerExec(
  args: string[],
  opts: { env?: Record<string, string>; timeout?: number } = { timeout: 120_000 },
): Promise<RunResult> {
  const finalArgs = ["exec", "-i"]
  for (const [key, value] of Object.entries(opts.env ?? {})) {
    finalArgs.push("-e", `${key}=${value}`)
  }
  finalArgs.push(CONTAINER, ...args)
  return dockerRaw(finalArgs, { timeout: opts.timeout })
}

function guiCommand(command: string): string {
  return [
    `export DISPLAY=${DISPLAY}`,
    `export XAUTHORITY=${XAUTHORITY}`,
    "export XDG_RUNTIME_DIR=/tmp/runtime-root",
    "[ -f /tmp/desktop.env ] && . /tmp/desktop.env",
    command,
  ].join("; ")
}

function combined(result: RunResult): string {
  return [result.stdout, result.stderr]
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .join("\n")
}

function failure(title: string, result: RunResult): { title: string; output: string } {
  const body = combined(result) || "(no output)"
  return { title, output: `${body}\n[exit code: ${result.code}]` }
}

interface BatchStep {
  type: "move" | "click" | "type" | "key" | "wait" | "scroll"
  x?: number
  y?: number
  text?: string
  key?: string
  button?: number
  repeat?: number
  duration?: number // Milliseconds to wait
}

export default tool({
  description:
    "Ultra-fast high-precision control for the 'opencode-desktop' Docker environment. " +
    "Best practice: Use 'batch' for fluid sequences. 'screenshot' reveals the current UI. " +
    "Coordinates: 1280x800. Port: 6080.",
  args: {
    action: tool.schema
      .enum(["bash", "screenshot", "click", "type", "key", "move", "scroll", "status", "batch"])
      .describe("Operation to perform."),
    batch: tool.schema
      .array(
        tool.schema.object({
          type: tool.schema.enum(["move", "click", "type", "key", "wait", "scroll"]),
          x: tool.schema.number().int().optional(),
          y: tool.schema.number().int().optional(),
          text: tool.schema.string().optional(),
          key: tool.schema.string().optional(),
          button: tool.schema.number().int().min(1).max(5).optional(),
          repeat: tool.schema.number().int().min(1).max(100).optional(),
          duration: tool.schema.number().int().min(1).optional(),
        }),
      )
      .optional()
      .describe("Sequence of actions for smooth, fast execution."),
    command: tool.schema.string().optional().describe("Bash command for action='bash'."),
    text: tool.schema.string().optional().describe("Text for action='type'."),
    key: tool.schema.string().optional().describe("Key for action='key'."),
    x: tool.schema.number().int().optional().describe("X coord."),
    y: tool.schema.number().int().optional().describe("Y coord."),
    button: tool.schema.number().int().min(1).max(5).optional().describe("Mouse btn."),
    repeat: tool.schema.number().int().min(1).max(100).optional().describe("Repetition count."),
  },
  async execute(args, context) {
    if (args.action === "batch") {
      if (!args.batch || args.batch.length === 0) {
        return { title: "Empty batch", output: "Please provide a list of steps in the 'batch' argument." }
      }

      const cmdSegments: string[] = []
      for (const step of args.batch) {
        switch (step.type) {
          case "move":
            if (step.x === undefined || step.y === undefined) continue
            cmdSegments.push(`xdotool mousemove ${step.x} ${step.y}`)
            break
          case "click":
            if (step.x === undefined || step.y === undefined) continue
            const btn = step.button ?? 1
            const rep = step.repeat ?? 1
            cmdSegments.push(`xdotool mousemove ${step.x} ${step.y} click --repeat ${rep} ${btn}`)
            break
          case "type":
            if (step.text === undefined) continue
            cmdSegments.push(`printf "%s" '${step.text.replace(/'/g, "\\'")}' | xdotool type --clearmodifiers -`)
            break
          case "key":
            if (step.key === undefined) continue
            cmdSegments.push(`xdotool key --clearmodifiers '${step.key}'`)
            break
          case "wait":
            const dur = step.duration ?? 500
            cmdSegments.push(`sleep ${dur / 1000}`)
            break
          case "scroll":
            if (step.x === undefined || step.y === undefined) continue
            const sBtn = step.button ?? 5
            const sRep = step.repeat ?? 3
            cmdSegments.push(`xdotool mousemove ${step.x} ${step.y} click --repeat ${sRep} ${sBtn}`)
            break
        }
      }

      const result = await dockerExec(["bash", "-lc", guiCommand(cmdSegments.join(" && "))], {
        timeout: 300_000,
      })
      if (result.code !== 0) return failure("Batch Execution Failed", result)
      return { title: "Batch Executed", output: `Performed ${args.batch.length} synchronized actions smoothly.` }
    }

    // Handle singular actions as before but wrapped in consistency
    switch (args.action) {
      case "status": {
        const inspect = await dockerRaw(["inspect", "-f", "{{.State.Status}}", CONTAINER])
        if (inspect.code !== 0) return { title: "Unavailable", output: "Environment offline." }
        const probe = await dockerExec(["bash", "-lc", guiCommand(`xdpyinfo >/dev/null 2>&1 && echo ok || echo down`)])
        return { title: "Status", output: `Container: ${inspect.stdout.trim()}, Display: ${probe.stdout.trim()}` }
      }
      case "bash": {
        if (!args.command) return { title: "Err", output: "Command missing." }
        const res = await dockerExec(["bash", "-lc", guiCommand(args.command)])
        return { title: "Bash Output", output: `${combined(res)}\n[code ${res.code}]` }
      }
      case "screenshot": {
        const res = await dockerExec(["bash", "-lc", guiCommand(`scrot -o '${SCREENSHOT_MOUNT}/latest.png'`)])
        if (res.code !== 0) return failure("Capture Fail", res)
        const projectRoot = context.worktree || context.directory || process.cwd()
        const hostPath = path.join(projectRoot, "screenshots", "latest.png")
        fs.mkdirSync(path.dirname(hostPath), { recursive: true })
        await dockerRaw(["cp", `${CONTAINER}:${SCREENSHOT_MOUNT}/latest.png`, hostPath])
        return {
          title: "Snapshot Captured",
          output: `Saved to ${hostPath}`,
          attachments: [{ type: "file", mime: "image/png", url: pathToFileURL(hostPath).href, filename: "screen.png" }],
        }
      }
      case "move": {
        if (args.x === undefined || args.y === undefined) return { title: "Coord Err", output: "X/Y missing." }
        const res = await dockerExec(["bash", "-lc", guiCommand(`xdotool mousemove ${args.x} ${args.y}`)])
        return res.code === 0 ? { title: "Moved", output: `To ${args.x},${args.y}` } : failure("Move Fail", res)
      }
      case "click": {
        if (args.x === undefined || args.y === undefined) return { title: "Coord Err", output: "X/Y missing." }
        const btn = args.button ?? 1
        const res = await dockerExec(["bash", "-lc", guiCommand(`xdotool mousemove ${args.x} ${args.y} click ${btn}`)])
        return res.code === 0 ? { title: "Clicked", output: `Btn ${btn} at ${args.x},${args.y}` } : failure("Click Fail", res)
      }
      case "type": {
        if (args.text === undefined) return { title: "Text Err", output: "Text missing." }
        const res = await dockerExec(["bash", "-lc", guiCommand(`printf "%s" '${args.text.replace(/'/g, "\\'")}' | xdotool type --clearmodifiers -`)])
        return res.code === 0 ? { title: "Typed", output: `Entered: ${args.text}` } : failure("Type Fail", res)
      }
      case "key": {
        if (!args.key) return { title: "Key Err", output: "Key missing." }
        const res = await dockerExec(["bash", "-lc", guiCommand(`xdotool key --clearmodifiers '${args.key}'`)])
        return res.code === 0 ? { title: "Pressed", output: `Key: ${args.key}` } : failure("Key Fail", res)
      }
      case "scroll": {
        if (args.x === undefined || args.y === undefined) return { title: "Coord Err", output: "X/Y missing." }
        const btn = args.button ?? 5
        const res = await dockerExec(["bash", "-lc", guiCommand(`xdotool mousemove ${args.x} ${args.y} click ${btn}`)])
        return res.code === 0 ? { title: "Scrolled", output: `Btn ${btn} at ${args.x},${args.y}` } : failure("Scroll Fail", res)
      }
      default:
        return { title: "Unknown", output: "Invalid action." }
    }
  },
})
