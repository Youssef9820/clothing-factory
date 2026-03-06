import React, { useState, useEffect, useRef } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import './RoastedInventory.css';



const RoastedInventory = ({ lang }) => {
  const navigate = useNavigate();
  const latestStockRequestId = useRef(0);
  const latestGreenRequestId = useRef(0);
  
  // Data States
  const [stock, setStock] = useState([]);
  
  // Time Machine States
  const [selectedMonth, setSelectedMonth] = useState(2);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [availableDates, setAvailableDates] = useState({ months: [], years: [], months_by_year: {} });
  
  // Loading and Error States
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  
  // Notification State
  const [notification, setNotification] = useState(null);

  // Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  
  // Opening Stock State
  const [greenOptions, setGreenOptions] = useState([]);
  const [showInitModal, setShowInitModal] = useState(false);
  const [initData, setInitData] = useState({
    green_id: '',
    roast_level: 'medium',
    weight: '',
    price: '',
    date: new Date().toISOString().split('T')[0]
  });
  
  // Track if we are editing an existing opening stock
  const [editingStock, setEditingStock] = useState(null);

  useEffect(() => {
    const fetchAvailableDates = async () => {
      try {
        const res = await api.get('/api/products/reports/available-dates/');
        const payload = res.data || {};
        setAvailableDates(payload);

        const years = payload.years || [];
        const monthsByYear = payload.months_by_year || {};
        const today = new Date();
        const currYear = today.getFullYear();
        const currMonth = today.getMonth() + 1;

        let initYear;
        let initMonth;
        const currMonths = monthsByYear[String(currYear)] || [];
        if (years.includes(currYear) && currMonths.includes(currMonth)) {
          initYear = currYear;
          initMonth = currMonth;
        } else {
          initYear = years.length ? years[years.length - 1] : 2026;
          const initMonths = monthsByYear[String(initYear)] || payload.months || [2];
          initMonth = initMonths.length ? initMonths[initMonths.length - 1] : 2;
        }

        setSelectedYear(initYear);
        setSelectedMonth(initMonth);
      } catch {
        setAvailableDates({ months: [2], years: [2026], months_by_year: { '2026': [2] } });

        setSelectedYear(2026);
        setSelectedMonth(2);
      }
    };

    fetchAvailableDates();
  }, []);

  useEffect(() => {
    const monthsForYear =
      availableDates.months_by_year?.[String(selectedYear)] || availableDates.months || [];
    if (monthsForYear.length && !monthsForYear.includes(selectedMonth)) {
      setSelectedMonth(monthsForYear[0]);
    }
  }, [availableDates, selectedYear, selectedMonth]);

  useEffect(() => {
    fetchStock();
    fetchGreenOptions();
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    const mm = String(selectedMonth).padStart(2, '0');
    const firstOfMonth = `${selectedYear}-${mm}-01`;
    setInitData(prev => ({ ...prev, date: firstOfMonth }));
  }, [selectedMonth, selectedYear]);

  // Auto-detect existing opening stock when user selects Origin + Roast Level
  useEffect(() => {
    if (initData.green_id && initData.roast_level && stock.length > 0) {
      
      // 1. Find the inventory item for this Combo
      const existingItem = stock.find(item => 
        item.coffee_type_id === parseInt(initData.green_id) && 
        item.roast_level === initData.roast_level
      );

      if (existingItem) {
        // 2. Check if it has an Opening Stock log (input_weight === 0)
        // We look at the history provided by the serializer
        const openingLog = existingItem.history.find(log => parseFloat(log.input_weight) === 0);
        
        if (openingLog) {
          setEditingStock(true);
          // Pre-fill data
          setInitData(prev => ({
            ...prev,
            weight: openingLog.output_weight,
            date: openingLog.date,
            // We leave price blank or keep current because 'price' isn't explicitly stored in RoastingLog, 
            // but the user can update it if they want to adjust the value.
          }));
          return;
        }
      }
    }
    // If not found, reset edit mode
    setEditingStock(false);
  }, [initData.green_id, initData.roast_level, stock]);

  const months = (availableDates.months_by_year?.[String(selectedYear)] || availableDates.months || []);
  const years = (availableDates.years || [2026]);

  const fetchGreenOptions = async () => {
    try {
      const requestId = ++latestGreenRequestId.current;
      const res = await api.get(`/api/products/green-coffee/?month=${selectedMonth}&year=${selectedYear}`);
      if (requestId !== latestGreenRequestId.current) return;
      setGreenOptions(res.data || []);
    } catch (err) {
      console.error("Failed to load green coffee options");
    }
  };

  const fetchStock = async (isRefresh = false) => {
    try {
      const requestId = ++latestStockRequestId.current;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      
      const res = await api.get(`/api/products/roasted-inventory/?month=${selectedMonth}&year=${selectedYear}`, { timeout: 10000 });
      if (requestId !== latestStockRequestId.current) return;
      setStock(res.data || []);
      
      if (isRefresh) {
        showNotification('success', lang === 'ar' ? 'تم تحديث البيانات بنجاح' : 'Data refreshed successfully');
      }
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          err.message || 
                          (lang === 'ar' ? 'فشل في تحميل المخزون' : 'Failed to load inventory');
      if (isRefresh !== true && latestStockRequestId.current === 0) {
        // no-op safety; keep behavior unchanged
      }
      setError({
        message: errorMessage,
        isNetworkError: !err.response,
      });
      
      if (isRefresh) {
        showNotification('error', errorMessage);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const showNotification = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 5000);
  };

  const handleSubmitOpening = async (e) => {
    e.preventDefault();
    if (!initData.green_id || !initData.weight || !initData.price) {
      showNotification('error', lang === 'ar' ? 'يرجى ملء جميع الحقول' : 'Please fill all fields');
      return;
    }
    // Validation: Negative check
    if (parseFloat(initData.weight) <= 0 || parseFloat(initData.price) < 0) {
      showNotification('error', lang === 'ar' ? 'القيم يجب أن تكون موجبة' : 'Values must be positive');
      return;
    }

    try {
      setLoading(true);
      await api.post('/api/products/add-initial-balance/', {
        type: 'roasted',
        id: initData.green_id, // Acts as the identity source
        roast_level: initData.roast_level,
        weight: parseFloat(initData.weight),
        price_per_kg: parseFloat(initData.price),
        date: initData.date
      });

      showNotification('success', lang === 'ar' ? 'تم إضافة رصيد أول المدة' : 'Opening stock added successfully');
      setShowInitModal(false);
      setInitData({
        green_id: '',
        roast_level: 'medium',
        weight: '',
        price: '',
        date: new Date().toISOString().split('T')[0]
      });
      fetchStock(); // Refresh list
    } catch (err) {
      showNotification('error', lang === 'ar' ? 'فشل الحفظ' : 'Save failed');
    } finally {
      setLoading(false);
    }
  };

  // Categories with enhanced styling
  const categories = [
    { 
      id: 'light', 
      name: lang === 'ar' ? 'بن فاتح' : 'Light Roast', 
      color: 'border-orange-300', 
      bg: 'bg-gradient-to-br from-orange-50 to-amber-50 dark:from-[#0A0B0D] dark:to-[#121418]',
      icon: 'fa-sun',
      iconColor: 'text-orange-500 dark:text-orange-300'
    },
    { 
      id: 'medium', 
      name: lang === 'ar' ? 'بن وسط' : 'Medium Roast', 
      color: 'border-amber-500', 
      bg: 'bg-gradient-to-br from-amber-50 to-orange-100 dark:from-[#0A0B0D] dark:to-[#121418]',
      icon: 'fa-fire',
      iconColor: 'text-amber-600 dark:text-amber-300'
    },
    { 
      id: 'dark', 
      name: lang === 'ar' ? 'بن غامق' : 'Dark Roast', 
      color: 'border-stone-700', 
      bg: 'bg-gradient-to-br from-stone-100 to-gray-200 dark:from-[#0A0B0D] dark:to-black',
      icon: 'fa-fire-flame-curved',
      iconColor: 'text-stone-800 dark:text-white/70'
    },
    { 
      id: 'specialty', 
      name: 'Specialty Coffee', 
      color: 'border-purple-400', 
      bg: 'bg-gradient-to-br from-purple-50 to-pink-50 dark:from-[#0A0B0D] dark:to-[#1A1020]',
      icon: 'fa-gem',
      iconColor: 'text-purple-600 dark:text-purple-300'
    },
  ];

  // Filter stock based on search and category
  const getFilteredStock = (categoryId) => {
    let filtered = stock.filter(s => s.roast_level === categoryId);
    
    if (searchTerm.trim()) {
      filtered = filtered.filter(item => 
        item.coffee_name?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    
    return filtered;
  };

  // Get filtered stats based on selected category and search
  const getFilteredStats = () => {
    let filtered = stock;
    
    // Apply category filter
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(item => item.roast_level === selectedCategory);
    }
    
    // Apply search filter
    if (searchTerm.trim()) {
      filtered = filtered.filter(item => 
        item.coffee_name?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    
    const totalWeight = filtered.reduce((sum, item) => sum + parseFloat(item.total_weight || 0), 0);
    const totalValue = filtered.reduce((sum, item) => sum + parseFloat(item.total_value || 0), 0);
    const totalItems = filtered.length;
    
    return { totalWeight, totalValue, totalItems };
  };
  
  const { totalWeight, totalValue, totalItems } = getFilteredStats();

  // Loading State
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[600px]">
        <div className="text-center space-y-4">
          <div className="relative w-24 h-24 mx-auto">
            <div className="absolute inset-0 border-4 border-black/10 dark:border-white/10 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-[#556B2F] dark:border-red-500 border-t-transparent rounded-full animate-spin"></div>
            <i className="fa-solid fa-boxes-stacked absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl text-[#1D1510] dark:text-white"></i>
          </div>
          <p className="text-lg font-bold text-[#5A4B41] dark:text-white/70">
            {lang === 'ar' ? 'جاري تحميل المخزون...' : 'Loading inventory...'}
          </p>
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[600px]">
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] rounded-3xl shadow-2xl border-2 border-red-100 dark:border-white/10 p-10 max-w-md w-full text-center space-y-6">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto">
            <i className="fa-solid fa-triangle-exclamation text-4xl text-red-600"></i>
          </div>
          <div>
            <h3 className="text-2xl font-black text-[#1D1510] dark:text-white mb-2">
              {lang === 'ar' ? 'حدث خطأ' : 'Error Occurred'}
            </h3>
            <p className="text-[#5A4B41] dark:text-white/70 font-medium">{error.message}</p>
            {error.isNetworkError && (
              <p className="text-sm text-[#6B5B51] dark:text-white/50 mt-2">
                {lang === 'ar' ? 'تحقق من اتصال الإنترنت' : 'Check your internet connection'}
              </p>
            )}
          </div>
          <button
            onClick={() => fetchStock()}
            className="w-full bg-[#556B2F] dark:bg-red-600 hover:bg-[#4A5F29] dark:hover:bg-red-700 text-white font-bold py-4 px-6 rounded-2xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 flex items-center justify-center gap-3"
          >
            <i className="fa-solid fa-rotate-right"></i>
            <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Try Again'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 pb-24 space-y-6 inventory-container">
      {/* Notification Toast */}
      {notification && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className={`flex items-center gap-4 p-5 rounded-2xl shadow-2xl border min-w-[300px] max-w-md ${
            notification.type === 'success' 
              ? 'bg-green-50 dark:bg-green-500/10 border-green-500/30 dark:border-green-500/20' 
              : 'bg-red-50 dark:bg-red-500/10 border-red-500/30 dark:border-red-500/20'
          }`}>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
              notification.type === 'success' 
                ? 'bg-green-500' 
                : 'bg-red-500'
            }`}>
              <i className={`fa-solid ${
                notification.type === 'success' ? 'fa-check' : 'fa-xmark'
              } text-white text-2xl`}></i>
            </div>
            <div className="flex-1">
              <p className={`font-black text-sm mb-1 ${
                notification.type === 'success' ? 'text-green-900 dark:text-green-200' : 'text-red-900 dark:text-red-200'
              }`}>
                {notification.type === 'success' 
                  ? (lang === 'ar' ? 'نجح!' : 'Success!') 
                  : (lang === 'ar' ? 'خطأ!' : 'Error!')}
              </p>
              <p className={`text-sm font-semibold ${
                notification.type === 'success' ? 'text-green-700 dark:text-green-200/80' : 'text-red-700 dark:text-red-200/80'
              }`}>
                {notification.message}
              </p>
            </div>
            <button
              onClick={() => setNotification(null)}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                notification.type === 'success' 
                  ? 'hover:bg-green-100 dark:hover:bg-green-500/20 text-green-600 dark:text-green-200' 
                  : 'hover:bg-red-100 dark:hover:bg-red-500/20 text-red-600 dark:text-red-200'
              }`}
            >
              <i className="fa-solid fa-times"></i>
            </button>
          </div>
        </div>
      )}

      {/* Header with Stats */}
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-[#3E2723] dark:bg-white/10 rounded-2xl flex items-center justify-center shadow-xl border border-black/10 dark:border-white/10">
              <i className="fa-solid fa-boxes-stacked text-white text-2xl"></i>
            </div>
            <div>
              <h1 className="text-3xl font-black text-[#1D1510] dark:text-white">
                {lang === 'ar' ? 'مخزن المنتجات النهائية' : 'Finished Goods Warehouse'}
              </h1>
              <p className="text-sm text-[#5A4B41] dark:text-white/60 font-semibold mt-1">
                {lang === 'ar' ? 'جميع المنتجات المحمصة الجاهزة للبيع' : 'All roasted products ready for sale'}
              </p>
            </div>
          </div>
          
          <div className="flex gap-2 items-center flex-wrap">
            <div className="flex gap-2">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                className="p-3 border-2 border-gray-200 dark:border-white/15 rounded-xl font-bold text-gray-700 dark:text-white outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5"
              >
                {months.map(m => (
                  <option key={m} value={m} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">
                    {new Date(2000, m - 1).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long' })}
                  </option>
                ))}
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                className="p-3 border-2 border-gray-200 dark:border-white/15 rounded-xl font-bold text-gray-700 dark:text-white outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5"
              >
                {years.map(y => (
                  <option key={y} value={y} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{y}</option>
                ))}
              </select>
            </div>

            <button
              onClick={() => setShowInitModal(true)}
              className="bg-purple-600 hover:bg-purple-700 dark:bg-purple-500/90 dark:hover:bg-purple-500 text-white font-bold py-3 px-5 rounded-xl shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-300 flex items-center gap-2 border border-black/10 dark:border-white/10"
            >
              <i className="fa-solid fa-box-archive"></i>
              <span className="hidden sm:inline">{lang === 'ar' ? 'رصيد أول' : 'Opening Stock'}</span>
            </button>

            <button
              onClick={() => fetchStock()}
              disabled={refreshing}
              className="bg-[#FBF8F1] dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 border border-black/10 dark:border-white/10 text-[#1D1510] dark:text-white font-bold py-3 px-5 rounded-xl shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <i className={`fa-solid fa-rotate-right text-[#556B2F] ${refreshing ? 'animate-spin' : ''}`}></i>
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
            {(selectedCategory !== 'all' || searchTerm) && (
              <div className="absolute top-2 right-2 bg-white/20 dark:bg-white/10 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-bold animate-pulse">
                {lang === 'ar' ? 'مُفلتر' : 'Filtered'}
              </div>
            )}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold opacity-80 uppercase tracking-wider">
                  {lang === 'ar' ? 'إجمالي الأصناف' : 'Total Items'}
                </p>
                <p className="text-4xl font-black mt-2 transition-all duration-500">{totalItems}</p>
                {(selectedCategory !== 'all' || searchTerm) && (
                  <p className="text-xs font-semibold opacity-70 mt-1">
                    {lang === 'ar' ? `من أصل ${stock.length}` : `of ${stock.length}`}
                  </p>
                )}
              </div>
              <div className="w-16 h-16 bg-white/20 dark:bg-white/10 rounded-2xl flex items-center justify-center">
                <i className="fa-solid fa-cubes text-3xl"></i>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
            {(selectedCategory !== 'all' || searchTerm) && (
              <div className="absolute top-2 right-2 bg-white/20 dark:bg-white/10 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-bold animate-pulse">
                {lang === 'ar' ? 'مُفلتر' : 'Filtered'}
              </div>
            )}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold opacity-80 uppercase tracking-wider">
                  {lang === 'ar' ? 'إجمالي الوزن' : 'Total Weight'}
                </p>
                <p className="text-4xl font-black mt-2 transition-all duration-500">{totalWeight.toFixed(2)}</p>
                <p className="text-xs font-bold opacity-70 mt-1">KG</p>
              </div>
              <div className="w-16 h-16 bg-white/20 dark:bg-white/10 rounded-2xl flex items-center justify-center">
                <i className="fa-solid fa-weight-scale text-3xl"></i>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
            {(selectedCategory !== 'all' || searchTerm) && (
              <div className="absolute top-2 right-2 bg-white/20 dark:bg-white/10 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-bold animate-pulse">
                {lang === 'ar' ? 'مُفلتر' : 'Filtered'}
              </div>
            )}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold opacity-80 uppercase tracking-wider">
                  {lang === 'ar' ? 'إجمالي القيمة' : 'Total Value'}
                </p>
                <p className="text-4xl font-black mt-2 transition-all duration-500">{totalValue.toLocaleString()}</p>
                <p className="text-xs font-bold opacity-70 mt-1">EGP</p>
              </div>
              <div className="w-16 h-16 bg-white/20 dark:bg-white/10 rounded-2xl flex items-center justify-center">
                <i className="fa-solid fa-coins text-3xl"></i>
              </div>
            </div>
          </div>
        </div>

        {/* Search and Filter Bar */}
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search Input */}
            <div className="flex-1 relative">
              <i className="fa-solid fa-search absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/40"></i>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-semibold text-gray-700 dark:text-white focus:border-[#556B2F] dark:focus:border-red-400 focus:outline-none transition-all bg-white dark:bg-white/5 placeholder:text-gray-400 dark:placeholder:text-white/40"
                placeholder={lang === 'ar' ? 'بحث...' : 'Search...'}
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/40 hover:text-gray-600 dark:hover:text-white"
                >
                  <i className="fa-solid fa-times"></i>
                </button>
              )}
            </div>

            {/* Category Filter */}
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`px-4 py-2 rounded-xl font-bold text-sm transition-all ${
                  selectedCategory === 'all'
                    ? 'bg-[#3E2723] text-white'
                    : 'bg-black/5 dark:bg-white/10 text-gray-600 dark:text-white/70 hover:bg-black/10 dark:hover:bg-white/15'
                }`}
              >
                {lang === 'ar' ? 'الكل' : 'All'}
              </button>
              {categories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-4 py-2 rounded-xl font-bold text-sm transition-all ${
                    selectedCategory === cat.id
                      ? 'bg-[#3E2723] text-white'
                      : 'bg-black/5 dark:bg-white/10 text-gray-600 dark:text-white/70 hover:bg-black/10 dark:hover:bg-white/15'
                  }`}
                >
                  <i className={`fa-solid ${cat.icon} mr-1`}></i>
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
          
          {/* Clear All Filters Button - Shows when filters are active */}
          {(selectedCategory !== 'all' || searchTerm) && (
            <div className="mt-4 flex items-center justify-between bg-orange-50 dark:bg-orange-500/10 border border-orange-200 dark:border-orange-500/20 rounded-2xl p-3 animate-slide-in">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                  <i className="fa-solid fa-filter text-white text-sm"></i>
                </div>
                <div>
                  <p className="font-black text-sm text-orange-900 dark:text-orange-200">
                    {lang === 'ar' ? 'التصفية نشطة' : 'Filters Active'}
                  </p>
                  <p className="text-xs font-semibold text-orange-600 dark:text-orange-200/80">
                    {lang === 'ar' ? `عرض ${totalItems} من ${stock.length} منتج` : `Showing ${totalItems} of ${stock.length} items`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setSearchTerm('');
                  setSelectedCategory('all');
                  showNotification('success', lang === 'ar' ? 'تم مسح جميع الفلاتر' : 'All filters cleared');
                }}
                className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-4 py-2 rounded-xl text-xs transition-all transform hover:scale-105 flex items-center gap-2 border border-black/10 dark:border-white/10"
              >
                <i className="fa-solid fa-times"></i>
                {lang === 'ar' ? 'مسح الكل' : 'Clear All'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Category Sections */}
      <div className="grid grid-cols-1 gap-8">
        {categories
          .filter(cat => selectedCategory === 'all' || selectedCategory === cat.id)
          .map(cat => {
            const filteredItems = getFilteredStock(cat.id);
            const categoryWeight = filteredItems.reduce((sum, item) => sum + parseFloat(item.total_weight || 0), 0);
            const categoryValue = filteredItems.reduce((sum, item) => sum + parseFloat(item.total_value || 0), 0);

            return (
              <section 
                key={cat.id} 
                className={`rounded-3xl border-t-8 ${cat.color} ${cat.bg} p-6 shadow-xl category-section`}
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                  <div>
                    <h2 className="text-2xl font-black text-[#1D1510] dark:text-white flex items-center gap-3">
                      <i className={`fa-solid ${cat.icon} ${cat.iconColor}`}></i>
                      {cat.name}
                    </h2>

                    <div className="flex gap-4 mt-2">
                      <span className="text-xs font-bold text-gray-600 dark:text-white/70">
                        <i className="fa-solid fa-cubes mr-1"></i>
                        {filteredItems.length} {lang === 'ar' ? 'صنف' : 'items'}
                      </span>
                      <span className="text-xs font-bold text-gray-600 dark:text-white/70">
                        <i className="fa-solid fa-weight-scale mr-1"></i>
                        {categoryWeight.toFixed(2)} kg
                      </span>
                      <span className="text-xs font-bold text-gray-600 dark:text-white/70">
                        <i className="fa-solid fa-coins mr-1"></i>
                        {categoryValue.toLocaleString()} EGP
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white/70 dark:bg-[#0A0B0D] rounded-3xl shadow-lg overflow-hidden border border-black/10 dark:border-white/10">
                  {filteredItems.length > 0 ? (
                    <table className="w-full">
                      <thead className="bg-black/5 dark:bg-white/10 text-gray-700 dark:text-white/70 text-xs uppercase tracking-widest font-black">
                        <tr>
                          <th className="p-4 text-left">{lang === 'ar' ? 'المنتج' : 'Product'}</th>
                          <th className="p-4 text-center">{lang === 'ar' ? 'الوزن المتاح' : 'Available Weight'}</th>
                          <th className="p-4 text-center">{lang === 'ar' ? 'التكلفة' : 'Value'}</th>
                          <th className="p-4 text-center">{lang === 'ar' ? 'السعر/كجم' : 'Cost/kg'}</th>
                          <th className="p-4 text-center">{lang === 'ar' ? 'الإجراء' : 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/5 dark:divide-white/10">
                        {filteredItems.map((item, index) => {
                          const weight = parseFloat(item.total_weight || 0);
                          const value = parseFloat(item.total_value || 0);
                          const costPerKg = weight > 0 ? (value / weight) : 0;

                          return (
                            <tr 
                              key={item.id} 
                              className="hover:bg-black/5 dark:hover:bg-white/5 group transition-all table-row-fade"
                              style={{ animationDelay: `${index * 0.05}s` }}
                            >
                              <td className="p-4">
                                <div className="flex items-center gap-3">
                                  <div className={`w-10 h-10 rounded-xl ${cat.bg} flex items-center justify-center`}>
                                    <i className={`fa-solid fa-mug-hot ${cat.iconColor}`}></i>
                                  </div>
                                  <div>
                                    <p className="font-black text-[#1D1510] dark:text-white text-base">
                                      {item.coffee_name}
                                    </p>
                                    <p className="text-xs font-semibold text-gray-500 dark:text-white/60">
                                      {cat.name}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="p-4 text-center">
                                <div className="inline-flex flex-col">
                                  <span className="font-black text-2xl text-[#556B2F] dark:text-green-300">
                                    {weight.toFixed(2)}
                                  </span>
                                  <span className="text-xs font-bold text-gray-400 dark:text-white/40">KG</span>
                                </div>
                              </td>
                              <td className="p-4 text-center">
                                <div className="inline-flex flex-col">
                                  <span className="font-black text-lg text-gray-700 dark:text-white/80">
                                    {value.toLocaleString()}
                                  </span>
                                  <span className="text-xs font-bold text-gray-400 dark:text-white/40">EGP</span>
                                </div>
                              </td>
                              <td className="p-4 text-center">
                                <div className="inline-flex items-center gap-1 bg-orange-50 dark:bg-orange-500/10 px-3 py-1 rounded-full border border-black/5 dark:border-white/10">
                                  <span className="font-black text-orange-600 dark:text-orange-200">
                                    {costPerKg.toFixed(2)}
                                  </span>
                                  <span className="text-xs font-bold text-orange-400 dark:text-orange-200/70">EGP</span>
                                </div>
                              </td>
                              <td className="p-4 text-center">
                                <button 
                                  onClick={() => navigate(`/roasted-details/${item.id}?month=${selectedMonth}&year=${selectedYear}`)}
                                  className="bg-[#3E2723] dark:bg-white/10 hover:bg-black dark:hover:bg-white/15 text-white px-6 py-2.5 rounded-2xl text-xs font-black transition-all transform group-hover:scale-105 shadow-md hover:shadow-xl flex items-center gap-2 mx-auto border border-black/10 dark:border-white/10"
                                >
                                  <i className="fa-solid fa-route"></i>
                                  {lang === 'ar' ? 'السجل الكامل' : 'Full Journey'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <div className="p-16 text-center">
                      <div className={`w-24 h-24 ${cat.bg} rounded-full flex items-center justify-center mx-auto mb-4`}>
                        <i className={`fa-solid ${cat.icon} text-4xl opacity-30`}></i>
                      </div>
                      <p className="text-gray-500 dark:text-white/60 font-bold text-lg">
                        {searchTerm 
                          ? (lang === 'ar' ? 'لا توجد نتائج مطابقة' : 'No matching results')
                          : (lang === 'ar' ? 'لا توجد منتجات في هذا القسم' : 'No items on this shelf')
                        }
                      </p>
                      {searchTerm && (
                        <button
                          onClick={() => setSearchTerm('')}
                          className="mt-4 text-sm font-bold text-[#556B2F] dark:text-red-400 hover:text-[#3E2723] dark:hover:text-red-300 transition-colors"
                        >
                          {lang === 'ar' ? 'مسح البحث' : 'Clear search'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
      </div>

      {/* Empty State - when no items at all */}
      {stock.length === 0 && (
        <div className="flex items-center justify-center py-20">
          <div className="text-center space-y-4">
            <div className="w-32 h-32 bg-black/5 dark:bg-white/10 rounded-full flex items-center justify-center mx-auto border border-black/10 dark:border-white/10">
              <i className="fa-solid fa-boxes-stacked text-6xl text-gray-300 dark:text-white/30"></i>
            </div>
            <h3 className="text-2xl font-black text-gray-500 dark:text-white/60">
              {lang === 'ar' ? 'المخزن فارغ' : 'Warehouse is Empty'}
            </h3>
            <p className="text-gray-600 dark:text-white/60 font-semibold">
              {lang === 'ar' ? 'لا توجد منتجات محمصة حالياً' : 'No roasted products available'}
            </p>
            <button
              onClick={() => navigate('/roast-process')}
              className="mt-6 bg-[#556B2F] dark:bg-red-600 hover:bg-[#4A5F29] dark:hover:bg-red-700 text-white font-bold py-3 px-8 rounded-2xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 inline-flex items-center gap-2 border border-black/10 dark:border-white/10"
            >
              <i className="fa-solid fa-fire"></i>
              {lang === 'ar' ? 'ابدأ التحميص' : 'Start Roasting'}
            </button>
          </div>
        </div>
)}

      {/* OPENING STOCK MODAL */}
      {showInitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-scale-in border border-black/10 dark:border-white/10">
            <div className={`${editingStock ? 'bg-blue-600' : 'bg-purple-700'} p-5 text-white flex justify-between items-center transition-colors duration-300 border-b border-black/10 dark:border-white/10`}>
              <h3 className="font-bold text-xl flex items-center gap-2">
                <i className={`fa-solid ${editingStock ? 'fa-pen-to-square' : 'fa-box-archive'}`}></i>
                {editingStock 
                  ? (lang === 'ar' ? 'تعديل الرصيد الافتتاحي' : 'Edit Opening Stock')
                  : (lang === 'ar' ? 'إضافة رصيد أول المدة (محمص)' : 'Add Roasted Opening Stock')
                }
              </h3>
              <button onClick={() => setShowInitModal(false)} className="text-2xl hover:scale-110 transition-transform">&times;</button>
            </div>
            
            <form onSubmit={handleSubmitOpening} className="p-6 space-y-4">
              {/* Info Banner */}
              {editingStock ? (
                <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 p-3 rounded-2xl text-xs text-blue-800 dark:text-blue-200 font-bold flex gap-2 animate-fade-in">
                  <i className="fa-solid fa-circle-info text-lg"></i>
                  <div>
                    {lang === 'ar' 
                      ? 'تم العثور على رصيد افتتاحي سابق. التعديل هنا سيقوم بتحديث السجل القديم.' 
                      : 'Existing opening stock found. Changes here will update the existing record.'}
                  </div>
                </div>
              ) : (
                <div className="bg-yellow-50 dark:bg-amber-500/10 border border-yellow-200 dark:border-amber-500/20 p-3 rounded-2xl text-xs text-yellow-800 dark:text-amber-200 font-bold flex gap-2">
                  <i className="fa-solid fa-triangle-exclamation text-lg"></i>
                  <div>
                    {lang === 'ar' 
                      ? 'هذا لن يخصم من مخزون البن الأخضر. استخدمه فقط للأرصدة الموجودة مسبقاً.' 
                      : 'This will NOT deduct from Green Coffee inventory. Use only for pre-existing stock.'}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-white/60 uppercase mb-1">
                  {lang === 'ar' ? 'نوع البن (المصدر)' : 'Coffee Origin (Source)'}
                </label>
                <select
                  required
                  className="w-full p-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-bold outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5 text-[#1D1510] dark:text-white"
                  value={initData.green_id}
                  onChange={e => setInitData({...initData, green_id: e.target.value})}
                >
                  <option value="" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">-- {lang === 'ar' ? 'اختر النوع' : 'Select Origin'} --</option>
                  {greenOptions.map(g => (
                    <option key={g.id} value={g.id} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{g.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-white/60 uppercase mb-1">
                  {lang === 'ar' ? 'درجة التحميص' : 'Roast Level'}
                </label>
                <select
                  className="w-full p-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-bold outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5 text-[#1D1510] dark:text-white"
                  value={initData.roast_level}
                  onChange={e => setInitData({...initData, roast_level: e.target.value})}
                >
                  <option value="light" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'فاتح' : 'Light'}</option>
                  <option value="medium" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'وسط' : 'Medium'}</option>
                  <option value="dark" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'غامق' : 'Dark'}</option>
                  <option value="specialty" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">Specialty</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 dark:text-white/60 uppercase mb-1">
                    {lang === 'ar' ? 'الوزن (كجم)' : 'Weight (KG)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    className="w-full p-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-bold outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5 text-[#1D1510] dark:text-white"
                    value={initData.weight}
                    onChange={e => setInitData({...initData, weight: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 dark:text-white/60 uppercase mb-1">
                    {lang === 'ar' ? 'التكلفة / كجم' : 'Cost / KG'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    className="w-full p-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-bold outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5 text-[#1D1510] dark:text-white"
                    value={initData.price}
                    onChange={e => setInitData({...initData, price: e.target.value})}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-white/60 uppercase mb-1">
                  {lang === 'ar' ? 'التاريخ' : 'Date'}
                </label>
                <input
                  type="date"
                  required
                  className="w-full p-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-bold outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5 text-[#1D1510] dark:text-white"
                  value={initData.date}
                  onChange={e => setInitData({...initData, date: e.target.value})}
                />
              </div>
              <button
                type="submit"
                className={`w-full text-white py-4 rounded-2xl font-black shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 mt-2 border border-black/10 dark:border-white/10 ${
                  editingStock ? 'bg-blue-600 hover:bg-blue-800' : 'bg-purple-600 hover:bg-purple-800'
                }`}
              >
                <i className={`fa-solid ${editingStock ? 'fa-pen' : 'fa-save'}`}></i>
                {editingStock 
                  ? (lang === 'ar' ? 'تحديث الرصيد' : 'Update Balance')
                  : (lang === 'ar' ? 'حفظ الرصيد' : 'Save Balance')
                }
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoastedInventory;