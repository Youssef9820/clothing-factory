import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_BASE = 'http://127.0.0.1:8000/api/products';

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

  useEffect(() => { fetchCustomers(); }, []);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE}/customers/`);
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
      await axios.post(`${API_BASE}/customers/`, { 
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
          <div className="w-16 h-16 border-4 border-[#556B2F] border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-gray-600 font-medium">{lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}</p>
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

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-black text-[#3E2723] mb-2">
          {lang === 'ar' ? 'إدارة العملاء' : 'Customer Management'}
        </h1>
        <p className="text-gray-500">
          {lang === 'ar' ? 'عرض وإدارة معلومات العملاء والمديونيات' : 'View and manage customer information and debts'}
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
          <div className="flex items-center justify-between mb-3">
            <i className="fas fa-users text-3xl opacity-80"></i>
          </div>
          <p className="text-xs font-bold opacity-90 uppercase mb-1">
            {lang === 'ar' ? 'إجمالي العملاء' : 'Total Customers'}
          </p>
          <p className="text-4xl font-black">{stats.totalCustomers}</p>
        </div>

        <div className="bg-gradient-to-br from-red-500 to-red-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
          <div className="flex items-center justify-between mb-3">
            <i className="fas fa-hand-holding-dollar text-3xl opacity-80"></i>
            <div className="bg-white/20 px-3 py-1 rounded-full text-xs font-bold">
              {stats.customersWithDebt} {lang === 'ar' ? 'عميل' : 'customers'}
            </div>
          </div>
          <p className="text-xs font-bold opacity-90 uppercase mb-1">
            {lang === 'ar' ? 'إجمالي الديون' : 'Total Outstanding'}
          </p>
          <p className="text-3xl font-black">{stats.totalDebt.toFixed(2)} EGP</p>
        </div>

        <div className="bg-gradient-to-br from-purple-500 to-purple-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
          <div className="flex items-center justify-between mb-3">
            <i className="fas fa-chart-bar text-3xl opacity-80"></i>
          </div>
          <p className="text-xs font-bold opacity-90 uppercase mb-1">
            {lang === 'ar' ? 'متوسط المديونية' : 'Average Debt'}
          </p>
          <p className="text-3xl font-black">{stats.averageDebt.toFixed(2)} EGP</p>
        </div>

        <div className="bg-gradient-to-br from-green-500 to-green-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
          <div className="flex items-center justify-between mb-3">
            <i className="fas fa-check-circle text-3xl opacity-80"></i>
          </div>
          <p className="text-xs font-bold opacity-90 uppercase mb-1">
            {lang === 'ar' ? 'عملاء بلا ديون' : 'Debt-Free Customers'}
          </p>
          <p className="text-3xl font-black">
            {customers.filter(c => parseFloat(c.balance) === 0).length}
          </p>
        </div>
      </div>

      {/* Add Customer Form */}
      <div className="bg-white p-8 rounded-3xl shadow-lg border-2 border-gray-100 mb-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-gradient-to-br from-[#556B2F] to-green-600 p-3 rounded-xl text-white">
            <i className="fas fa-user-plus text-2xl"></i>
          </div>
          <div>
            <h3 className="font-black text-xl text-[#3E2723]">
              {lang === 'ar' ? 'إضافة عميل جديد' : 'Add New Customer'}
            </h3>
            <p className="text-sm text-gray-500">
              {lang === 'ar' ? 'سجل عميل جديد في النظام' : 'Register a new customer in the system'}
            </p>
          </div>
        </div>

        <form onSubmit={handleAdd} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Name Input */}
            <div className="space-y-2">
              <label className="flex items-center gap-2 font-bold text-gray-700">
                <i className="fas fa-user text-[#556B2F]"></i>
                {lang === 'ar' ? 'اسم العميل' : 'Customer Name'}
                <span className="text-red-500">*</span>
              </label>
              <input 
                className={`w-full p-4 border-2 rounded-2xl outline-none transition-all ${
                  errors.name 
                    ? 'border-red-300 bg-red-50 focus:ring-2 focus:ring-red-200' 
                    : 'border-gray-200 bg-gray-50 focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F]'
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
              <label className="flex items-center gap-2 font-bold text-gray-700">
                <i className="fas fa-phone text-[#556B2F]"></i>
                {lang === 'ar' ? 'رقم الهاتف' : 'Phone Number'}
                <span className="text-gray-400 text-xs font-normal">({lang === 'ar' ? 'اختياري' : 'optional'})</span>
              </label>
              <input 
                className={`w-full p-4 border-2 rounded-2xl outline-none transition-all ${
                  errors.phone 
                    ? 'border-red-300 bg-red-50 focus:ring-2 focus:ring-red-200' 
                    : 'border-gray-200 bg-gray-50 focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F]'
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
            className="w-full md:w-auto bg-gradient-to-r from-[#556B2F] to-green-600 text-white px-10 py-4 rounded-2xl font-black text-lg hover:from-green-600 hover:to-[#556B2F] transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105 flex items-center justify-center gap-3"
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
      <div className="bg-white p-6 rounded-3xl shadow-lg border-2 border-gray-100 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Search */}
          <div className="relative">
            <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></i>
            <input
              type="text"
              placeholder={lang === 'ar' ? 'بحث بالاسم أو رقم الهاتف...' : 'Search by name or phone...'}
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
              <option value="debt-desc">{lang === 'ar' ? 'الأعلى ديناً' : 'Highest Debt'}</option>
              <option value="debt-asc">{lang === 'ar' ? 'الأقل ديناً' : 'Lowest Debt'}</option>
            </select>
          </div>
        </div>

        {searchTerm && (
          <div className="mt-4 flex items-center gap-2 text-sm text-gray-600">
            <i className="fas fa-info-circle"></i>
            <span>
              {lang === 'ar' ? 'عرض' : 'Showing'} {filteredCustomers.length} {lang === 'ar' ? 'من' : 'of'} {customers.length} {lang === 'ar' ? 'عميل' : 'customers'}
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

      {/* Customers Table */}
      <div className="bg-white rounded-3xl shadow-xl border-2 border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gradient-to-r from-[#3E2723] to-[#4a312d] text-white">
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
                <th className="p-5 text-right font-black bg-red-600">
                  <i className="fas fa-dollar-sign mr-2"></i>
                  {lang === 'ar' ? 'المديونية' : 'Debt Balance'}
                </th>
                <th className="p-5 text-center font-black">
                  <i className="fas fa-cog mr-2"></i>
                  {lang === 'ar' ? 'إجراءات' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-12 text-center">
                    <div className="text-gray-400 space-y-3">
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
                filteredCustomers.map((customer, idx) => (
                  <tr 
                    key={customer.id} 
                    className="hover:bg-gray-50 transition-all cursor-pointer"
                    onClick={() => setSelectedCustomer(selectedCustomer === customer.id ? null : customer.id)}
                  >
                    <td className="p-5">
                      <div className="flex items-center gap-3">
                        <div className="bg-gradient-to-br from-[#556B2F] to-green-600 text-white w-12 h-12 rounded-full flex items-center justify-center font-black text-lg">
                          {customer.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-black text-[#3E2723] text-lg">{customer.name}</p>
                          <p className="text-xs text-gray-500">
                            {lang === 'ar' ? 'عميل رقم' : 'Customer'} #{customer.id}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-5">
                      {customer.phone ? (
                        <div className="flex items-center gap-2 text-gray-600">
                          <i className="fas fa-phone-alt text-[#556B2F]"></i>
                          <span className="font-medium">{customer.phone}</span>
                        </div>
                      ) : (
                        <span className="text-gray-400 italic text-sm">
                          {lang === 'ar' ? 'غير متوفر' : 'Not provided'}
                        </span>
                      )}
                    </td>
                    <td className="p-5 text-center">
                      <span className="bg-blue-100 text-blue-700 px-4 py-2 rounded-full font-bold text-sm">
                        {customer.orders?.length || 0}
                      </span>
                    </td>
                    <td className="p-5 text-right">
                      <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-black text-lg ${
                        parseFloat(customer.balance) > 0 
                          ? 'bg-red-100 text-red-700 border-2 border-red-200' 
                          : 'bg-green-100 text-green-700 border-2 border-green-200'
                      }`}>
                        {parseFloat(customer.balance) > 0 && <i className="fas fa-exclamation-triangle text-sm"></i>}
                        {parseFloat(customer.balance) === 0 && <i className="fas fa-check-circle text-sm"></i>}
                        {parseFloat(customer.balance).toFixed(2)} 
                        <span className="text-xs font-medium">EGP</span>
                      </div>
                    </td>
                    <td className="p-5 text-center">
                      <button 
                        className="bg-gradient-to-r from-gray-100 to-gray-200 hover:from-[#3E2723] hover:to-[#556B2F] hover:text-white px-6 py-2 rounded-xl font-bold transition-all duration-300 text-sm transform hover:scale-105 shadow-md"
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
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Expanded Customer Details */}
        {selectedCustomer && filteredCustomers.find(c => c.id === selectedCustomer) && (
          <div className="bg-gradient-to-br from-gray-50 to-blue-50/30 p-8 border-t-2 border-gray-200">
            {(() => {
              const customer = filteredCustomers.find(c => c.id === selectedCustomer);
              return (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Customer Info */}
                  <div className="bg-white p-6 rounded-3xl shadow-lg border-2 border-gray-200">
                    <h4 className="font-black text-lg text-[#3E2723] mb-4 flex items-center gap-2">
                      <i className="fas fa-info-circle text-[#556B2F]"></i>
                      {lang === 'ar' ? 'معلومات العميل' : 'Customer Information'}
                    </h4>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center p-3 bg-gray-50 rounded-xl">
                        <span className="text-sm text-gray-600">{lang === 'ar' ? 'إجمالي الطلبات:' : 'Total Orders:'}</span>
                        <span className="font-black text-[#3E2723]">{customer.orders?.length || 0}</span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-gray-50 rounded-xl">
                        <span className="text-sm text-gray-600">{lang === 'ar' ? 'المديونية الحالية:' : 'Current Debt:'}</span>
                        <span className={`font-black ${parseFloat(customer.balance) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                          {parseFloat(customer.balance).toFixed(2)} EGP
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Recent Orders */}
                  <div className="bg-white p-6 rounded-3xl shadow-lg border-2 border-gray-200">
                    <h4 className="font-black text-lg text-[#3E2723] mb-4 flex items-center gap-2">
                      <i className="fas fa-history text-[#556B2F]"></i>
                      {lang === 'ar' ? 'آخر الطلبات' : 'Recent Orders'}
                    </h4>
                    {customer.orders && customer.orders.length > 0 ? (
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {customer.orders.slice(0, 5).map((order, idx) => (
                          <div key={idx} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors">
                            <span className="text-sm font-bold text-gray-700">
                              {order.date} - {order.coffee_name}
                            </span>
                            <span className="font-black text-[#556B2F]">{parseFloat(order.total_amount).toFixed(2)} EGP</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-gray-400 text-center py-8">
                        {lang === 'ar' ? 'لا توجد طلبات بعد' : 'No orders yet'}
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}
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
      `}</style>
    </div>
  );
};

export default Customers;