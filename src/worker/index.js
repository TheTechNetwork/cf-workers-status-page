import { checkMonitors } from './checkMonitors.js'
import { getStateText } from './state.js'

export default {
  // Runs for "/" only, see run_worker_first in wrangler.toml.
  async fetch(request, env) {
    const [page, state] = await Promise.all([
      env.ASSETS.fetch(request),
      getStateText(env).catch((error) => {
        console.error(error)
        return '{}'
      }),
    ])

    const html = new HTMLRewriter()
      .on('script#status', {
        element(element) {
          // "<" could end the script element early
          element.setInnerContent(state.replaceAll('<', '\\u003c'), {
            html: true,
          })
        },
      })
      .transform(page)
    const response = new Response(html.body, html)
    // the data changes while the page file stays the same
    response.headers.delete('ETag')
    response.headers.set('Cache-Control', 'max-age=5')
    return response
  },

  async scheduled(_controller, env, ctx) {
    await checkMonitors(env, ctx)
  },
}
