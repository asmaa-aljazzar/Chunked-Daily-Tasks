import { createSessionRequests } from './apiSession'
import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8000' : undefined),
    withCredentials: true,
    withXSRFToken:true,
    headers: {Accept: 'application/json'},
})

export const { ensureCsrfCookie, logoutSession } = createSessionRequests(api)

export default api;
