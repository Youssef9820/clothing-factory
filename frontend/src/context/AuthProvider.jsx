import React, { createContext, useState, useEffect, useContext } from 'react';
import api from '../api';

const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true); 
    const [error, setError] = useState(null);

    useEffect(() => {
        checkAuthStatus();
    }, []);

    const checkAuthStatus = async () => {
        try {
            await api.get('/api/auth/csrf/');
            const response = await api.get('/api/auth/status/');
            setUser(response.data.user);
        } catch (err) {
            setUser(null);
        } finally {
            setLoading(false);
        }
    };

    // LOGIN Function with Delay
    const login = async (username, password) => {
        setError(null);
        try {
            // 1. Fetch fresh token
            await api.get('/api/auth/csrf/');
            // 2. Wait 250ms for browser cookie to update
            await new Promise(resolve => setTimeout(resolve, 250));

            // 3. Post (interceptor will pick up the new cookie)
            const response = await api.post('/api/auth/login/', { username, password });
            if (response.data.status === 'success') {
                setUser(response.data.user);
                return true;
            }
        } catch (err) {
            console.error("Login failed:", err.response);
            if (err.response && err.response.status === 403) {
                 setError("Security token timed out. Please try again.");
            } else {
                 setError(err.response?.data?.error || 'Login failed');
            }
            return false;
        }
    };

    // LOGOUT Function with Delay
    const logout = async () => {
        try {
            // 1. Fetch fresh token to ensure we can post
            await api.get('/api/auth/csrf/');
            // 2. Wait 250ms
            await new Promise(resolve => setTimeout(resolve, 250));
            
            // 3. Post logout
            await api.post('/api/auth/logout/');
        } catch (err) {
            console.error("Logout failed", err);
        } finally {
            setUser(null);
        }
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading, error }}>
            {!loading && children} 
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);

export default AuthContext;