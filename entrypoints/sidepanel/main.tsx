import React from 'react';
import { createRoot } from 'react-dom/client';
import { SeoPanel } from '../../src/ui/SeoPanel';
import '../../src/ui/tokens.css';
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SeoPanel />
  </React.StrictMode>,
);
