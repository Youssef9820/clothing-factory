import React from 'react';
import { useLocation, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';

const RequireAuth = () => {
    const { user, loading } = useAuth();
    const location = useLocation();

    // If auth status is still being checked, show nothing or a loading spinner.
    // This prevents kicking the user to login page prematurely.
    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#F3F4F6]">
                <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-[#3E2723]"></div>
            </div>
        );
    }

    // If not logged in, redirect to login page, but remember where they were trying to go.
    if (!user) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    // If logged in, render the child route (the protected page).
    return <Outlet />;
};

export default RequireAuth;