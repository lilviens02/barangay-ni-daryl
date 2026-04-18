import { apiRequest } from "./client";
export const login = (email, password, role) => apiRequest("/login", { method: "POST", body: JSON.stringify({ email, password, role }) });
export const registerResident = (formData) => apiRequest("/register", { method: "POST", body: formData });
export const registerStaff = (formData) => apiRequest("/register/staff", { method: "POST", body: formData });
