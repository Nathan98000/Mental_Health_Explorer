import html from '../../index.html?raw'
import prerender from '../../scripts/prerender-routes.mjs?raw'
import { SITE_NAME } from './site'

describe('site name', () => {
  it('is the same in index.html and on the prerendered pages', () => {
    expect(html).toContain(`<title>${SITE_NAME}</title>`)
    expect(prerender).toContain(`const SITE_NAME = '${SITE_NAME}'`)
  })
})
