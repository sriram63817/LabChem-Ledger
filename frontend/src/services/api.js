import axios from "axios";

const API = axios.create({
    baseURL: "http://localhost:5000/api",
    headers: {
        "Content-Type": "application/json"
    }
});

API.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("token");

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// Live refresh after every change, and a popup for every failed action
API.interceptors.response.use(
    (response) => {
        if (response.config.method !== "get") window.dispatchEvent(new Event("labchem-alerts-changed"));
        return response;
    },
    (error) => {
        if (error.config && error.config.method !== "get") {
            window.dispatchEvent(new CustomEvent("labchem-popup", { detail: error.response?.data?.message || "Server is not reachable" }));
        }
        return Promise.reject(error);
    }
);

export default API;