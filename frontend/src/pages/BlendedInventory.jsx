import React, { useState, useEffect } from 'react';
import api from '../api';

const BlendedInventory = ({ lang }) => {
  const [inventory, setInventory] = useState([]);
  const [blendsList, setBlendsList] = useState([]); // For dropdown
  const [expandedRows, setExpandedRows] = useState({});
  const [loading, setLoading] = useState(true);

  // Time Machine
  const [selectedMonth, setSelectedMonth] = useState(2);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [availableDates, setAvailableDates] = useState({ months: [], years: [], months_by_year: {} });

  // Opening Stock State
  const [showInitModal, setShowInitModal] = useState(false);
  const [editingStock, setEditingStock] = useState(false);
  const [initData, setInitData] = useState({
    blend_id: '',
    weight: '',
    price: '',
    date: new Date().toISOString().split('T')[0]
  });

  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('name-asc');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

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
    fetchBlends();
  }, []);

  useEffect(() => {
    const monthsForYear =
      availableDates.months_by_year?.[String(selectedYear)] || availableDates.months || [];
    if (monthsForYear.length && !monthsForYear.includes(selectedMonth)) {
      setSelectedMonth(monthsForYear[0]);
    }
  }, [availableDates, selectedYear, selectedMonth]);

  useEffect(() => {
    fetchInventory();
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    const mm = String(selectedMonth).padStart(2, '0');
    const firstOfMonth = `${selectedYear}-${mm}-01`;
    setInitData(prev => ({ ...prev, date: firstOfMonth }));
  }, [selectedMonth, selectedYear]);

  const fetchBlends = async () => {
    try {
      const res = await api.get('/api/products/blends-list/');
      setBlendsList(res.data || []);
    } catch (err) {
      console.error("Failed to load blends list");
    }
  };

  const fetchInventory = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/api/products/blended-inventory/?month=${selectedMonth}&year=${selectedYear}`);
      setInventory(res.data);
      setError(null);
    } catch (err) {
      const errorMsg = err.response?.status === 403 
        ? (lang === 'ar' ? 'تم رفض الوصول' : 'Access Denied')
        : (lang === 'ar' ? 'فشل تحميل البيانات' : 'Failed to load data');
      setError(errorMsg);
      showToast(errorMsg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const months = (availableDates.months_by_year?.[String(selectedYear)] || availableDates.months || []);
  const years = (availableDates.years || [2026]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const handleSubmitOpening = async (e) => {
    e.preventDefault();
    if (!initData.blend_id || !initData.weight || !initData.price) {
      showToast(lang === 'ar' ? 'يرجى ملء جميع الحقول' : 'Please fill all fields', 'error');
      return;
    }

    if (parseFloat(initData.weight) <= 0 || parseFloat(initData.price) < 0) {
      showToast(lang === 'ar' ? 'القيم يجب أن تكون موجبة' : 'Values must be positive', 'error');
      return;
    }

    try {
      setLoading(true);
      await api.post('/api/products/add-initial-balance/', {
        type: 'blended',
        id: initData.blend_id,
        weight: parseFloat(initData.weight),
        price_per_kg: parseFloat(initData.price),
        date: initData.date,
      });

      showToast(
        lang === 'ar' ? 'تم حفظ رصيد أول المدة' : 'Opening stock saved successfully',
        'success'
      );

      setShowInitModal(false);
      setInitData({
        blend_id: '',
        weight: '',
        price: '',
        date: new Date().toISOString().split('T')[0],
      });
      setEditingStock(false);
      await fetchInventory();
    } catch (err) {
      const msg = err.response?.data?.error || (lang === 'ar' ? 'فشل الحفظ' : 'Save failed');
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const toggleRow = (id) => {
    setExpandedRows({...expandedRows, [id]: !expandedRows[id]});
  };

  // Filter and sort
  const filteredInventory = inventory
    .filter(item => 
      item.blend_name.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => {
      switch (sortBy) {
        case 'name-asc': return a.blend_name.localeCompare(b.blend_name);
        case 'name-desc': return b.blend_name.localeCompare(a.blend_name);
        case 'weight-desc': return parseFloat(b.total_weight) - parseFloat(a.total_weight);
        case 'weight-asc': return parseFloat(a.total_weight) - parseFloat(b.total_weight);
        case 'value-desc': return parseFloat(b.total_value) - parseFloat(a.total_value);
        default: return 0;
      }
    });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, sortBy, selectedMonth, selectedYear]);

  const totalPages = Math.max(1, Math.ceil(filteredInventory.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedInventory = filteredInventory.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  );

  // Stats
  const stats = {
    totalBlends: inventory.length,
    totalWeight: inventory.reduce((sum, item) => sum + parseFloat(item.total_weight || 0), 0),
    totalValue: inventory.reduce((sum, item) => sum + parseFloat(item.total_value || 0), 0),
    avgPricePerKg: inventory.length > 0 
      ? inventory.reduce((sum, item) => sum + parseFloat(item.price_per_kg || 0), 0) / inventory.length 
      : 0,
  };

  const t = {
    title: lang === 'ar' ? 'مخزن البن المتولف' : 'Blended Coffee Inventory',
    blendName: lang === 'ar' ? 'اسم التوليفة' : 'Blend Name',
    totalWeight: lang === 'ar' ? 'إجمالي الوزن' : 'Total Weight',
    totalValue: lang === 'ar' ? 'قيمة المخزون' : 'Stock Value',
    details: lang === 'ar' ? 'التفاصيل' : 'Details',
    history: lang === 'ar' ? 'سجل الإنتاج' : 'Production History'
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 border-4 border-[#556B2F] border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-gray-600 font-medium">{lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-red-50 to-red-100 dark:from-[#07080A] dark:via-[#0A0B0D] dark:to-black p-4">
        <div className="max-w-md w-full bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-2xl p-8 border-2 border-red-200 dark:border-white/10">
          <div className="text-center space-y-6">
            <div className="bg-red-100 dark:bg-red-500/10 w-20 h-20 rounded-full flex items-center justify-center mx-auto border border-red-200 dark:border-red-500/20">
              <i className="fas fa-exclamation-triangle text-4xl text-red-600"></i>
            </div>
            <div>
              <h2 className="text-2xl font-black text-red-700 dark:text-red-200 mb-2">
                {lang === 'ar' ? 'خطأ في التحميل' : 'Loading Error'}
              </h2>
              <p className="text-gray-600 dark:text-white/70">{error}</p>
            </div>
            <button
              onClick={fetchInventory}
              className="w-full bg-gradient-to-r from-red-600 to-red-700 text-white py-3 px-6 rounded-2xl font-bold hover:from-red-700 hover:to-red-800 transition-all transform hover:scale-105 shadow-lg border border-black/10 dark:border-white/10"
            >
              <i className="fas fa-redo mr-2"></i>
              {lang === 'ar' ? 'إعادة المحاولة' : 'Try Again'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 pb-24 space-y-6 inventory-container">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className={`flex items-center gap-4 p-5 rounded-2xl shadow-2xl border min-w-[300px] max-w-md ${
            toast.type === 'success' 
              ? 'bg-green-50 dark:bg-green-500/10 border-green-500/30 dark:border-green-500/20' 
              : toast.type === 'error'
              ? 'bg-red-50 dark:bg-red-500/10 border-red-500/30 dark:border-red-500/20'
              : 'bg-blue-50 dark:bg-blue-500/10 border-blue-500/30 dark:border-blue-500/20'
          }`}>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
              toast.type === 'success' 
                ? 'bg-green-500' 
                : toast.type === 'error'
                ? 'bg-red-500'
                : 'bg-blue-500'
            }`}>
              <i className={`fas ${
                toast.type === 'success' ? 'fa-check' : 
                toast.type === 'error' ? 'fa-xmark' : 
                'fa-info'
              } text-white text-2xl`}></i>
            </div>
            <div className="flex-1">
              <p className={`font-black text-sm mb-1 ${
                toast.type === 'success' ? 'text-green-900 dark:text-green-200' : toast.type === 'error' ? 'text-red-900 dark:text-red-200' : 'text-blue-900 dark:text-blue-200'
              }`}>
                {toast.type === 'success' 
                  ? (lang === 'ar' ? 'نجح!' : 'Success!') 
                  : toast.type === 'error'
                  ? (lang === 'ar' ? 'خطأ!' : 'Error!')
                  : (lang === 'ar' ? 'معلومة' : 'Info')}
              </p>
              <p className={`text-sm font-semibold ${
                toast.type === 'success' ? 'text-green-700 dark:text-green-200/80' : toast.type === 'error' ? 'text-red-700 dark:text-red-200/80' : 'text-blue-700 dark:text-blue-200/80'
              }`}>
                {toast.message}
              </p>
            </div>
            <button
              onClick={() => setToast(null)}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                toast.type === 'success' 
                  ? 'hover:bg-green-100 dark:hover:bg-green-500/20 text-green-600 dark:text-green-200' 
                  : toast.type === 'error'
                  ? 'hover:bg-red-100 dark:hover:bg-red-500/20 text-red-600 dark:text-red-200'
                  : 'hover:bg-blue-100 dark:hover:bg-blue-500/20 text-blue-600 dark:text-blue-200'
              }`}
            >
              <i className="fa-solid fa-times"></i>
            </button>
          </div>
        </div>
      )}

      <div className="space-y-8">
        {/* Header */}
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-[#3E2723] dark:bg-white/10 rounded-2xl flex items-center justify-center shadow-xl border border-black/10 dark:border-white/10">
                <i className="fas fa-blender text-white text-2xl"></i>
              </div>
              <div>
                <h2 className="text-3xl font-black text-[#1D1510] dark:text-white">{t.title}</h2>
                <p className="text-sm text-[#5A4B41] dark:text-white/60 font-semibold mt-1">
                  {lang === 'ar' ? 'إدارة ومراقبة مخزون البن المخلوط' : 'Manage and monitor blended coffee inventory'}
                </p>
              </div>
            </div>

            <div className="flex gap-2 items-center flex-wrap">
              <div className="flex gap-2">
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                  className="p-3 border-2 border-gray-200 dark:border-white/15 rounded-xl font-bold text-gray-700 dark:text-white focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5"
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
                  className="p-3 border-2 border-gray-200 dark:border-white/15 rounded-xl font-bold text-gray-700 dark:text-white focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5"
                >
                  {years.map(y => (
                    <option key={y} value={y} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{y}</option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => setShowInitModal(true)}
                className="bg-purple-600 hover:bg-purple-700 dark:bg-purple-500/90 dark:hover:bg-purple-500 text-white font-bold py-3 px-6 rounded-xl shadow-md hover:shadow-lg transform hover:scale-105 transition-all flex items-center gap-2 whitespace-nowrap border border-black/10 dark:border-white/10"
              >
                <i className="fas fa-box-archive"></i>
                {lang === 'ar' ? 'رصيد أول المدة' : 'Opening Stock'}
              </button>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
            <div className="flex items-center justify-between mb-3">
              <i className="fas fa-layer-group text-3xl opacity-80"></i>
            </div>
            <p className="text-xs font-bold opacity-90 uppercase mb-1">
              {lang === 'ar' ? 'إجمالي التوليفات' : 'Total Blends'}
            </p>
            <p className="text-4xl font-black">{stats.totalBlends}</p>
          </div>

          <div className="bg-gradient-to-br from-green-500 to-green-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
            <div className="flex items-center justify-between mb-3">
              <i className="fas fa-weight text-3xl opacity-80"></i>
            </div>
            <p className="text-xs font-bold opacity-90 uppercase mb-1">
              {lang === 'ar' ? 'إجمالي الوزن' : 'Total Weight'}
            </p>
            <p className="text-4xl font-black">
              {stats.totalWeight.toFixed(1)}
              <span className="text-lg ml-1">kg</span>
            </p>
          </div>

          <div className="bg-gradient-to-br from-purple-500 to-purple-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
            <div className="flex items-center justify-between mb-3">
              <i className="fas fa-dollar-sign text-3xl opacity-80"></i>
            </div>
            <p className="text-xs font-bold opacity-90 uppercase mb-1">
              {lang === 'ar' ? 'قيمة المخزون' : 'Stock Value'}
            </p>
            <p className="text-3xl font-black">
              {stats.totalValue.toFixed(2)}
              <span className="text-sm ml-1">EGP</span>
            </p>
          </div>

          <div className="bg-gradient-to-br from-orange-500 to-orange-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
            <div className="flex items-center justify-between mb-3">
              <i className="fas fa-chart-line text-3xl opacity-80"></i>
            </div>
            <p className="text-xs font-bold opacity-90 uppercase mb-1">
              {lang === 'ar' ? 'متوسط السعر/كجم' : 'Avg Price/kg'}
            </p>
            <p className="text-3xl font-black">
              {stats.avgPricePerKg.toFixed(2)}
              <span className="text-sm ml-1">EGP</span>
            </p>
          </div>
        </div>

        {/* Search and Filter */}
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Search */}
            <div className="relative">
              <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/40"></i>
              <input
                type="text"
                placeholder={lang === 'ar' ? 'بحث عن توليفة...' : 'Search for blend...'}
                className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-semibold text-gray-700 dark:text-white focus:border-[#556B2F] dark:focus:border-red-400 focus:outline-none transition-all bg-white dark:bg-white/5 placeholder:text-gray-400 dark:placeholder:text-white/40"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Sort */}
            <div className="relative">
              <i className="fas fa-sort absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/40"></i>
              <select
                className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-semibold text-gray-700 dark:text-white focus:border-[#556B2F] dark:focus:border-red-400 focus:outline-none transition-all bg-white dark:bg-white/5 appearance-none"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="name-asc" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'الاسم (أ - ي)' : 'Name (A-Z)'}</option>
                <option value="name-desc" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'الاسم (ي - أ)' : 'Name (Z-A)'}</option>
                <option value="weight-desc" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'الأعلى وزناً' : 'Highest Weight'}</option>
                <option value="weight-asc" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'الأقل وزناً' : 'Lowest Weight'}</option>
                <option value="value-desc" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'الأعلى قيمة' : 'Highest Value'}</option>
              </select>
            </div>
          </div>

          {searchTerm && (
            <div className="mt-4 flex items-center gap-2 text-sm text-gray-600 dark:text-white/70">
              <i className="fas fa-info-circle"></i>
              <span>
                {lang === 'ar' ? 'عرض' : 'Showing'} {filteredInventory.length} {lang === 'ar' ? 'من' : 'of'} {inventory.length} {lang === 'ar' ? 'توليفة' : 'blends'}
              </span>
              <button
                onClick={() => setSearchTerm('')}
                className="ml-auto text-[#556B2F] dark:text-red-300 hover:underline font-bold"
              >
                {lang === 'ar' ? 'إعادة تعيين' : 'Clear search'}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="text-sm font-bold text-gray-600 dark:text-white/70">
            {lang === 'ar' ? 'النتائج:' : 'Results:'} {filteredInventory.length}
          </div>

          <div className="flex gap-2 items-center flex-wrap">
            <label className="text-xs font-bold text-gray-500 dark:text-white/60 uppercase">
              {lang === 'ar' ? 'حجم الصفحة' : 'Page Size'}
            </label>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(parseInt(e.target.value));
                setCurrentPage(1);
              }}
              className="p-2.5 border-2 border-gray-200 dark:border-white/15 rounded-xl font-bold text-gray-700 dark:text-white outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5"
            >
              <option value={5} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">5</option>
              <option value={10} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">10</option>
              <option value={20} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">20</option>
              <option value={50} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">50</option>
            </select>

            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={safeCurrentPage <= 1}
                className="px-4 py-2 rounded-xl font-bold text-sm transition-all bg-black/5 dark:bg-white/10 text-gray-700 dark:text-white hover:bg-black/10 dark:hover:bg-white/15 disabled:opacity-50 disabled:cursor-not-allowed border border-black/10 dark:border-white/10"
              >
                {lang === 'ar' ? 'السابق' : 'Prev'}
              </button>
              <div className="px-4 py-2 rounded-xl font-bold text-sm bg-white dark:bg-white/5 text-gray-700 dark:text-white border border-black/10 dark:border-white/10">
                {safeCurrentPage} / {totalPages}
              </div>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={safeCurrentPage >= totalPages}
                className="px-4 py-2 rounded-xl font-bold text-sm transition-all bg-black/5 dark:bg-white/10 text-gray-700 dark:text-white hover:bg-black/10 dark:hover:bg-white/15 disabled:opacity-50 disabled:cursor-not-allowed border border-black/10 dark:border-white/10"
              >
                {lang === 'ar' ? 'التالي' : 'Next'}
              </button>
            </div>
          </div>
        </div>

        {/* Inventory Table */}
        <div className="bg-white/70 dark:bg-[#0A0B0D] rounded-3xl shadow-xl border border-black/10 dark:border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-black/5 dark:bg-white/10 text-gray-700 dark:text-white/70 text-xs uppercase tracking-widest font-black">
                <tr>
                  <th className="px-6 py-5 text-left font-black">
                    <i className="fas fa-tag mr-2"></i>
                    {t.blendName}
                  </th>

                  <th className="px-6 py-5 text-center font-black">
                    <i className="fas fa-weight-hanging mr-2"></i>
                    {t.totalWeight}
                  </th>
                  <th className="px-6 py-5 text-center font-black">
                    <i className="fas fa-dollar-sign mr-2"></i>
                    {lang === 'ar' ? 'سعر الكيلو' : 'Price / KG'}
                  </th>
                  <th className="px-6 py-5 text-right font-black">
                    <i className="fas fa-coins mr-2"></i>
                    {t.totalValue}
                  </th>
                  <th className="px-6 py-5 text-center font-black">
                    <i className="fas fa-info-circle mr-2"></i>
                    {lang === 'ar' ? 'إجراءات' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/10">
                {filteredInventory.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="p-12 text-center">
                      <div className="text-gray-400 dark:text-white/40 space-y-3">
                        <i className="fas fa-inbox text-6xl"></i>
                        <p className="font-bold text-lg">
                          {searchTerm 
                            ? (lang === 'ar' ? 'لا توجد نتائج' : 'No results found')
                            : (lang === 'ar' ? 'لا توجد توليفات' : 'No blends yet')}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedInventory.map(item => (
                    <React.Fragment key={item.id}>
                      <tr className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            <div className="bg-gradient-to-br from-[#556B2F] to-green-600 text-white w-12 h-12 rounded-full flex items-center justify-center font-black">
                              {item.blend_name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-black text-lg text-[#1D1510] dark:text-white">{item.blend_name}</p>
                              <p className="text-xs text-gray-500 dark:text-white/60">
                                {lang === 'ar' ? 'توليفة رقم' : 'Blend'} #{item.id}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-5 text-center">
                          <span className="inline-flex items-center gap-2 bg-green-100 text-green-700 px-4 py-2 rounded-full font-black text-xl border-2 border-green-200">
                            {parseFloat(item.total_weight).toFixed(1)}
                            <span className="text-sm">kg</span>
                          </span>
                        </td>
                        <td className="px-6 py-5 text-center">
                          <span className="font-black text-lg text-orange-600">
                            {parseFloat(item.price_per_kg).toFixed(2)}
                            <span className="text-xs text-gray-500 dark:text-white/60 ml-1">EGP</span>
                          </span>
                        </td>
                        <td className="px-6 py-5 text-right">
                          <span className="font-black text-xl text-gray-700 dark:text-white/80">
                            {parseFloat(item.total_value).toFixed(2)}
                            <span className="text-xs text-gray-500 dark:text-white/60 ml-1">EGP</span>
                          </span>
                        </td>
                        <td className="px-6 py-5 text-center">
                          <button 
                            onClick={() => toggleRow(item.id)}
                            className="bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-gray-700 dark:text-white px-6 py-2 rounded-xl font-bold transition-all duration-300 text-sm transform hover:scale-105 shadow-md border border-black/10 dark:border-white/10"
                          >
                            <i className={`fas ${expandedRows[item.id] ? 'fa-chevron-up' : 'fa-chevron-down'} mr-2`}></i>
                            {expandedRows[item.id] 
                              ? (lang === 'ar' ? 'إخفاء' : 'Hide')
                              : t.details}
                          </button>
                        </td>
                      </tr>

                      {/* Expanded Row */}
                      {expandedRows[item.id] && (
                        <tr className="bg-black/5 dark:bg-white/5">
                          <td colSpan="5" className="p-8">
                            <div className="bg-white/70 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-3xl p-6 shadow-lg">
                              <div className="flex items-center gap-3 mb-6 pb-4 border-b border-black/10 dark:border-white/10">
                                <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-3 rounded-xl text-white">
                                  <i className="fas fa-history text-2xl"></i>
                                </div>
                                <div>
                                  <h4 className="font-black text-xl text-[#1D1510] dark:text-white">{t.history}</h4>
                                  <p className="text-sm text-gray-500 dark:text-white/60">
                                    {item.production_history?.length || 0} {lang === 'ar' ? 'سجل' : 'records'}
                                  </p>
                                </div>
                              </div>

                              {item.production_history && item.production_history.length > 0 ? (
                                <div className="space-y-4">
                                  {item.production_history.map(log => (
                                    <div key={log.id} className="bg-white/70 dark:bg-white/5 rounded-2xl p-5 border border-black/10 dark:border-white/10 hover:border-[#556B2F] dark:hover:border-white/20 transition-all">
                                      {/* Main Production Info */}
                                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                        <div className="flex items-center gap-3">
                                          <div className="bg-blue-500 text-white w-10 h-10 rounded-full flex items-center justify-center">
                                            <i className="fas fa-calendar"></i>
                                          </div>
                                          <div>
                                            <p className="text-xs text-gray-500 dark:text-white/60 font-bold uppercase">
                                              {lang === 'ar' ? 'التاريخ' : 'Date'}
                                            </p>
                                            <p className="font-black text-[#1D1510] dark:text-white">{log.date}</p>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-3">
                                          <div className="bg-green-500 text-white w-10 h-10 rounded-full flex items-center justify-center">
                                            <i className="fas fa-weight"></i>
                                          </div>
                                          <div>
                                            <p className="text-xs text-gray-500 dark:text-white/60 font-bold uppercase">
                                              {lang === 'ar' ? 'الوزن المنتج' : 'Weight'}
                                            </p>
                                            <p className="font-black text-green-700">
                                              {parseFloat(log.weight_produced).toFixed(1)} kg
                                            </p>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-3">
                                          <div className="bg-orange-500 text-white w-10 h-10 rounded-full flex items-center justify-center">
                                            <i className="fas fa-dollar-sign"></i>
                                          </div>
                                          <div>
                                            <p className="text-xs text-gray-500 dark:text-white/60 font-bold uppercase">
                                              {lang === 'ar' ? 'التكلفة' : 'Cost'}
                                            </p>
                                            <p className="font-black text-orange-700">
                                              {parseFloat(log.total_cost).toFixed(2)} EGP
                                            </p>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Source Ingredients */}
                                      {log.ingredient_usages && log.ingredient_usages.length > 0 && (
                                        <div className="bg-white/70 dark:bg-white/5 rounded-xl p-4 border border-black/10 dark:border-white/10">
                                          <p className="text-xs text-gray-500 dark:text-white/60 uppercase font-black mb-3 flex items-center gap-2">
                                            <i className="fas fa-boxes text-[#556B2F]"></i>
                                            {lang === 'ar' ? 'المكونات المستخدمة:' : 'Ingredients Used:'}
                                          </p>
                                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            {log.ingredient_usages.map((usage, idx) => (
                                              <div key={idx} className="flex justify-between items-center p-3 bg-blue-50/50 dark:bg-blue-500/10 rounded-lg border border-blue-200 dark:border-white/10">
                                                <div>
                                                  <p className="text-sm font-black text-[#1D1510] dark:text-white">{usage.ingredient_name}</p>
                                                  <p className="text-xs text-gray-500 dark:text-white/60 uppercase">{usage.roast_level}</p>
                                                </div>
                                                <span className="bg-blue-600 text-white px-3 py-1 rounded-full font-black text-sm">
                                                  {parseFloat(usage.weight_used).toFixed(1)} kg
                                                </span>
                                              </div>
                                            ))}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-center py-8 text-gray-400 dark:text-white/40">
                                  <i className="fas fa-inbox text-5xl mb-3"></i>
                                  <p className="font-bold">
                                    {lang === 'ar' ? 'لا يوجد سجل إنتاج' : 'No production history'}
                                  </p>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {/* OPENING STOCK MODAL */}
      {showInitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-scale-in border border-black/10 dark:border-white/10">
            <div className={`${editingStock ? 'bg-blue-600' : 'bg-purple-700'} p-5 text-white flex justify-between items-center transition-colors duration-300 border-b border-black/10 dark:border-white/10`}>
              <h3 className="font-bold text-xl flex items-center gap-2">
                <i className={`fas ${editingStock ? 'fa-pen-to-square' : 'fa-box-archive'}`}></i>
                {editingStock 
                  ? (lang === 'ar' ? 'تعديل الرصيد الافتتاحي' : 'Edit Opening Stock')
                  : (lang === 'ar' ? 'إضافة رصيد أول المدة' : 'Add Blended Opening Stock')
                }
              </h3>

              <button 
                onClick={() => {
                  setShowInitModal(false);
                  setInitData({ blend_id: '', weight: '', price: '', date: new Date().toISOString().split('T')[0] });
                  setEditingStock(false);
                }} 
                className="text-2xl hover:scale-110 transition-transform"
              >
                &times;
              </button>
            </div>
            
            <form onSubmit={handleSubmitOpening} className="p-6 space-y-4">
              {/* Info Banner */}
              {editingStock ? (
                <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 p-3 rounded-2xl text-xs text-blue-800 dark:text-blue-200 font-bold flex gap-2 animate-fade-in">
                  <i className="fas fa-circle-info text-lg"></i>
                  <div>
                    {lang === 'ar' 
                      ? 'تم العثور على رصيد افتتاحي سابق. التعديل هنا سيقوم بتحديث السجل القديم.' 
                      : 'Existing opening stock found. Changes here will update the existing record.'}
                  </div>
                </div>
              ) : (
                <div className="bg-yellow-50 dark:bg-amber-500/10 border border-yellow-200 dark:border-amber-500/20 p-3 rounded-2xl text-xs text-yellow-800 dark:text-amber-200 font-bold flex gap-2">
                  <i className="fas fa-triangle-exclamation text-lg"></i>
                  <div>
                    {lang === 'ar' 
                      ? 'لا يستهلك هذا الإجراء أي مكونات (بن أخضر/نكهات). استخدمه فقط للأرصدة الموجودة مسبقاً.' 
                      : 'This does NOT consume ingredients (green/flavors). Use only for pre-existing stock.'}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-white/60 uppercase mb-1">
                  {lang === 'ar' ? 'التوليفة' : 'Blend Name'}
                </label>
                <select
                  required
                  className="w-full p-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-bold outline-none focus:border-purple-500 dark:focus:border-purple-400 transition-all bg-white dark:bg-white/5 text-[#1D1510] dark:text-white"
                  value={initData.blend_id}
                  onChange={e => setInitData({...initData, blend_id: e.target.value})}
                  disabled={editingStock} // Optional: Disable changing blend in edit mode to prevent confusion
                >
                  <option value="" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">-- {lang === 'ar' ? 'اختر التوليفة' : 'Select Blend'} --</option>
                  {blendsList.map(b => (
                    <option key={b.id} value={b.id} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{b.name}</option>
                  ))}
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
                    className="w-full p-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-bold outline-none focus:border-purple-500 dark:focus:border-purple-400 transition-all bg-white dark:bg-white/5 text-[#1D1510] dark:text-white"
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
                    className="w-full p-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-bold outline-none focus:border-purple-500 dark:focus:border-purple-400 transition-all bg-white dark:bg-white/5 text-[#1D1510] dark:text-white"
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
                  className="w-full p-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-bold outline-none focus:border-purple-500 dark:focus:border-purple-400 transition-all bg-white dark:bg-white/5 text-[#1D1510] dark:text-white"
                  value={initData.date}
                  onChange={e => setInitData({...initData, date: e.target.value})}
                />
              </div>
              
              <div className="bg-black/5 dark:bg-white/5 p-3 rounded-2xl flex justify-between items-center text-sm font-bold text-gray-600 dark:text-white/70 border border-black/5 dark:border-white/10">
                <span>{lang === 'ar' ? 'القيمة الإجمالية:' : 'Total Value:'}</span>
                <span className="text-purple-700 text-lg">
                  {((parseFloat(initData.weight) || 0) * (parseFloat(initData.price) || 0)).toFixed(2)} EGP
                </span>
              </div>

              <button
                type="submit"
                className={`w-full text-white py-4 rounded-2xl font-black shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 mt-2 border border-black/10 dark:border-white/10 ${
                  editingStock ? 'bg-blue-600 hover:bg-blue-800' : 'bg-purple-600 hover:bg-purple-800'
                }`}
              >
                <i className={`fas ${editingStock ? 'fa-pen' : 'fa-save'}`}></i>
                {editingStock 
                  ? (lang === 'ar' ? 'تحديث الرصيد' : 'Update Balance')
                  : (lang === 'ar' ? 'حفظ الرصيد' : 'Save Balance')
                }
              </button>
            </form>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slide-in {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        .animate-slide-in {
          animation: slide-in 0.3s ease-out;
        }
      `}</style>
    </div>
  );
};

export default BlendedInventory;