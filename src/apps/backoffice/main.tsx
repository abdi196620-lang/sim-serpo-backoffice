import { createRoot } from 'react-dom/client';
import { BackofficeApp } from './BackofficeApp';
import { ErrorBoundary } from '../../shared/components/ErrorBoundary';
import { registerMapsQuotaListeners } from '../../shared/utils/mapsQuota';
import '../../shared/index.css';

registerMapsQuotaListeners();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <BackofficeApp />
  </ErrorBoundary>
);
