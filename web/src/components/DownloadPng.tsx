import { useState } from 'react'
import { SMALL_BUTTON } from '../lib/cards'
import { downloadPng, type ExportFrame } from '../lib/exports'
import { useChartTheme } from '../lib/theme'

type Props = {
  getSvg: () => SVGSVGElement | null
  /** File name without extension. */
  filename: string
  /** What the image is framed with; the source lines are always added. */
  frame: Omit<ExportFrame, 'ink' | 'muted'>
}

/** One button that saves a chart as an image. */
export function DownloadPng({ getSvg, filename, frame }: Props) {
  const theme = useChartTheme()
  const [message, setMessage] = useState<string | null>(null)
  const download = async () => {
    const svg = getSvg()
    if (!svg) return
    try {
      await downloadPng(svg, `${filename}.png`, theme.surface, { ...frame, ink: theme.ink, muted: theme.muted })
      setMessage(null)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The download failed.')
    }
  }
  return (
    <div>
      <button type="button" className={SMALL_BUTTON} onClick={download}>Download chart (PNG)</button>
      <p className="m-0 text-xs text-ink-2" role="status">{message}</p>
    </div>
  )
}
