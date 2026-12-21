import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@fontsource-variable/nunito';
import App from './App';
import './index.css';

const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);

// Built pages arrive as finished HTML; React takes them over without redrawing.
// In `npm run dev` the page starts empty, so React draws it from scratch.
const root = document.getElementById('root');
// (an element, not just the <!--app--> placeholder comment the dev page keeps)
if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);
