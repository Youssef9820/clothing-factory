import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_BASE = 'http://127.0.0.1:8000/api/products';

const SalesHistory = ({ lang }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState({});
  const [processingPayment, setProcessingPayment] = useState(null);
  const [toast, setToast] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('date-desc');

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE}/customers/`);
      const allOrders = res.data.flatMap(c => c.orders);
      setOrders(allOrders.sort((a, b) => b.id - a.id));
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

  const handleSettlePayment = async (orderId) => {
    const amount = paymentAmount[orderId];
    const order = orders.find(o => o.id === orderId);
    
    // Validation
    if (!amount || amount <= 0) {
      showToast(lang === 'ar' ? 'يرجى إدخال مبلغ صحيح' : 'Please enter a valid amount', 'error');
      return;
    }

    if (parseFloat(amount) > parseFloat(order.remaining_debt)) {
      showToast(
        lang === 'ar' 
          ? `المبلغ أكبر من المتبقي (${order.remaining_debt})` 
          : `Amount exceeds remaining debt (${order.remaining_debt})`, 
        'error'
      );
      return;
    }

    try {
      setProcessingPayment(orderId);
      await axios.post(`${API_BASE}/settle-customer-payment/`, {
        sales_order_id: orderId,
        amount: parseFloat(amount)
      });
      
      setPaymentAmount({ ...paymentAmount, [orderId]: '' });
      await fetchOrders();
      showToast(
        lang === 'ar' 
          ? `تم تحصيل ${amount} بنجاح` 
          : `Successfully collected ${amount}`, 
        'success'
      );
    } catch (err) {
      const errorMsg = err.response?.data?.error || err.response?.data?.message || 
        (lang === 'ar' ? 'فشل تحصيل المبلغ' : 'Failed to process payment');
      showToast(errorMsg, 'error');
    } finally {
      setProcessingPayment(null);
    }
  };

  const handleQuickPayFull = (orderId) => {
    const order = orders.find(o => o.id === orderId);
    setPaymentAmount({ ...paymentAmount, [orderId]: order.remaining_debt });
  };

  // Filtering and sorting
  const filteredOrders = orders
    .filter(order => {
      const matchesSearch = order.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           order.id.toString().includes(searchTerm);
      const matchesStatus = filterStatus === 'all' || order.status === filterStatus;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'date-desc': return b.id - a.id;
        case 'date-asc': return a.id - b.id;
        case 'total-desc': return parseFloat(b.total_amount) - parseFloat(a.total_amount);
        case 'total-asc': return parseFloat(a.total_amount) - parseFloat(b.total_amount);
        case 'profit-desc': return parseFloat(b.profit) - parseFloat(a.profit);
        case 'debt-desc': return parseFloat(b.remaining_debt) - parseFloat(a.remaining_debt);
        default: return 0;
      }
    });

  // Stats calculations
  const stats = {
    totalRevenue: orders.reduce((sum, o) => sum + parseFloat(o.total_amount), 0),
    totalProfit: orders.reduce((sum, o) => sum + parseFloat(o.profit), 0),
    totalDebt: orders.reduce((sum, o) => sum + parseFloat(o.remaining_debt), 0),
    paidOrders: orders.filter(o => o.status === 'paid').length,
    partialOrders: orders.filter(o => o.status === 'partial').length,
    unpaidOrders: orders.filter(o => o.status === 'unpaid').length,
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
          {lang === 'ar' ? 'سجل المبيعات' : 'Sales History'}
        </h1>
        <p className="text-gray-500">
          {lang === 'ar' ? 'عرض وإدارة جميع الفواتير والمدفوعات' : 'View and manage all invoices and payments'}
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
          <div className="flex items-center justify-between mb-3">
            <i className="fas fa-chart-line text-3xl opacity-80"></i>
            <div className="bg-white/20 px-3 py-1 rounded-full text-xs font-bold">
              {orders.length} {lang === 'ar' ? 'فاتورة' : 'invoices'}
            </div>
          </div>
          <p className="text-xs font-bold opacity-90 uppercase mb-1">
            {lang === 'ar' ? 'إجمالي المبيعات' : 'Total Revenue'}
          </p>
          <p className="text-3xl font-black">{stats.totalRevenue.toFixed(2)} EGP</p>
        </div>

        <div className="bg-gradient-to-br from-green-500 to-green-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
          <div className="flex items-center justify-between mb-3">
            <i className="fas fa-coins text-3xl opacity-80"></i>
            <div className="bg-white/20 px-3 py-1 rounded-full text-xs font-bold">
              {((stats.totalProfit / stats.totalRevenue) * 100).toFixed(1)}%
            </div>
          </div>
          <p className="text-xs font-bold opacity-90 uppercase mb-1">
            {lang === 'ar' ? 'صافي الأرباح' : 'Net Profit'}
          </p>
          <p className="text-3xl font-black">+{stats.totalProfit.toFixed(2)} EGP</p>
        </div>

        <div className="bg-gradient-to-br from-red-500 to-red-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
          <div className="flex items-center justify-between mb-3">
            <i className="fas fa-exclamation-triangle text-3xl opacity-80"></i>
            <div className="bg-white/20 px-3 py-1 rounded-full text-xs font-bold">
              {stats.unpaidOrders + stats.partialOrders} {lang === 'ar' ? 'معلقة' : 'pending'}
            </div>
          </div>
          <p className="text-xs font-bold opacity-90 uppercase mb-1">
            {lang === 'ar' ? 'إجمالي الديون' : 'Total Debts'}
          </p>
          <p className="text-3xl font-black">{stats.totalDebt.toFixed(2)} EGP</p>
        </div>

        <div className="bg-gradient-to-br from-purple-500 to-purple-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
          <div className="flex items-center justify-between mb-3">
            <i className="fas fa-check-circle text-3xl opacity-80"></i>
            <div className="bg-white/20 px-3 py-1 rounded-full text-xs font-bold">
              {stats.paidOrders} / {orders.length}
            </div>
          </div>
          <p className="text-xs font-bold opacity-90 uppercase mb-1">
            {lang === 'ar' ? 'معدل الدفع' : 'Payment Rate'}
          </p>
          <p className="text-3xl font-black">
            {orders.length > 0 ? ((stats.paidOrders / orders.length) * 100).toFixed(1) : 0}%
          </p>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="bg-white p-6 rounded-3xl shadow-lg border-2 border-gray-100 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Search */}
          <div className="relative">
            <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></i>
            <input
              type="text"
              placeholder={lang === 'ar' ? 'بحث بالعميل أو رقم الفاتورة...' : 'Search by customer or invoice #...'}
              className="w-full pl-12 pr-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-2xl outline-none focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F] transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Status Filter */}
          <div className="relative">
            <i className="fas fa-filter absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></i>
            <select
              className="w-full pl-12 pr-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-2xl outline-none focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F] transition-all appearance-none"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="all">{lang === 'ar' ? 'كل الحالات' : 'All Status'}</option>
              <option value="paid">{lang === 'ar' ? 'مدفوع' : 'Paid'}</option>
              <option value="partial">{lang === 'ar' ? 'دفع جزئي' : 'Partial'}</option>
              <option value="unpaid">{lang === 'ar' ? 'آجل' : 'Unpaid'}</option>
            </select>
          </div>

          {/* Sort */}
          <div className="relative">
            <i className="fas fa-sort absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></i>
            <select
              className="w-full pl-12 pr-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-2xl outline-none focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F] transition-all appearance-none"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="date-desc">{lang === 'ar' ? 'الأحدث أولاً' : 'Newest First'}</option>
              <option value="date-asc">{lang === 'ar' ? 'الأقدم أولاً' : 'Oldest First'}</option>
              <option value="total-desc">{lang === 'ar' ? 'الأعلى قيمة' : 'Highest Total'}</option>
              <option value="total-asc">{lang === 'ar' ? 'الأقل قيمة' : 'Lowest Total'}</option>
              <option value="profit-desc">{lang === 'ar' ? 'الأعلى ربحاً' : 'Highest Profit'}</option>
              <option value="debt-desc">{lang === 'ar' ? 'الأعلى ديناً' : 'Highest Debt'}</option>
            </select>
          </div>
        </div>

        {(searchTerm || filterStatus !== 'all') && (
          <div className="mt-4 flex items-center gap-2 text-sm text-gray-600">
            <i className="fas fa-info-circle"></i>
            <span>
              {lang === 'ar' ? 'عرض' : 'Showing'} {filteredOrders.length} {lang === 'ar' ? 'من' : 'of'} {orders.length} {lang === 'ar' ? 'فاتورة' : 'invoices'}
            </span>
            <button
              onClick={() => {
                setSearchTerm('');
                setFilterStatus('all');
              }}
              className="ml-auto text-[#556B2F] hover:underline font-bold"
            >
              {lang === 'ar' ? 'إعادة تعيين' : 'Reset filters'}
            </button>
          </div>
        )}
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-3xl shadow-xl border-2 border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gradient-to-r from-[#3E2723] to-[#4a312d] text-white">
              <tr>
                <th className="p-4 text-left font-black">
                  <i className="fas fa-hashtag mr-2"></i>
                  {lang === 'ar' ? 'رقم الفاتورة' : 'Invoice #'}
                </th>
                <th className="p-4 text-left font-black">
                  <i className="fas fa-calendar mr-2"></i>
                  {lang === 'ar' ? 'التاريخ' : 'Date'}
                </th>
                <th className="p-4 text-left font-black">
                  <i className="fas fa-user mr-2"></i>
                  {lang === 'ar' ? 'العميل' : 'Customer'}
                </th>
                <th className="p-4 text-right font-black">
                  <i className="fas fa-dollar-sign mr-2"></i>
                  {lang === 'ar' ? 'الإجمالي' : 'Total'}
                </th>
                <th className="p-4 text-right font-black bg-[#556B2F]">
                  <i className="fas fa-chart-line mr-2"></i>
                  {lang === 'ar' ? 'الربح' : 'Profit'}
                </th>
                <th className="p-4 text-center font-black">
                  <i className="fas fa-info-circle mr-2"></i>
                  {lang === 'ar' ? 'الحالة' : 'Status'}
                </th>
                <th className="p-4 text-center font-black">
                  <i className="fas fa-cog mr-2"></i>
                  {lang === 'ar' ? 'إجراءات' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-12 text-center">
                    <div className="text-gray-400 space-y-3">
                      <i className="fas fa-inbox text-6xl"></i>
                      <p className="font-bold text-lg">
                        {lang === 'ar' ? 'لا توجد فواتير' : 'No invoices found'}
                      </p>
                      <p className="text-sm">
                        {searchTerm || filterStatus !== 'all'
                          ? (lang === 'ar' ? 'جرب تغيير معايير البحث' : 'Try changing your search criteria')
                          : (lang === 'ar' ? 'ابدأ بإنشاء فاتورة جديدة' : 'Start by creating a new invoice')}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredOrders.map(order => (
                  <React.Fragment key={order.id}>
                    <tr className={`hover:bg-gray-50 transition-all ${
                      expandedOrder === order.id ? 'bg-blue-50/50' : ''
                    }`}>
                      <td className="p-4">
                        <span className="font-black text-[#3E2723] bg-gray-100 px-3 py-1 rounded-full text-sm">
                          INV-{order.id}
                        </span>
                      </td>
                      <td className="p-4 font-medium text-gray-600">
                        <i className="fas fa-calendar-day mr-2 text-gray-400"></i>
                        {order.date}
                      </td>
                      <td className="p-4 font-bold text-[#3E2723]">{order.customer_name}</td>
                      <td className="p-4 text-right font-black text-lg">
                        {parseFloat(order.total_amount).toFixed(2)} 
                        <span className="text-xs text-gray-500 ml-1">EGP</span>
                      </td>
                      <td className="p-4 text-right font-black text-[#556B2F] text-lg">
                        +{parseFloat(order.profit).toFixed(2)}
                        <span className="text-xs text-gray-500 ml-1">EGP</span>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-black uppercase ${
                          order.status === 'paid' 
                            ? 'bg-green-100 text-green-700 border-2 border-green-200' : 
                          order.status === 'partial' 
                            ? 'bg-blue-100 text-blue-700 border-2 border-blue-200' 
                            : 'bg-red-100 text-red-700 border-2 border-red-200'
                        }`}>
                          <i className={`fas ${
                            order.status === 'paid' ? 'fa-check-circle' :
                            order.status === 'partial' ? 'fa-clock' :
                            'fa-exclamation-circle'
                          }`}></i>
                          {lang === 'ar' 
                            ? (order.status === 'paid' ? 'مدفوع' : order.status === 'partial' ? 'جزئي' : 'آجل') 
                            : order.status}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <button 
                          onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
                          className="bg-gradient-to-r from-gray-100 to-gray-200 hover:from-[#3E2723] hover:to-[#556B2F] hover:text-white px-6 py-2 rounded-xl font-bold transition-all duration-300 text-sm transform hover:scale-105 shadow-md"
                        >
                          <i className={`fas ${expandedOrder === order.id ? 'fa-chevron-up' : 'fa-chevron-down'} mr-2`}></i>
                          {expandedOrder === order.id 
                            ? (lang === 'ar' ? 'إغلاق' : 'Close') 
                            : (lang === 'ar' ? 'التفاصيل' : 'Details')}
                        </button>
                      </td>
                    </tr>

                    {/* EXPANDED DETAILS PANEL */}
                    {expandedOrder === order.id && (
                      <tr className="bg-gradient-to-br from-gray-50 to-blue-50/30">
                        <td colSpan="7" className="p-8">
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            
                            {/* Payment Collection Section */}
                            <div className="bg-white p-6 rounded-3xl shadow-lg border-2 border-gray-200">
                              <div className="flex items-center gap-3 mb-6 pb-4 border-b-2 border-gray-200">
                                <div className="bg-gradient-to-br from-green-500 to-green-600 p-3 rounded-xl text-white">
                                  <i className="fas fa-hand-holding-usd text-2xl"></i>
                                </div>
                                <div>
                                  <h5 className="font-black text-lg text-[#3E2723]">
                                    {lang === 'ar' ? 'تحصيل المديونية' : 'Debt Collection'}
                                  </h5>
                                  <p className="text-xs text-gray-500">
                                    {lang === 'ar' ? 'إدارة المدفوعات المتبقية' : 'Manage remaining payments'}
                                  </p>
                                </div>
                              </div>

                              <div className="space-y-6">
                                {/* Remaining Debt Display */}
                                <div className="bg-gradient-to-br from-gray-50 to-gray-100 p-6 rounded-2xl border-2 border-gray-200">
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <p className="text-xs font-bold text-gray-500 uppercase mb-2">
                                        {lang === 'ar' ? 'المبلغ المتبقي' : 'Remaining Balance'}
                                      </p>
                                      <p className={`text-4xl font-black ${
                                        order.remaining_debt > 0 ? 'text-red-600' : 'text-green-600'
                                      }`}>
                                        {parseFloat(order.remaining_debt).toFixed(2)}
                                        <span className="text-lg text-gray-500 ml-2">EGP</span>
                                      </p>
                                    </div>
                                    {order.remaining_debt === 0 && (
                                      <div className="bg-green-500 text-white p-4 rounded-full">
                                        <i className="fas fa-check text-2xl"></i>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Payment Input Section */}
                                {order.remaining_debt > 0 && (
                                  <div className="space-y-4">
                                    <div className="flex gap-3">
                                      <div className="flex-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase mb-2 block">
                                          {lang === 'ar' ? 'مبلغ التحصيل' : 'Collection Amount'}
                                        </label>
                                        <input 
                                          type="number" 
                                          step="0.01"
                                          placeholder="0.00"
                                          className="w-full border-2 border-gray-300 rounded-xl px-4 py-3 text-center font-black text-xl outline-none focus:border-[#556B2F] focus:ring-2 focus:ring-[#556B2F]/20 transition-all"
                                          value={paymentAmount[order.id] || ''}
                                          onChange={(e) => setPaymentAmount({...paymentAmount, [order.id]: e.target.value})}
                                        />
                                      </div>
                                    </div>

                                    <div className="flex gap-3">
                                      <button 
                                        onClick={() => handleQuickPayFull(order.id)}
                                        className="flex-1 bg-blue-100 text-blue-700 px-4 py-3 rounded-xl font-bold hover:bg-blue-600 hover:text-white transition-all border-2 border-blue-200"
                                      >
                                        <i className="fas fa-money-bill-wave mr-2"></i>
                                        {lang === 'ar' ? 'دفع الكل' : 'Pay Full'}
                                      </button>
                                      <button 
                                        onClick={() => handleSettlePayment(order.id)}
                                        disabled={processingPayment === order.id}
                                        className="flex-1 bg-gradient-to-r from-[#556B2F] to-green-600 text-white px-6 py-3 rounded-xl font-black hover:from-green-600 hover:to-[#556B2F] transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105"
                                      >
                                        {processingPayment === order.id ? (
                                          <>
                                            <i className="fas fa-spinner fa-spin mr-2"></i>
                                            {lang === 'ar' ? 'جاري التحصيل...' : 'Processing...'}
                                          </>
                                        ) : (
                                          <>
                                            <i className="fas fa-check-circle mr-2"></i>
                                            {lang === 'ar' ? 'تحصيل' : 'Collect'}
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Order Details & FIFO Cost Section */}
                            <div className="bg-white p-6 rounded-3xl shadow-lg border-2 border-gray-200">
                              <div className="flex items-center gap-3 mb-6 pb-4 border-b-2 border-gray-200">
                                <div className="bg-gradient-to-br from-[#556B2F] to-green-600 p-3 rounded-xl text-white">
                                  <i className="fas fa-box-open text-2xl"></i>
                                </div>
                                <div>
                                  <h5 className="font-black text-lg text-[#3E2723]">
                                    {lang === 'ar' ? 'تفاصيل الطلب' : 'Order Details'}
                                  </h5>
                                  <p className="text-xs text-gray-500">
                                    {lang === 'ar' ? 'التكلفة والربحية (FIFO)' : 'Cost & profitability (FIFO)'}
                                  </p>
                                </div>
                              </div>

                              <div className="space-y-4">
                                {/* Product Type */}
                                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-4 rounded-2xl border-2 border-blue-200">
                                  <p className="text-xs font-bold text-gray-500 uppercase mb-2">
                                    {lang === 'ar' ? 'نوع المنتج' : 'Product Type'}
                                  </p>
                                  <p className="font-black text-[#3E2723] text-lg capitalize">
                                    <i className="fas fa-coffee mr-2 text-[#556B2F]"></i>
                                    {order.product_type} coffee
                                  </p>
                                </div>

                                {/* FIFO Cost */}
                                <div className="bg-gradient-to-br from-orange-50 to-red-50 p-4 rounded-2xl border-2 border-orange-200">
                                  <p className="text-xs font-bold text-gray-500 uppercase mb-2">
                                    {lang === 'ar' ? 'التكلفة الشرائية (FIFO)' : 'Purchase Cost (FIFO)'}
                                  </p>
                                  <p className="font-black text-red-700 text-2xl">
                                    {parseFloat(order.total_fifo_cost).toFixed(2)}
                                    <span className="text-sm text-gray-500 ml-2">EGP</span>
                                  </p>
                                </div>

                                {/* Profit Highlight */}
                                <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-6 rounded-2xl border-2 border-green-300 shadow-md">
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <p className="text-xs font-bold text-green-700 uppercase mb-2 flex items-center gap-2">
                                        <i className="fas fa-chart-line"></i>
                                        {lang === 'ar' ? 'الربح المحقق' : 'Realized Profit'}
                                      </p>
                                      <p className="text-4xl font-black text-green-700">
                                        +{parseFloat(order.profit).toFixed(2)}
                                        <span className="text-lg text-gray-500 ml-2">EGP</span>
                                      </p>
                                    </div>
                                    <div className="bg-green-500 text-white p-4 rounded-full">
                                      <i className="fas fa-dollar-sign text-2xl"></i>
                                    </div>
                                  </div>
                                  <div className="mt-3 pt-3 border-t border-green-200">
                                    <p className="text-xs text-green-700 font-medium">
                                      {lang === 'ar' ? 'نسبة الربح:' : 'Profit Margin:'} 
                                      <span className="font-black ml-2">
                                        {((parseFloat(order.profit) / parseFloat(order.total_amount)) * 100).toFixed(1)}%
                                      </span>
                                    </p>
                                  </div>
                                </div>
                              </div>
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

export default SalesHistory;