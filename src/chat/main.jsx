import { createRoot } from 'react-dom/client';
import '../renderer/renderer.css';
import './chat.css';
import { ChatApp } from './ChatApp.jsx';

// Bytes resolves its colour tokens under data-lk-theme. Follow the viewer's OS theme.
const dark = window.matchMedia('(prefers-color-scheme: dark)');
const sync = () => document.documentElement.setAttribute('data-lk-theme', dark.matches ? 'dark' : 'light');
sync();
dark.addEventListener('change', sync);

createRoot(document.getElementById('root')).render(<ChatApp />);
