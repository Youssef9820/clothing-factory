import React, { useState, useEffect } from 'react';
import api from '../api';


const Customers = ({ lang }) => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('name-asc');
  const [errors, setErrors] = useState({});
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => { fetchCustomers(); }, []);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/products/customers/');
      setCustomers(res.data);
    } catch (err) {
      showToast(lang === 'ar' ? 'فشل تحميل البيانات' : 'Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!name.trim()) {
      newErrors.name = lang === 'ar' ? 'الاسم مطلوب' : 'Name is required';
    } else if (name.trim().length < 2) {
      newErrors.name = lang === 'ar' ? 'الاسم قصير جداً' : 'Name is too short';
    }

    // Check for duplicate names
    const duplicateName = customers.find(
      c => c.name.toLowerCase() === name.trim().toLowerCase()
    );
    if (duplicateName) {
      newErrors.name = lang === 'ar' ? 'العميل موجود بالفعل' : 'Customer already exists';
    }

    if (phone && phone.trim()) {
      // Basic phone validation
      const phoneRegex = /^[0-9+\-() ]{7,}$/;
      if (!phoneRegex.test(phone.trim())) {
        newErrors.phone = lang === 'ar' ? 'رقم الهاتف غير صحيح' : 'Invalid phone number';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      showToast(lang === 'ar' ? 'يرجى تصحيح الأخطاء' : 'Please fix the errors', 'error');
      return;
    }

    try {
      setSaving(true);
      await api.post('/api/products/customers/', {
        name: name.trim(), 
        phone: phone.trim() || null 
      });
      
      setName(''); 
      setPhone('');
      setErrors({});
      await fetchCustomers();
      showToast(
        lang === 'ar' ? `تم إضافة ${name.trim()} بنجاح` : `${name.trim()} added successfully`,
        'success'
      );
    } catch (err) {
      const errorMsg = err.response?.data?.error || err.response?.data?.message || 
        (lang === 'ar' ? 'فشل إضافة العميل' : 'Failed to add customer');
      showToast(errorMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  // Filter and sort customers
  const filteredCustomers = customers
    .filter(customer => 
      customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (customer.phone && customer.phone.includes(searchTerm))
    )
    .sort((a, b) => {
      switch (sortBy) {
        case 'name-asc': return a.name.localeCompare(b.name);
        case 'name-desc': return b.name.localeCompare(a.name);
        case 'debt-desc': return parseFloat(b.balance || 0) - parseFloat(a.balance || 0);
        case 'debt-asc': return parseFloat(a.balance || 0) - parseFloat(b.balance || 0);
        default: return 0;
      }
    });

  // Pagination
  const totalFiltered = filteredCustomers.length;
  const effectivePageSize = pageSize === 'all' ? totalFiltered : Math.min(pageSize, totalFiltered) || 1;
  const totalPages = pageSize === 'all' ? 1 : Math.ceil(totalFiltered / pageSize) || 1;
  const startIndex = (currentPage - 1) * (pageSize === 'all' ? totalFiltered : pageSize);
  const endIndex = pageSize === 'all' ? totalFiltered : Math.min(startIndex + pageSize, totalFiltered);
  const paginatedCustomers = filteredCustomers.slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, sortBy, pageSize]);

  // Clear expanded customer when changing pages
  useEffect(() => {
    setSelectedCustomer(null);
  }, [currentPage]);

  // Statistics
  const stats = {
    totalCustomers: customers.length,
    totalDebt: customers.reduce((sum, c) => sum + parseFloat(c.balance || 0), 0),
    customersWithDebt: customers.filter(c => parseFloat(c.balance) > 0).length,
    averageDebt: customers.length > 0 
      ? customers.reduce((sum, c) => sum + parseFloat(c.balance || 0), 0) / customers.length 
      : 0,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 border-4 border-[#3E2723] dark:border-red-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-gray-600 dark:text-white/70 font-medium">{lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${lang === 'ar' ? 'font-arabic' : ''}`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="max-w-7xl mx-auto space-y-6 px-4 py-8 pb-24">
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

        {/* Header */}
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 border border-black/10 dark:border-white/10 hover:shadow-xl transition-shadow duration-300">
          <div>
            <h1 className="font-black text-3xl sm:text-4xl text-[#1D1510] dark:text-white tracking-tight flex items-center gap-3">
              <span className="bg-[#556B2F] dark:bg-red-600 text-white p-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10">
                <i className="fas fa-users text-xl"></i>
              </span>
              {lang === 'ar' ? 'إدارة العملاء' : 'Customer Management'}
            </h1>
            <p className="text-gray-600 dark:text-white/60 font-bold mt-2">
              {lang === 'ar' ? 'عرض وإدارة معلومات العملاء والمديونيات' : 'View and manage customer information and debts'}
            </p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 hover:shadow-xl transition-all duration-300">
            <p className="text-xs text-gray-500 dark:text-white/50 font-black uppercase mb-2">
              {lang === 'ar' ? 'إجمالي العملاء' : 'Total Customers'}
            </p>
            <div className="flex items-end justify-between gap-4">
              <p className="text-3xl font-black text-[#1D1510] dark:text-white">{stats.totalCustomers}</p>
              <span className="bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-200 p-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10">
                <i className="fas fa-users"></i>
              </span>
            </div>
          </div>

          <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 hover:shadow-xl transition-all duration-300">
            <div className="flex items-center justify-between">
              <p className="text-xs text-gray-500 dark:text-white/50 font-black uppercase">
                {lang === 'ar' ? 'إجمالي الديون' : 'Total Outstanding'}
              </p>
              <span className="bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-200 px-3 py-1 rounded-full text-xs font-black border border-black/10 dark:border-white/10">
                {stats.customersWithDebt} {lang === 'ar' ? 'عميل' : 'customers'}
              </span>
            </div>
            <p className="text-3xl font-black text-red-600 dark:text-red-300 mt-3">{stats.totalDebt.toFixed(2)} EGP</p>
          </div>

          <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 hover:shadow-xl transition-all duration-300">
            <p className="text-xs text-gray-500 dark:text-white/50 font-black uppercase mb-2">
              {lang === 'ar' ? 'متوسط المديونية' : 'Average Debt'}
            </p>
            <div className="flex items-end justify-between gap-4">
              <p className="text-3xl font-black text-[#556B2F] dark:text-green-300">{stats.averageDebt.toFixed(2)} EGP</p>
              <span className="bg-purple-100 dark:bg-purple-500/15 text-purple-700 dark:text-purple-200 p-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10">
                <i className="fas fa-chart-bar"></i>
              </span>
            </div>
          </div>

          <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 hover:shadow-xl transition-all duration-300">
            <p className="text-xs text-gray-500 dark:text-white/50 font-black uppercase mb-2">
              {lang === 'ar' ? 'عملاء بلا ديون' : 'Debt-Free Customers'}
            </p>
            <div className="flex items-end justify-between gap-4">
              <p className="text-3xl font-black text-[#1D1510] dark:text-white">
                {customers.filter(c => parseFloat(c.balance) === 0).length}
              </p>
              <span className="bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-200 p-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10">
                <i className="fas fa-check-circle"></i>
              </span>
            </div>
          </div>
        </div>

        {/* Add Customer Form */}
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-8 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 mb-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-[#556B2F] dark:bg-red-600 p-3 rounded-2xl text-white shadow-lg border border-black/10 dark:border-white/10">
              <i className="fas fa-user-plus text-2xl"></i>
            </div>
            <div>
              <h3 className="font-black text-xl text-[#1D1510] dark:text-white">
                {lang === 'ar' ? 'إضافة عميل جديد' : 'Add New Customer'}
              </h3>
              <p className="text-sm text-gray-600 dark:text-white/60 font-bold">
                {lang === 'ar' ? 'سجل عميل جديد في النظام' : 'Register a new customer in the system'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAdd} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Name Input */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 font-black text-gray-700 dark:text-white/80">
                  <i className="fas fa-user text-[#556B2F]"></i>
                  {lang === 'ar' ? 'اسم العميل' : 'Customer Name'}
                  <span className="text-red-500">*</span>
                </label>
                <input 
                  className={`w-full p-4 border-2 rounded-2xl outline-none transition-all ${
                    errors.name 
                      ? 'border-red-300 bg-red-50 focus:ring-2 focus:ring-red-200' 
                      : 'border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/40'
                  }`}
                  placeholder={lang === 'ar' ? 'أدخل اسم العميل' : 'Enter customer name'} 
                  value={name} 
                  onChange={e => {
                    setName(e.target.value);
                    setErrors(prev => ({ ...prev, name: null }));
                  }}
                />

                {errors.name && (
                  <p className="text-red-500 text-sm flex items-center gap-2">
                    <i className="fas fa-exclamation-circle"></i>
                    {errors.name}
                  </p>
                )}
              </div>

              {/* Phone Input */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 font-black text-gray-700 dark:text-white/80">
                  <i className="fas fa-phone text-[#556B2F]"></i>
                  {lang === 'ar' ? 'رقم الهاتف' : 'Phone Number'}
                  <span className="text-gray-400 text-xs font-normal">({lang === 'ar' ? 'اختياري' : 'optional'})</span>
                </label>
                <input 
                  className={`w-full p-4 border-2 rounded-2xl outline-none transition-all ${
                    errors.phone 
                      ? 'border-red-300 bg-red-50 focus:ring-2 focus:ring-red-200' 
                      : 'border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/40'
                  }`}
                  placeholder={lang === 'ar' ? 'أدخل رقم الهاتف' : 'Enter phone number'} 
                  value={phone} 
                  onChange={e => {
                    setPhone(e.target.value);
                    setErrors(prev => ({ ...prev, phone: null }));
                  }}
                />

                {errors.phone && (
                  <p className="text-red-500 text-sm flex items-center gap-2">
                    <i className="fas fa-exclamation-circle"></i>
                    {errors.phone}
                  </p>
                )}
              </div>
            </div>

            <button 
              type="submit"
              disabled={saving}
              className="w-full md:w-auto bg-[#556B2F] dark:bg-red-600 text-white px-10 py-4 rounded-2xl font-black text-lg hover:bg-[#4A5F29] dark:hover:bg-red-700 transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 border border-black/10 dark:border-white/10"
            >
              {saving ? (
                <>
                  <i className="fas fa-spinner fa-spin"></i>
                  {lang === 'ar' ? 'جاري الحفظ...' : 'Saving...'}
                </>
              ) : (
                <>
                  <i className="fas fa-save"></i>
                  {lang === 'ar' ? 'حفظ العميل' : 'Save Customer'}
                </>
              )}
            </button>
          </form>
        </div>

        {/* Search and Filter */}
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Search */}
            <div className="relative">
              <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/40"></i>
              <input
                type="text"
                placeholder={lang === 'ar' ? 'بحث بالاسم أو رقم الهاتف...' : 'Search by name or phone...'}
                className="w-full pl-12 pr-4 py-3 bg-white dark:bg-white/5 border-2 border-gray-200 dark:border-white/15 rounded-2xl outline-none focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400 transition-all text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/40"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Sort */}
            <div className="relative">
              <i className="fas fa-sort absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/40"></i>
              <select
                className="w-full pl-12 pr-4 py-3 bg-white dark:bg-white/5 border-2 border-gray-200 dark:border-white/15 rounded-2xl outline-none focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400 transition-all appearance-none text-gray-900 dark:text-white"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="name-asc" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'الاسم (أ - ي)' : 'Name (A-Z)'}</option>
                <option value="name-desc" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'الاسم (ي - أ)' : 'Name (Z-A)'}</option>
                <option value="debt-desc" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'الأعلى ديناً' : 'Highest Debt'}</option>
                <option value="debt-asc" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'الأقل ديناً' : 'Lowest Debt'}</option>
              </select>
            </div>
          </div>

          {searchTerm && (
            <div className="mt-4 flex items-center gap-2 text-sm text-gray-600 dark:text-white/70 font-bold">
              <i className="fas fa-info-circle"></i>
              <span>
                {lang === 'ar' ? 'عرض' : 'Showing'} {filteredCustomers.length} {lang === 'ar' ? 'من' : 'of'} {customers.length} {lang === 'ar' ? 'عميل' : 'customers'}
              </span>
              <button
                onClick={() => setSearchTerm('')}
                className="ml-auto text-[#556B2F] dark:text-green-300 hover:underline font-black"
              >
                {lang === 'ar' ? 'إعادة تعيين' : 'Clear search'}
              </button>
            </div>
          )}
        </div>

        {/* Customers Table */}
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] rounded-3xl shadow-xl border border-black/10 dark:border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#3E2723] text-white text-center">
                <tr>
                  <th className="p-5 text-left font-black">
                    <i className="fas fa-user mr-2"></i>
                    {lang === 'ar' ? 'اسم العميل' : 'Customer Name'}
                  </th>

                  <th className="p-5 text-left font-black">
                    <i className="fas fa-phone mr-2"></i>
                    {lang === 'ar' ? 'رقم الهاتف' : 'Phone Number'}
                  </th>
                  <th className="p-5 text-center font-black">
                    <i className="fas fa-shopping-cart mr-2"></i>
                    {lang === 'ar' ? 'عدد الطلبات' : 'Orders'}
                  </th>
                  <th className="p-5 text-right font-black">
                    <i className="fas fa-dollar-sign mr-2"></i>
                    {lang === 'ar' ? 'المديونية' : 'Debt Balance'}
                  </th>
                  <th className="p-5 text-center font-black">
                    <i className="fas fa-cog mr-2"></i>
                    {lang === 'ar' ? 'إجراءات' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/10">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="p-12 text-center">
                      <div className="text-gray-400 dark:text-white/60 space-y-3">
                        <i className="fas fa-users-slash text-6xl"></i>
                        <p className="font-bold text-lg">
                          {searchTerm 
                            ? (lang === 'ar' ? 'لا توجد نتائج' : 'No results found')
                            : (lang === 'ar' ? 'لا يوجد عملاء' : 'No customers yet')}
                        </p>
                        <p className="text-sm">
                          {searchTerm
                            ? (lang === 'ar' ? 'جرب تغيير معايير البحث' : 'Try changing your search criteria')
                            : (lang === 'ar' ? 'ابدأ بإضافة عميل جديد' : 'Start by adding a new customer')}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedCustomers.map((customer) => (
                    <React.Fragment key={customer.id}>
                      <tr 
                        className={`hover:bg-black/5 dark:hover:bg-white/5 transition-all cursor-pointer ${selectedCustomer === customer.id ? 'bg-black/5 dark:bg-white/10' : ''}`}
                        onClick={() => setSelectedCustomer(selectedCustomer === customer.id ? null : customer.id)}
                      >
                        <td className="p-5">
                          <div className="flex items-center gap-3">
                            <div className="bg-[#556B2F] dark:bg-red-600 text-white w-12 h-12 rounded-full flex items-center justify-center font-black text-lg border border-black/10 dark:border-white/10">
                              {customer.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-black text-[#1D1510] dark:text-white text-lg">{customer.name}</p>
                              <p className="text-xs text-gray-500 dark:text-white/50 font-bold">
                                {lang === 'ar' ? 'عميل رقم' : 'Customer'} #{customer.id}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="p-5">
                          {customer.phone ? (
                            <div className="flex items-center gap-2 text-gray-600 dark:text-white/70">
                              <i className="fas fa-phone-alt text-[#556B2F] dark:text-green-300"></i>
                              <span className="font-bold">{customer.phone}</span>
                            </div>
                          ) : (
                            <span className="text-gray-400 dark:text-white/50 italic text-sm">
                              {lang === 'ar' ? 'غير متوفر' : 'Not provided'}
                            </span>
                          )}
                        </td>

                        <td className="p-5 text-center">
                          <span className="bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-200 px-4 py-2 rounded-full font-black text-sm border border-black/5 dark:border-white/10">
                            {customer.orders?.length || 0}
                          </span>
                        </td>

                        <td className="p-5 text-right">
                          <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-black text-lg ${
                            parseFloat(customer.balance) > 0 
                              ? 'bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-200 border border-red-200 dark:border-red-500/20' 
                              : 'bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-200 border border-green-200 dark:border-green-500/20'
                          }`}>
                            {parseFloat(customer.balance) > 0 && <i className="fas fa-exclamation-triangle text-sm"></i>}
                            {parseFloat(customer.balance) === 0 && <i className="fas fa-check-circle text-sm"></i>}
                            {parseFloat(customer.balance).toFixed(2)} 
                            <span className="text-xs font-medium">EGP</span>
                          </div>
                        </td>
                        <td className="p-5 text-center">
                          <button 
                            className="bg-white dark:bg-white/5 hover:bg-[#3E2723] dark:hover:bg-white/10 hover:text-white px-6 py-2 rounded-xl font-black transition-all duration-300 text-sm shadow-sm border border-black/10 dark:border-white/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCustomer(selectedCustomer === customer.id ? null : customer.id);
                            }}
                          >
                            <i className={`fas ${selectedCustomer === customer.id ? 'fa-chevron-up' : 'fa-chevron-down'} mr-2`}></i>
                            {selectedCustomer === customer.id 
                              ? (lang === 'ar' ? 'إخفاء' : 'Hide') 
                              : (lang === 'ar' ? 'عرض' : 'View')}
                          </button>
                        </td>
                      </tr>
                      {/* Expanded details - inline dropdown below the row */}
                      {selectedCustomer === customer.id && (
                        <tr className="bg-black/5 dark:bg-white/5">
                          <td colSpan="5" className="p-6 border-t-0 border-b border-black/10 dark:border-white/10">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-in">
                              <div className="bg-white/70 dark:bg-white/5 p-6 rounded-3xl shadow-sm border border-black/10 dark:border-white/10">
                                <h4 className="font-black text-lg text-[#1D1510] dark:text-white mb-4 flex items-center gap-2">
                                  <i className="fas fa-info-circle text-[#556B2F] dark:text-green-300"></i>
                                  {lang === 'ar' ? 'معلومات العميل' : 'Customer Information'}
                                </h4>
                                <div className="space-y-3">
                                  <div className="flex justify-between items-center p-3 bg-black/5 dark:bg-white/10 rounded-2xl border border-black/5 dark:border-white/10">
                                    <span className="text-sm text-gray-600 dark:text-white/70 font-bold">{lang === 'ar' ? 'إجمالي الطلبات:' : 'Total Orders:'}</span>
                                    <span className="font-black text-[#1D1510] dark:text-white">{customer.orders?.length || 0}</span>
                                  </div>
                                  <div className="flex justify-between items-center p-3 bg-black/5 dark:bg-white/10 rounded-2xl border border-black/5 dark:border-white/10">
                                    <span className="text-sm text-gray-600 dark:text-white/70 font-bold">{lang === 'ar' ? 'المديونية الحالية:' : 'Current Debt:'}</span>
                                    <span className={`font-black ${parseFloat(customer.balance) > 0 ? 'text-red-600 dark:text-red-300' : 'text-green-600 dark:text-green-300'}`}>
                                      {parseFloat(customer.balance).toFixed(2)} EGP
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <div className="bg-white/70 dark:bg-white/5 p-6 rounded-3xl shadow-sm border border-black/10 dark:border-white/10">
                                <h4 className="font-black text-lg text-[#1D1510] dark:text-white mb-4 flex items-center gap-2">
                                  <i className="fas fa-history text-[#556B2F] dark:text-green-300"></i>
                                  {lang === 'ar' ? 'آخر الطلبات' : 'Recent Orders'}
                                </h4>
                                {customer.orders && customer.orders.length > 0 ? (
                                  <div className="space-y-2 max-h-40 overflow-y-auto">
                                    {customer.orders.slice(0, 5).map((order, idx) => (
                                      <div key={idx} className="flex justify-between items-center p-3 bg-black/5 dark:bg-white/10 rounded-2xl hover:bg-black/10 dark:hover:bg-white/15 transition-colors border border-black/5 dark:border-white/10">
                                        <span className="text-sm font-bold text-gray-700 dark:text-white/80">
                                          {order.date} - {order.coffee_name}
                                        </span>
                                        <span className="font-black text-[#556B2F] dark:text-green-300">{parseFloat(order.total_amount).toFixed(2)} EGP</span>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-gray-400 dark:text-white/60 text-center py-8">
                                    {lang === 'ar' ? 'لا توجد طلبات بعد' : 'No orders yet'}
                                  </p>
                                )}
                              </div>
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

          {/* Pagination */}
          {filteredCustomers.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 sm:p-6 border-t border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5">
              <div className="flex items-center gap-4 flex-wrap">
                <span className="text-sm text-gray-600 dark:text-white/70 font-bold">
                  {lang === 'ar' ? 'عرض' : 'Show'}
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                    className="mx-2 px-3 py-1.5 border-2 border-gray-200 dark:border-white/15 rounded-xl bg-white dark:bg-white/5 font-black text-gray-700 dark:text-white outline-none focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400"
                  >
                    <option value={5} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">5</option>
                    <option value={10} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">10</option>
                    <option value={25} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">25</option>
                    <option value={50} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">50</option>
                    <option value="all" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'الكل' : 'All'}</option>
                  </select>
                  {lang === 'ar' ? 'في الصفحة' : 'per page'}
                </span>
                <span className="text-sm text-gray-600 dark:text-white/70 font-bold">
                  {lang === 'ar' ? 'عرض' : 'Showing'} {startIndex + 1}-{Math.min(endIndex, totalFiltered)} {lang === 'ar' ? 'من' : 'of'} {totalFiltered}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-[#1D1510] dark:text-white">
                  {lang === 'ar' ? 'صفحة' : 'Page'} {currentPage} {lang === 'ar' ? 'من' : 'of'} {totalPages}
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-white/5 border-2 border-gray-200 dark:border-white/15 font-black text-gray-700 dark:text-white hover:bg-[#3E2723] dark:hover:bg-white/10 hover:text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <i className="fas fa-chevron-left"></i>
                  </button>
                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage >= totalPages}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-white/5 border-2 border-gray-200 dark:border-white/15 font-black text-gray-700 dark:text-white hover:bg-[#3E2723] dark:hover:bg-white/10 hover:text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <i className="fas fa-chevron-right"></i>
                  </button>
                </div>
              </div>
            </div>
          )}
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
            from { opacity: 0; }
            to { opacity: 1; }
          }
          .animate-fade-in {
            animation: fade-in 0.2s ease-out;
          }
        `}</style>
      </div>
    </div>
  );
};

export default Customers;