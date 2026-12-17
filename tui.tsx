import { Plugin } from "@opencode/plugin/tui"
import { createEffect, createSignal, onCleanup } from "solid-js"

const COLORS = {
  ready: "#80d440",
  working: "#ffcf40",
  titleIcon: "#ff8700",
  title: "#e4e4ec",
}

function Footer(props: { sessionID?: string; context: Plugin.Context }) {
  const { context } = props
  const [dots, setDots] = createSignal(1)

  const session = () => (props.sessionID ? context.data.session.get(props.sessionID) : undefined)
  const working = () =>
    props.sessionID !== undefined && context.data.session.status(props.sessionID) === "running"
  const title = () => session()?.title?.trim() ?? ""

  createEffect(() => {
    if (!working()) return
    const timer = setInterval(() => setDots((current) => (current % 3) + 1), 500)
    onCleanup(() => clearInterval(timer))
  })

  return (
    <box
      flexDirection="row"
      flexGrow={1}
      flexShrink={1}
      minWidth={0}
      justifyContent="space-between"
    >
      <text width={10} flexShrink={0} wrapMode="none">
        <span style={{ fg: working() ? COLORS.working : COLORS.ready }}>
          {working() ? `Working${".".repeat(dots())}` : "Ready"}
        </span>
      </text>
      <box flexDirection="row" flexGrow={1} flexShrink={1} minWidth={0} gap={2}>
        {title() ? (
          <text flexGrow={1} flexShrink={1} minWidth={0} truncate wrapMode="none">
            <span style={{ fg: COLORS.titleIcon }}>  ✦ </span>
            <span style={{ fg: COLORS.title }}>{title()}</span>
          </text>
        ) : null}
      </box>
    </box>
  )
}

export default Plugin.define({
  id: "opencode-v2-tui-statusline",
  setup(context) {
    const release = context.ui.slot({
      replace: "prompt.footer.status",
      render: (input) => <Footer sessionID={input.sessionID} context={context} />,
    })
    return () => {
      release()
    }
  },
})
