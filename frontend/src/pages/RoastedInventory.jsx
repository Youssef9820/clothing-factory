import React, { useState, useEffect } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import './RoastedInventory.css';



const RoastedInventory = ({ lang }) => {
  const navigate = useNavigate();
  
  // Data States
  const [stock, setStock] = useState([]);
  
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
    fetchStock();
    fetchGreenOptions();
  }, []);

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

  const fetchGreenOptions = async () => {
    try {
      const res = await api.get('/api/products/green-coffee/');
      setGreenOptions(res.data || []);
    } catch (err) {
      console.error("Failed to load green coffee options");
    }
  };

  const fetchStock = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      
      const res = await api.get('/api/products/roasted-inventory/', { timeout: 10000 });
      setStock(res.data || []);
      
      if (isRefresh) {
        showNotification('success', lang === 'ar' ? 'تم تحديث البيانات بنجاح' : 'Data refreshed successfully');
      }
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          err.message || 
                          (lang === 'ar' ? 'فشل في تحميل المخزون' : 'Failed to load inventory');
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
      bg: 'bg-gradient-to-br from-orange-50 to-amber-50',
      icon: 'fa-sun',
      iconColor: 'text-orange-500'
    },
    { 
      id: 'medium', 
      name: lang === 'ar' ? 'بن وسط' : 'Medium Roast', 
      color: 'border-amber-500', 
      bg: 'bg-gradient-to-br from-amber-50 to-orange-100',
      icon: 'fa-fire',
      iconColor: 'text-amber-600'
    },
    { 
      id: 'dark', 
      name: lang === 'ar' ? 'بن غامق' : 'Dark Roast', 
      color: 'border-stone-700', 
      bg: 'bg-gradient-to-br from-stone-100 to-gray-200',
      icon: 'fa-fire-flame-curved',
      iconColor: 'text-stone-800'
    },
    { 
      id: 'specialty', 
      name: 'Specialty Coffee', 
      color: 'border-purple-400', 
      bg: 'bg-gradient-to-br from-purple-50 to-pink-50',
      icon: 'fa-gem',
      iconColor: 'text-purple-600'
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
            <div className="absolute inset-0 border-4 border-[#3E2723]/20 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-[#556B2F] border-t-transparent rounded-full animate-spin"></div>
            <i className="fa-solid fa-boxes-stacked absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl text-[#3E2723]"></i>
          </div>
          <p className="text-lg font-bold text-gray-600">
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
        <div className="bg-white rounded-3xl shadow-2xl border-2 border-red-100 p-10 max-w-md w-full text-center space-y-6">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto">
            <i className="fa-solid fa-triangle-exclamation text-4xl text-red-600"></i>
          </div>
          <div>
            <h3 className="text-2xl font-black text-gray-900 mb-2">
              {lang === 'ar' ? 'حدث خطأ' : 'Error Occurred'}
            </h3>
            <p className="text-gray-600 font-medium">{error.message}</p>
            {error.isNetworkError && (
              <p className="text-sm text-gray-500 mt-2">
                {lang === 'ar' ? 'تحقق من اتصال الإنترنت' : 'Check your internet connection'}
              </p>
            )}
          </div>
          <button
            onClick={() => fetchStock()}
            className="w-full bg-gradient-to-r from-[#556B2F] to-[#6B8E23] hover:from-[#6B8E23] hover:to-[#556B2F] text-white font-bold py-4 px-6 rounded-2xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 flex items-center justify-center gap-3"
          >
            <i className="fa-solid fa-rotate-right"></i>
            <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Try Again'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 inventory-container pb-20">
      {/* Notification Toast */}
      {notification && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className={`flex items-center gap-4 p-5 rounded-2xl shadow-2xl border-2 min-w-[300px] max-w-md ${
            notification.type === 'success' 
              ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-green-500' 
              : 'bg-gradient-to-r from-red-50 to-rose-50 border-red-500'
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
                notification.type === 'success' ? 'text-green-900' : 'text-red-900'
              }`}>
                {notification.type === 'success' 
                  ? (lang === 'ar' ? 'نجح!' : 'Success!') 
                  : (lang === 'ar' ? 'خطأ!' : 'Error!')}
              </p>
              <p className={`text-sm font-semibold ${
                notification.type === 'success' ? 'text-green-700' : 'text-red-700'
              }`}>
                {notification.message}
              </p>
            </div>
            <button
              onClick={() => setNotification(null)}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                notification.type === 'success' 
                  ? 'hover:bg-green-100 text-green-600' 
                  : 'hover:bg-red-100 text-red-600'
              }`}
            >
              <i className="fa-solid fa-times"></i>
            </button>
          </div>
        </div>
      )}

      {/* Header with Stats */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-gradient-to-br from-[#3E2723] to-[#556B2F] rounded-2xl flex items-center justify-center shadow-xl">
              <i className="fa-solid fa-boxes-stacked text-white text-2xl"></i>
            </div>
            <div>
              <h1 className="text-3xl font-black text-[#3E2723]">
                {lang === 'ar' ? 'مخزن المنتجات النهائية' : 'Finished Goods Warehouse'}
              </h1>
              <p className="text-sm text-gray-500 font-semibold mt-1">
                {lang === 'ar' ? 'جميع المنتجات المحمصة الجاهزة للبيع' : 'All roasted products ready for sale'}
              </p>
            </div>
          </div>
          
<div className="flex gap-2">
            <button
              onClick={() => setShowInitModal(true)}
              className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-5 rounded-xl shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-300 flex items-center gap-2"
            >
              <i className="fa-solid fa-box-archive"></i>
              <span className="hidden sm:inline">{lang === 'ar' ? 'رصيد أول' : 'Opening Stock'}</span>
            </button>

            <button
              onClick={() => fetchStock(true)}
              disabled={refreshing}
              className="bg-white hover:bg-gray-50 border-2 border-gray-200 text-gray-700 font-bold py-3 px-5 rounded-xl shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <i className={`fa-solid fa-rotate-right text-[#556B2F] ${refreshing ? 'animate-spin' : ''}`}></i>
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
            {(selectedCategory !== 'all' || searchTerm) && (
              <div className="absolute top-2 right-2 bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-bold animate-pulse">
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
              <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center">
                <i className="fa-solid fa-cubes text-3xl"></i>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
            {(selectedCategory !== 'all' || searchTerm) && (
              <div className="absolute top-2 right-2 bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-bold animate-pulse">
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
              <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center">
                <i className="fa-solid fa-weight-scale text-3xl"></i>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
            {(selectedCategory !== 'all' || searchTerm) && (
              <div className="absolute top-2 right-2 bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-bold animate-pulse">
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
              <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center">
                <i className="fa-solid fa-coins text-3xl"></i>
              </div>
            </div>
          </div>
        </div>

        {/* Search and Filter Bar */}
        <div className="bg-white p-6 rounded-2xl shadow-lg border-2 border-gray-100">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search Input */}
            <div className="flex-1 relative">
              <i className="fa-solid fa-search absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></i>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl font-semibold text-gray-700 focus:border-[#556B2F] focus:outline-none transition-all"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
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
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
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
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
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
            <div className="mt-4 flex items-center justify-between bg-gradient-to-r from-orange-50 to-amber-50 border-2 border-orange-200 rounded-xl p-3 animate-slide-in">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                  <i className="fa-solid fa-filter text-white text-sm"></i>
                </div>
                <div>
                  <p className="font-black text-sm text-orange-900">
                    {lang === 'ar' ? 'التصفية نشطة' : 'Filters Active'}
                  </p>
                  <p className="text-xs font-semibold text-orange-600">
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
                className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-4 py-2 rounded-lg text-xs transition-all transform hover:scale-105 flex items-center gap-2"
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
                    <h2 className="text-2xl font-black text-gray-800 flex items-center gap-3">
                      <i className={`fa-solid ${cat.icon} ${cat.iconColor}`}></i>
                      {cat.name}
                    </h2>
                    <div className="flex gap-4 mt-2">
                      <span className="text-xs font-bold text-gray-600">
                        <i className="fa-solid fa-cubes mr-1"></i>
                        {filteredItems.length} {lang === 'ar' ? 'صنف' : 'items'}
                      </span>
                      <span className="text-xs font-bold text-gray-600">
                        <i className="fa-solid fa-weight-scale mr-1"></i>
                        {categoryWeight.toFixed(2)} kg
                      </span>
                      <span className="text-xs font-bold text-gray-600">
                        <i className="fa-solid fa-coins mr-1"></i>
                        {categoryValue.toLocaleString()} EGP
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl shadow-lg overflow-hidden border-2 border-white/50">
                  {filteredItems.length > 0 ? (
                    <table className="w-full">
                      <thead className="bg-gradient-to-r from-gray-50 to-gray-100 text-gray-600 text-xs uppercase tracking-widest font-black">
                        <tr>
                          <th className="p-4 text-left">{lang === 'ar' ? 'المنتج' : 'Product'}</th>
                          <th className="p-4 text-center">{lang === 'ar' ? 'الوزن المتاح' : 'Available Weight'}</th>
                          <th className="p-4 text-center">{lang === 'ar' ? 'التكلفة' : 'Value'}</th>
                          <th className="p-4 text-center">{lang === 'ar' ? 'السعر/كجم' : 'Cost/kg'}</th>
                          <th className="p-4 text-center">{lang === 'ar' ? 'الإجراء' : 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filteredItems.map((item, index) => {
                          const weight = parseFloat(item.total_weight || 0);
                          const value = parseFloat(item.total_value || 0);
                          const costPerKg = weight > 0 ? (value / weight) : 0;

                          return (
                            <tr 
                              key={item.id} 
                              className="hover:bg-gray-50 group transition-all table-row-fade"
                              style={{ animationDelay: `${index * 0.05}s` }}
                            >
                              <td className="p-4">
                                <div className="flex items-center gap-3">
                                  <div className={`w-10 h-10 rounded-xl ${cat.bg} flex items-center justify-center`}>
                                    <i className={`fa-solid fa-mug-hot ${cat.iconColor}`}></i>
                                  </div>
<div>
                                    <p className="font-black text-[#3E2723] text-base">
                                      {item.coffee_name}
                                    </p>
                                    <p className="text-xs font-semibold text-gray-500">
                                      {cat.name}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="p-4 text-center">
                                <div className="inline-flex flex-col">
                                  <span className="font-black text-2xl text-[#556B2F]">
                                    {weight.toFixed(2)}
                                  </span>
                                  <span className="text-xs font-bold text-gray-400">KG</span>
                                </div>
                              </td>
                              <td className="p-4 text-center">
                                <div className="inline-flex flex-col">
                                  <span className="font-black text-lg text-gray-700">
                                    {value.toLocaleString()}
                                  </span>
                                  <span className="text-xs font-bold text-gray-400">EGP</span>
                                </div>
                              </td>
                              <td className="p-4 text-center">
                                <div className="inline-flex items-center gap-1 bg-orange-50 px-3 py-1 rounded-full">
                                  <span className="font-black text-orange-600">
                                    {costPerKg.toFixed(2)}
                                  </span>
                                  <span className="text-xs font-bold text-orange-400">EGP</span>
                                </div>
                              </td>
                              <td className="p-4 text-center">
                                <button 
                                  onClick={() => navigate(`/roasted-details/${item.id}`)}
                                  className="bg-gradient-to-r from-[#3E2723] to-[#4E342E] hover:from-[#4E342E] hover:to-[#3E2723] text-white px-6 py-2.5 rounded-xl text-xs font-black transition-all transform group-hover:scale-105 shadow-md hover:shadow-xl flex items-center gap-2 mx-auto"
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
                        <i className={`fa-solid ${cat.icon} text-4xl ${cat.iconColor} opacity-30`}></i>
                      </div>
                      <p className="text-gray-400 font-bold text-lg">
                        {searchTerm 
                          ? (lang === 'ar' ? 'لا توجد نتائج مطابقة' : 'No matching results')
                          : (lang === 'ar' ? 'لا توجد منتجات في هذا القسم' : 'No items on this shelf')
                        }
                      </p>
                      {searchTerm && (
                        <button
                          onClick={() => setSearchTerm('')}
                          className="mt-4 text-sm font-bold text-[#556B2F] hover:text-[#3E2723] transition-colors"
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
            <div className="w-32 h-32 bg-gray-100 rounded-full flex items-center justify-center mx-auto">
              <i className="fa-solid fa-boxes-stacked text-6xl text-gray-300"></i>
            </div>
            <h3 className="text-2xl font-black text-gray-400">
              {lang === 'ar' ? 'المخزن فارغ' : 'Warehouse is Empty'}
            </h3>
            <p className="text-gray-500 font-semibold">
              {lang === 'ar' ? 'لا توجد منتجات محمصة حالياً' : 'No roasted products available'}
            </p>
            <button
              onClick={() => navigate('/roast-process')}
              className="mt-6 bg-gradient-to-r from-[#556B2F] to-[#6B8E23] hover:from-[#6B8E23] hover:to-[#556B2F] text-white font-bold py-3 px-8 rounded-2xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 inline-flex items-center gap-2"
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
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-scale-in">
            <div className={`${editingStock ? 'bg-blue-600' : 'bg-purple-700'} p-5 text-white flex justify-between items-center transition-colors duration-300`}>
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
                <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg text-xs text-blue-800 font-bold flex gap-2 animate-fade-in">
                  <i className="fa-solid fa-circle-info text-lg"></i>
                  <div>
                    {lang === 'ar' 
                      ? 'تم العثور على رصيد افتتاحي سابق. التعديل هنا سيقوم بتحديث السجل القديم.' 
                      : 'Existing opening stock found. Changes here will update the existing record.'}
                  </div>
                </div>
              ) : (
                <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg text-xs text-yellow-800 font-bold flex gap-2">
                  <i className="fa-solid fa-triangle-exclamation text-lg"></i>
                  <div>
                    {lang === 'ar' 
                      ? 'هذا لن يخصم من مخزون البن الأخضر. استخدمه فقط للأرصدة الموجودة مسبقاً.' 
                      : 'This will NOT deduct from Green Coffee inventory. Use only for pre-existing stock.'}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                  {lang === 'ar' ? 'نوع البن (المصدر)' : 'Coffee Origin (Source)'}
                </label>
                <select
                  required
                  className="w-full p-3 border-2 border-gray-200 rounded-xl font-bold outline-none focus:border-purple-500"
                  value={initData.green_id}
                  onChange={e => setInitData({...initData, green_id: e.target.value})}
                >
                  <option value="">-- {lang === 'ar' ? 'اختر النوع' : 'Select Origin'} --</option>
                  {greenOptions.map(g => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                  {lang === 'ar' ? 'درجة التحميص' : 'Roast Level'}
                </label>
                <select
                  className="w-full p-3 border-2 border-gray-200 rounded-xl font-bold outline-none focus:border-purple-500"
                  value={initData.roast_level}
                  onChange={e => setInitData({...initData, roast_level: e.target.value})}
                >
                  <option value="light">{lang === 'ar' ? 'فاتح' : 'Light'}</option>
                  <option value="medium">{lang === 'ar' ? 'وسط' : 'Medium'}</option>
                  <option value="dark">{lang === 'ar' ? 'غامق' : 'Dark'}</option>
                  <option value="specialty">Specialty</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    {lang === 'ar' ? 'الوزن (كجم)' : 'Weight (KG)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    className="w-full p-3 border-2 border-gray-200 rounded-xl font-bold outline-none focus:border-purple-500"
                    value={initData.weight}
                    onChange={e => setInitData({...initData, weight: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    {lang === 'ar' ? 'التكلفة / كجم' : 'Cost / KG'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    className="w-full p-3 border-2 border-gray-200 rounded-xl font-bold outline-none focus:border-purple-500"
                    value={initData.price}
                    onChange={e => setInitData({...initData, price: e.target.value})}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                  {lang === 'ar' ? 'التاريخ' : 'Date'}
                </label>
                <input
                  type="date"
                  required
                  className="w-full p-3 border-2 border-gray-200 rounded-xl font-bold outline-none focus:border-purple-500"
                  value={initData.date}
                  onChange={e => setInitData({...initData, date: e.target.value})}
                />
              </div>
              <button
                type="submit"
                className={`w-full text-white py-4 rounded-xl font-black shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 mt-2 ${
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