import axios from 'axios';

import { getServerHost, getServerPort } from './server-address';

/** Client for the running API that resolves for every status, so tests can assert on error responses. */
export const api = axios.create({
  baseURL: `http://${getServerHost()}:${getServerPort()}`,
  validateStatus: () => true,
});
