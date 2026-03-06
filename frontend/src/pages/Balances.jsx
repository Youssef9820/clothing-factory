import React, { useState, useEffect, useMemo } from 'react';
import api from '../api';
import * as XLSX from 'xlsx';

const Balances = ({ lang }) => {
  const [activeTab, setActiveTab] = useState('customers');
  const [loading, setLoading] = useState(false);
  
  // Date State
  const [selectedMonth, setSelectedMonth] = useState(2);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [availableDates, setAvailableDates] = useState({ months: [], years: [], months_by_year: {} });

  // Data State
  const [customerData, setCustomerData] = useState([]);
  const [salesData, setSalesData] = useState([]);
  
  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [coffeeTypeFilter, setCoffeeTypeFilter] = useState('all');
  const [roastLevelFilter, setRoastLevelFilter] = useState('all');
  const [showRoastMenu, setShowRoastMenu] = useState(false);
  
  // Sorting State
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  
  // Editing State
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState('');

  // UI State
  const [toast, setToast] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [carryingForward, setCarryingForward] = useState(false);

  useEffect(() => {
    fetchAvailableDates();
  }, []);

  useEffect(() => {
    fetchData();
  }, [selectedMonth, selectedYear, activeTab]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchAvailableDates = async () => {
    try {
      const res = await api.get('/api/products/reports/available-dates/');
      setAvailableDates(res.data);
      const years = res.data.years || [];
      const monthsByYear = res.data.months_by_year || {};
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
        const initMonths = monthsByYear[String(initYear)] || res.data.months || [2];
        initMonth = initMonths.length ? initMonths[initMonths.length - 1] : 2;
      }

      setSelectedYear(initYear);
      setSelectedMonth(initMonth);
    } catch (err) {
      console.error("Failed to fetch available dates", err);
      setAvailableDates({ months: [2], years: [2026], months_by_year: { '2026': [2] } });
      setSelectedYear(2026);
      setSelectedMonth(2);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'customers') {
        const res = await api.get(`/api/products/reports/customer-balance/?month=${selectedMonth}&year=${selectedYear}`);
        setCustomerData(res.data);
      } else {
        const res = await api.get(`/api/products/reports/sales-product/?month=${selectedMonth}&year=${selectedYear}`);
        setSalesData(res.data);
      }
    } catch (err) {
      const errorMsg = err.response?.status === 403 
        ? (lang === 'ar' ? 'تم رفض الوصول' : 'Access Denied')
        : err.response?.status === 404
        ? (lang === 'ar' ? 'لم يتم العثور على بيانات' : 'No data found')
        : (lang === 'ar' ? 'فشل تحميل البيانات' : 'Failed to load data');
      
      setError(errorMsg);
      showToast(errorMsg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCarryForward = async () => {
    const prevDate = new Date(selectedYear, selectedMonth - 2, 1);
    const prevMonthName = prevDate.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' });
    const currentMonthName = new Date(selectedYear, selectedMonth - 1, 1).toLocaleDateString(
      lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' }
    );
    const msg = lang === 'ar'
      ? `هل تريد نقل الأرصدة المتبقية من ${prevMonthName} كرصيد افتتاحي لـ ${currentMonthName}؟`
      : `Carry forward remaining balances from ${prevMonthName} as opening balances for ${currentMonthName}?`;
    if (!window.confirm(msg)) return;

    setCarryingForward(true);
    try {
      const res = await api.post('/api/products/customers/carry-forward-opening/', {
        month: selectedMonth,
        year: selectedYear,
      });
      await fetchData();
      showToast(
        lang === 'ar'
          ? `تم نقل الرصيد لـ ${res.data.updated} عميل`
          : `Carried forward for ${res.data.updated} customers`,
        'success'
      );
    } catch (err) {
      showToast(
        err.response?.data?.error || (lang === 'ar' ? 'فشل نقل الرصيد' : 'Carry forward failed'),
        'error'
      );
    } finally {
      setCarryingForward(false);
    }
  };

  const handleUpdateOpening = async (customerId) => {
    if (!editValue || isNaN(editValue)) {
      showToast(lang === 'ar' ? 'يرجى إدخال قيمة صحيحة' : 'Please enter a valid value', 'error');
      return;
    }

    try {
      setSaving(true);
      await api.post('/api/products/customers/update-opening/', {
        customer_id: customerId,
        amount: parseFloat(editValue),
        month: selectedMonth, 
        year: selectedYear
      });
      
      setEditingId(null);
      await fetchData();
      showToast(
        lang === 'ar' ? 'تم التحديث بنجاح' : 'Updated successfully',
        'success'
      );
    } catch (err) {
      const errorMsg = err.response?.data?.error || err.response?.data?.message ||
        (lang === 'ar' ? 'فشل التحديث' : 'Update failed');
      showToast(errorMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const SortIcon = ({ columnKey }) => {
    if (sortConfig.key !== columnKey) {
      return <i className="fas fa-sort text-white/40 ml-2 text-xs"></i>;
    }
    return sortConfig.direction === 'asc' 
      ? <i className="fas fa-sort-up ml-2 text-xs"></i>
      : <i className="fas fa-sort-down ml-2 text-xs"></i>;
  };

  const filteredAndSortedSales = useMemo(() => {
    let data = [...salesData];

    if (searchTerm) {
      data = data.filter(s => 
        s.type_en.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.type_ar.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.code.toString().includes(searchTerm)
      );
    }

    // FIXED FILTER LOGIC using backend 'category' and 'roast_level' fields
    if (coffeeTypeFilter !== 'all') {
      data = data.filter(s => {
        if (coffeeTypeFilter === 'blend') return s.category === 'blended';
        if (coffeeTypeFilter === 'green') return s.category === 'green';
        if (coffeeTypeFilter === 'flavor') return s.category === 'flavor';
        
        if (coffeeTypeFilter === 'roast') {
          if (s.category !== 'roasted') return false;
          // Filter by specific roast level
          if (roastLevelFilter === 'all') return true;
          return s.roast_level === roastLevelFilter;
        }
        return true;
      });
    }
    
    if (sortConfig.key) {
      data.sort((a, b) => {
        let aValue = a[sortConfig.key];
        let bValue = b[sortConfig.key];

        if (!isNaN(aValue) && !isNaN(bValue)) {
          aValue = parseFloat(aValue);
          bValue = parseFloat(bValue);
        }

        if (aValue < bValue) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }

    return data;
  }, [salesData, searchTerm, coffeeTypeFilter, roastLevelFilter, sortConfig]);

  const filteredAndSortedCustomers = useMemo(() => {
    let data = [...customerData];

    if (searchTerm) {
      data = data.filter(c => 
        c.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        c.customer_id.toString().includes(searchTerm)
      );
    }

    if (sortConfig.key) {
      data.sort((a, b) => {
        let aValue = a[sortConfig.key];
        let bValue = b[sortConfig.key];

        if (!isNaN(aValue) && !isNaN(bValue)) {
          aValue = parseFloat(aValue);
          bValue = parseFloat(bValue);
        }

        if (aValue < bValue) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }

    return data;
  }, [customerData, searchTerm, sortConfig]);

  const handleExportExcel = () => {
    try {
      const ws = XLSX.utils.json_to_sheet([]);
      
      const monthName = new Date(selectedYear, selectedMonth - 1).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' });
      const title = activeTab === 'customers' 
        ? (lang === 'ar' ? `رصيد حساب العملاء عن شهر ${monthName}` : `Customer Balances for ${monthName}`)
        : (lang === 'ar' ? `رصيد حساب المبيعات عن شهر ${monthName}` : `Sales Account Report for ${monthName}`);

      XLSX.utils.sheet_add_aoa(ws, [[title]], { origin: "A1" });

      let headers, data;

      if (activeTab === 'customers') {
        headers = lang === 'ar' 
          ? ["كود العميل", "اسم العميل", "رصيد اول", "المبيعات", "الدفعات", "خصم", "المتبقي"]
          : ["Code", "Customer Name", "Opening Balance", "Sales", "Payments", "Discount", "Remaining"];
        
        data = filteredAndSortedCustomers.map(c => [
          c.customer_id,
          c.customer_name,
          c.opening_balance,
          c.sales,
          c.payments,
          c.discounts,
          c.remaining_balance
        ]);
      } else {
        headers = lang === 'ar'
          ? ["كود الصنف", "النوع", "النوع 2", "الكمية", "متوسط سعر البيع", "القيمة البيعية"]
          : ["Code", "Type (Ar)", "Name (En)", "Qty", "Avg Price", "Total Value"];
        
        data = filteredAndSortedSales.map(s => [
          s.code,
          s.type_ar,
          s.type_en,
          s.qty,
          s.avg_price,
          s.total_value
        ]);
      }

      XLSX.utils.sheet_add_aoa(ws, [headers], { origin: "A2" });
      XLSX.utils.sheet_add_json(ws, data, { origin: "A3", skipHeader: true });

      ws['!cols'] = Array(headers.length).fill({ wch: 15 });
      ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } }];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Report");
      XLSX.writeFile(wb, `${activeTab}_Report_${selectedYear}_${selectedMonth}.xlsx`);
      
      showToast(lang === 'ar' ? 'تم التصدير بنجاح' : 'Exported successfully', 'success');
    } catch (err) {
      showToast(lang === 'ar' ? 'فشل التصدير' : 'Export failed', 'error');
    }
  };

  const months = (availableDates.months_by_year?.[String(selectedYear)] || availableDates.months || []);
  
  const years = (availableDates.years || [2026]);

  useEffect(() => {
    if (months.length > 0 && !months.includes(selectedMonth)) {
      setSelectedMonth(months[0]);
    }
  }, [months, selectedMonth]);

  // Calculate stats
  const stats = activeTab === 'customers' ? {
    totalCustomers: customerData.length,
    totalSales: customerData.reduce((sum, c) => sum + parseFloat(c.sales || 0), 0),
    totalRemaining: customerData.reduce((sum, c) => sum + parseFloat(c.remaining_balance || 0), 0),
    totalPayments: customerData.reduce((sum, c) => sum + parseFloat(c.payments || 0), 0),
  } : {
    totalItems: salesData.length,
    totalQty: salesData.reduce((sum, s) => sum + parseFloat(s.qty || 0), 0),
    totalValue: salesData.reduce((sum, s) => sum + parseFloat(s.total_value || 0), 0),
  };

  return (
    <div className="min-h-screen bg-[#F7F3EA] dark:bg-[#060608]">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-6 py-4 rounded-2xl shadow-2xl transform transition-all duration-300 border border-black/10 dark:border-white/10 ${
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

      <div className="max-w-7xl mx-auto px-4 py-8 pb-24">
        {/* Premium Header */}
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 hover:shadow-xl transition-shadow duration-300 mb-8">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div>
              <h1 className="font-black text-3xl sm:text-4xl text-[#1D1510] dark:text-white tracking-tight flex items-center gap-3">
                <span className="bg-[#556B2F] dark:bg-red-600 text-white p-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10">
                  <i className="fas fa-balance-scale text-xl"></i>
                </span>
                {lang === 'ar' ? 'الأرصدة والتقارير' : 'Balances & Reports'}
              </h1>
              <p className="text-sm font-bold text-gray-600 dark:text-white/60 mt-2 ml-16">
                {lang === 'ar' ? 'متابعة أرصدة العملاء والمبيعات الشهرية' : 'Track customer balances and monthly sales'}
              </p>
            </div>
            
            {/* Premium Date Picker */}
            <div className="flex gap-3">
              <div className="relative">
                <label className="block text-xs font-bold text-gray-600 dark:text-white/60 mb-2 uppercase tracking-wide">
                  <i className="fas fa-calendar-alt mr-1"></i>
                  {lang === 'ar' ? 'الشهر' : 'Month'}
                </label>
                <select 
                  value={selectedMonth} 
                  onChange={e => setSelectedMonth(parseInt(e.target.value))}
                  className="px-5 py-3 bg-white dark:bg-[#1a1b1e] text-gray-800 dark:text-white border-2 border-gray-200 dark:border-white/20 rounded-2xl font-bold outline-none hover:border-[#3E2723] dark:hover:border-[#556B2F] focus:border-[#3E2723] dark:focus:border-[#556B2F] transition-all shadow-lg cursor-pointer appearance-none pr-10"
                  style={{ minWidth: '150px' }}
                >
                  {months.map(m => (
                    <option key={m} value={m}>
                      {new Date(2000, m-1).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long' })}
                    </option>
                  ))}
                </select>
                <i className="fas fa-chevron-down absolute right-4 top-[42px] text-gray-400 pointer-events-none"></i>
              </div>
              
              <div className="relative">
                <label className="block text-xs font-bold text-gray-600 dark:text-white/60 mb-2 uppercase tracking-wide">
                  <i className="fas fa-calendar-check mr-1"></i>
                  {lang === 'ar' ? 'السنة' : 'Year'}
                </label>
                <select 
                  value={selectedYear} 
                  onChange={e => setSelectedYear(parseInt(e.target.value))}
                  className="px-5 py-3 bg-white dark:bg-[#1a1b1e] text-gray-800 dark:text-white border-2 border-gray-200 dark:border-white/20 rounded-2xl font-bold outline-none hover:border-[#3E2723] dark:hover:border-[#556B2F] focus:border-[#3E2723] dark:focus:border-[#556B2F] transition-all shadow-lg cursor-pointer appearance-none pr-10"
                  style={{ minWidth: '120px' }}
                >
                  {years.map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <i className="fas fa-chevron-down absolute right-4 top-[42px] text-gray-400 pointer-events-none"></i>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        {activeTab === 'customers' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
              <i className="fas fa-users text-3xl opacity-80 mb-3"></i>
              <p className="text-xs font-bold opacity-90 uppercase mb-1">
                {lang === 'ar' ? 'إجمالي العملاء' : 'Total Customers'}
              </p>
              <p className="text-4xl font-black">{stats.totalCustomers}</p>
            </div>

            <div className="bg-gradient-to-br from-green-500 to-green-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
              <i className="fas fa-shopping-cart text-3xl opacity-80 mb-3"></i>
              <p className="text-xs font-bold opacity-90 uppercase mb-1">
                {lang === 'ar' ? 'إجمالي المبيعات' : 'Total Sales'}
              </p>
              <p className="text-3xl font-black">
                {stats.totalSales.toFixed(2)}
                <span className="text-sm ml-1">EGP</span>
              </p>
            </div>

            <div className="bg-gradient-to-br from-purple-500 to-purple-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
              <i className="fas fa-hand-holding-usd text-3xl opacity-80 mb-3"></i>
              <p className="text-xs font-bold opacity-90 uppercase mb-1">
                {lang === 'ar' ? 'إجمالي الدفعات' : 'Total Payments'}
              </p>
              <p className="text-3xl font-black">
                {stats.totalPayments.toFixed(2)}
                <span className="text-sm ml-1">EGP</span>
              </p>
            </div>

            <div className="bg-gradient-to-br from-red-500 to-red-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
              <i className="fas fa-exclamation-triangle text-3xl opacity-80 mb-3"></i>
              <p className="text-xs font-bold opacity-90 uppercase mb-1">
                {lang === 'ar' ? 'إجمالي المتبقي' : 'Total Remaining'}
              </p>
              <p className="text-3xl font-black">
                {stats.totalRemaining.toFixed(2)}
                <span className="text-sm ml-1">EGP</span>
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
              <i className="fas fa-box-open text-3xl opacity-80 mb-3"></i>
              <p className="text-xs font-bold opacity-90 uppercase mb-1">
                {lang === 'ar' ? 'إجمالي الأصناف' : 'Total Items'}
              </p>
              <p className="text-4xl font-black">{stats.totalItems}</p>
            </div>

            <div className="bg-gradient-to-br from-orange-500 to-orange-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
              <i className="fas fa-weight text-3xl opacity-80 mb-3"></i>
              <p className="text-xs font-bold opacity-90 uppercase mb-1">
                {lang === 'ar' ? 'إجمالي الكمية' : 'Total Quantity'}
              </p>
              <p className="text-3xl font-black">
                {stats.totalQty.toFixed(2)}
                <span className="text-sm ml-1">kg</span>
              </p>
            </div>

            <div className="bg-gradient-to-br from-teal-500 to-teal-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
              <i className="fas fa-dollar-sign text-3xl opacity-80 mb-3"></i>
              <p className="text-xs font-bold opacity-90 uppercase mb-1">
                {lang === 'ar' ? 'إجمالي القيمة' : 'Total Value'}
              </p>
              <p className="text-3xl font-black">
                {stats.totalValue.toFixed(2)}
                <span className="text-sm ml-1">EGP</span>
              </p>
            </div>
          </div>
        )}

        {/* Premium Tabs */}
        <div className="flex gap-4 mb-8">
          <button
            onClick={() => {
              setActiveTab('customers');
              setSortConfig({ key: null, direction: 'asc' });
              setSearchTerm('');
            }}
            className={`flex-1 py-6 rounded-3xl font-black text-xl transition-all transform ${
              activeTab === 'customers'
                ? 'bg-gradient-to-br from-[#3E2723] via-[#4E342E] to-[#5D4037] text-white shadow-2xl scale-105 ring-4 ring-[#3E2723]/20'
                : 'bg-[#FBF8F1] dark:bg-white/5 text-gray-400 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/10 shadow-lg hover:shadow-xl hover:scale-102'
            }`}
          >
            <i className="fas fa-users mr-3 text-2xl"></i>
            {lang === 'ar' ? 'رصيد العملاء' : 'Customer Balances'}
          </button>
          <button
            onClick={() => {
              setActiveTab('sales');
              setSortConfig({ key: null, direction: 'asc' });
              setSearchTerm('');
            }}
            className={`flex-1 py-6 rounded-3xl font-black text-xl transition-all transform ${
              activeTab === 'sales'
                ? 'bg-gradient-to-br from-[#556B2F] via-[#6B8E23] to-[#7FA037] text-white shadow-2xl scale-105 ring-4 ring-[#556B2F]/20'
                : 'bg-[#FBF8F1] dark:bg-white/5 text-gray-400 dark:text-white/50 hover:bg-gray-100 dark:hover:bg-white/10 shadow-lg hover:shadow-xl hover:scale-102'
            }`}
          >
            <i className="fas fa-chart-pie mr-3 text-2xl"></i>
            {lang === 'ar' ? 'رصيد حساب المبيعات' : 'Sales Account'}
          </button>
        </div>

        {/* Premium Controls */}
        <div className="space-y-6 mb-8">
          {/* Search Bar */}
          <div className="relative group">
            <div className="absolute inset-0 bg-gradient-to-r from-[#3E2723]/10 to-[#556B2F]/10 rounded-3xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div className="relative bg-white dark:bg-[#0A0B0D] p-2 rounded-3xl shadow-xl border-2 border-gray-100 dark:border-white/10">
              <div className="relative">
                <i className="fas fa-search absolute left-6 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/30 text-xl"></i>
                <input
                  type="text"
                  placeholder={lang === 'ar' ? 'ابحث عن أي شيء...' : 'Search anything...'}
                  className="w-full pl-16 pr-6 py-5 bg-gray-50 dark:bg-[#1a1b1e] text-gray-800 dark:text-white border-2 border-transparent dark:border-white/5 rounded-2xl outline-none focus:border-[#3E2723] dark:focus:border-[#556B2F] focus:bg-white dark:focus:bg-[#1a1b1e] transition-all font-medium text-lg placeholder-gray-400 dark:placeholder-white/30"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="absolute right-6 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500 transition-colors"
                  >
                    <i className="fas fa-times-circle text-xl"></i>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Filters - Only for Sales Tab */}
          {activeTab === 'sales' && (
            <div className="bg-white dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-xl border-2 border-gray-100 dark:border-white/10">
              <div className="flex flex-wrap gap-3 items-center">
                {/* Filter Buttons */}
                <button
                  onClick={() => {
                    setCoffeeTypeFilter('all');
                    setShowRoastMenu(false);
                  }}
                  className={`px-8 py-4 rounded-2xl font-black text-base transition-all transform hover:scale-105 shadow-lg ${
                    coffeeTypeFilter === 'all'
                      ? 'bg-gradient-to-r from-gray-700 to-gray-900 text-white shadow-2xl scale-105'
                      : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-white/70 hover:bg-gray-200 dark:hover:bg-white/10'
                  }`}
                >
                  <i className="fas fa-border-all mr-2"></i>
                  {lang === 'ar' ? 'الكل' : 'All'}
                </button>

                <button
                  onClick={() => {
                    setCoffeeTypeFilter('blend');
                    setShowRoastMenu(false);
                  }}
                  className={`px-8 py-4 rounded-2xl font-black text-base transition-all transform hover:scale-105 shadow-lg ${
                    coffeeTypeFilter === 'blend'
                      ? 'bg-gradient-to-r from-blue-500 to-blue-700 text-white shadow-2xl scale-105'
                      : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-white/70 hover:bg-gray-200 dark:hover:bg-white/10'
                  }`}
                >
                  <i className="fas fa-blender mr-2"></i>
                  {lang === 'ar' ? 'توليفة' : 'Blend'}
                </button>

                <div className="relative">
                  <button
                    onClick={() => {
                      setCoffeeTypeFilter('roast');
                      setShowRoastMenu(!showRoastMenu);
                    }}
                    className={`px-8 py-4 rounded-2xl font-black text-base transition-all transform hover:scale-105 shadow-lg ${
                      coffeeTypeFilter === 'roast'
                        ? 'bg-gradient-to-r from-orange-500 to-orange-700 text-white shadow-2xl scale-105'
                        : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-white/70 hover:bg-gray-200 dark:hover:bg-white/10'
                    }`}
                  >
                    <i className="fas fa-fire mr-2"></i>
                    {lang === 'ar' ? 'محمص' : 'Roast'}
                    <i className={`fas fa-chevron-${showRoastMenu ? 'up' : 'down'} ml-2 text-sm`}></i>
                  </button>

                  {showRoastMenu && coffeeTypeFilter === 'roast' && (
                    <div className="absolute top-full mt-2 left-0 bg-white dark:bg-[#1a1b1e] rounded-2xl shadow-2xl border-2 border-gray-100 dark:border-white/10 p-3 min-w-[200px] z-50 animate-fade-in">
                      {['all', 'light', 'medium', 'dark', 'specialty'].map(level => (
                        <button
                          key={level}
                          onClick={() => setRoastLevelFilter(level)}
                          className={`w-full px-4 py-3 rounded-xl text-left font-bold transition-all ${
                            roastLevelFilter === level 
                              ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400' 
                              : 'hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-white/70'
                          } ${level !== 'all' && 'mt-1'}`}
                        >
                          <i className={`fas ${
                            level === 'all' ? 'fa-layer-group' :
                            level === 'light' ? 'fa-sun' :
                            level === 'medium' ? 'fa-circle' :
                            level === 'dark' ? 'fa-fire-alt' :
                            'fa-star'
                          } mr-2`}></i>
                          {lang === 'ar' 
                            ? (level === 'all' ? 'كل المحمص' : level === 'light' ? 'فاتح' : level === 'medium' ? 'وسط' : level === 'dark' ? 'غامق' : 'سبيشالتي')
                            : (level === 'all' ? 'All Roasted' : level.charAt(0).toUpperCase() + level.slice(1))}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => {
                    setCoffeeTypeFilter('green');
                    setShowRoastMenu(false);
                  }}
                  className={`px-8 py-4 rounded-2xl font-black text-base transition-all transform hover:scale-105 shadow-lg ${
                    coffeeTypeFilter === 'green'
                      ? 'bg-gradient-to-r from-green-600 to-green-800 text-white shadow-2xl scale-105'
                      : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-white/70 hover:bg-gray-200 dark:hover:bg-white/10'
                  }`}
                >
                  <i className="fas fa-seedling mr-2"></i>
                  {lang === 'ar' ? 'أخضر' : 'Green'}
                </button>

                <button
                  onClick={() => {
                    setCoffeeTypeFilter('flavor');
                    setShowRoastMenu(false);
                  }}
                  className={`px-8 py-4 rounded-2xl font-black text-base transition-all transform hover:scale-105 shadow-lg ${
                    coffeeTypeFilter === 'flavor'
                      ? 'bg-gradient-to-r from-pink-500 to-pink-700 text-white shadow-2xl scale-105'
                      : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-white/70 hover:bg-gray-200 dark:hover:bg-white/10'
                  }`}
                >
                  <i className="fas fa-flask mr-2"></i>
                  {lang === 'ar' ? 'نكهات' : 'Flavor'}
                </button>

                <div className="h-12 w-px bg-gray-300 dark:bg-white/10 mx-2"></div>

                <button 
                  onClick={handleExportExcel}
                  className="px-8 py-4 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white rounded-2xl font-black transition-all shadow-xl hover:shadow-2xl transform hover:scale-105 flex items-center gap-3"
                >
                  <i className="fas fa-file-excel text-xl"></i>
                  <span>{lang === 'ar' ? 'تصدير Excel' : 'Export Excel'}</span>
                </button>
              </div>

              {(searchTerm || coffeeTypeFilter !== 'all') && (
                <div className="mt-6 pt-6 border-t-2 border-gray-100 dark:border-white/10 flex items-center gap-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-gray-600 dark:text-white/60">
                    <i className="fas fa-filter text-[#556B2F]"></i>
                    <span>
                      {lang === 'ar' ? 'عرض' : 'Showing'} <span className="text-[#556B2F] text-lg">{filteredAndSortedSales.length}</span> {lang === 'ar' ? 'من' : 'of'} <span className="text-gray-400">{salesData.length}</span> {lang === 'ar' ? 'صنف' : 'items'}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setSearchTerm('');
                      setCoffeeTypeFilter('all');
                      setRoastLevelFilter('all');
                      setShowRoastMenu(false);
                    }}
                    className="ml-auto px-6 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-xl font-bold transition-all"
                  >
                    <i className="fas fa-times-circle mr-2"></i>
                    {lang === 'ar' ? 'إعادة تعيين' : 'Reset filters'}
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'customers' && (
            <div className="bg-white dark:bg-[#0A0B0D] p-4 rounded-3xl shadow-xl border-2 border-gray-100 dark:border-white/10 flex flex-wrap items-center gap-3 justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-gray-500 dark:text-white/50">
                <i className="fas fa-info-circle text-[#556B2F]"></i>
                <span>
                  {lang === 'ar'
                    ? `رصيد افتتاحي لـ ${new Date(selectedYear, selectedMonth - 1).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })}`
                    : `Opening balances for ${new Date(selectedYear, selectedMonth - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`}
                </span>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleCarryForward}
                  disabled={carryingForward}
                  className="px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-50 text-white rounded-2xl font-black transition-all shadow-xl hover:shadow-2xl transform hover:scale-105 flex items-center gap-2"
                >
                  <i className={`fas ${carryingForward ? 'fa-spinner fa-spin' : 'fa-share-square'} text-lg`}></i>
                  <span>{lang === 'ar' ? 'نقل من الشهر السابق' : 'Carry Forward'}</span>
                </button>
                <button
                  onClick={handleExportExcel}
                  className="px-6 py-3 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white rounded-2xl font-black transition-all shadow-xl hover:shadow-2xl transform hover:scale-105 flex items-center gap-2"
                >
                  <i className="fas fa-file-excel text-lg"></i>
                  <span>{lang === 'ar' ? 'تصدير Excel' : 'Export Excel'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Premium Table */}
        <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-2xl overflow-hidden border-2 border-gray-100 dark:border-white/10">
          {loading ? (
            <div className="p-16 text-center">
              <div className="inline-block">
                <div className="w-20 h-20 border-4 border-[#3E2723] border-t-transparent rounded-full animate-spin mb-6"></div>
                <p className="font-black text-xl text-gray-600 dark:text-white/60">{lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}</p>
              </div>
            </div>
          ) : error ? (
            <div className="p-16 text-center">
              <div className="bg-red-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-exclamation-triangle text-4xl text-red-600"></i>
              </div>
              <p className="font-black text-xl text-red-600 mb-4">{error}</p>
              <button
                onClick={fetchData}
                className="px-6 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-all"
              >
                <i className="fas fa-redo mr-2"></i>
                {lang === 'ar' ? 'إعادة المحاولة' : 'Try Again'}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                {activeTab === 'customers' ? (
                  <>
                    <thead className="bg-gradient-to-r from-[#3E2723] via-[#4E342E] to-[#5D4037] text-white">
                      <tr>
                        {[
                          { key: 'customer_id', icon: 'hashtag', label: lang === 'ar' ? 'كود العميل' : 'Code' },
                          { key: 'customer_name', icon: 'user', label: lang === 'ar' ? 'اسم العميل' : 'Customer Name', bg: true },
                          { key: 'opening_balance', icon: 'wallet', label: lang === 'ar' ? `رصيد اول (${new Date(selectedYear, selectedMonth - 1).toLocaleDateString('ar-EG', { month: 'short' })})` : `Opening (${new Date(selectedYear, selectedMonth - 1).toLocaleDateString('en-US', { month: 'short' })})` },
                          { key: 'sales', icon: 'shopping-cart', label: lang === 'ar' ? 'المبيعات' : 'Sales', bg: true },
                          { key: 'payments', icon: 'hand-holding-usd', label: lang === 'ar' ? 'الدفعات' : 'Payments' },
                          { key: 'discounts', icon: 'percent', label: lang === 'ar' ? 'خصم' : 'Discount', bg: true },
                          { key: 'remaining_balance', icon: 'balance-scale', label: lang === 'ar' ? 'المتبقي' : 'Remaining' },
                        ].map(col => (
                          <th 
                            key={col.key}
                            className={`p-5 font-black text-sm cursor-pointer hover:bg-black/20 transition-colors ${col.bg ? 'bg-black/10' : ''}`}
                            onClick={() => handleSort(col.key)}
                          >
                            <div className="flex items-center justify-center">
                              <i className={`fas fa-${col.icon} mr-2`}></i>
                              {col.label}
                              <SortIcon columnKey={col.key} />
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                      {filteredAndSortedCustomers.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="p-16 text-center">
                            <i className="fas fa-inbox text-6xl text-gray-300 dark:text-white/20 mb-4"></i>
                            <p className="font-black text-xl text-gray-400 dark:text-white/40">{lang === 'ar' ? 'لا توجد نتائج' : 'No results found'}</p>
                          </td>
                        </tr>
                      ) : (
                        filteredAndSortedCustomers.map((row, idx) => (
                          <tr key={idx} className={`hover:bg-gradient-to-r hover:from-gray-50 dark:hover:from-white/5 hover:to-transparent transition-all group ${!row.has_opening_balance ? 'border-l-4 border-amber-400 dark:border-amber-500' : ''}`}>
                            <td className="p-5 text-gray-500 dark:text-white/40 font-mono font-bold bg-gray-50/50 dark:bg-white/[0.02]">
                              <span className="bg-gray-200 dark:bg-white/10 px-3 py-1 rounded-lg">#{row.customer_id}</span>
                            </td>
                            <td className="p-5 text-left font-black text-gray-800 dark:text-white text-lg">{row.customer_name}</td>
                            <td 
                              className="p-5 text-blue-700 dark:text-blue-400 font-bold cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors relative group/edit"
                              onClick={() => {
                                setEditingId(row.customer_id);
                                setEditValue(row.opening_balance);
                              }}
                            >
                              {editingId === row.customer_id ? (
                                <div className="flex gap-2 justify-center">
                                  <input 
                                    type="number" 
                                    autoFocus
                                    disabled={saving}
                                    className="w-28 border-2 border-blue-400 dark:border-blue-500 bg-white dark:bg-[#1a1b1e] text-gray-900 dark:text-white rounded-xl px-3 py-2 text-center font-bold outline-none focus:ring-4 focus:ring-blue-200 dark:focus:ring-blue-900 shadow-lg disabled:opacity-50"
                                    value={editValue}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) => setEditValue(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleUpdateOpening(row.customer_id);
                                      if (e.key === 'Escape') setEditingId(null);
                                    }}
                                  />
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); handleUpdateOpening(row.customer_id); }} 
                                    disabled={saving}
                                    className="text-green-600 hover:text-green-700 transition-colors text-xl disabled:opacity-50"
                                  >
                                    <i className={`fas ${saving ? 'fa-spinner fa-spin' : 'fa-check-circle'}`}></i>
                                  </button>
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); setEditingId(null); }} 
                                    className="text-red-600 hover:text-red-700 transition-colors text-xl"
                                  >
                                    <i className="fas fa-times-circle"></i>
                                  </button>
                                </div>
                              ) : (
                                <>
                                  {parseFloat(row.opening_balance).toFixed(2)}
                                  <i className="fas fa-edit ml-2 text-xs opacity-0 group-hover/edit:opacity-100 transition-opacity"></i>
                                </>
                              )}
                            </td>
                            <td className="p-5 font-bold text-gray-700 dark:text-white/70">{parseFloat(row.sales).toFixed(2)}</td>
                            <td className="p-5 font-bold text-green-600 dark:text-green-400">{parseFloat(row.payments).toFixed(2)}</td>
                            <td className="p-5 font-bold text-gray-500 dark:text-white/40">{parseFloat(row.discounts).toFixed(2)}</td>
                            <td className={`p-5 font-black text-lg ${row.remaining_balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                              {parseFloat(row.remaining_balance).toFixed(2)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </>
                ) : (
                  <>
                    <thead className="bg-gradient-to-r from-[#556B2F] via-[#6B8E23] to-[#7FA037] text-white">
                      <tr>
                        {[
                          { key: 'code', icon: 'barcode', label: lang === 'ar' ? 'كود الصنف' : 'Code', bg: true },
                          { key: 'type_ar', icon: 'coffee', label: lang === 'ar' ? 'النوع' : 'Type (Ar)' },
                          { key: 'type_en', icon: 'tag', label: lang === 'ar' ? 'النوع 2' : 'Name (En)', bg: true },
                          { key: 'qty', icon: 'weight', label: lang === 'ar' ? 'الكمية' : 'Qty' },
                          { key: 'avg_price', icon: 'dollar-sign', label: lang === 'ar' ? 'متوسط السعر' : 'Avg Price', bg: true },
                          { key: 'total_value', icon: 'chart-line', label: lang === 'ar' ? 'القيمة الكلية' : 'Total Value' },
                        ].map(col => (
                          <th 
                            key={col.key}
                            className={`p-5 font-black text-sm cursor-pointer hover:bg-black/20 transition-colors ${col.bg ? 'bg-black/10' : ''}`}
                            onClick={() => handleSort(col.key)}
                          >
                            <div className="flex items-center justify-center">
                              <i className={`fas fa-${col.icon} mr-2`}></i>
                              {col.label}
                              <SortIcon columnKey={col.key} />
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                      {filteredAndSortedSales.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="p-16 text-center">
                            <i className="fas fa-filter text-6xl text-gray-300 dark:text-white/20 mb-4"></i>
                            <p className="font-black text-xl text-gray-400 dark:text-white/40 mb-4">{lang === 'ar' ? 'لا توجد نتائج مطابقة' : 'No matching results'}</p>
                            <button
                              onClick={() => {
                                setSearchTerm('');
                                setCoffeeTypeFilter('all');
                                setRoastLevelFilter('all');
                              }}
                              className="px-6 py-3 bg-[#556B2F] text-white rounded-xl font-bold hover:bg-[#3E2723] transition-all"
                            >
                              <i className="fas fa-redo mr-2"></i>
                              {lang === 'ar' ? 'إعادة تعيين الفلاتر' : 'Reset filters'}
                            </button>
                          </td>
                        </tr>
                      ) : (
                        filteredAndSortedSales.map((row, idx) => (
                          <tr key={idx} className="hover:bg-gradient-to-r hover:from-blue-50 dark:hover:from-white/5 hover:to-transparent transition-all">
                            <td className="p-5 bg-gray-50/50 dark:bg-white/[0.02] text-gray-500 dark:text-white/40 font-mono font-bold">
                              <span className="bg-gray-200 dark:bg-white/10 px-3 py-1 rounded-lg">#{row.code}</span>
                            </td>
                            <td className="p-5 font-black text-gray-800 dark:text-white">{row.type_ar}</td>
                            <td className="p-5 bg-gray-50/50 dark:bg-white/[0.02] font-bold text-gray-700 dark:text-white/70">{row.type_en}</td>
                            <td className="p-5 text-blue-700 dark:text-blue-400 font-black text-lg">{parseFloat(row.qty).toFixed(3)}</td>
                            <td className="p-5 bg-gray-50/50 dark:bg-white/[0.02] text-gray-600 dark:text-white/60 font-bold">{parseFloat(row.avg_price).toFixed(2)}</td>
                            <td className="p-5 text-[#556B2F] dark:text-[#8aab4f] font-black text-xl">{parseFloat(row.total_value).toFixed(2)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </>
                )}
              </table>
            </div>
          )}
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
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fade-in 0.2s ease-out;
        }
        .hover\\:scale-102:hover {
          transform: scale(1.02);
        }
      `}</style>
    </div>
  );
};

export default Balances;