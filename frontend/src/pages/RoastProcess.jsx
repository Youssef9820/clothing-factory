import React, { useState, useEffect, useRef } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import './RoastProcess.css';

const RoastProcess = ({ lang }) => {
  const navigate = useNavigate();
  const latestGreenRequestId = useRef(0);
  
  // Data States
  const [greenStock, setGreenStock] = useState([]);

  // Time Machine States
  const [selectedMonth, setSelectedMonth] = useState(2);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [availableDates, setAvailableDates] = useState({ months: [], years: [], months_by_year: {} });
  
  // Form States
  const [selectedGreenCoffee, setSelectedGreenCoffee] = useState('');
  const [roastLevel, setRoastLevel] = useState('medium');
  const [inputWeight, setInputWeight] = useState('');
  const [outputWeight, setOutputWeight] = useState('');

  // UI States
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [roasting, setRoasting] = useState(false);
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    fetchInitialData();
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    setSelectedGreenCoffee('');
  }, [selectedMonth, selectedYear]);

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

  const fetchInitialData = async () => {
    try {
      const requestId = ++latestGreenRequestId.current;
      setLoading(true);
      setError(null);
      const res = await api.get(`/api/products/green-coffee/?month=${selectedMonth}&year=${selectedYear}`, { timeout: 10000 });
      if (requestId !== latestGreenRequestId.current) return;
      setGreenStock(res.data || []);
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          err.message || 
                          (lang === 'ar' ? 'فشل في تحميل المخزون' : 'Failed to load inventory');
      setError({
        message: errorMessage,
        isNetworkError: !err.response,
      });
    } finally {
      setLoading(false);
    }
  };

  const showNotification = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const handleRoast = async () => {
    // Validation
    if (!selectedGreenCoffee) {
      showNotification('error', lang === 'ar' ? 'اختر البن الأخضر' : 'Select Green Coffee');
      return;
    }
    if (!inputWeight || parseFloat(inputWeight) <= 0) {
      showNotification('error', lang === 'ar' ? 'أدخل وزن الدخول' : 'Enter Input Weight');
      return;
    }
    if (!outputWeight || parseFloat(outputWeight) <= 0) {
      showNotification('error', lang === 'ar' ? 'أدخل وزن الخروج' : 'Enter Output Weight');
      return;
    }

    // Stock Check
    const greenItem = greenStock.find(g => g.id === parseInt(selectedGreenCoffee));
    if (!greenItem || parseFloat(greenItem.total_weight) < parseFloat(inputWeight)) {
      showNotification('error', lang === 'ar' ? 'رصيد البن الأخضر غير كافٍ' : 'Insufficient Green Coffee Stock');
      return;
    }

    // Loss validation (optional warning for high loss)
    const loss = ((parseFloat(inputWeight) - parseFloat(outputWeight)) / parseFloat(inputWeight)) * 100;
    if (loss > 25) {
      if (!window.confirm(lang === 'ar' 
        ? `نسبة الفاقد عالية (${loss.toFixed(1)}%). هل أنت متأكد؟` 
        : `High loss percentage (${loss.toFixed(1)}%). Are you sure?`)) {
        return;
      }
    }

    try {
      setRoasting(true);
      await api.post('/api/products/roast/', {
        coffee_type_id: selectedGreenCoffee,
        roast_level: roastLevel,
        input_weight: inputWeight,
        output_weight: outputWeight,
        month: selectedMonth,
        year: selectedYear
      }, { timeout: 10000 });

      showNotification('success', lang === 'ar' ? 'تم التحميص بنجاح!' : 'Roasting Successful!');
      
      // Reset form
      setSelectedGreenCoffee('');
      setInputWeight('');
      setOutputWeight('');
      setRoastLevel('medium');
      
      // Delay navigation slightly so user sees success message
      setTimeout(() => {
        navigate('/roasted-inventory');
      }, 1500);

    } catch (err) {
      const msg = err.response?.data?.error || 
                  err.response?.data?.message || 
                  (lang === 'ar' ? 'فشل التحميص' : 'Roasting Failed');
      showNotification('error', msg);
    } finally {
      setRoasting(false);
    }
  };

  // Calculations for UI
  const selectedGreenItem = greenStock.find(g => g.id === parseInt(selectedGreenCoffee));
  const availableStock = selectedGreenItem ? parseFloat(selectedGreenItem.total_weight) : 0;
  const availableValue = selectedGreenItem ? parseFloat(selectedGreenItem.total_value || 0) : 0;
  const pricePerKg = availableStock > 0 ? (availableValue / availableStock) : 0;
  
  const lossWeight = (parseFloat(inputWeight || 0) - parseFloat(outputWeight || 0)).toFixed(2);
  const lossPercent = parseFloat(inputWeight) > 0 
    ? ((lossWeight / parseFloat(inputWeight)) * 100).toFixed(1) 
    : 0;
  
  const inputCost = (parseFloat(inputWeight || 0) * pricePerKg).toFixed(2);
  const costPerKgRoasted = parseFloat(outputWeight) > 0 
    ? (inputCost / parseFloat(outputWeight)).toFixed(2) 
    : 0;

  // Get roast level config
  const getRoastConfig = (level) => {
    const configs = {
      light: {
        name: lang === 'ar' ? 'فاتح' : 'Light',
        gradient: 'from-orange-400 via-amber-500 to-yellow-500',
        bg: 'bg-orange-200',
        text: 'text-orange-800',
        border: 'border-orange-400',
        icon: 'fa-sun'
      },
      medium: {
        name: lang === 'ar' ? 'وسط' : 'Medium',
        gradient: 'from-amber-600 via-orange-700 to-red-600',
        bg: 'bg-orange-500',
        text: 'text-white',
        border: 'border-orange-600',
        icon: 'fa-fire'
      },
      dark: {
        name: lang === 'ar' ? 'غامق' : 'Dark',
        gradient: 'from-stone-800 via-zinc-900 to-black',
        bg: 'bg-[#3E2723]',
        text: 'text-white',
        border: 'border-[#3E2723]',
        icon: 'fa-fire-flame-curved'
      },
      specialty: {
        name: 'Specialty',
        gradient: 'from-purple-600 via-pink-600 to-rose-600',
        bg: 'bg-purple-600',
        text: 'text-white',
        border: 'border-purple-600',
        icon: 'fa-gem'
      }
    };
    return configs[level] || configs.medium;
  };

  const currentRoastConfig = getRoastConfig(roastLevel);

  // Loading State - Premium
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F7F3EA] dark:bg-[#07080A]">
        <div className="text-center space-y-8">
          <div className="relative w-32 h-32 mx-auto">
            <div className="absolute inset-0 border-8 border-orange-500/20 rounded-full"></div>
            <div className="absolute inset-0 border-8 border-transparent border-t-orange-500 border-r-amber-500 rounded-full animate-spin-slow"></div>
            <div className="absolute inset-4 border-4 border-transparent border-b-yellow-400 rounded-full animate-spin-reverse"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <i className="fa-solid fa-fire text-5xl text-orange-400 animate-pulse-slow"></i>
            </div>
          </div>
          
          <div className="space-y-3">
            <p className="text-2xl font-black text-[#1D1510] dark:text-white tracking-tight">
              {lang === 'ar' ? 'جاري التحميل...' : 'Loading Roastery...'}
            </p>
            <div className="flex items-center justify-center gap-2">
              <div className="w-2 h-2 bg-orange-400 rounded-full animate-bounce-delay-0"></div>
              <div className="w-2 h-2 bg-amber-400 rounded-full animate-bounce-delay-1"></div>
              <div className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce-delay-2"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Error State - Premium
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F7F3EA] dark:bg-[#07080A] p-6">
        <div className="bg-[#FBF8F1] dark:bg-white/10 backdrop-blur-xl rounded-[3rem] border-2 border-black/10 dark:border-white/20 p-12 max-w-lg w-full text-center space-y-8 shadow-2xl">
          <div className="relative w-32 h-32 mx-auto">
            <div className="absolute inset-0 bg-gradient-to-br from-red-500 to-rose-600 rounded-full animate-pulse-slow opacity-20"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-24 h-24 bg-gradient-to-br from-red-500 to-rose-600 rounded-full flex items-center justify-center">
                <i className="fa-solid fa-triangle-exclamation text-5xl text-white"></i>
              </div>
            </div>
          </div>
          
          <div className="space-y-4">
            <h3 className="text-3xl font-black text-[#1D1510] dark:text-white">
              {lang === 'ar' ? 'حدث خطأ' : 'Error Occurred'}
            </h3>
            <p className="text-[#5A4B41] dark:text-white/80 font-semibold text-lg">{error.message}</p>
            {error.isNetworkError && (
              <p className="text-[#6B5B51] dark:text-white/60 text-sm font-medium">
                {lang === 'ar' ? 'تحقق من اتصال الإنترنت' : 'Check your internet connection'}
              </p>
            )}
          </div>
          
          <button
            onClick={fetchInitialData}
            className="w-full bg-gradient-to-r from-white to-gray-100 hover:from-gray-100 hover:to-white text-gray-900 font-black py-4 px-8 rounded-2xl shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 flex items-center justify-center gap-3"
          >
            <i className="fa-solid fa-rotate-right"></i>
            <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Try Again'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F3EA] dark:bg-[#07080A] pb-20">
      {/* Notification Toast - Premium */}
      {notification && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className={`flex items-center gap-4 p-5 rounded-2xl shadow-2xl border-2 min-w-[320px] backdrop-blur-xl ${
            notification.type === 'success' 
              ? 'bg-gradient-to-r from-green-500/95 to-emerald-500/95 border-green-400' 
              : 'bg-gradient-to-r from-red-500/95 to-rose-500/95 border-red-400'
          }`}>
            <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-white/20">
              <i className={`fa-solid ${
                notification.type === 'success' ? 'fa-check' : 'fa-xmark'
              } text-white text-2xl`}></i>
            </div>
            <div className="flex-1">
              <p className="font-black text-sm mb-1 text-white">
                {notification.type === 'success' 
                  ? (lang === 'ar' ? 'نجح!' : 'Success!') 
                  : (lang === 'ar' ? 'خطأ!' : 'Error!')}
              </p>
              <p className="text-sm font-semibold text-white/90">{notification.message}</p>
            </div>
            <button
              onClick={() => setNotification(null)}
              className="w-8 h-8 rounded-lg flex items-center justify-center transition-all hover:bg-white/20 text-white"
            >
              <i className="fa-solid fa-times"></i>
            </button>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8 roast-container">
        {/* Hero Header */}
        <div className="relative overflow-hidden rounded-[3rem] bg-gradient-to-br from-orange-600 via-red-600 to-rose-700 p-10 shadow-2xl premium-header">
          {/* Animated background patterns */}
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-96 h-96 bg-white rounded-full blur-3xl animate-float-slow"></div>
            <div className="absolute bottom-0 left-0 w-80 h-80 bg-yellow-300 rounded-full blur-3xl animate-float-slow-delay"></div>
          </div>

          <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            {/* Left: Title */}
            <div className="flex items-start gap-6">
              <div className="relative group">
                <div className="absolute inset-0 bg-white rounded-3xl blur-xl opacity-50 group-hover:opacity-75 transition-opacity"></div>
                <div className="relative w-20 h-20 bg-white rounded-3xl flex items-center justify-center shadow-2xl transform group-hover:scale-110 group-hover:rotate-6 transition-all duration-500">
                  <i className="fa-solid fa-fire text-5xl text-orange-600"></i>
                </div>
              </div>

              <div className="space-y-2">
                <h1 className="text-4xl md:text-5xl font-black text-white tracking-tight">
                  {lang === 'ar' ? 'عملية التحميص' : 'Roasting Process'}
                </h1>
                <p className="text-white/80 font-bold text-sm flex items-center gap-2">
                  <i className="fa-solid fa-seedling"></i>
                  {lang === 'ar' ? 'تحويل البن الأخضر إلى محمص' : 'Transform Green to Roasted Coffee'}
                </p>
              </div>
            </div>

            {/* Right: Quick Stats */}
            <div className="flex gap-4 items-center flex-wrap">
              <div className="flex gap-2">
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                  className="p-2 border-2 border-white/30 rounded-lg font-bold text-white outline-none bg-white/10 backdrop-blur-md focus:border-white/60 dark:border-white/30 dark:bg-white/10"
                >
                  {(availableDates.months_by_year?.[String(selectedYear)] || availableDates.months || []).map(m => (
                    <option key={m} value={m} className="text-gray-900 bg-white dark:bg-[#0A0B0D] dark:text-white">
                      {new Date(2000, m - 1).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long' })}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                  className="p-2 border-2 border-white/30 rounded-lg font-bold text-white outline-none bg-white/10 backdrop-blur-md focus:border-white/60 dark:border-white/30 dark:bg-white/10"
                >
                  {(availableDates.years || [2026]).map(y => (
                    <option key={y} value={y} className="text-gray-900 bg-white dark:bg-[#0A0B0D] dark:text-white">{y}</option>
                  ))}
                </select>
              </div>

              <div className="bg-white/20 backdrop-blur-md rounded-2xl p-4 border border-white/30 dark:border-white/10 dark:bg-[#0A0B0D]">
                <p className="text-xs font-black text-white/70 uppercase mb-1">
                  {lang === 'ar' ? 'متاح' : 'Available'}
                </p>
                <p className="text-2xl font-black text-white dark:text-white">
                  {greenStock.length}
                </p>
                <p className="text-xs font-bold text-white/60 dark:text-white/60">
                  {lang === 'ar' ? 'أنواع' : 'Types'}
                </p>
              </div>
            </div>

          </div>
        </div>
        {/* End Hero Header */}

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* LEFT COLUMN: INPUTS */}
          <div className="space-y-6">
            {/* 1. Select Green Coffee - Premium Card */}
            <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] rounded-[2rem] p-8 shadow-xl border-2 border-black/10 dark:border-white/10 hover:shadow-2xl transition-all duration-300 input-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center">
                  <i className="fa-solid fa-seedling text-white text-xl"></i>
                </div>
                <label className="text-base font-black text-[#1D1510] dark:text-white uppercase tracking-wide">
                  {lang === 'ar' ? 'اختر البن الأخضر' : 'Select Green Coffee'}
                </label>
              </div>

              <select
                className="w-full p-5 border-2 border-black/10 dark:border-white/10 rounded-2xl font-bold text-lg outline-none focus:border-[#556B2F] dark:focus:border-red-500 focus:shadow-lg transition-all cursor-pointer bg-white dark:bg-[#0A0B0D] text-[#1D1510] dark:text-white"
                value={selectedGreenCoffee}
                onChange={(e) => setSelectedGreenCoffee(e.target.value)}
              >
                <option value="" className="text-gray-500 bg-white dark:bg-[#0A0B0D] dark:text-white/60">
                  {lang === 'ar' ? '-- اختر الصنف --' : '-- Select Origin --'}
                </option>
                {greenStock.map(item => (
                  <option key={item.id} value={item.id} className="text-gray-900 bg-white dark:bg-[#0A0B0D] dark:text-white">
                    {item.name} ({lang === 'ar' ? 'متوفر:' : 'Stock:'} {parseFloat(item.total_weight).toFixed(2)}kg)
                  </option>
                ))}
              </select>

              {selectedGreenCoffee && (
                <div className="mt-6 p-4 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-white/5 dark:to-white/5 rounded-xl border-2 border-green-200 dark:border-white/10 animate-fade-in">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-black text-green-600 uppercase mb-1">
                        {lang === 'ar' ? 'المخزون' : 'Available Stock'}
                      </p>
                      <p className={`text-2xl font-black ${
                        availableStock < parseFloat(inputWeight || 0) ? 'text-red-600' : 'text-green-700'
                      }`}>
                        {availableStock.toFixed(2)}
                        <span className="text-sm ml-1">kg</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-black text-green-600 uppercase mb-1">
                        {lang === 'ar' ? 'السعر/كجم' : 'Price/kg'}
                      </p>
                      <p className="text-2xl font-black text-green-700">
                        {pricePerKg.toFixed(2)}
                        <span className="text-sm ml-1">EGP</span>
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Roast Level - Premium Selection */}
            <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] rounded-[2rem] p-8 shadow-xl border-2 border-black/10 dark:border-white/10 hover:shadow-2xl transition-all duration-300 input-card">
              <div className="flex items-center gap-3 mb-6">
                <div className={`w-12 h-12 bg-gradient-to-br ${currentRoastConfig.gradient} rounded-xl flex items-center justify-center`}>
                  <i className={`fa-solid ${currentRoastConfig.icon} text-white text-xl`}></i>
                </div>
                <label className="text-base font-black text-[#1D1510] dark:text-white uppercase tracking-wide">
                  {lang === 'ar' ? 'درجة التحميص' : 'Roast Level'}
                </label>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {['light', 'medium', 'dark', 'specialty'].map((lvlId) => {
                  const lvl = getRoastConfig(lvlId);
                  return (
                    <button
                      key={lvlId}
                      onClick={() => setRoastLevel(lvlId)}
                      className={`relative py-5 rounded-2xl font-black text-base border-3 transition-all duration-300 overflow-hidden ${
                        roastLevel === lvlId
                          ? `bg-gradient-to-br ${lvl.gradient} text-white border-transparent shadow-2xl scale-105`
                          : 'bg-gradient-to-r from-gray-50 to-white dark:from-[#0A0B0D] dark:to-[#0A0B0D] text-gray-400 dark:text-white/80 border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20 hover:scale-102'
                      }`}
                    >
                      {roastLevel === lvlId && (
                        <div className="absolute inset-0 bg-white/10 animate-pulse-slow"></div>
                      )}
                      <span className="relative flex items-center justify-center gap-2">
                        <i className={`fa-solid ${lvl.icon}`}></i>
                        {lvl.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Weights - Premium Input */}
            <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] rounded-[2rem] p-8 shadow-xl border-2 border-black/10 dark:border-white/10 hover:shadow-2xl transition-all duration-300 input-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
                  <i className="fa-solid fa-weight-scale text-white text-xl"></i>
                </div>
                <label className="text-base font-black text-[#1D1510] dark:text-white uppercase tracking-wide">
                  {lang === 'ar' ? 'الأوزان' : 'Weights'}
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Input Weight */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-[#6B5B51] dark:text-white/60 uppercase tracking-wider">
                      {lang === 'ar' ? 'وزن الدخول (أخضر)' : 'Input (Green)'}
                    </label>
                    <span className="text-xs font-bold text-green-600 bg-green-50 dark:bg-green-900/40 dark:text-green-200 px-2 py-1 rounded-full">
                      <i className="fa-solid fa-seedling mr-1"></i>
                      {lang === 'ar' ? 'أخضر' : 'Green'}
                    </span>
                  </div>

                  <div className="relative group">
                    <input
                      type="number"
                      step="0.01"
                      className={`w-full p-5 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-white/5 dark:to-white/5 rounded-2xl font-black text-2xl outline-none border-3 transition-all ${
                        selectedGreenCoffee && parseFloat(inputWeight || 0) > availableStock
                          ? 'border-red-500 text-red-600 animate-shake'
                          : 'border-green-200 text-green-700 focus:border-green-500 focus:shadow-lg dark:text-white dark:border-white/10 dark:focus:border-red-500'
                      }`}
                      value={inputWeight}
                      onChange={(e) => setInputWeight(e.target.value)}
                    />
                    <span className="absolute top-1/2 right-5 -translate-y-1/2 text-green-400 font-black text-sm">
                      KG
                    </span>
                    {selectedGreenCoffee && parseFloat(inputWeight || 0) > availableStock && (
                      <div className="absolute -bottom-8 left-0 text-xs font-bold text-red-600 animate-pulse">
                        <i className="fa-solid fa-triangle-exclamation mr-1"></i>
                        {lang === 'ar' ? 'يتجاوز المخزون المتاح' : 'Exceeds available stock'}
                      </div>
                    )}
                  </div>
                </div>

                {/* Output Weight */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-[#6B5B51] dark:text-white/60 uppercase tracking-wider">
                      {lang === 'ar' ? 'وزن الخروج (محمص)' : 'Output (Roasted)'}
                    </label>
                    <span className="text-xs font-bold text-orange-600 bg-orange-50 dark:bg-orange-900/40 dark:text-orange-200 px-2 py-1 rounded-full">
                      <i className="fa-solid fa-fire mr-1"></i>
                      {lang === 'ar' ? 'محمص' : 'Roasted'}
                    </span>
                  </div>

                  <div className="relative group">
                    <input
                      type="number"
                      step="0.01"
                      className="w-full p-5 bg-gradient-to-r from-orange-50 to-amber-50 dark:from-white/5 dark:to-white/5 rounded-2xl font-black text-2xl text-orange-700 dark:text-white outline-none border-3 border-orange-200 dark:border-white/10 focus:border-orange-500 dark:focus:border-red-500 focus:shadow-lg transition-all"
                      value={outputWeight}
                      onChange={(e) => setOutputWeight(e.target.value)}
                    />
                    <span className="absolute top-1/2 right-5 -translate-y-1/2 text-orange-400 font-black text-sm">
                      KG
                    </span>
                  </div>
                </div>
              </div>

              {/* Visual Weight Flow */}
              {inputWeight && outputWeight && (
                <div className="mt-6 p-4 bg-gradient-to-r from-gray-50 to-gray-100 dark:from-white/5 dark:to-white/5 rounded-2xl animate-fade-in">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-500 rounded-xl flex items-center justify-center">
                        <span className="text-white font-black text-xs">{inputWeight}</span>
                      </div>
                      <i className="fa-solid fa-arrow-right text-gray-400 dark:text-white/40"></i>
                      <div className="w-10 h-10 bg-red-500 rounded-xl flex items-center justify-center">
                        <span className="text-white font-black text-xs">{lossWeight}</span>
                      </div>
                      <i className="fa-solid fa-arrow-right text-gray-400 dark:text-white/40"></i>
                      <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center">
                        <span className="text-white font-black text-xs">{outputWeight}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-gray-500 dark:text-white/60">
                        {lang === 'ar' ? 'الفاقد' : 'Loss'}
                      </p>
                      <p className={`text-xl font-black ${
                        parseFloat(lossPercent) > 20 ? 'text-red-600' : 'text-green-600'
                      }`}>
                        {lossPercent}%
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: SUMMARY & ACTION */}
          <div className="space-y-6 lg:sticky lg:top-8 h-fit">
            {/* Summary Card */}
            <div className={`relative overflow-hidden rounded-[2.5rem] shadow-2xl summary-card ${
              roasting ? 'animate-pulse-slow' : ''
            }`}>
              {/* Animated gradient background */}
              <div className={`absolute inset-0 bg-gradient-to-br ${currentRoastConfig.gradient}`}></div>
              <div className="absolute inset-0 bg-black/20"></div>
              
              {/* Floating decorative elements */}
              <div className="absolute top-10 right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl animate-float-slow"></div>
              <div className="absolute bottom-10 left-10 w-40 h-40 bg-white/5 rounded-full blur-3xl animate-float-slow-delay"></div>

              <div className="relative text-white p-10 min-h-[500px] flex flex-col">
                {/* Header */}
                <div className="mb-8">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
                      <i className="fa-solid fa-calculator text-white"></i>
                    </div>
                    <h3 className="text-xl font-black uppercase tracking-widest opacity-90">
                      {lang === 'ar' ? 'ملخص العملية' : 'Process Summary'}
                    </h3>
                  </div>
                  <div className="h-1 w-20 bg-white/30 rounded-full"></div>
                </div>

                {/* Stats */}
                <div className="flex-1 space-y-6">
                  {/* Selected Coffee */}
                  {selectedGreenCoffee && (
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-5 border border-white/20 animate-fade-in">
                      <p className="text-xs font-bold opacity-70 uppercase mb-2">
                        {lang === 'ar' ? 'البن المختار' : 'Selected Coffee'}
                      </p>
                      <p className="font-black text-lg">
                        {selectedGreenItem?.name}
                      </p>
                    </div>
                  )}

                  {/* Loss Stats */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-5 border border-white/20">
                      <p className="text-xs font-bold opacity-70 uppercase mb-2">
                        {lang === 'ar' ? 'الفاقد (وزن)' : 'Loss (Weight)'}
                      </p>
                      <p className="font-black text-3xl">
                        {lossWeight}
                        <span className="text-sm ml-1 opacity-70">kg</span>
                      </p>
                    </div>

                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-5 border border-white/20">
                      <p className="text-xs font-bold opacity-70 uppercase mb-2">
                        {lang === 'ar' ? 'نسبة الفاقد' : 'Loss %'}
                      </p>
                      <p className={`font-black text-3xl ${
                        parseFloat(lossPercent) > 20 ? 'text-red-300 animate-pulse' : ''
                      }`}>
                        {lossPercent}
                        <span className="text-sm ml-1">%</span>
                      </p>
                    </div>
                  </div>

                  {/* Cost Analysis */}
                  {selectedGreenCoffee && inputWeight && outputWeight && (
                    <div className="bg-gradient-to-r from-white/20 to-white/10 backdrop-blur-md rounded-2xl p-5 border-2 border-white/30 animate-fade-in">
                      <div className="flex items-center justify-between mb-4">
                        <p className="text-xs font-black uppercase tracking-wider opacity-80">
                          {lang === 'ar' ? 'تحليل التكلفة' : 'Cost Analysis'}
                        </p>
                        <i className="fa-solid fa-chart-line text-yellow-300"></i>
                      </div>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center border-b border-white/20 pb-3">
                          <span className="font-semibold opacity-80 text-sm">
                            {lang === 'ar' ? 'تكلفة المدخلات' : 'Input Cost'}
                          </span>
                          <span className="font-black text-xl">{inputCost} EGP</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="font-semibold opacity-80 text-sm">
                            {lang === 'ar' ? 'تكلفة/كجم بعد التحميص' : 'Cost/kg Roasted'}
                          </span>
                          <span className="font-black text-2xl text-yellow-300">
                            {costPerKgRoasted} EGP
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Button */}
                <button
                  onClick={handleRoast}
                  disabled={roasting || !selectedGreenCoffee || !inputWeight || !outputWeight || (selectedGreenCoffee && parseFloat(inputWeight || 0) > availableStock)}
                  className={`w-full mt-8 py-6 rounded-2xl font-black text-xl shadow-2xl transition-all duration-300 flex items-center justify-center gap-3 ${
                    roasting || !selectedGreenCoffee || !inputWeight || !outputWeight || (selectedGreenCoffee && parseFloat(inputWeight || 0) > availableStock)
                      ? 'bg-white/20 text-white/50 cursor-not-allowed border-2 border-white/20'
                      : 'bg-white text-[#3E2723] hover:bg-yellow-300 transform hover:scale-105 hover:shadow-3xl border-2 border-white/50'
                  }`}
                >
                  {roasting ? (
                    <>
                      <div className="w-7 h-7 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
                      <span>{lang === 'ar' ? 'جاري التحميص...' : 'Roasting...'}</span>
                    </>
                  ) : !selectedGreenCoffee ? (
                    <>
                      <i className="fa-solid fa-seedling"></i>
                      <span>{lang === 'ar' ? 'اختر البن أولاً' : 'Select Coffee First'}</span>
                    </>
                  ) : !inputWeight || !outputWeight ? (
                    <>
                      <i className="fa-solid fa-weight-scale"></i>
                      <span>{lang === 'ar' ? 'أدخل الأوزان' : 'Enter Weights'}</span>
                    </>
                  ) : selectedGreenCoffee && parseFloat(inputWeight || 0) > availableStock ? (
                    <>
                      <i className="fa-solid fa-triangle-exclamation"></i>
                      <span>{lang === 'ar' ? 'مخزون غير كافٍ' : 'Insufficient Stock'}</span>
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-fire-burner"></i>
                      <span>{lang === 'ar' ? 'تأكيد التحميص' : 'Start Roasting'}</span>
                    </>
                  )}
                </button>

                {/* Warning for high loss */}
                {parseFloat(lossPercent) > 20 && inputWeight && outputWeight && (
                  <div className="mt-4 bg-red-500/20 backdrop-blur-sm border border-red-300/50 rounded-xl p-4 animate-pulse-slow">
                    <div className="flex items-center gap-3">
                      <i className="fa-solid fa-triangle-exclamation text-red-300 text-xl"></i>
                      <p className="text-sm font-bold text-red-100">
                        {lang === 'ar' ? 'تحذير: نسبة فاقد عالية!' : 'Warning: High loss percentage!'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RoastProcess;