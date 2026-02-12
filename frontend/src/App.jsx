import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Outlet, Navigate } from 'react-router-dom';

// --- Auth Imports ---
import { useAuth } from './context/AuthProvider';
import RequireAuth from './components/RequireAuth';
import Login from './pages/Login';

// --- Page Imports ---
import Home from './pages/Home';
import TotalCosts from './pages/TotalCosts';
import GreenCoffee from './pages/GreenCoffee';
import Blends from './pages/Blends';
import BlendedInventory from './pages/BlendedInventory';
import RoastedInventory from './pages/RoastedInventory';
import RoastProcess from './pages/RoastProcess';
import RoastedDetails from './pages/RoastedDetails';
import Costs from './pages/Costs';
import Flavors from './pages/Flavors';
import Customers from './pages/Customers';
import NewSale from './pages/NewSale';
import SalesHistory from './pages/SalesHistory';
import Balances from './pages/Balances';

const App = () => {
  // Get auth state and logout function
  const { user, logout } = useAuth();
  
  const [lang, setLang] = useState(localStorage.getItem('patria_lang') || 'en');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('patria_lang', lang);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Prevent scrolling when sidebar is open
  useEffect(() => {
    if (isSidebarOpen) {
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    } else {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [isSidebarOpen]);

  // --- The Main Application Layout (Navbar + Sidebar + Content Area) ---
  // This layout will only be rendered if the user is authenticated.
  const AppLayout = () => (
    <div className={`min-h-screen bg-[#F3F4F6] ${lang === 'ar' ? 'font-arabic' : ''}`}>
      {/* NAVBAR */}
      <nav className="bg-[#3E2723] text-white p-4 sticky top-0 z-50 shadow-md">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSidebarOpen(true)} className="text-2xl hover:text-[#556B2F] transition">
              <i className="fa-solid fa-bars"></i>
            </button>
            <h1 className="text-xl font-black tracking-tight">
              PATRIA <span className="text-[#556B2F]">COFFEE</span>
            </h1>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Language Switcher */}
            <button
              onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
              className="bg-[#556B2F] px-4 py-1.5 rounded-full text-xs font-bold hover:bg-black transition-all"
            >
              {lang === 'en' ? 'العربية' : 'English'}
            </button>

            {/* Logout Button - Only shows if user exists */}
            {user && (
                <button 
                    onClick={logout}
                    className="bg-[#3E2723] border border-[#556B2F] text-white px-3 py-1.5 rounded-full text-xs font-bold hover:bg-[#2d1c19] transition-all flex items-center gap-2"
                    title="Logout"
                >
                    <i className="fa-solid fa-right-from-bracket"></i>
                    <span className="hidden md:inline">{user.username}</span>
                </button>
            )}
          </div>
        </div>
      </nav>

      {/* SIDEBAR */}
      <div className={`fixed inset-0 z-[60] transition-all duration-300 ${isSidebarOpen ? 'visible opacity-100' : 'invisible opacity-0'}`}>
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setIsSidebarOpen(false)}></div>
        <div
          className={`absolute top-0 bottom-0 w-64 bg-white shadow-2xl transition-transform duration-300 transform ${
            isSidebarOpen ? 'translate-x-0' : lang === 'ar' ? 'translate-x-full' : '-translate-x-full'
          } ${lang === 'ar' ? 'right-0' : 'left-0'} overflow-y-auto`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div className="bg-[#3E2723] p-6 text-white flex justify-between items-center sticky top-0 z-10">
            <span className="font-bold tracking-widest">MENU</span>
            <button onClick={() => setIsSidebarOpen(false)} className="text-2xl">
              &times;
            </button>
          </div>

          <div className="p-4 flex flex-col gap-2">
             {/* --- Sidebar Links (Kept exactly as they were) --- */}
            <Link to="/" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-orange-500">
              <i className="fa-solid fa-house text-orange-500"></i> {lang === 'ar' ? 'الرئيسية' : 'Dashboard'}
            </Link>

            <Link to="/total-costs" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-yellow-600">
              <i className="fa-solid fa-chart-pie text-yellow-600"></i> {lang === 'ar' ? 'الأرباح والتكاليف الكلية' : 'Total Financials'}
            </Link>

            <Link to="/green-coffee" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-[#556B2F]">
              <i className="fa-solid fa-leaf text-[#556B2F]"></i> {lang === 'ar' ? 'البن الأخضر' : 'Green Coffee'}
            </Link>

            <Link to="/roast-process" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-orange-500">
              <i className="fa-solid fa-fire text-orange-500"></i> {lang === 'ar' ? 'عملية تحميص' : 'Roasting Process'}
            </Link>  

            <Link to="/roasted-inventory" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-orange-700">
              <i className="fa-solid fa-boxes-stacked text-orange-700"></i> {lang === 'ar' ? 'مخزن المحمص' : 'Roasted Inventory'}
            </Link>

            <Link to="/blends" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-blue-500">
              <i className="fa-solid fa-flask text-blue-500"></i> {lang === 'ar' ? 'التوليفات' : 'Blends'}
            </Link>

            <Link to="/blended-inventory" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-[#3E2723]">
              <i className="fa-solid fa-warehouse text-[#3E2723]"></i> {lang === 'ar' ? 'مخزن التوليفات' : 'Blended Inventory'}
            </Link>

            <Link to="/flavors" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-pink-600">
              <i className="fa-solid fa-vial text-pink-600"></i> {lang === 'ar' ? 'النكهات والاضافات' : 'Flavors & Additives'}
            </Link>            

            <Link to="/costs" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-blue-600">
              <i className="fa-solid fa-calculator text-blue-600"></i> {lang === 'ar' ? 'التكاليف' : 'Costs'}
            </Link>

            <Link to="/customers" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-blue-400">
              <i className="fa-solid fa-users text-blue-400"></i> {lang === 'ar' ? 'العملاء' : 'Customers'}
            </Link>

            <Link to="/new-sale" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-green-500">
              <i className="fa-solid fa-cart-plus text-green-500"></i> {lang === 'ar' ? 'عملية بيع' : 'New Sale'}
            </Link>

            <Link to="/sales-history" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-[#3E2723]">
              <i className="fa-solid fa-clock-rotate-left text-[#3E2723]"></i> {lang === 'ar' ? 'سجل المبيعات' : 'Sales History'}
            </Link>

           <Link to="/balances" onClick={() => setIsSidebarOpen(false)} className="p-4 hover:bg-gray-100 rounded-xl font-bold flex items-center gap-3 border-l-4 border-teal-600">
              <i className="fa-solid fa-scale-balanced text-teal-600"></i> {lang === 'ar' ? 'الأرصدة' : 'Balances'}
            </Link>

          </div>
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <div className="max-w-7xl mx-auto p-4 md:p-8">
        {/* <Outlet /> will render the specific page selected by the router below */}
        <Outlet />
      </div>
    </div>
  );


  // --- Main Router Structure ---
  return (
    <Router>
      <Routes>
        {/* PUBLIC ROUTE: Login Page (No Layout) */}
        <Route path="/login" element={<Login />} />

        {/* PROTECTED ROUTES: All app pages */}
        {/* 1. Check if authenticated */}
        <Route element={<RequireAuth />}>
          {/* 2. Apply the App Layout (Navbar/Sidebar) */}
          <Route element={<AppLayout />}>
             {/* 3. Render the specific page inside the layout's Outlet */}
            <Route path="/" element={<Home lang={lang} />} />
            <Route path="/blends" element={<Blends lang={lang} />} />
            <Route path="/total-costs" element={<TotalCosts lang={lang} />} />
            <Route path="/green-coffee" element={<GreenCoffee lang={lang} />} />
            <Route path="/blended-inventory" element={<BlendedInventory lang={lang} />} />
            <Route path="/roasted-inventory" element={<RoastedInventory lang={lang} />} />
            <Route path="/roast-process" element={<RoastProcess lang={lang} />} />
            <Route path="/roasted-details/:id" element={<RoastedDetails lang={lang} />} />
            <Route path="/costs" element={<Costs lang={lang} />} />
            <Route path="/flavors" element={<Flavors lang={lang} />} />
            <Route path="/customers" element={<Customers lang={lang} />} />
            <Route path="/new-sale" element={<NewSale lang={lang} />} />
            <Route path="/sales-history" element={<SalesHistory lang={lang} />} />
            <Route path="/balances" element={<Balances lang={lang} />} />
          </Route>
        </Route>

        {/* Catch-all redirect to home (which will redirect to login if needed) */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
};

export default App;