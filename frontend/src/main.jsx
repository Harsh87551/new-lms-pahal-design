import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './utils/sweetalert';
import './index.css';
import App from './App.jsx';
import './components/common/GlobalTable.css';
createRoot(document.getElementById('root')).render(<StrictMode>
    <App />
  </StrictMode>);
