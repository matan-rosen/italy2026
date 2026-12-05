/** Set in .env.local for local runs, and as GitHub Actions secret/variable for the deployed site. */
export const MAPS_KEY: string = import.meta.env.VITE_MAPS_KEY ?? '';
/** DEMO_MAP_ID works for development until a real vector Map ID exists. */
export const MAP_ID: string = import.meta.env.VITE_MAP_ID || 'DEMO_MAP_ID';
