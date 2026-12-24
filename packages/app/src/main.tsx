import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { applySettings } from './settings.ts';
import './styles.css';
import { listenForBack } from './ui/back.ts';
import { followKeyboard } from './ui/keyboard.ts';
import { startHelper } from './web/browser.ts';

applySettings();
listenForBack();
followKeyboard();
startHelper();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
