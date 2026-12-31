import { createSessionRequests } from './apiSession'
import axios from "axios";
import { resolveApiBaseUrl } from './apiBase.js'

const api = axios.create({
    baseURL: resolveApiBaseUrl({ configured: import.meta.env.VITE_API_URL, development: import.meta.env.DEV, hostname: globalThis.location?.hostname }),
    withCredentials: true,
    withXSRFToken:true,
    headers: {Accept: 'application/json'},
})

export const { ensureCsrfCookie, logoutSession } = createSessionRequests(api)

export default api;
