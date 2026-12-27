import config from '../../config.yaml'
import MonitorStatusLabel from './MonitorStatusLabel.jsx'
import MonitorHistogram from './MonitorHistogram.jsx'

const infoIcon = (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 20 20"
    fill="currentColor"
    className="h-5 mr-2 mx-auto text-blue-500 dark:text-blue-400"
  >
    <path
      fillRule="evenodd"
      d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
      clipRule="evenodd"
    />
  </svg>
)

export default function MonitorCard({ monitor, data }) {
  return (
    <div className="card">
      <div className="flex flex-row justify-between items-center mb-2">
        <div className="flex flex-row items-center">
          {monitor.description && (
            <div className="tooltip">
              {infoIcon}
              <div className="content text-center -translate-y-1/2 top-1/2 ml-8 w-72 text-sm object-left">
                {monitor.description}
              </div>
            </div>
          )}
          {(monitor.linkable ?? true) ? (
            <a href={monitor.url} target="_blank" rel="noopener">
              <div className="text-xl">{monitor.name}</div>
            </a>
          ) : (
            <span>
              <div className="text-xl">{monitor.name}</div>
            </span>
          )}
        </div>
        <MonitorStatusLabel kvMonitor={data} />
      </div>

      <MonitorHistogram kvMonitor={data} />

      <div className="flex flex-row justify-between items-center text-gray-400 text-sm">
        <div>{config.settings.daysInHistogram} days ago</div>
        <div>Today</div>
      </div>
    </div>
  )
}
