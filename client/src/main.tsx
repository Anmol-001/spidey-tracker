import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { refreshSession } from './services/api.client';
// Self-hosted type: Anek Latin with its width axis, and Anek Devanagari for Marathi and
// Hindi text (each subset downloads only when a page uses its characters)
import '@fontsource-variable/anek-latin/wdth.css';
import '@fontsource-variable/anek-devanagari/wght.css';
import './styles/index.css';

// Restore the session from the refresh cookie (the access token lives in memory only).
// Failures are reflected in the session state; useAuth exposes them.
void refreshSession().catch(() => undefined);

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Failed to find root DOM element with id "root"');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
