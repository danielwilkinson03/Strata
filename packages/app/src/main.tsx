import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { applySettings } from './settings.ts';
import './styles.css';
import { listenForBack } from './ui/back.ts';

applySettings();
listenForBack();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
