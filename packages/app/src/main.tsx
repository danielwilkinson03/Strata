import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { applySettings } from './settings.ts';
import './styles.css';
import { listenForTouch } from './touch.ts';
import { listenForBack } from './ui/back.ts';
import { startHelper } from './web/browser.ts';

applySettings();
listenForBack();
listenForTouch();
startHelper();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
