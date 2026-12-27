import config from '../../config.yaml'
import MonitorDayAverage from './MonitorDayAverage.jsx'

const {
  daysInHistogram,
  dayInHistogramNoData,
  dayInHistogramOperational,
  dayInHistogramNotOperational,
} = config.settings

function getDays() {
  return Array.from({ length: daysInHistogram }, (_, index) => {
    const date = new Date()
    date.setUTCDate(date.getUTCDate() - daysInHistogram + 1 + index)
    return date.toISOString().split('T')[0]
  })
}

function getDayStatus(kvMonitor, day) {
  // days before the first check have no data
  if (!kvMonitor || kvMonitor.firstCheck > day) {
    return { color: '', label: dayInHistogramNoData }
  }
  const fails = kvMonitor.checks[day]?.fails
  return fails > 0
    ? { color: 'yellow', label: `${fails} ${dayInHistogramNotOperational}` }
    : { color: 'green', label: dayInHistogramOperational }
}

export default function MonitorHistogram({ kvMonitor }) {
  return (
    <div className="flex flex-row items-center histogram">
      {getDays().map((day) => {
        const { color, label } = getDayStatus(kvMonitor, day)
        const averages = Object.entries(kvMonitor?.checks[day]?.res ?? {})

        return (
          <div key={day} className="hitbox tooltip">
            <div className={`${color} bar`} />
            <div className="content text-center py-1 px-2 mt-2 left-1/2 -ml-20 w-40 text-xs">
              {day}
              <br />
              <span className="font-semibold text-sm">{label}</span>
              {averages.map(([location, { a }]) => (
                <MonitorDayAverage key={location} location={location} avg={a} />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
