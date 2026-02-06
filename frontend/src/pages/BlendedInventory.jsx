import React, { useState, useEffect } from 'react';
import api from '../api';

const BlendedInventory = ({ lang }) => {
  const [inventory, setInventory] = useState([]);
  const [expandedRows, setExpandedRows] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('name-asc');

  useEffect(() => {
    fetchInventory();
  }, []);

  const fetchInventory = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/products/blended-inventory/');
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

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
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
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-red-50 to-red-100 p-4">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 border-2 border-red-200">
          <div className="text-center space-y-6">
            <div className="bg-red-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto">
              <i className="fas fa-exclamation-triangle text-4xl text-red-600"></i>
            </div>
            <div>
              <h2 className="text-2xl font-black text-red-700 mb-2">
                {lang === 'ar' ? 'خطأ في التحميل' : 'Loading Error'}
              </h2>
              <p className="text-gray-600">{error}</p>
            </div>
            <button
              onClick={fetchInventory}
              className="w-full bg-gradient-to-r from-red-600 to-red-700 text-white py-3 px-6 rounded-xl font-bold hover:from-red-700 hover:to-red-800 transition-all transform hover:scale-105 shadow-lg"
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
    <div className="max-w-7xl mx-auto px-4 py-8 pb-24">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-6 py-4 rounded-2xl shadow-2xl transform transition-all duration-300 ${
          toast.type === 'success' ? 'bg-green-500' : 
          toast.type === 'error' ? 'bg-red-500' : 
          'bg-blue-500'
        } text-white font-medium flex items-center gap-3 animate-slide-in`}>
          <i className={`fas ${
            toast.type === 'success' ? 'fa-check-circle' : 
            toast.type === 'error' ? 'fa-exclamation-circle' : 
            'fa-info-circle'
          } text-xl`}></i>
          <span>{toast.message}</span>
        </div>
      )}

      <div className="space-y-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#3E2723] to-[#4a312d] p-8 rounded-3xl shadow-xl text-white">
          <div className="flex items-center gap-4 mb-4">
            <div className="bg-white/20 p-4 rounded-2xl backdrop-blur-sm">
              <i className="fas fa-blender text-4xl"></i>
            </div>
            <div>
              <h2 className="text-4xl font-black">{t.title}</h2>
              <p className="text-gray-300 text-sm">
                {lang === 'ar' ? 'إدارة ومراقبة مخزون البن المخلوط' : 'Manage and monitor blended coffee inventory'}
              </p>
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
        <div className="bg-white p-6 rounded-3xl shadow-lg border-2 border-gray-100">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Search */}
            <div className="relative">
              <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></i>
              <input
                type="text"
                placeholder={lang === 'ar' ? 'بحث عن توليفة...' : 'Search for blend...'}
                className="w-full pl-12 pr-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-2xl outline-none focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F] transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Sort */}
            <div className="relative">
              <i className="fas fa-sort absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></i>
              <select
                className="w-full pl-12 pr-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-2xl outline-none focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F] transition-all appearance-none"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="name-asc">{lang === 'ar' ? 'الاسم (أ - ي)' : 'Name (A-Z)'}</option>
                <option value="name-desc">{lang === 'ar' ? 'الاسم (ي - أ)' : 'Name (Z-A)'}</option>
                <option value="weight-desc">{lang === 'ar' ? 'الأعلى وزناً' : 'Highest Weight'}</option>
                <option value="weight-asc">{lang === 'ar' ? 'الأقل وزناً' : 'Lowest Weight'}</option>
                <option value="value-desc">{lang === 'ar' ? 'الأعلى قيمة' : 'Highest Value'}</option>
              </select>
            </div>
          </div>

          {searchTerm && (
            <div className="mt-4 flex items-center gap-2 text-sm text-gray-600">
              <i className="fas fa-info-circle"></i>
              <span>
                {lang === 'ar' ? 'عرض' : 'Showing'} {filteredInventory.length} {lang === 'ar' ? 'من' : 'of'} {inventory.length} {lang === 'ar' ? 'توليفة' : 'blends'}
              </span>
              <button
                onClick={() => setSearchTerm('')}
                className="ml-auto text-[#556B2F] hover:underline font-bold"
              >
                {lang === 'ar' ? 'إعادة تعيين' : 'Clear search'}
              </button>
            </div>
          )}
        </div>

        {/* Inventory Table */}
        <div className="bg-white rounded-3xl shadow-xl border-2 border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gradient-to-r from-[#3E2723] to-[#4a312d] text-white">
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
              <tbody className="divide-y divide-gray-200">
                {filteredInventory.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="p-12 text-center">
                      <div className="text-gray-400 space-y-3">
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
                  filteredInventory.map(item => (
                    <React.Fragment key={item.id}>
                      <tr className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            <div className="bg-gradient-to-br from-[#556B2F] to-green-600 text-white w-12 h-12 rounded-full flex items-center justify-center font-black">
                              {item.blend_name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-black text-lg text-[#3E2723]">{item.blend_name}</p>
                              <p className="text-xs text-gray-500">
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
                            <span className="text-xs text-gray-500 ml-1">EGP</span>
                          </span>
                        </td>
                        <td className="px-6 py-5 text-right">
                          <span className="font-black text-xl text-gray-700">
                            {parseFloat(item.total_value).toFixed(2)}
                            <span className="text-xs text-gray-500 ml-1">EGP</span>
                          </span>
                        </td>
                        <td className="px-6 py-5 text-center">
                          <button 
                            onClick={() => toggleRow(item.id)}
                            className="bg-gradient-to-r from-gray-100 to-gray-200 hover:from-[#3E2723] hover:to-[#556B2F] hover:text-white px-6 py-2 rounded-xl font-bold transition-all duration-300 text-sm transform hover:scale-105 shadow-md"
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
                        <tr className="bg-gradient-to-br from-gray-50 to-blue-50/30">
                          <td colSpan="5" className="p-8">
                            <div className="bg-white border-2 border-gray-200 rounded-3xl p-6 shadow-lg">
                              <div className="flex items-center gap-3 mb-6 pb-4 border-b-2 border-gray-200">
                                <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-3 rounded-xl text-white">
                                  <i className="fas fa-history text-2xl"></i>
                                </div>
                                <div>
                                  <h4 className="font-black text-xl text-[#3E2723]">{t.history}</h4>
                                  <p className="text-sm text-gray-500">
                                    {item.production_history?.length || 0} {lang === 'ar' ? 'سجل' : 'records'}
                                  </p>
                                </div>
                              </div>

                              {item.production_history && item.production_history.length > 0 ? (
                                <div className="space-y-4">
                                  {item.production_history.map(log => (
                                    <div key={log.id} className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl p-5 border-2 border-gray-200 hover:border-[#556B2F] transition-all">
                                      {/* Main Production Info */}
                                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                        <div className="flex items-center gap-3">
                                          <div className="bg-blue-500 text-white w-10 h-10 rounded-full flex items-center justify-center">
                                            <i className="fas fa-calendar"></i>
                                          </div>
                                          <div>
                                            <p className="text-xs text-gray-500 font-bold uppercase">
                                              {lang === 'ar' ? 'التاريخ' : 'Date'}
                                            </p>
                                            <p className="font-black text-[#3E2723]">{log.date}</p>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-3">
                                          <div className="bg-green-500 text-white w-10 h-10 rounded-full flex items-center justify-center">
                                            <i className="fas fa-weight"></i>
                                          </div>
                                          <div>
                                            <p className="text-xs text-gray-500 font-bold uppercase">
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
                                            <p className="text-xs text-gray-500 font-bold uppercase">
                                              {lang === 'ar' ? 'التكلفة' : 'Cost'}
                                            </p>
                                            <p className="font-black text-orange-700">
                                              {parseFloat(log.total_cost).toFixed(2)} EGP
                                            </p>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Source Batches */}
                                      {log.batch_usages && log.batch_usages.length > 0 && (
                                        <div className="bg-white rounded-xl p-4 border border-gray-200">
                                          <p className="text-xs text-gray-500 uppercase font-black mb-3 flex items-center gap-2">
                                            <i className="fas fa-boxes text-[#556B2F]"></i>
                                            {lang === 'ar' ? 'الباشات المستخدمة (FIFO):' : 'Source Batches Used (FIFO):'}
                                          </p>
                                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            {log.batch_usages.map((usage, idx) => (
                                              <div key={idx} className="flex justify-between items-center p-3 bg-blue-50 rounded-lg border border-blue-200">
                                                <div>
                                                  <p className="text-sm font-black text-[#3E2723]">{usage.coffee_name}</p>
                                                  <p className="text-xs text-gray-500">{usage.batch_date}</p>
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
                                <div className="text-center py-8 text-gray-400">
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