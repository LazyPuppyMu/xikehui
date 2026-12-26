import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './base.css'
import { App } from './App'
import './motion/ui/interactions.css'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
