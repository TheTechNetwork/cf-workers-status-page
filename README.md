# Cloudflare Worker - Status Page

Monitor your websites, showcase status including daily history, and get a Slack, Discord or Telegram notification whenever your website status changes. Using **Cloudflare Workers**, **CRON Triggers,** and **KV storage**. Check [my status page](https://status-page.eidam.dev) out! 🚀

![Status Page](.gitbook/assets/status_page_screenshot.png)

![Slack notifications](.gitbook/assets/slack_screenshot.png)

## Pre-requisites

- A [Cloudflare account](https://dash.cloudflare.com/sign-up/workers). The Workers Paid plan \($5/mo\) is recommended, see [below](#workers-free-plan) for the Free plan.
- [Node.js](https://nodejs.org/) 22.12 or newer and [Yarn 1](https://classic.yarnpkg.com/)
- Some websites/APIs to watch 🙂
- _\(optional\)_ a Slack or Discord incoming webhook, or a Telegram bot

## Getting started

1. Clone this repository and run `yarn install`
2. Edit [config.yaml](./config.yaml) to adjust configuration and list all of your websites/APIs you want to monitor

   ```yaml
   settings:
     title: 'Status Page'
     url: 'https://status-page.eidam.dev' # used for Slack & Discord messages
     logo: logo-192x192.png # image in ./public/ folder
     daysInHistogram: 90 # number of days you want to display in histogram
     collectResponseTimes: false # experimental feature, enable only for <5 monitors or on paid plans

     # configurable texts across the status page
     allmonitorsOperational: 'All Systems Operational'
     notAllmonitorsOperational: 'Not All Systems Operational'
     monitorLabelOperational: 'Operational'
     monitorLabelNotOperational: 'Not Operational'
     monitorLabelNoData: 'No data'
     dayInHistogramNoData: 'No data'
     dayInHistogramOperational: 'All good'
     dayInHistogramNotOperational: 'Some checks failed'

   # list of monitors
   monitors:
     - id: workers-cloudflare-com # unique identifier
       name: workers.cloudflare.com
       description: 'You write code. They handle the rest.' # default=empty
       url: 'https://workers.cloudflare.com/' # URL to fetch
       method: GET # default=GET
       expectStatus: 200 # operational status, default=200
       followRedirect: false # should fetch follow redirects, default=false
       linkable: false # should the titles be links to the service, default=true
   ```

3. Deploy, in one of two ways. The first deploy creates the KV namespace that stores the history.
   - From your computer: `yarn wrangler login`, then `yarn deploy`
   - On every push: in the Cloudflare dashboard, [connect the repository](https://developers.cloudflare.com/workers/ci-cd/builds/) with the deploy command `yarn deploy` and no build command. The Worker must be named `cf-workers-status-page`, like in [wrangler.toml](./wrangler.toml).
4. _\(optional\)_ Add the secrets for the notifications you want

   ```
   yarn wrangler secret put SECRET_SLACK_WEBHOOK_URL
   yarn wrangler secret put SECRET_DISCORD_WEBHOOK_URL
   ```

   You can also add them in the dashboard, in the Worker's settings under Variables and Secrets.

5. _\(optional\)_ Add a [custom domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) to the Worker

## Updating from the Flareact version

- To keep your history, add the `id` of your KV namespace to `[[kv_namespaces]]` in [wrangler.toml](./wrangler.toml) before you deploy. The data format has not changed.
- The GitHub workflow no longer deploys. Connect the repository in Cloudflare as described above, and add the notification secrets to the Worker. The secrets in GitHub are no longer used.
- Remove monitors you don't need from [config.yaml](./config.yaml). As long as one fails, such as the test monitor "EBLab Screenconnect DOWN", the page says "Not All Systems Operational".

### Telegram notifications

1. [Create a new Bot](https://core.telegram.org/bots#creating-a-new-bot)
2. Store the token you received with `yarn wrangler secret put SECRET_TELEGRAM_API_TOKEN`
3. Send a message to the bot from the telegram account which should receive the alerts (Something more than `/start`)
4. Get the chat id with `curl https://api.telegram.org/bot<YOUR TELEGRAM API TOKEN>/getUpdates | jq '.result[0] .message .chat .id'`
5. Store the chat id with `yarn wrangler secret put SECRET_TELEGRAM_CHAT_ID`

## Workers Free plan

In [wrangler.toml](./wrangler.toml):

- Change the CRON trigger to a 2 minutes interval (`crons = ["*/2 * * * *"]`), because the plan includes 1,000 KV writes a day
- Remove `[limits]`, which only the paid plan supports

## Good to know

- **A check fails** when the status is not the expected one, or when there is no answer within 10 seconds
- **The number of monitors is limited** by the [subrequests](https://developers.cloudflare.com/workers/platform/limits/#subrequests) a Worker can make in one run. Each monitor uses one, and each notification uses one more.
- **KV replication lag** - You might get a notification instantly, however it may take up to a minute to see the change on your status page
- **Initial delay (no data)** - It takes couple of minutes to schedule and run CRON Triggers for the first time
- **Logs, traces and errors** are in the Cloudflare dashboard, under the Worker's Observability tab

## Development

```
yarn dev       # http://localhost:8787, with its own local data
yarn test
yarn format
```

To run the checks once in development, start `yarn dev --test-scheduled` and open `http://localhost:8787/__scheduled`.

The Worker (`src/worker`) checks the monitors every minute and puts the stored data into the page. The page (`src/client`) is a React app that shows it.
