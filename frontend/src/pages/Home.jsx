import React, { useState, useEffect } from 'react';
import api from '../api'; 
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx'; // Import XLSX

const Home = ({ lang }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [backingUp, setBackingUp] = useState(false); // State for backup loading

  const fetchDashboardData = async () => {
    try {
      setRefreshing(true);
      const res = await api.get('/api/products/dashboard-summary/');
      setStats(res.data);
      setError(null);
    } catch (err) {
      console.error("Dashboard failed to load", err);
      const errorMsg = err.response?.status === 403 
        ? (lang === 'ar' ? 'تم رفض الوصول. يرجى تسجيل الدخول مرة أخرى' : 'Access Denied. Please log in again')
        : err.response?.status === 404
        ? (lang === 'ar' ? 'لم يتم العثور على البيانات' : 'Data not found')
        : err.response?.status >= 500
        ? (lang === 'ar' ? 'خطأ في الخادم. يرجى المحاولة لاحقاً' : 'Server error. Please try again later')
        : (lang === 'ar' ? 'فشل الاتصال بالخادم' : 'Could not connect to server');
      
      setError(errorMsg);
      showToast(errorMsg, 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const handleRefresh = () => {
    fetchDashboardData();
    showToast(lang === 'ar' ? 'جاري تحديث البيانات...' : 'Refreshing data...', 'info');
  };

  // --- BACKUP FUNCTION ---
  const handleBackup = async () => {
    try {
      setBackingUp(true);
      showToast(lang === 'ar' ? 'جاري تحضير النسخة الاحتياطية...' : 'Preparing backup...', 'info');
      
      const res = await api.get('/api/products/system-backup/');
      const data = res.data;
      
      const wb = XLSX.utils.book_new();

      // Helper to add sheet
      const addSheet = (name, jsonData) => {
        if (!jsonData || jsonData.length === 0) return;
        // Flatten data if needed or just dump generic JSON
        const ws = XLSX.utils.json_to_sheet(jsonData);
        XLSX.utils.book_append_sheet(wb, ws, name);
      };

      // 1. Green Coffee
      const greenData = data.green_coffee.map(i => ({
        ID: i.id,
        Name: i.name,
        Total_Weight: i.total_weight,
        Total_Value: i.total_value
      }));
      addSheet("Green Coffee", greenData);

      // 2. Roasted Inventory
      const roastedData = data.roasted_inventory.map(i => ({
        ID: i.id,
        Name: i.coffee_name,
        Roast_Level: i.roast_level,
        Weight: i.total_weight,
        Value: i.total_value
      }));
      addSheet("Roasted Inventory", roastedData);

      // 3. Blended Inventory
      const blendedData = data.blended_inventory.map(i => ({
        ID: i.id,
        Blend_Name: i.blend_name,
        Weight: i.total_weight,
        Value: i.total_value
      }));
      addSheet("Blended Inventory", blendedData);

      // 4. Flavors
      const flavorData = data.flavors.map(i => ({
        ID: i.id,
        Name: i.name,
        Weight: i.total_weight,
        Value: i.total_value
      }));
      addSheet("Flavors", flavorData);

      // 5. Customers
      const custData = data.customers.map(c => ({
        ID: c.id,
        Name: c.name,
        Phone: c.phone,
        Balance: c.balance,
        Opening_Balance: c.opening_balance
      }));
      addSheet("Customers", custData);

      // 6. Sales Orders (Simplified)
      const salesData = data.sales_orders.map(s => ({
        ID: s.id,
        Date: s.date,
        Customer: s.customer_name,
        Total: s.total_amount,
        Paid: s.paid_amount,
        Debt: s.remaining_debt,
        Status: s.status
      }));
      addSheet("Sales Orders", salesData);

      // Generate File
      const dateStr = new Date().toISOString().split('T')[0];
      XLSX.writeFile(wb, `Patria_Full_Backup_${dateStr}.xlsx`);
      
      showToast(lang === 'ar' ? 'تم تحميل النسخة الاحتياطية' : 'Backup downloaded successfully', 'success');

    } catch (err) {
      console.error(err);
      showToast(lang === 'ar' ? 'فشل النسخ الاحتياطي' : 'Backup failed', 'error');
    } finally {
      setBackingUp(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F7F3EA] dark:bg-[#07080A]">
        <div className="text-center space-y-6">
          <div className="relative">
            <div className="w-24 h-24 border-8 border-black/10 dark:border-white/10 border-t-[#556B2F] dark:border-t-red-500 rounded-full animate-spin mx-auto"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <i className="fas fa-coffee text-3xl text-[#1D1510] dark:text-white animate-pulse"></i>
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-2xl font-black text-[#1D1510] dark:text-white tracking-wider">PATRIA COFFEE</p>
            <p className="text-sm text-[#5A4B41] dark:text-white/60 uppercase tracking-widest">Loading Dashboard...</p>
          </div>
        </div>
      </div>
    );
  }
  
  if (error || !stats) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F7F3EA] dark:bg-[#07080A] p-4">
        <div className="max-w-md w-full bg-[#FBF8F1] dark:bg-[#0A0B0D] rounded-3xl shadow-2xl p-8 border border-black/10 dark:border-white/10">
          <div className="text-center space-y-6">
            <div className="bg-red-500/15 w-20 h-20 rounded-full flex items-center justify-center mx-auto border border-red-500/20">
              <i className="fas fa-exclamation-triangle text-4xl text-red-500"></i>
            </div>
            <div>
              <h2 className="text-2xl font-black text-[#1D1510] dark:text-white mb-2">
                {lang === 'ar' ? 'خطأ في التحميل' : 'Loading Error'}
              </h2>
              <p className="text-[#5A4B41] dark:text-white/70">{error || (lang === 'ar' ? 'خطأ غير معروف' : 'Unknown error')}</p>
            </div>
            <button
              onClick={handleRefresh}
              className="w-full bg-[#556B2F] dark:bg-red-600 text-white py-3 px-6 rounded-xl font-bold hover:bg-[#4A5F29] dark:hover:bg-red-700 transition-all shadow-lg"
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
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-4">
              <h1 className="text-5xl font-black text-[#1D1510] dark:text-white tracking-tight">
                {lang === 'ar' ? 'أهلاً بك' : 'Welcome Back'}
              </h1>
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="group bg-[#FBF8F1] dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 p-3 rounded-full shadow-md border border-black/10 dark:border-white/10 transition-all"
                title={lang === 'ar' ? 'تحديث' : 'Refresh'}
              >
                <i className={`fas fa-sync-alt text-[#1D1510]/70 dark:text-white/80 group-hover:text-[#556B2F] dark:group-hover:text-red-500 transition-colors ${refreshing ? 'animate-spin' : ''}`}></i>
              </button>
            </div>
            <p className="text-[#5A4B41] dark:text-white/70 font-medium flex items-center gap-2">
              <i className="fas fa-chart-line text-[#556B2F] dark:text-red-500"></i>
              {lang === 'ar' ? 'ملخص اليوم' : "Today's Summary"}
            </p>
            <p className="text-sm text-[#6B5B51] dark:text-white/50">
              <i className="far fa-clock mr-2"></i>
              {new Date().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })}
            </p>
          </div>

          {/* Quick Actions & Backup */}
          <div className="flex gap-3">
             {/* BACKUP BUTTON */}
            <button 
              onClick={handleBackup} 
              disabled={backingUp}
              className="group bg-[#FBF8F1] dark:bg-white/5 text-[#1D1510] dark:text-white px-6 py-4 rounded-2xl font-black hover:bg-white dark:hover:bg-white/10 shadow-xl hover:shadow-2xl transition-all border border-black/10 dark:border-white/10 flex items-center gap-3"
            >
              {backingUp ? <i className="fas fa-spinner fa-spin text-xl text-[#556B2F] dark:text-red-500"></i> : <i className="fas fa-cloud-download-alt text-xl text-[#556B2F] dark:text-red-500"></i>}
              <span>{lang === 'ar' ? 'نسخ احتياطي' : 'Backup'}</span>
            </button>

            <Link 
              to="/new-sale" 
              className="group bg-[#556B2F] dark:bg-red-600 text-white px-8 py-4 rounded-2xl font-black hover:bg-[#4A5F29] dark:hover:bg-red-700 shadow-xl hover:shadow-2xl transition-all transform hover:scale-[1.02] flex items-center gap-3"
            >
              <i className="fas fa-plus-circle text-xl"></i>
              <span>{lang === 'ar' ? 'بيع جديد' : 'New Sale'}</span>
            </Link>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Net Profit Card */}
          <div className="group relative bg-white dark:bg-[#0A0B0D] p-8 rounded-3xl shadow-xl hover:shadow-2xl transition-all border border-black/10 dark:border-white/10 overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-[#556B2F]/10 dark:from-red-500/10 via-transparent to-transparent"></div>
            <div className="relative">
              <div className="flex items-center justify-between mb-4">
                <div className="bg-[#556B2F]/15 dark:bg-red-500/15 p-3 rounded-xl backdrop-blur-sm border border-[#556B2F]/20 dark:border-red-500/20">
                  <i className="fas fa-chart-line text-[#556B2F] dark:text-red-500 text-2xl"></i>
                </div>
                <i className="fas fa-arrow-up text-neutral-400 dark:text-white/30 text-sm"></i>
              </div>
              <p className="text-xs font-bold text-neutral-500 dark:text-white/60 uppercase tracking-wider mb-2">
                {lang === 'ar' ? 'صافي الأرباح' : 'Net Profit'}
              </p>
              <p className="text-4xl font-black text-[#1D1510] dark:text-white">
                {stats.profit.toFixed(2)}
                <span className="text-lg ml-2 font-medium text-neutral-500 dark:text-white/60">EGP</span>
              </p>
            </div>
          </div>

          {/* Customer Debt Card */}
          <div className="group relative bg-white dark:bg-[#0A0B0D] p-8 rounded-3xl shadow-xl hover:shadow-2xl transition-all border border-black/10 dark:border-white/10 overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent dark:from-white/5"></div>
            <div className="relative">
              <div className="flex items-center justify-between mb-4">
                <div className="bg-white/10 p-3 rounded-xl backdrop-blur-sm border border-black/10 dark:border-white/10">
                  <i className="fas fa-users text-[#1D1510] dark:text-white text-2xl"></i>
                </div>
                <i className="fas fa-exclamation-circle text-neutral-400 dark:text-white/30 text-sm"></i>
              </div>
              <p className="text-xs font-bold text-neutral-500 dark:text-white/60 uppercase tracking-wider mb-2">
                {lang === 'ar' ? 'مديونية العملاء' : 'Customer Debt'}
              </p>
              <p className="text-4xl font-black text-[#1D1510] dark:text-white">
                {stats.customer_debt.toFixed(2)}
                <span className="text-lg ml-2 font-medium text-neutral-500 dark:text-white/60">EGP</span>
              </p>
            </div>
          </div>

          {/* Supplier Debt Card */}
          <div className="group relative bg-white dark:bg-[#0A0B0D] p-8 rounded-3xl shadow-xl hover:shadow-2xl transition-all border border-black/10 dark:border-white/10 overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-[#556B2F]/10 dark:from-red-500/10 via-transparent to-transparent"></div>
            <div className="relative">
              <div className="flex items-center justify-between mb-4">
                <div className="bg-[#556B2F]/15 dark:bg-red-500/15 p-3 rounded-xl backdrop-blur-sm border border-[#556B2F]/20 dark:border-red-500/20">
                  <i className="fas fa-truck text-[#556B2F] dark:text-red-500 text-2xl"></i>
                </div>
                <i className="fas fa-arrow-down text-neutral-400 dark:text-white/30 text-sm"></i>
              </div>
              <p className="text-xs font-bold text-neutral-500 dark:text-white/60 uppercase tracking-wider mb-2">
                {lang === 'ar' ? 'ديون الموردين' : 'Supplier Debt'}
              </p>
              <p className="text-4xl font-black text-[#1D1510] dark:text-white">
                {stats.supplier_debt.toFixed(2)}
                <span className="text-lg ml-2 font-medium text-neutral-500 dark:text-white/60">EGP</span>
              </p>
            </div>
          </div>

          {/* Total Revenue Card */}
          <div className="group relative bg-white dark:bg-[#0A0B0D] p-8 rounded-3xl shadow-xl hover:shadow-2xl transition-all border border-black/10 dark:border-white/10 overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent dark:from-white/5"></div>
            <div className="relative">
              <div className="flex items-center justify-between mb-4">
                <div className="bg-white/10 p-3 rounded-xl backdrop-blur-sm border border-black/10 dark:border-white/10">
                  <i className="fas fa-dollar-sign text-[#1D1510] dark:text-white text-2xl"></i>
                </div>
                <i className="fas fa-star text-[#556B2F] dark:text-red-500 text-sm"></i>
              </div>
              <p className="text-xs font-bold text-neutral-500 dark:text-white/60 uppercase tracking-wider mb-2">
                {lang === 'ar' ? 'إجمالي المبيعات' : 'Total Revenue'}
              </p>
              <p className="text-4xl font-black text-[#1D1510] dark:text-white">
                {stats.revenue.toFixed(2)}
                <span className="text-lg ml-2 font-medium text-neutral-500 dark:text-white/60">EGP</span>
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Recent Sales Table */}
          <div className="lg:col-span-2 bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-xl border border-black/10 dark:border-white/10 overflow-hidden hover:shadow-2xl transition-shadow">
            <div className="p-6 bg-[#1D1510] dark:bg-[#050607] text-[#F7F3EA] dark:text-white flex justify-between items-center border-b border-black/10 dark:border-white/10">
              <div className="flex items-center gap-3">
                <i className="fas fa-receipt text-2xl"></i>
                <div>
                  <h3 className="font-black text-lg">
                    {lang === 'ar' ? 'آخر المبيعات' : 'Recent Sales'}
                  </h3>
                  <p className="text-xs text-gray-300">
                    {stats.recent_sales.length} {lang === 'ar' ? 'فاتورة' : 'invoices'}
                  </p>
                </div>
              </div>
              <Link 
                to="/sales-history" 
                className="bg-white/10 hover:bg-white/15 px-6 py-2 rounded-xl text-xs font-bold uppercase tracking-wider backdrop-blur-sm transition-all border border-white/15"
              >
                {lang === 'ar' ? 'عرض الكل' : 'View All'}
                <i className="fas fa-arrow-right ml-2"></i>
              </Link>
            </div>

            <div className="overflow-x-auto">
              {stats.recent_sales.length === 0 ? (
                <div className="p-12 text-center text-gray-400">
                  <i className="fas fa-inbox text-6xl mb-4"></i>
                  <p className="font-bold">
                    {lang === 'ar' ? 'لا توجد مبيعات حديثة' : 'No recent sales'}
                  </p>
                </div>
              ) : (
                <table className="w-full">
                  <thead className="bg-neutral-50 dark:bg-white/5 border-b border-black/10 dark:border-white/10">
                    <tr>
                      <th className="p-4 text-left text-xs font-black text-neutral-500 dark:text-white/60 uppercase">
                        {lang === 'ar' ? 'رقم' : 'ID'}
                      </th>
                      <th className="p-4 text-left text-xs font-black text-neutral-500 dark:text-white/60 uppercase">
                        {lang === 'ar' ? 'العميل' : 'Customer'}
                      </th>
                      <th className="p-4 text-right text-xs font-black text-neutral-500 dark:text-white/60 uppercase">
                        {lang === 'ar' ? 'المبلغ' : 'Amount'}
                      </th>
                      <th className="p-4 text-center text-xs font-black text-neutral-500 dark:text-white/60 uppercase">
                        {lang === 'ar' ? 'الحالة' : 'Status'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5 dark:divide-white/10">
                    {stats.recent_sales.map(sale => (
                      <tr key={sale.id} className="hover:bg-neutral-50 dark:hover:bg-white/5 transition-colors group">
                        <td className="p-4">
                          <span className="font-black text-neutral-400 dark:text-white/40 group-hover:text-[#556B2F] dark:group-hover:text-red-500 transition-colors">
                            #{sale.id}
                          </span>
                        </td>
                        <td className="p-4">
                          <span className="font-bold text-[#1D1510] dark:text-white">{sale.customer_name}</span>
                        </td>
                        <td className="p-4 text-right">
                          <span className="font-black text-lg text-[#1D1510] dark:text-white">{parseFloat(sale.total_amount).toFixed(2)}</span>
                          <span className="text-xs text-neutral-500 dark:text-white/50 ml-1">EGP</span>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-black uppercase ${
                            sale.status === 'paid' 
                              ? 'bg-green-500/15 text-green-600 dark:text-green-400 border border-green-500/20' 
                              : sale.status === 'partial'
                              ? 'bg-white/10 text-neutral-700 dark:text-white/80 border border-black/10 dark:border-white/10'
                              : 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/20'
                          }`}>
                            <i className={`fas ${
                              sale.status === 'paid' ? 'fa-check-circle' :
                              sale.status === 'partial' ? 'fa-clock' :
                              'fa-exclamation-circle'
                            }`}></i>
                            {sale.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Low Stock Alerts */}
          <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-xl border border-black/10 dark:border-white/10 overflow-hidden hover:shadow-2xl transition-shadow">
            <div className="p-6 bg-[#1D1510] dark:bg-[#050607] text-[#F7F3EA] dark:text-white border-b border-black/10 dark:border-white/10">
              <div className="flex items-center gap-3">
                <i className="fas fa-triangle-exclamation text-3xl"></i>
                <div>
                  <h3 className="font-black text-lg">
                    {lang === 'ar' ? 'تنبيهات المخزون' : 'Stock Alerts'}
                  </h3>
                  <p className="text-xs text-white/60">
                    {stats.low_stock.length} {lang === 'ar' ? 'تنبيه' : 'alerts'}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-4 max-h-96 overflow-y-auto">
              {stats.low_stock.length === 0 ? (
                <div className="text-center py-12">
                  <div className="bg-green-500/15 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 border border-green-500/20">
                    <i className="fas fa-check-circle text-4xl text-green-500"></i>
                  </div>
                  <p className="font-bold text-[#1D1510] dark:text-white mb-2">
                    {lang === 'ar' ? 'رائع!' : 'Excellent!'}
                  </p>
                  <p className="text-sm text-[#5A4B41] dark:text-white/60">
                    {lang === 'ar' ? 'جميع المخزونات في حالة جيدة' : 'All stock levels are healthy'}
                  </p>
                </div>
              ) : (
                stats.low_stock.map((item, i) => (
                  <div 
                    key={i} 
                    className="group flex justify-between items-center p-4 bg-[#FBF8F1] dark:bg-white/5 rounded-2xl border border-black/10 dark:border-white/10 hover:border-[#556B2F]/30 dark:hover:border-red-500/30 hover:shadow-md transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="bg-red-500/15 text-red-500 w-10 h-10 rounded-full flex items-center justify-center font-black border border-red-500/20">
                        <i className="fas fa-box"></i>
                      </div>
                      <div>
                        <p className="font-black text-[#1D1510] dark:text-white">{item.name}</p>
                        <p className="text-xs font-bold text-neutral-500 dark:text-white/60 uppercase tracking-wider">
                          {item.type}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-2xl text-[#1D1510] dark:text-white">{parseFloat(item.weight).toFixed(1)}</p>
                      <p className="text-xs text-neutral-500 dark:text-white/60 font-bold">kg</p>
                    </div>
                  </div>
                ))
              )}
            </div>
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

export default Home;