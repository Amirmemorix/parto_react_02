import { useEffect, useState } from "react"

export default function Dashboard() {
  const [info, setInfo] = useState(null)

  useEffect(() => {
    if (!window.api?.dbInfo) {
      setInfo({ ok: false, error: "window.api not available (run inside Electron)" })
      return
    }

    window.api
      .dbInfo()
      .then(setInfo)
      .catch((e) => setInfo({ ok: false, error: String(e) }))
  }, [])

  return (
    <div>
      <h1 className="text-xl font-extrabold">داشبورد</h1>

      <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4">
        <div className="text-sm text-zinc-300">DB Info</div>
        <pre className="mt-2 text-xs text-zinc-400">{JSON.stringify(info, null, 2)}</pre>
      </div>
    </div>
  )
}