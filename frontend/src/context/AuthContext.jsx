
import React, {
    createContext,
    useContext,
    useState,
    useEffect
} from "react";

import API from "../services/api";
import { loginUser, logoutUser } from "../services/authService";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Verify saved login with backend
    useEffect(() => {
        const checkAuth = async () => {
            const token = localStorage.getItem("token");

            if (!token) {
                setLoading(false);
                return;
            }

            try {
                const response = await API.get("/auth/me");
                setUser(response.data.user);
                localStorage.setItem(
                    "user",
                    JSON.stringify(response.data.user)
                );
            } catch (error) {
                logoutUser();
                setUser(null);
            } finally {
                setLoading(false);
            }
        };

        checkAuth();
    }, []);

    const login = async (email, password) => {
        setLoading(true);

        try {
            const data = await loginUser({ email, password });

            localStorage.setItem("token", data.token);
            localStorage.setItem("user", JSON.stringify(data.user));

            setUser(data.user);

            return { success: true, user: data.user };

        } catch (error) {
            return {
                success: false,
                message: error.response?.data?.message ||
                    "Unable to connect to server"
            };

        } finally {
            setLoading(false);
        }
    };

    const logout = async () => {
        await API.post("/auth/logout").catch(() => {});
        logoutUser();
        setUser(null);
    };

    return (
        <AuthContext.Provider
            value={{ user, loading, login, logout }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
