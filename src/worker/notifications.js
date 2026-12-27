import config from './config.js'

// older deployments stored this value for secrets that were not set
const unsetSecret = 'default-gh-action-secret'

const isSet = (secret) => Boolean(secret) && secret !== unsetSecret

const getOperationalLabel = (operational) =>
  operational
    ? config.settings.monitorLabelOperational
    : config.settings.monitorLabelNotOperational

const describeCheck = (monitor) => `${monitor.method || 'GET'} ${monitor.url}`

const postJson = (url, payload) => ({
  url,
  init: {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  },
})

function slackMessage(env, monitor, operational) {
  const label = getOperationalLabel(operational)
  const icon = operational ? ':white_check_mark:' : ':x:'

  return postJson(env.SECRET_SLACK_WEBHOOK_URL, {
    attachments: [
      {
        fallback: `Monitor ${monitor.name} changed status to ${label}`,
        color: operational ? '#36a64f' : '#f2c744',
        blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `Monitor *${monitor.name}* changed status to *${label}*`,
            },
          },
          {
            type: 'context',
            elements: [
              {
                type: 'mrkdwn',
                text: `${icon} \`${describeCheck(monitor)}\` - :eyes: <${config.settings.url}|Status Page>`,
              },
            ],
          },
        ],
      },
    ],
  })
}

// https://core.telegram.org/bots/api#markdownv2-style
const escapeText = (text) => text.replace(/[_*[\]()~`>#+\-=|{}.!\\]/g, '\\$&')
const escapeCode = (text) => text.replace(/[`\\]/g, '\\$&')
const escapeLink = (text) => text.replace(/[)\\]/g, '\\$&')

function telegramMessage(env, monitor, operational) {
  const name = escapeText(monitor.name)
  const label = escapeText(getOperationalLabel(operational))
  const icon = operational ? '✅' : '❌'

  return postJson(
    `https://api.telegram.org/bot${env.SECRET_TELEGRAM_API_TOKEN}/sendMessage`,
    {
      chat_id: env.SECRET_TELEGRAM_CHAT_ID,
      parse_mode: 'MarkdownV2',
      text: `Monitor *${name}* changed status to *${label}*
${icon} \`${escapeCode(describeCheck(monitor))}\` \\- 👀 [Status Page](${escapeLink(config.settings.url)})`,
    },
  )
}

// Visualize your payload using https://leovoel.github.io/embed-visualizer/
function discordMessage(env, monitor, operational) {
  const icon = operational ? ':white_check_mark:' : ':x:'

  return postJson(env.SECRET_DISCORD_WEBHOOK_URL, {
    username: config.settings.title,
    avatar_url: new URL(config.settings.logo, config.settings.url).href,
    embeds: [
      {
        title: `${monitor.name} is ${getOperationalLabel(operational)} ${icon}`,
        description: `\`${describeCheck(monitor)}\` - :eyes: [Status Page](${config.settings.url})`,
        color: operational ? 3581519 : 13632027,
      },
    ],
  })
}

async function send(service, { url, init }) {
  try {
    const response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) {
      throw new Error(`answered ${response.status}: ${await response.text()}`)
    }
  } catch (error) {
    // the URL holds a secret, so keep it out of the log
    console.error(new Error(`${service} notification failed: ${error.message}`))
  }
}

export async function notify(env, monitor, operational) {
  const messages = []

  if (isSet(env.SECRET_SLACK_WEBHOOK_URL)) {
    messages.push(send('Slack', slackMessage(env, monitor, operational)))
  }
  if (
    isSet(env.SECRET_TELEGRAM_API_TOKEN) &&
    isSet(env.SECRET_TELEGRAM_CHAT_ID)
  ) {
    messages.push(send('Telegram', telegramMessage(env, monitor, operational)))
  }
  if (isSet(env.SECRET_DISCORD_WEBHOOK_URL)) {
    messages.push(send('Discord', discordMessage(env, monitor, operational)))
  }

  await Promise.all(messages)
}
