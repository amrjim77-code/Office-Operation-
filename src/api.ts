// Detect environment to set the correct API base URL
// Use relative path for local development (Vite proxy)
// Use absolute path for production Cloudflare worker
export const API_BASE_URL = import.meta.env.DEV 
  ? '' 
  : 'https://office-os-backend.amrjim77.workers.dev';
