import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from 'cloudflare:test'
import { env, exports } from 'cloudflare:workers'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import config from '../src/worker/config.js'
import worker from '../src/worker/index.js'

const kvKey = 'monitors_data_v1_1'
const [first, second] = config.monitors
const today = new Date().toISOString().split('T')[0]
const daysAgo = (days) =>
  new Date(Date.now() - days * 86_400_000).toISOString().split('T')[0]

const secrets = {
  SECRET_SLACK_WEBHOOK_URL: 'https://slack.test/hook',
  SECRET_DISCORD_WEBHOOK_URL: 'https://discord.test/hook',
  SECRET_TELEGRAM_API_TOKEN: 'token',
  SECRET_TELEGRAM_CHAT_ID: '42',
}

let answers
let sent

beforeEach(async () => {
  await env.KV_STATUS_PAGE.delete(kvKey)
  answers = {}
  sent = []
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    if (init.method === 'POST') {
      sent.push({ url, body: JSON.parse(init.body) })
      return new Response('ok')
    }
    if (init.method === 'OPTIONS') {
      return new Response(null, { headers: { 'cf-ray': 'abc-ORD' } })
    }
    const answer = answers[url] ?? 200
    if (answer instanceof Error) {
      throw answer
    }
    return new Response('page', { status: answer })
  })
})

afterEach(() => vi.restoreAllMocks())

async function runCron(extraEnv) {
  const ctx = createExecutionContext()
  await worker.scheduled(
    createScheduledController(),
    { ...env, ...extraEnv },
    ctx,
  )
  await waitOnExecutionContext(ctx)
  return env.KV_STATUS_PAGE.get(kvKey, 'json')
}

test('records a successful run', async () => {
  const state = await runCron()

  expect(state.lastUpdate).toMatchObject({ allOperational: true, loc: 'ORD' })
  expect(Object.keys(state.monitors)).toEqual(
    config.monitors.map(({ id }) => id),
  )
  expect(state.monitors[first.id].lastCheck.operational).toBe(true)
  expect(state.monitors[first.id].checks[today].res.ORD.n).toBe(1)
})

test('a monitor that does not answer counts as failed, and the others still run', async () => {
  answers[first.url] = new Error('connection refused')
  const state = await runCron()

  expect(state.lastUpdate.allOperational).toBe(false)
  expect(state.monitors[first.id].lastCheck).toMatchObject({
    operational: false,
    statusText: 'connection refused',
  })
  expect(state.monitors[second.id].lastCheck.operational).toBe(true)
})

test('counts one incident until the monitor recovers', async () => {
  answers[first.url] = 503
  await runCron()
  await runCron()
  answers[first.url] = 200
  await runCron()
  answers[first.url] = 503
  const state = await runCron()

  expect(state.monitors[first.id].checks[today].fails).toBe(2)
})

test('notifies only when a status changes', async () => {
  await runCron(secrets)
  sent.length = 0
  await runCron(secrets)
  expect(sent).toEqual([])

  answers[first.url] = 500
  await runCron(secrets)
  expect(sent.map(({ url }) => url).sort()).toEqual([
    'https://api.telegram.org/bottoken/sendMessage',
    'https://discord.test/hook',
    'https://slack.test/hook',
  ])
  const telegram = sent.find(({ url }) => url.includes('telegram'))
  expect(telegram.body.text).toContain('*workers\\.cloudflare\\.com*')
})

test('does not use placeholder secrets', async () => {
  await runCron({ SECRET_SLACK_WEBHOOK_URL: 'default-gh-action-secret' })
  expect(sent).toEqual([])
})

test('a failed notification is logged without its secret URL', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const answer = fetch.getMockImplementation()
  fetch.mockImplementation((url, init) =>
    init.method === 'POST'
      ? new Response('no_service', { status: 404 })
      : answer(url, init),
  )
  await runCron({ SECRET_SLACK_WEBHOOK_URL: secrets.SECRET_SLACK_WEBHOOK_URL })

  expect(error).toHaveBeenCalled()
  const { message } = error.mock.calls[0][0]
  expect(message).toContain('Slack notification failed: answered 404')
  expect(message).not.toContain('slack.test')
})

test('drops removed monitors and days outside the histogram', async () => {
  const oldDay = daysAgo(config.settings.daysInHistogram + 1)
  const recentDay = daysAgo(1)
  const monitor = {
    firstCheck: oldDay,
    lastCheck: { operational: true },
    checks: {
      [oldDay]: { fails: 1, res: {} },
      [recentDay]: { fails: 2, res: {} },
    },
  }
  await env.KV_STATUS_PAGE.put(
    kvKey,
    JSON.stringify({
      lastUpdate: {},
      monitors: { [first.id]: monitor, removed: monitor },
    }),
  )
  const { monitors } = await runCron()

  expect(monitors.removed).toBeUndefined()
  expect(monitors[first.id].checks[oldDay]).toBeUndefined()
  expect(monitors[first.id].checks[recentDay].fails).toBe(2)
})

test('the page contains the stored data and cannot be broken out of', async () => {
  const state = { monitors: {}, note: '</script><script>alert(1)</script>' }
  await env.KV_STATUS_PAGE.put(kvKey, JSON.stringify(state))
  const response = await exports.default.fetch('https://example.com/')
  const html = await response.text()

  expect(response.status).toBe(200)
  expect(html).not.toContain('<script>alert(1)')
  const [, json] = html.match(/id="status">(.*?)<\/script>/s)
  expect(JSON.parse(json)).toEqual(state)
})

test('the page loads before the first check, and answers HEAD', async () => {
  const response = await exports.default.fetch('https://example.com/')
  expect(await response.text()).toContain('id="status">{}</script>')

  const head = await exports.default.fetch('https://example.com/', {
    method: 'HEAD',
  })
  expect(head.status).toBe(200)
})
