import { useState } from 'react'
import config from '../../config.yaml'
import MonitorCard from './MonitorCard.jsx'
import MonitorFilter from './MonitorFilter.jsx'
import MonitorStatusHeader from './MonitorStatusHeader.jsx'
import ThemeSwitcher from './ThemeSwitcher.jsx'

export default function App({ monitors, lastUpdate }) {
  const [term, setTerm] = useState('')
  const visible = config.monitors.filter(({ name }) =>
    name.toLowerCase().includes(term.toLowerCase()),
  )

  return (
    <div className="min-h-screen">
      <title>{config.settings.title}</title>
      <div className="container mx-auto px-4">
        <div className="flex flex-row justify-between items-center p-4">
          <div className="flex flex-row items-center">
            <img className="h-8 w-auto" src={config.settings.logo} alt="" />
            <h1 className="ml-4 text-3xl">{config.settings.title}</h1>
          </div>
          <div className="flex flex-row items-center">
            <ThemeSwitcher />
            <MonitorFilter value={term} onChange={setTerm} />
          </div>
        </div>
        <MonitorStatusHeader lastUpdate={lastUpdate} />
        {visible.map((monitor) => (
          <MonitorCard
            key={monitor.id}
            monitor={monitor}
            data={monitors[monitor.id]}
          />
        ))}
        <div className="flex flex-row justify-between mt-4 text-sm">
          <div>
            Powered by{' '}
            <a
              href="https://workers.cloudflare.com/"
              target="_blank"
              rel="noopener"
            >
              Cloudflare Workers
            </a>{' '}
            &{' '}
            <a href="https://react.dev/" target="_blank" rel="noopener">
              React
            </a>
          </div>
          <div>
            <a
              href="https://github.com/eidam/cf-workers-status-page"
              target="_blank"
              rel="noopener"
            >
              Get Your Status Page
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
