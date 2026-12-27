import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

const status = JSON.parse(document.getElementById('status').textContent || '{}')

createRoot(document.getElementById('root')).render(
  <App monitors={status.monitors ?? {}} lastUpdate={status.lastUpdate ?? {}} />,
)
