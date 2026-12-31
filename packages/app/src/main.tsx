import './older.ts';
import { StrictMode } from 'react';
import '@fontsource-variable/libre-franklin/index.css';
import '@fontsource-variable/rokkitt/index.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { applySettings } from './settings.ts';
import './styles.css';
import { listenForTouch } from './touch.ts';
import { listenForBack } from './ui/back.ts';
import { followKeyboard } from './ui/keyboard.ts';
import { startHelper } from './web/browser.ts';

applySettings();
listenForBack();
listenForTouch();
followKeyboard();
startHelper();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
