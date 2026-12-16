import { Plugin } from "@opencode/plugin/tui"
import { createSignal } from "solid-js"
import { watch, type FSWatcher } from "node:fs"
import { readFile } from "node:fs/promises"
import { homedir } from "node:os"
import { basename, dirname, join } from "node:path"

const COLORS = {
  path: "#ff4f98",
  directory: "#80d440",
  branch: "#80d440",
  provider: "#af82ff",
  model: "#e4e4ec",
  ready: "#80d440",
  working: "#ffcf40",
  muted: "#98a69a",
  titleIcon: "#ff8700",
  title: "#e4e4ec",
}

const PROVIDERS: Record<string, string> = {
  "github-copilot": "GitHub Copilot",
  openai: "OpenAI",
  openrouter: "OpenRouter",
  opencode: "OpenCode",
  lmstudio: "LM Studio",
  deepseek: "DeepSeek",
  xai: "xAI",
}

const ACRONYMS = new Set(["ai", "gpt", "glm", "llm", "lm", "oss", "vl"])

function humanize(value: string): string {
  return value
    .toLowerCase()
    .split(/[-_:\s]+/)
    .filter(Boolean)
    .map((word) => (ACRONYMS.has(word) ? word.toUpperCase() : word))
    .join(" ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function shorten(value: string, max: number): string {
  if (value.length <= max) return value
  if (max < 5) return value.slice(0, max)
  const head = Math.ceil((max - 1) / 2)
  return `${value.slice(0, head)}…${value.slice(-(max - head - 1))}`
}

function permissionLabel(config: unknown): string | undefined {
  if (!config || typeof config !== "object") return undefined
  const session = (config as { session?: { permissions?: unknown } }).session
  if (session?.permissions === "autoaccept") return "auto"
  if (session?.permissions === "prompt") return "prompt"
  return undefined
}

async function readPermissionLabel(): Promise<string> {
  try {
    const inline = process.env.OPENCODE_CLI_CONFIG_CONTENT
    if (inline) {
      const label = permissionLabel(JSON.parse(inline))
      if (label) return label
    }
  } catch {}

  try {
    const configHome = process.env.XDG_CONFIG_HOME || join(homedir(), ".config")
    const content = await readFile(join(configHome, "opencode", "cli.json"), "utf8")
    return permissionLabel(JSON.parse(content)) ?? "prompt"
  } catch {
    return "prompt"
  }
}

function Footer(props: { sessionID?: string; context: Plugin.Context; permission: string }) {
  const { context } = props
  const [room, setRoom] = createSignal(0)

  const session = () => (props.sessionID ? context.data.session.get(props.sessionID) : undefined)
  const location = () => session()?.location ?? context.location ?? context.data.location.default()
  const directory = () => location().directory
  const branch = () => context.data.location.vcs.info(location())?.branch.current
  const model = () => context.ui.model.current()
  const thinking = () => model()?.variant
  const working = () =>
    props.sessionID !== undefined && context.data.session.status(props.sessionID) === "running"
  const title = () => session()?.title?.trim() ?? ""
  const pathParts = () => {
    const home = homedir()
    const path = directory()
    const shown = shorten(path.startsWith(home) ? `~${path.slice(home.length)}` : path, 36)
    const slash = shown.lastIndexOf("/")
    return slash > 0
      ? { parent: shown.slice(0, slash + 1), name: shown.slice(slash + 1) }
      : { parent: "", name: shown }
  }
  const shownPath = () => pathParts()
  const titleLimit = () => Math.max(10, Math.min(30, Math.floor(room() / 5)))

  return (
    <box
      flexDirection="row"
      flexGrow={1}
      flexShrink={1}
      minWidth={0}
      justifyContent="space-between"
      onSizeChange={function (this: { width: number }) {
        const measured = this.width
        queueMicrotask(() => setRoom(measured))
      }}
    >
      <text flexShrink={0} wrapMode="none">
        <span style={{ fg: COLORS.path }}>{shownPath().parent}</span>
        <span style={{ fg: COLORS.directory }}>{shownPath().name}</span>
        {branch() ? <span style={{ fg: COLORS.branch }}>{"  ⎇ "}{shorten(branch()!, 24)}</span> : null}
        {room() > 72 && model() ? (
          <span style={{ fg: COLORS.provider }}>
            {"  ◈ "}
            {PROVIDERS[model()!.providerID] ?? humanize(model()!.providerID)}
          </span>
        ) : null}
        {room() > 92 && model() ? (
          <span style={{ fg: COLORS.model }}>{"  ✳ "}{humanize(model()!.modelID)}</span>
        ) : null}
        {room() > 108 && thinking() ? (
          <span style={{ fg: COLORS.muted }}>{" · "}{thinking()}</span>
        ) : null}
        <span style={{ fg: working() ? COLORS.working : COLORS.ready }}>
          {"  "}
          {working() ? "Working" : "Ready"}
        </span>
        <span style={{ fg: COLORS.muted }}>{" · "}{props.permission}</span>
      </text>
      <box flexDirection="row" flexShrink={1} minWidth={0} gap={2}>
        {title() && room() > 76 ? (
          <text flexShrink={1} minWidth={0} truncate wrapMode="none">
            <span style={{ fg: COLORS.titleIcon }}>✦ </span>
            <span style={{ fg: COLORS.title }}>{shorten(title(), titleLimit())}</span>
          </text>
        ) : null}
      </box>
    </box>
  )
}

export default Plugin.define({
  id: "opencode-v2-tui-statusline",
  setup(context) {
    const location = context.location ?? context.data.location.default()
    void context.data.location.vcs.sync(location).catch(() => {})
    const [permission, setPermission] = createSignal("prompt")
    const configHome = process.env.XDG_CONFIG_HOME || join(homedir(), ".config")
    const configPath = join(configHome, "opencode", "cli.json")
    let watcher: FSWatcher | undefined
    const refreshPermission = () => void readPermissionLabel().then(setPermission)
    refreshPermission()
    try {
      watcher = watch(dirname(configPath), (_event, filename) => {
        if (!filename || filename.toString() === basename(configPath)) refreshPermission()
      })
    } catch {}

    const release = context.ui.slot({
      replace: "prompt.footer.status",
      render: (input) => (
        <Footer sessionID={input.sessionID} context={context} permission={permission()} />
      ),
    })
    return () => {
      release()
      watcher?.close()
    }
  },
})
