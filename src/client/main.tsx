import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './styles/globals.css';
import { shouldReloadForStaleBuild } from './lib/stale-build-reload';

// A page of the build this tab was opened with is gone after a deploy: reload to get the new build.
window.addEventListener('vite:preloadError', (event) => {
  if (!shouldReloadForStaleBuild(window.sessionStorage, Date.now())) return;
  event.preventDefault();
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
