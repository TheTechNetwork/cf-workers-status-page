import config from './config.js'

const kvDataKey = 'monitors_data_v1_1'

/** @returns {Promise<string>} the stored state as JSON text */
export async function getStateText(env) {
  return (
    (await env.KV_STATUS_PAGE.get(kvDataKey, { type: 'text', cacheTtl: 30 })) ??
    '{}'
  )
}

export async function getState(env) {
  const state = await env.KV_STATUS_PAGE.get(kvDataKey, 'json')
  return state ?? { lastUpdate: {}, monitors: {} }
}

export async function saveState(env, state) {
  await env.KV_STATUS_PAGE.put(kvDataKey, JSON.stringify(state))
}

/** Drops monitors that left config.yaml and days that left the histogram. */
export function pruneState(state) {
  const configured = new Set(config.monitors.map(({ id }) => id))
  const oldest = new Date()
  oldest.setUTCDate(oldest.getUTCDate() - config.settings.daysInHistogram)
  const oldestDay = oldest.toISOString().split('T')[0]

  for (const [id, monitor] of Object.entries(state.monitors)) {
    if (!configured.has(id)) {
      delete state.monitors[id]
      continue
    }
    for (const day of Object.keys(monitor.checks)) {
      if (day < oldestDay) {
        delete monitor.checks[day]
      }
    }
  }
}
