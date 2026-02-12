import React, { useState, useEffect } from 'react';
import api from '../api';
import { useParams, useNavigate } from 'react-router-dom';
import './RoastedDetails.css';



const RoastedDetails = ({ lang }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  // States
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('timeline');
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    fetchDetails();
  }, [id]);

  const fetchDetails = async () => {
    try {
      setLoading(true);
      setError(null); 
      const res = await api.get(`/api/products/roasted-inventory/${id}/`, { timeout: 10000 });
      setData(res.data);
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          err.message || 
                          (lang === 'ar' ? 'فشل في تحميل التفاصيل' : 'Failed to load details');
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

  // Get roast level config
  const getRoastConfig = (level) => {
    const configs = {
      light: {
        gradient: 'from-orange-400 via-amber-500 to-yellow-500',
        bg: 'bg-gradient-to-br from-orange-50 via-amber-50 to-yellow-50',
        icon: 'fa-sun',
        textColor: 'text-orange-600',
        borderColor: 'border-orange-300',
        name: lang === 'ar' ? 'بن فاتح' : 'Light Roast'
      },
      medium: {
        gradient: 'from-amber-600 via-orange-700 to-red-600',
        bg: 'bg-gradient-to-br from-amber-50 via-orange-50 to-red-50',
        icon: 'fa-fire',
        textColor: 'text-amber-700',
        borderColor: 'border-amber-400',
        name: lang === 'ar' ? 'بن وسط' : 'Medium Roast'
      },
      dark: {
        gradient: 'from-stone-800 via-zinc-900 to-black',
        bg: 'bg-gradient-to-br from-stone-100 via-gray-100 to-zinc-100',
        icon: 'fa-fire-flame-curved',
        textColor: 'text-stone-900',
        borderColor: 'border-stone-500',
        name: lang === 'ar' ? 'بن غامق' : 'Dark Roast'
      },
      specialty: {
        gradient: 'from-purple-600 via-pink-600 to-rose-600',
        bg: 'bg-gradient-to-br from-purple-50 via-pink-50 to-rose-50',
        icon: 'fa-gem',
        textColor: 'text-purple-700',
        borderColor: 'border-purple-400',
        name: 'Specialty Coffee'
      }
    };
    return configs[level] || configs.medium;
  };

  // Calculate stats
  const getStats = () => {
    if (!data) return null;
    
    const totalRoasted = data.incoming.reduce((sum, run) => sum + parseFloat(run.output_weight || 0), 0);
    const totalSold = data.outgoing.reduce((sum, sale) => sum + parseFloat(sale.weight_kg || 0), 0);
    const avgLoss = data.incoming.length > 0 
      ? data.incoming.reduce((sum, run) => sum + parseFloat(run.loss_percentage || 0), 0) / data.incoming.length 
      : 0;
    const totalRevenue = data.outgoing.reduce((sum, sale) => sum + (parseFloat(sale.weight_kg || 0) * parseFloat(sale.price_per_kg || 0)), 0);
    
    return { totalRoasted, totalSold, avgLoss, totalRevenue };
  };

  const stats = getStats();
  const roastConfig = data ? getRoastConfig(data.roast_level_id) : null;

  // Loading State - Premium
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-[#3E2723] via-[#4E342E] to-black">
        <div className="text-center space-y-8">
          <div className="relative w-32 h-32 mx-auto">
            {/* Outer ring */}
            <div className="absolute inset-0 border-8 border-amber-500/20 rounded-full"></div>
            {/* Spinning ring */}
            <div className="absolute inset-0 border-8 border-transparent border-t-amber-500 border-r-orange-500 rounded-full animate-spin-slow"></div>
            {/* Inner glow ring */}
            <div className="absolute inset-4 border-4 border-transparent border-b-yellow-400 rounded-full animate-spin-reverse"></div>
            {/* Center icon */}
            <div className="absolute inset-0 flex items-center justify-center">
              <i className="fa-solid fa-mug-hot text-5xl text-amber-400 animate-pulse-slow"></i>
            </div>
          </div>
          
          <div className="space-y-3">
            <p className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-orange-400 to-yellow-400 animate-gradient-text">
              {lang === 'ar' ? 'جاري التحميل...' : 'Loading Journey...'}
            </p>
            <div className="flex items-center justify-center gap-2">
              <div className="w-2 h-2 bg-amber-400 rounded-full animate-bounce-delay-0"></div>
              <div className="w-2 h-2 bg-orange-400 rounded-full animate-bounce-delay-1"></div>
              <div className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce-delay-2"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Error State - Premium
  if (error || !data) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-red-900 via-rose-900 to-pink-900 p-6">
        <div className="bg-white/10 backdrop-blur-xl rounded-[3rem] border-2 border-white/20 p-12 max-w-lg w-full text-center space-y-8 shadow-2xl">
          <div className="relative w-32 h-32 mx-auto">
            <div className="absolute inset-0 bg-gradient-to-br from-red-500 to-rose-600 rounded-full animate-pulse-slow opacity-20"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-24 h-24 bg-gradient-to-br from-red-500 to-rose-600 rounded-full flex items-center justify-center">
                <i className="fa-solid fa-triangle-exclamation text-5xl text-white"></i>
              </div>
            </div>
          </div>
          
          <div className="space-y-4">
            <h3 className="text-3xl font-black text-white">
              {lang === 'ar' ? 'حدث خطأ' : 'Something Went Wrong'}
            </h3>
            <p className="text-white/80 font-semibold text-lg">
              {error?.message || (lang === 'ar' ? 'فشل في تحميل البيانات' : 'Failed to load data')}
            </p>
            {error?.isNetworkError && (
              <p className="text-white/60 text-sm font-medium">
                {lang === 'ar' ? 'تحقق من اتصال الإنترنت' : 'Check your internet connection'}
              </p>
            )}
          </div>
          
          <div className="flex gap-4">
            <button
              onClick={fetchDetails}
              className="flex-1 bg-gradient-to-r from-white to-gray-100 hover:from-gray-100 hover:to-white text-gray-900 font-black py-4 px-8 rounded-2xl shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 flex items-center justify-center gap-3"
            >
              <i className="fa-solid fa-rotate-right"></i>
              <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Try Again'}</span>
            </button>
            <button
              onClick={() => navigate('/roasted-inventory')}
              className="flex-1 bg-white/10 backdrop-blur-sm border-2 border-white/30 hover:bg-white/20 text-white font-black py-4 px-8 rounded-2xl shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 flex items-center justify-center gap-3"
            >
              <i className="fa-solid fa-arrow-left"></i>
              <span>{lang === 'ar' ? 'رجوع' : 'Back'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100 pb-20">
      {/* Notification Toast */}
      {notification && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className={`flex items-center gap-4 p-5 rounded-2xl shadow-2xl border-2 min-w-[300px] backdrop-blur-xl ${
            notification.type === 'success' 
              ? 'bg-gradient-to-r from-green-500/90 to-emerald-500/90 border-green-400' 
              : 'bg-gradient-to-r from-red-500/90 to-rose-500/90 border-red-400'
          }`}>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-white/20`}>
              <i className={`fa-solid ${
                notification.type === 'success' ? 'fa-check' : 'fa-xmark'
              } text-white text-2xl`}></i>
            </div>
            <p className="text-white font-bold flex-1">{notification.message}</p>
            <button
              onClick={() => setNotification(null)}
              className="w-8 h-8 rounded-lg flex items-center justify-center transition-all hover:bg-white/20 text-white"
            >
              <i className="fa-solid fa-times"></i>
            </button>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8 details-container">
        {/* Back Button - Floating Premium */}
        <button
          onClick={() => navigate('/roasted-inventory')}
          className="group bg-white hover:bg-gray-50 border-2 border-gray-200 text-gray-700 font-bold py-3 px-6 rounded-2xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 flex items-center gap-3"
        >
          <i className="fa-solid fa-arrow-left text-[#556B2F] group-hover:-translate-x-1 transition-transform"></i>
          <span>{lang === 'ar' ? 'العودة للمخزن' : 'Back to Inventory'}</span>
        </button>

        {/* Hero Header - Ultra Premium */}
        <div className={`relative overflow-hidden rounded-[3rem] shadow-2xl border-4 ${roastConfig.borderColor} premium-card`}>
          {/* Animated background gradient */}
          <div className={`absolute inset-0 bg-gradient-to-br ${roastConfig.gradient} opacity-10 animate-gradient-slow`}></div>
          
          {/* Content */}
          <div className={`relative ${roastConfig.bg} p-10`}>
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8">
              {/* Left: Product Identity */}
              <div className="flex items-start gap-6 flex-1">
                {/* Luxury Icon */}
                <div className="relative group">
                  <div className={`absolute inset-0 bg-gradient-to-br ${roastConfig.gradient} rounded-3xl blur-xl opacity-50 group-hover:opacity-75 transition-opacity`}></div>
                  <div className={`relative w-28 h-28 bg-gradient-to-br ${roastConfig.gradient} rounded-3xl flex items-center justify-center shadow-2xl transform group-hover:scale-110 transition-all duration-500`}>
                    <i className={`fa-solid ${roastConfig.icon} text-5xl text-white drop-shadow-lg`}></i>
                  </div>
                  {/* Floating particles */}
                  <div className="absolute -top-2 -right-2 w-4 h-4 bg-yellow-400 rounded-full animate-float-particle-1"></div>
                  <div className="absolute -bottom-2 -left-2 w-3 h-3 bg-orange-400 rounded-full animate-float-particle-2"></div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <h1 className="text-5xl font-black text-[#3E2723] tracking-tight">
                      {data.name}
                    </h1>
                    <div className={`px-4 py-2 rounded-full bg-gradient-to-r ${roastConfig.gradient} shadow-lg transform hover:scale-105 transition-all`}>
                      <p className="text-xs font-black text-white uppercase tracking-widest">
                        {roastConfig.name}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 bg-white/50 backdrop-blur-sm px-4 py-2 rounded-xl border border-white/60">
                      <i className="fa-solid fa-barcode text-gray-500"></i>
                      <span className="font-mono font-bold text-gray-700">ID: #{id}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-white/50 backdrop-blur-sm px-4 py-2 rounded-xl border border-white/60">
                      <i className="fa-solid fa-calendar text-gray-500"></i>
                      <span className="font-bold text-gray-700">
                        {data.incoming.length > 0 ? data.incoming[0].date : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Stats Grid */}
              <div className="grid grid-cols-2 gap-4 w-full lg:w-auto">
                {/* Current Stock */}
                <div className="bg-white/80 backdrop-blur-md rounded-2xl p-6 shadow-xl border-2 border-white/60 hover:shadow-2xl hover:scale-105 transition-all duration-300">
                  <div className="flex items-center justify-between mb-2">
                    <i className="fa-solid fa-weight-scale text-2xl text-green-600"></i>
                    <div className="w-8 h-8 bg-gradient-to-br from-green-400 to-emerald-500 rounded-lg opacity-20"></div>
                  </div>
                  <p className="text-xs font-black text-gray-500 uppercase tracking-wider mb-1">
                    {lang === 'ar' ? 'المخزون الحالي' : 'Current Stock'}
                  </p>
                  <p className="text-3xl font-black text-green-600">
                    {parseFloat(data.current_weight).toFixed(2)}
                  </p>
                  <p className="text-xs font-bold text-gray-400 mt-1">KG</p>
                </div>

                {/* Current Value */}
                <div className="bg-white/80 backdrop-blur-md rounded-2xl p-6 shadow-xl border-2 border-white/60 hover:shadow-2xl hover:scale-105 transition-all duration-300">
                  <div className="flex items-center justify-between mb-2">
                    <i className="fa-solid fa-coins text-2xl text-amber-600"></i>
                    <div className="w-8 h-8 bg-gradient-to-br from-amber-400 to-orange-500 rounded-lg opacity-20"></div>
                  </div>
                  <p className="text-xs font-black text-gray-500 uppercase tracking-wider mb-1">
                    {lang === 'ar' ? 'القيمة الحالية' : 'Current Value'}
                  </p>
                  <p className="text-3xl font-black text-amber-600">
                    {parseFloat(data.current_value).toLocaleString()}
                  </p>
                  <p className="text-xs font-bold text-gray-400 mt-1">EGP</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Performance Dashboard */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Total Roasted */}
          <div className="stat-card bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 text-white shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
            <div className="relative">
              <i className="fa-solid fa-fire-burner text-3xl mb-3 opacity-80"></i>
              <p className="text-xs font-black opacity-80 uppercase tracking-wider mb-2">
                {lang === 'ar' ? 'إجمالي المحمص' : 'Total Roasted'}
              </p>
              <p className="text-4xl font-black">{stats.totalRoasted.toFixed(2)}</p>
              <p className="text-xs font-bold opacity-70 mt-1">KG</p>
            </div>
          </div>

          {/* Total Sold */}
          <div className="stat-card bg-gradient-to-br from-red-500 to-rose-600 rounded-2xl p-6 text-white shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
            <div className="relative">
              <i className="fa-solid fa-cart-shopping text-3xl mb-3 opacity-80"></i>
              <p className="text-xs font-black opacity-80 uppercase tracking-wider mb-2">
                {lang === 'ar' ? 'إجمالي المبيعات' : 'Total Sold'}
              </p>
              <p className="text-4xl font-black">{stats.totalSold.toFixed(2)}</p>
              <p className="text-xs font-bold opacity-70 mt-1">KG</p>
            </div>
          </div>

          {/* Average Loss */}
          <div className="stat-card bg-gradient-to-br from-orange-500 to-amber-600 rounded-2xl p-6 text-white shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
            <div className="relative">
              <i className="fa-solid fa-chart-line text-3xl mb-3 opacity-80"></i>
              <p className="text-xs font-black opacity-80 uppercase tracking-wider mb-2">
                {lang === 'ar' ? 'متوسط الفاقد' : 'Avg Loss'}
              </p>
              <p className="text-4xl font-black">{stats.avgLoss.toFixed(1)}</p>
              <p className="text-xs font-bold opacity-70 mt-1">%</p>
            </div>
          </div>

          {/* Total Revenue */}
          <div className="stat-card bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl p-6 text-white shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
            <div className="relative">
              <i className="fa-solid fa-sack-dollar text-3xl mb-3 opacity-80"></i>
              <p className="text-xs font-black opacity-80 uppercase tracking-wider mb-2">
                {lang === 'ar' ? 'إجمالي الإيرادات' : 'Revenue'}
              </p>
              <p className="text-4xl font-black">{stats.totalRevenue.toLocaleString()}</p>
              <p className="text-xs font-bold opacity-70 mt-1">EGP</p>
            </div>
          </div>
        </div>

        {/* Tab Navigation - Premium */}
        <div className="flex bg-white p-2 rounded-3xl shadow-xl border-2 border-gray-100 gap-2">
          <button 
            onClick={() => setActiveTab('timeline')} 
            className={`flex-1 py-4 px-6 rounded-2xl font-black text-base transition-all duration-300 relative overflow-hidden ${
              activeTab === 'timeline' 
                ? 'bg-gradient-to-r from-[#3E2723] to-[#4E342E] text-white shadow-2xl scale-105' 
                : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
            }`}
          >
            <span className="relative z-10 flex items-center justify-center gap-3">
              <i className="fa-solid fa-timeline"></i>
              {lang === 'ar' ? 'الخط الزمني' : 'Timeline View'}
            </span>
            {activeTab === 'timeline' && (
              <div className="absolute inset-0 bg-white/10 animate-pulse-slow"></div>
            )}
          </button>
          
          <button 
            onClick={() => setActiveTab('split')} 
            className={`flex-1 py-4 px-6 rounded-2xl font-black text-base transition-all duration-300 relative overflow-hidden ${
              activeTab === 'split' 
                ? 'bg-gradient-to-r from-[#556B2F] to-[#6B8E23] text-white shadow-2xl scale-105' 
                : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
            }`}
          >
            <span className="relative z-10 flex items-center justify-center gap-3">
              <i className="fa-solid fa-table-columns"></i>
              {lang === 'ar' ? 'العرض المقسّم' : 'Split View'}
            </span>
            {activeTab === 'split' && (
              <div className="absolute inset-0 bg-white/10 animate-pulse-slow"></div>
            )}
          </button>
        </div>

        {/* Content Area */}
        {activeTab === 'timeline' ? (
          /* TIMELINE VIEW - Unified Journey */
          <div className="space-y-4">
            <h2 className="text-2xl font-black text-[#3E2723] flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-gradient-to-br from-[#3E2723] to-[#4E342E] rounded-2xl flex items-center justify-center">
                <i className="fa-solid fa-route text-white"></i>
              </div>
              {lang === 'ar' ? 'رحلة المنتج الكاملة' : 'Complete Product Journey'}
            </h2>

            {/* Combined Timeline */}
            <div className="relative">
              {/* Timeline Line */}
              <div className="absolute left-8 top-0 bottom-0 w-1 bg-gradient-to-b from-green-500 via-yellow-500 to-red-500 rounded-full timeline-line"></div>

              <div className="space-y-6">
                {/* Roasting Runs */}
                {data.incoming.map((run, i) => {
                  const isOpening =
                    parseFloat(run.loss_percentage) === 0 &&
                    parseFloat(run.input_weight) === 0;

                  return (
                    <div
                      key={`roast-${i}`}
                      className="relative pl-20 timeline-item"
                      style={{ animationDelay: `${i * 0.1}s` }}
                    >
                      {/* Timeline Dot */}
                      <div
                        className={`absolute left-4 top-6 w-9 h-9 rounded-full border-4 border-white shadow-xl flex items-center justify-center timeline-dot ${
                          isOpening
                            ? 'bg-purple-600'
                            : 'bg-gradient-to-br from-green-400 to-emerald-500'
                        }`}
                      >
                        <i
                          className={`fa-solid ${
                            isOpening ? 'fa-box-archive' : 'fa-fire'
                          } text-white text-sm`}
                        ></i>
                      </div>

                      {/* Card */}
                      <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-green-100 hover:shadow-2xl hover:border-green-300 transition-all duration-300 transform hover:-translate-y-1">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                          <div className="flex items-start gap-4">
                            <div className="w-14 h-14 bg-gradient-to-br from-green-400 to-emerald-500 rounded-2xl flex items-center justify-center shadow-lg">
                              <i className="fa-solid fa-fire-burner text-2xl text-white"></i>
                            </div>

                            <div>
                              <div className="flex items-center gap-3 mb-2">
                                <h3
                                  className={`text-xl font-black ${
                                    isOpening
                                      ? 'text-purple-800'
                                      : 'text-[#3E2723]'
                                  }`}
                                >
                                  {isOpening
                                    ? lang === 'ar'
                                      ? 'رصيد اولي'
                                      : 'Opening Balance'
                                    : lang === 'ar'
                                    ? 'عملية تحميص'
                                    : 'Roasting Run'}
                                </h3>

                                {!isOpening && (
                                  <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-black">
                                    #{i + 1}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-4 text-sm font-semibold text-gray-600">
                                <span className="flex items-center gap-2">
                                  <i className="fa-solid fa-calendar text-gray-400"></i>
                                  {run.date}
                                </span>

                                {!isOpening && (
                                  <span className="flex items-center gap-2">
                                    <i className="fa-solid fa-chart-line text-orange-500"></i>
                                    <span className="text-orange-600 font-black">
                                      {lang === 'ar' ? 'فاقد:' : 'Loss:'}{' '}
                                      {parseFloat(
                                        run.loss_percentage
                                      ).toFixed(1)}
                                      %
                                    </span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-6">
                            <div className="text-right">
                              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                                {lang === 'ar' ? 'الإنتاج' : 'Output'}
                              </p>
                              <p className="text-3xl font-black text-green-600">
                                +{run.output_weight}
                              </p>
                              <p className="text-xs font-bold text-gray-400">
                                KG
                              </p>
                            </div>
                            <div className="w-12 h-12 bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl flex items-center justify-center">
                              <i className="fa-solid fa-arrow-trend-up text-2xl text-green-600"></i>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Sales */}
                {data.outgoing.map((sale, i) => (
                  <div
                    key={`sale-${sale.id}`}
                    className="relative pl-20 timeline-item"
                    style={{
                      animationDelay: `${
                        (data.incoming.length + i) * 0.1
                      }s`,
                    }}
                  >
                    <div className="absolute left-4 top-6 w-9 h-9 bg-gradient-to-br from-red-400 to-rose-500 rounded-full border-4 border-white shadow-xl flex items-center justify-center timeline-dot">
                      <i className="fa-solid fa-cart-shopping text-white text-sm"></i>
                    </div>

                    <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-red-100 hover:shadow-2xl hover:border-red-300 transition-all duration-300 transform hover:-translate-y-1">
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div className="flex items-start gap-4">
                          <div className="w-14 h-14 bg-gradient-to-br from-red-400 to-rose-500 rounded-2xl flex items-center justify-center shadow-lg">
                            <i className="fa-solid fa-handshake text-2xl text-white"></i>
                          </div>
                          <div>
                            <h3 className="text-xl font-black text-[#3E2723] mb-2">
                              {sale.customer_name}
                            </h3>
                            <div className="flex items-center gap-4 text-sm font-semibold text-gray-600">
                              <span className="flex items-center gap-2">
                                <i className="fa-solid fa-calendar text-gray-400"></i>
                                {sale.date}
                              </span>
                              <span className="flex items-center gap-2">
                                <i className="fa-solid fa-receipt text-gray-400"></i>
                                <span className="font-mono">
                                  INV-{sale.id}
                                </span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-6">
                          <div className="text-right">
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                              {lang === 'ar' ? 'المبيع' : 'Sold'}
                            </p>
                            <p className="text-3xl font-black text-red-600">
                              -{sale.weight_kg}
                            </p>
                            <p className="text-xs font-bold text-gray-400">
                              KG
                            </p>
                          </div>
                          <div className="w-12 h-12 bg-gradient-to-br from-red-50 to-rose-50 rounded-xl flex items-center justify-center">
                            <i className="fa-solid fa-arrow-trend-down text-2xl text-red-600"></i>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}

                {data.incoming.length === 0 &&
                  data.outgoing.length === 0 && (
                    <div className="text-center py-20">
                      <div className="w-32 h-32 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <i className="fa-solid fa-clock-rotate-left text-6xl text-gray-300"></i>
                      </div>
                      <h3 className="text-2xl font-black text-gray-400 mb-2">
                        {lang === 'ar'
                          ? 'لا توجد سجلات'
                          : 'No History Yet'}
                      </h3>
                      <p className="text-gray-500 font-semibold">
                        {lang === 'ar'
                          ? 'لم يتم تسجيل أي عمليات'
                          : 'No transactions recorded'}
                      </p>
                    </div>
                  )}
              </div>
            </div>
          </div>
        ) : (
          /* SPLIT VIEW - Incoming vs Outgoing */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Incoming */}
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-black text-[#556B2F] flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center shadow-lg">
                    <i className="fa-solid fa-fire-burner text-white"></i>
                  </div>
                  {lang === 'ar'
                    ? 'الوارد (التحميص)'
                    : 'Incoming (Roasting)'}
                </h2>
                <span className="bg-green-100 text-green-700 px-4 py-2 rounded-full text-sm font-black">
                  {data.incoming.length}{' '}
                  {lang === 'ar' ? 'عمليات' : 'runs'}
                </span>
              </div>

              <div className="space-y-4">
                {data.incoming.map((run, i) => {
                  const isOpening =
                    parseFloat(run.loss_percentage) === 0 &&
                    parseFloat(run.input_weight) === 0;

                  return (
                    <div
                      key={i}
                      className={`bg-white rounded-2xl p-6 shadow-lg border-2 hover:shadow-2xl transition-all duration-300 split-item ${
                        isOpening
                          ? 'border-purple-100 hover:border-purple-300'
                          : 'border-green-100 hover:border-green-300'
                      }`}
                      style={{ animationDelay: `${i * 0.1}s` }}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center font-black ${
                              isOpening
                                ? 'bg-purple-100 text-purple-700'
                                : 'bg-gradient-to-br from-green-100 to-emerald-100 text-green-700'
                            }`}
                          >
                            {isOpening ? (
                              <i className="fa-solid fa-box-archive"></i>
                            ) : (
                              `#${i + 1}`
                            )}
                          </div>
                          <div>
                            <p className="font-black text-[#3E2723] text-lg">
                              {isOpening
                                ? lang === 'ar'
                                  ? 'رصيد افتتاحي'
                                  : 'Opening Stock'
                                : run.date}
                            </p>
                            {!isOpening ? (
                              <p className="text-xs font-bold text-orange-600 uppercase">
                                {lang === 'ar' ? 'فاقد:' : 'Loss:'}{' '}
                                {parseFloat(
                                  run.loss_percentage
                                ).toFixed(1)}
                                %
                              </p>
                            ) : (
                              <p className="text-xs font-bold text-purple-600 uppercase">
                                {run.date}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-3xl font-black text-green-600">
                            +{run.output_weight}
                          </p>
                          <p className="text-xs font-bold text-gray-400">
                            KG
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {data.incoming.length === 0 && (
                  <div className="text-center py-16 bg-white rounded-2xl border-2 border-gray-100">
                    <i className="fa-solid fa-fire text-5xl text-gray-300 mb-4"></i>
                    <p className="text-gray-400 font-bold">
                      {lang === 'ar'
                        ? 'لا توجد عمليات تحميص'
                        : 'No roasting runs yet'}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Outgoing */}
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-black text-red-700 flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-rose-600 rounded-2xl flex items-center justify-center shadow-lg">
                    <i className="fa-solid fa-cart-shopping text-white"></i>
                  </div>
                  {lang === 'ar'
                    ? 'الصادر (المبيعات)'
                    : 'Outgoing (Sales)'}
                </h2>
                <span className="bg-red-100 text-red-700 px-4 py-2 rounded-full text-sm font-black">
                  {data.outgoing.length}{' '}
                  {lang === 'ar' ? 'عمليات' : 'sales'}
                </span>
              </div>

              <div className="space-y-4">
                {data.outgoing.map((sale, i) => (
                  <div
                    key={sale.id}
                    className="bg-white rounded-2xl p-6 shadow-lg border-2 border-red-100 hover:shadow-2xl hover:border-red-300 transition-all duration-300 split-item"
                    style={{ animationDelay: `${i * 0.1}s` }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <p className="font-black text-[#3E2723] text-lg mb-1">
                          {sale.customer_name}
                        </p>
                        <div className="flex items-center gap-3 text-xs font-semibold text-gray-500">
                          <span className="flex items-center gap-1">
                            <i className="fa-solid fa-calendar"></i>
                            {sale.date}
                          </span>
                          <span className="flex items-center gap-1 font-mono">
                            <i className="fa-solid fa-receipt"></i>
                            INV-{sale.id}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-3xl font-black text-red-600">
                          -{sale.weight_kg}
                        </p>
                        <p className="text-xs font-bold text-gray-400">
                          KG
                        </p>
                      </div>
                    </div>
                  </div>
                ))}

                {data.outgoing.length === 0 && (
                  <div className="text-center py-16 bg-white rounded-2xl border-2 border-gray-100">
                    <i className="fa-solid fa-cart-shopping text-5xl text-gray-300 mb-4"></i>
                    <p className="text-gray-400 font-bold">
                      {lang === 'ar'
                        ? 'لا توجد مبيعات'
                        : 'No sales yet'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RoastedDetails;
