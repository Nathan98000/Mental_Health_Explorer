import { loadManifest } from '../lib/data'
import { formatDate } from '../lib/format'
import { useResource } from '../lib/useResource'

/** When the site's data files were made: a small line at the end of Explore and Trends, away from the survey years. */
export function DataDate() {
  const manifest = useResource('manifest', loadManifest)
  return manifest.status === 'ready' ? <p className="m-0 mt-8 text-sm text-muted" data-testid="data-date">Data generated {formatDate(manifest.data.generated)}</p> : null
}
