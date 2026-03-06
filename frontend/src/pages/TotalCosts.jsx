import React, { useState, useEffect } from 'react';
import api from '../api';
import './TotalCosts.css'; 


const TotalCosts = ({ lang }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retrying, setRetrying] = useState(false);

  const fetchData = async () => {
    try {
      setError(null);
      setLoading(true);
      const response = await api.get('/api/products/reports/financial-dashboard/', {
        timeout: 10000,
      });
      setData(response.data);
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          err.message || 
                          (lang === 'ar' ? 'فشل في تحميل البيانات المالية' : 'Failed to load financial data');
      setError({
        message: errorMessage,
        status: err.response?.status,
        isNetworkError: !err.response,
      });
    } finally {
      setLoading(false);
      setRetrying(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [lang]);

  const handleRetry = () => {
    setRetrying(true);
    fetchData();
  };

  // Loading State with Skeleton
  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 pb-24 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-black/5 dark:bg-white/10 h-32 rounded-3xl animate-pulse shadow-lg border border-black/10 dark:border-white/10" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="bg-white dark:bg-[#0A0B0D] h-96 rounded-3xl animate-pulse shadow-lg border border-black/10 dark:border-white/10" />
          ))}
        </div>
        <div className="text-center mt-8">
          <div className="inline-flex items-center gap-3 px-6 py-3 bg-[#556B2F] dark:bg-red-600 rounded-full shadow-xl border border-black/10 dark:border-white/10">
            <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin" />
            <p className="text-white font-bold">
              {lang === 'ar' ? 'جاري تحميل البيانات المالية...' : 'Loading Financial Data...'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Error State with Retry
  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 pb-24">
        <div className="flex items-center justify-center min-h-[600px]">
          <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-2xl border border-black/10 dark:border-white/10 p-10 max-w-md w-full text-center space-y-6">
            <div className="w-20 h-20 bg-red-500/15 rounded-full flex items-center justify-center mx-auto border border-red-500/20">
              <i className="fa-solid fa-triangle-exclamation text-4xl text-red-600 dark:text-red-400"></i>
            </div>
            
            <div>
              <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-2">
                {lang === 'ar' ? 'عذراً، حدث خطأ' : 'Oops! Something went wrong'}
              </h3>
              <p className="text-gray-600 dark:text-white/70 font-medium">
                {error.message}
              </p>
              {error.status && (
                <p className="text-sm text-gray-400 dark:text-white/50 mt-2">
                  {lang === 'ar' ? 'رمز الخطأ:' : 'Error Code:'} {error.status}
                </p>
              )}
            </div>

            <button
              onClick={handleRetry}
              disabled={retrying}
              className="w-full bg-[#556B2F] dark:bg-red-600 hover:bg-[#4A5F29] dark:hover:bg-red-700 text-white font-bold py-4 px-6 rounded-2xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-3 border border-black/10 dark:border-white/10"
            >
              {retrying ? (
                <>
                  <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{lang === 'ar' ? 'جاري إعادة المحاولة...' : 'Retrying...'}</span>
                </>
              ) : (
                <>
                  <i className="fa-solid fa-rotate-right"></i>
                  <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Try Again'}</span>
                </>
              )}
            </button>

            {error.isNetworkError && (
              <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-xl p-4">
                <p className="text-sm text-amber-800 dark:text-amber-200 flex items-center gap-2">
                  <i className="fa-solid fa-wifi text-amber-600 dark:text-amber-300"></i>
                  <span>
                    {lang === 'ar' 
                      ? 'تحقق من اتصالك بالإنترنت' 
                      : 'Please check your internet connection'}
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Data validation
  if (!data?.summary || !data?.monthly_stats || !data?.transactions) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 pb-24">
        <div className="flex items-center justify-center min-h-[600px]">
          <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-2xl border border-black/10 dark:border-white/10 p-10 max-w-md w-full text-center space-y-6">
            <div className="w-20 h-20 bg-black/5 dark:bg-white/10 rounded-full flex items-center justify-center mx-auto border border-black/10 dark:border-white/10">
              <i className="fa-solid fa-database text-4xl text-gray-400 dark:text-white/40"></i>
            </div>
            <div>
              <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-2">
                {lang === 'ar' ? 'لا توجد بيانات' : 'No Data Available'}
              </h3>
              <p className="text-gray-600 dark:text-white/70">
                {lang === 'ar' 
                  ? 'لم يتم العثور على بيانات مالية لعرضها' 
                  : 'No financial data found to display'}
              </p>
            </div>
            <button
              onClick={handleRetry}
              className="w-full bg-[#556B2F] dark:bg-red-600 hover:bg-[#4A5F29] dark:hover:bg-red-700 text-white font-bold py-4 px-6 rounded-2xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 flex items-center justify-center gap-3 border border-black/10 dark:border-white/10"
            >
              <i className="fa-solid fa-rotate-right"></i>
              <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { summary, monthly_stats, transactions } = data;

  // Combine and sort transactions
  const allTransactions = [
    ...(transactions.in?.map(t => ({ ...t, type: 'in' })) || []),
    ...(transactions.out?.map(t => ({ ...t, type: 'out' })) || [])
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 pb-24 space-y-8 total-costs-container">
      {/* Header with Refresh Button */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-4">
            <h2 className="text-4xl sm:text-5xl font-black text-[#1D1510] dark:text-white tracking-tight flex items-center gap-3">
              <span className="bg-[#556B2F] dark:bg-red-600 text-white p-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10">
                <i className="fa-solid fa-chart-line text-xl"></i>
              </span>
              {lang === 'ar' ? 'لوحة التحكم المالية' : 'Financial Dashboard'}
            </h2>
          </div>
          <p className="text-[#5A4B41] dark:text-white/60 font-bold">
            {lang === 'ar' ? 'ملخص سريع للمبيعات والأرباح وحركة السيولة' : 'Quick overview of sales, profit, and cashflow'}
          </p>
        </div>
        <button
          onClick={handleRetry}
          className="bg-[#FBF8F1] dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 border border-black/10 dark:border-white/10 text-[#1D1510] dark:text-white font-bold py-3 px-6 rounded-2xl shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-300 flex items-center gap-2"
        >
          <i className="fa-solid fa-rotate-right text-[#556B2F] dark:text-red-400"></i>
          <span className="hidden sm:inline">{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
        </button>
      </div>

      {/* 1. TOP LEVEL STATS */}
      {/* Using grid-cols-3 to fit 5 cards nicely (3 top, 2 bottom) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        
        {/* 1. Total Sales */}
        <StatCard 
          title={lang === 'ar' ? 'إجمالي المبيعات' : 'Total Sales'} 
          value={summary.total_revenue} 
          gradient="from-blue-600 to-blue-700" 
          icon="fa-cash-register"
        />

        {/* 2. Net Profit */}
        <StatCard 
          title={lang === 'ar' ? 'صافي الربح' : 'Net Profit'} 
          value={summary.total_net_profit} 
          gradient="from-[#556B2F] to-[#6B8E23]" 
          icon="fa-sack-dollar"
        />

        {/* 3. Customer Debts (RESTORED) */}
        <StatCard 
          title={lang === 'ar' ? 'مديونية العملاء' : 'Customer Debts'} 
          value={summary.total_customer_debt} 
          gradient="from-indigo-600 to-indigo-700" 
          icon="fa-hand-holding-dollar"
        />

        {/* 4. Supplier Debts */}
        <StatCard 
          title={lang === 'ar' ? 'ديون الموردين' : 'Supplier Debts'} 
          value={summary.total_supplier_debt} 
          gradient="from-red-600 to-red-700" 
          icon="fa-file-invoice-dollar"
        />

        {/* 5. Stock Value */}
        <StatCard 
          title={lang === 'ar' ? 'قيمة المخزون الحالي' : 'Stock Asset Value'} 
          value={summary.inventory_asset_value} 
          gradient="from-[#3E2723] to-[#4E342E]" 
          icon="fa-warehouse"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* 2. MONTHLY PERFORMANCE */}
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-8 rounded-3xl shadow-xl border border-black/10 dark:border-white/10 hover:shadow-2xl transition-shadow duration-300">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-black text-2xl flex items-center gap-3">
              <div className="w-10 h-10 bg-[#556B2F] dark:bg-red-600 rounded-xl flex items-center justify-center shadow-md border border-black/10 dark:border-white/10">
                <i className="fa-solid fa-calendar-check text-white"></i>
              </div>
              <span className="text-[#1D1510] dark:text-white">{lang === 'ar' ? 'الأداء الشهري' : 'Monthly Performance'}</span>
            </h3>
            <span className="text-xs font-bold text-gray-500 dark:text-white/60 bg-black/5 dark:bg-white/10 px-3 py-1 rounded-full border border-black/10 dark:border-white/10">
              {monthly_stats?.length || 0} {lang === 'ar' ? 'أشهر' : 'months'}
            </span>
          </div>

          <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
            {monthly_stats && monthly_stats.length > 0 ? (
              monthly_stats.map((m, i) => (
                <div 
                  key={i} 
                  className="group flex justify-between items-center p-5 bg-white/70 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 rounded-2xl border border-black/10 dark:border-white/10 transition-all duration-300 shadow-sm hover:shadow-md"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-black/5 dark:bg-white/10 rounded-xl flex items-center justify-center transition-all duration-300 border border-black/10 dark:border-white/10">
                      <i className="fa-solid fa-calendar text-[#556B2F] dark:text-red-400"></i>
                    </div>
                    <div>
                      <p className="font-black text-[#1D1510] dark:text-white text-lg">
                        {new Date(m.month).toLocaleDateString(
                          lang === 'ar' ? 'ar-EG' : 'en-US', 
                          { month: 'long', year: 'numeric' }
                        )}
                      </p>
                      <p className="text-xs text-[#5A4B41] dark:text-white/60 font-semibold mt-1">
                        {lang === 'ar' ? 'المبيعات:' : 'Revenue:'} 
                        <span className="text-blue-600 dark:text-blue-300 ml-1">{(m.revenue || 0).toFixed(2)} EGP</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-black text-[#556B2F] dark:text-green-300">
                      +{(m.profit || 0).toFixed(2)}
                    </p>
                    <p className="text-[10px] font-bold text-gray-400 dark:text-white/40 uppercase tracking-widest mt-1">
                      {lang === 'ar' ? 'صافي الربح' : 'Net Profit'}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-12 text-gray-400">
                <i className="fa-solid fa-chart-line text-4xl mb-3 opacity-30"></i>
                <p className="font-semibold">
                  {lang === 'ar' ? 'لا توجد بيانات شهرية' : 'No monthly data available'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 3. CASH FLOW LOG */}
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-8 rounded-3xl shadow-xl border border-black/10 dark:border-white/10 hover:shadow-2xl transition-shadow duration-300 overflow-hidden">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-black text-2xl flex items-center gap-3">
              <div className="w-10 h-10 bg-[#3E2723] dark:bg-white/10 rounded-xl flex items-center justify-center shadow-md border border-black/10 dark:border-white/10">
                <i className="fa-solid fa-money-bill-transfer text-white"></i>
              </div>
              <span className="text-[#1D1510] dark:text-white">{lang === 'ar' ? 'حركة السيولة النقدية' : 'Cash Flow Log'}</span>
            </h3>
            <span className="text-xs font-bold text-gray-500 dark:text-white/60 bg-black/5 dark:bg-white/10 px-3 py-1 rounded-full border border-black/10 dark:border-white/10">
              {allTransactions.length} {lang === 'ar' ? 'معاملات' : 'transactions'}
            </span>
          </div>

          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
            {allTransactions.length > 0 ? (
              allTransactions.map((t, i) => (
                <div 
                  key={i} 
                  className={`group flex justify-between items-center p-4 rounded-2xl border-l-4 shadow-sm hover:shadow-md transition-all duration-300 bg-white/70 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 border border-black/10 dark:border-white/10 ${
                    t.type === 'in' ? 'border-l-green-500' : 'border-l-red-500'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 ${
                      t.type === 'in' 
                        ? 'bg-green-500/15 border border-green-500/20' 
                        : 'bg-red-500/15 border border-red-500/20'
                    }`}>
                      <i className={`fa-solid ${t.type === 'in' ? 'fa-arrow-down' : 'fa-arrow-up'} ${
                        t.type === 'in' ? 'text-green-600 dark:text-green-300' : 'text-red-600 dark:text-red-300'
                      }`}></i>
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-500 dark:text-white/50 font-semibold">{t.date}</p>
                      <p className="font-bold text-sm text-gray-900 dark:text-white mt-0.5">
                        {t.sales_order__customer__name || 
                         t.batch__coffee_type__name || 
                         t.batch__flavor_type__name || 
                         (lang === 'ar' ? 'غير محدد' : 'Unspecified')}
                      </p>
                    </div>
                  </div>
                  <p className={`font-black text-lg ${t.type === 'in' ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}`}>
                    {t.type === 'in' ? '+' : '-'}{parseFloat(t.amount || 0).toFixed(2)}
                    <span className="text-xs ml-1 font-semibold opacity-70">EGP</span>
                  </p>
                </div>
              ))
            ) : (
              <div className="text-center py-12 text-gray-400">
                <i className="fa-solid fa-money-bill-transfer text-4xl mb-3 opacity-30"></i>
                <p className="font-semibold">
                  {lang === 'ar' ? 'لا توجد معاملات' : 'No transactions available'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Enhanced StatCard with gradient
const StatCard = ({ title, value, gradient, icon }) => {
  const [isHovered, setIsHovered] = useState(false);
  
  return (
    <div 
      className={`bg-gradient-to-br ${gradient} p-6 rounded-3xl shadow-xl text-white relative overflow-hidden transform hover:scale-105 transition-all duration-300 group`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Animated background pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className={`absolute -right-8 -bottom-8 w-32 h-32 bg-white rounded-full transition-transform duration-500 ${
          isHovered ? 'scale-150' : 'scale-100'
        }`}></div>
      </div>
      
      {/* Icon */}
      <i className={`fa-solid ${icon} text-7xl absolute -bottom-2 -right-2 opacity-10 transition-all duration-500 ${
        isHovered ? 'scale-110 rotate-12' : ''
      }`}></i>
      
      {/* Content */}
      <div className="relative z-10">
        <p className="text-[11px] font-black uppercase opacity-90 tracking-wider mb-3">{title}</p>
        <p className="text-4xl font-black mb-1">
          {parseFloat(value || 0).toFixed(2)}
        </p>
        <p className="text-sm font-bold opacity-90">EGP</p>
      </div>
    </div>
  );
};

export default TotalCosts;