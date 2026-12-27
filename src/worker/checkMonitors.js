import config from './config.js'
import { notify } from './notifications.js'
import { getState, pruneState, saveState } from './state.js'

const timeoutMs = 10_000

async function getCheckLocation() {
  try {
    const response = await fetch('https://cloudflare-dns.com/dns-query', {
      method: 'OPTIONS',
      signal: AbortSignal.timeout(timeoutMs),
    })
    return response.headers.get('cf-ray')?.split('-')[1] ?? 'unknown'
  } catch (error) {
    console.error(error)
    return 'unknown'
  }
}

async function checkMonitor(monitor) {
  const startTime = Date.now()
  try {
    const response = await fetch(monitor.url, {
      method: monitor.method || 'GET',
      redirect: monitor.followRedirect ? 'follow' : 'manual',
      headers: {
        'User-Agent': config.settings.user_agent || 'cf-worker-status-page',
      },
      signal: AbortSignal.timeout(timeoutMs),
    })
    const time = Date.now() - startTime
    // only the status matters, so don't download the page
    await response.body?.cancel()
    return { status: response.status, statusText: response.statusText, time }
  } catch (error) {
    // no answer at all, such as a timeout or a refused connection
    return { status: 0, statusText: error.message, time: 0 }
  }
}

export async function checkMonitors(env, ctx) {
  const location = await getCheckLocation()
  const day = new Date().toISOString().split('T')[0]
  const state = await getState(env)
  let allOperational = true

  for (const monitor of config.monitors) {
    const data = (state.monitors[monitor.id] ??= {
      firstCheck: day,
      lastCheck: {},
      checks: {},
    })

    const { status, statusText, time } = await checkMonitor(monitor)
    const operational = status === (monitor.expectStatus || 200)
    const changed = data.lastCheck.operational !== operational
    data.lastCheck = { status, statusText, operational }

    if (changed) {
      console.log({
        message: 'Monitor changed status',
        id: monitor.id,
        status,
        statusText,
        operational,
      })
      ctx.waitUntil(notify(env, monitor, operational))
    }

    if (!operational) {
      allOperational = false
      const today = (data.checks[day] ??= { fails: 0, res: {} })
      // count incidents: a change to failing, or the first fail of the day
      if (changed || today.fails === 0) {
        today.fails++
      }
    } else if (config.settings.collectResponseTimes) {
      const today = (data.checks[day] ??= { fails: 0, res: {} })
      const times = (today.res[location] ??= { n: 0, ms: 0, a: 0 })
      times.n++
      times.ms += time
      times.a = Math.round(times.ms / times.n)
    }
  }

  pruneState(state)
  state.lastUpdate = { allOperational, time: Date.now(), loc: location }
  await saveState(env, state)
}
