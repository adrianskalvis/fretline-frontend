import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { applyTheme, watchSystemTheme } from './lib/theme'
import './styles/global.css'

applyTheme()
watchSystemTheme()

const root = document.getElementById('app')
if (root) createRoot(root).render(<App />)
