import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/lexend/wght.css';
import '@fontsource-variable/figtree/wght.css';
import './styles/tokens.css';
import './styles/app.css';
import App from './App';
import { startOffline } from './lib/offline';

startOffline();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
