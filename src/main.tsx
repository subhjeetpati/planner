import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/lexend/wght.css';
import '@fontsource-variable/figtree/wght.css';
import './styles/tokens.css';
import './styles/app.css';
import App from './App';
import { startOffline } from './lib/offline';
import { loadData } from './lib/store';
import { startSync } from './lib/sync';
import { showToast } from './lib/toast';

startOffline();
const root = createRoot(document.getElementById('root')!);
loadData()
  .then(startSync)
  .catch(() => showToast("Nothing can be saved in this browser, so changes here won't last."))
  .finally(() => root.render(<StrictMode><App /></StrictMode>));
