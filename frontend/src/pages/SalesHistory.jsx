import React, { useState, useEffect, useMemo } from 'react';
import api from '../api';
import * as XLSX from 'xlsx';
import './SalesHistory.css';

const SalesHistory = ({ lang }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState({});
  const [processingPayment, setProcessingPayment] = useState(null);
  const [toast, setToast] = useState(null);
  
  // Filter States
  const [dateFilter, setDateFilter] = useState('all');
  const [customRange, setCustomRange] = useState({ 
    start: new Date().toISOString().split('T')[0], 
    end: new Date().toISOString().split('T')[0] 
  });
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('date-desc');

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/products/customers/');
      const allOrders = res.data.flatMap(c => c.orders);
      setOrders(allOrders.sort((a, b) => b.id - a.id));
    } catch (_) {
      showToast(lang === 'ar' ? 'فشل تحميل البيانات' : 'Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // --- Helper Functions ---
  const getProductName = (order) => {
    const typeNames = {
      'green': lang === 'ar' ? 'بن أخضر' : 'Green Coffee',
      'roasted': lang === 'ar' ? 'بن محمص' : 'Roasted Coffee',
      'blended': lang === 'ar' ? 'توليفة' : 'Blended',
      'flavor': lang === 'ar' ? 'نكهات' : 'Flavor'
    };
    return typeNames[order.product_type] || order.product_type;
  };

  // Format Item Name with Type/Roast Level
  const formatItemName = (name, type, roastLevel) => {
    if (!name) return '';
    
    const cleanType = (type || '').toLowerCase();

    // 1. Green
    if (cleanType === 'green') {
      const suffix = lang === 'ar' ? 'أخضر' : 'Green';
      return `${name} (${suffix})`;
    }
    
    // 2. Roasted
    if (cleanType === 'roasted') {
      let levelName = roastLevel;
      if (roastLevel === 'light') levelName = lang === 'ar' ? 'فاتح' : 'Light';
      else if (roastLevel === 'medium') levelName = lang === 'ar' ? 'وسط' : 'Medium';
      else if (roastLevel === 'dark') levelName = lang === 'ar' ? 'غامق' : 'Dark';
      else if (roastLevel === 'specialty') levelName = 'Specialty';
      
      const suffix = lang === 'ar' ? 'محمص' : 'Roasted';
      return `${name} (${suffix}-${levelName || ''})`;
    }

    // 3. Blended
    if (cleanType === 'blended') {
      const suffix = lang === 'ar' ? 'توليفة' : 'Blended';
      return `${name} (${suffix})`;
    }

    // 4. Flavor
    if (cleanType === 'flavor') {
      const suffix = lang === 'ar' ? 'نكهة' : 'Flavor';
      return `${name} (${suffix})`;
    }

    // 5. Other (legacy mixed items - show as is)
    return name;
  };

  // Filtering and sorting
  const filteredOrders = useMemo(() => {
    let data = orders;
    const today = new Date().toISOString().split('T')[0];

    // Date Filter
    if (dateFilter === 'today') {
      data = data.filter(o => o.date === today);
    } else if (dateFilter === 'month') {
      data = data.filter(o => {
        const d = new Date(o.date);
        return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
      });
    } else if (dateFilter === 'custom') {
      data = data.filter(o => o.date >= customRange.start && o.date <= customRange.end);
    }

    // Search Filter
    if (searchTerm) {
      const lowerTerm = searchTerm.toLowerCase();
      data = data.filter(o => 
        o.customer_name.toLowerCase().includes(lowerTerm) || 
        o.id.toString().includes(lowerTerm) ||
        (o.product_type && o.product_type.toLowerCase().includes(lowerTerm))
      );
    }

    // Status Filter
    if (filterStatus !== 'all') {
      data = data.filter(o => o.status === filterStatus);
    }

    // Sorting
    return data.sort((a, b) => {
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
  }, [orders, dateFilter, customRange, selectedMonth, selectedYear, searchTerm, filterStatus, sortBy]);

  // Excel Export - FIXED VERSION
  const handleExportExcel = () => {
    const tableData = [];
    
    filteredOrders.forEach(order => {
      const items = order.order_items && order.order_items.length > 0 
        ? order.order_items 
        : [{ name: getProductName(order), type: order.product_type, weight: order.weight_kg }];

      const orderAvgPrice = order.weight_kg > 0 ? (order.total_amount / order.weight_kg) : 0;
      
      items.forEach((item, index) => {
        const displayName = formatItemName(item.name || getProductName(order), item.type || order.product_type, item.roast_level);

        tableData.push({
          invoice_id: index === 0 ? `INV-${order.id}` : '', // Only show invoice ID on first item
          date: index === 0 ? order.date : '', // Only show date on first item
          customer: index === 0 ? order.customer_name : '', // Only show customer on first item
          item_name: displayName,
          type: item.type || order.product_type,
          weight: parseFloat(item.weight || 0).toFixed(3),
          price: orderAvgPrice.toFixed(2),
          total: index === 0 ? parseFloat(order.total_amount).toFixed(2) : '',
          paid: index === 0 ? parseFloat(order.paid_amount).toFixed(2) : '',
          debt: index === 0 ? parseFloat(order.remaining_debt).toFixed(2) : '',
          profit: index === 0 ? parseFloat(order.profit).toFixed(2) : '' // Add profit column
        });
      });
    });

    const ws = XLSX.utils.json_to_sheet([]);

    // Title based on filter
    let titleText = "Sales Report";
    if (lang === 'ar') {
      if (dateFilter === 'today') titleText = `رصيد حساب المبيعات عن يوم ${new Date().toLocaleDateString('ar-EG')}`;
      else if (dateFilter === 'month') {
        const monthName = new Date(selectedYear, selectedMonth).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
        titleText = `رصيد حساب المبيعات عن شهر ${monthName}`;
      }
      else if (dateFilter === 'custom') titleText = `رصيد حساب المبيعات عن الفترة من ${customRange.start} إلى ${customRange.end}`;
      else titleText = "رصيد حساب المبيعات الشامل";
    } else {
      if (dateFilter === 'today') titleText = `Sales Report for ${new Date().toLocaleDateString()}`;
      else if (dateFilter === 'month') {
        const monthName = new Date(selectedYear, selectedMonth).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        titleText = `Sales Report for ${monthName}`;
      }
      else if (dateFilter === 'custom') titleText = `Sales Report from ${customRange.start} to ${customRange.end}`;
      else titleText = "Complete Sales Report";
    }

    // Add title (merged across all columns)
    XLSX.utils.sheet_add_aoa(ws, [[titleText]], { origin: "A1" });
    if (!ws['!merges']) ws['!merges'] = [];
    ws['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: 10 } });

    // Add headers
    const headers = lang === 'ar' 
      ? ["رقم الفاتورة", "التاريخ", "العملاء", "الصنف", "النوع", "الكمية", "سعر الكيلو", "الاجمالي", "الدفعات", "المتبقي", "طريقة الدفع"]
      : ["Invoice #", "Date", "Customer", "Item", "Type", "Qty (kg)", "Price/Kg", "Total", "Paid", "Debt", "Payment Method"];
    
    XLSX.utils.sheet_add_aoa(ws, [headers], { origin: "A2" });
    XLSX.utils.sheet_add_json(ws, tableData, { origin: "A3", skipHeader: true });

    // Column widths
    ws['!cols'] = [
      { wch: 12 }, // Invoice #
      { wch: 12 }, // Date
      { wch: 20 }, // Customer
      { wch: 30 }, // Item
      { wch: 15 }, // Type
      { wch: 10 }, // Qty
      { wch: 12 }, // Price
      { wch: 12 }, // Total
      { wch: 12 }, // Paid
      { wch: 12 }, // Debt
      { wch: 15 }  // Payment Method
    ];

    // Apply styles to header row (green background)
    const headerRange = XLSX.utils.decode_range(ws['!ref']);
    for (let col = headerRange.s.c; col <= headerRange.e.c; col++) {
      const cellAddress = XLSX.utils.encode_cell({ r: 1, c: col });
      if (!ws[cellAddress]) continue;
      ws[cellAddress].s = {
        fill: { fgColor: { rgb: "2D5016" } },
        font: { color: { rgb: "FFFFFF" }, bold: true },
        alignment: { horizontal: "center", vertical: "center" }
      };
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sales");
    
    // Generate filename based on filter
    let filename = 'Sales_Report';
    if (dateFilter === 'today') filename += `_${new Date().toISOString().split('T')[0]}`;
    else if (dateFilter === 'month') filename += `_${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
    else if (dateFilter === 'custom') filename += `_${customRange.start}_to_${customRange.end}`;
    
    XLSX.writeFile(wb, `${filename}.xlsx`);
  };

  const handleSettlePayment = async (orderId) => {
    const amount = paymentAmount[orderId];
    const order = orders.find(o => o.id === orderId);
    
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
      await api.post('/api/products/settle-customer-payment/', {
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

  const handlePrintInvoice = (order) => {
    const pw = window.open('', '_blank');
    
    // Fallback if price is zero due to missing weight
    let unitPrice = 0;
    if (order.weight_kg > 0 && order.total_amount > 0) {
      unitPrice = order.total_amount / order.weight_kg;
    }
    
    const fmtName = (name, type, roastLevel) => {
      const t = (type || '').toLowerCase();
      if (t === 'green')   return `${name} (أخضر)`;
      if (t === 'roasted') { const l = { light: 'فاتح', medium: 'وسط', dark: 'غامق', specialty: 'Specialty' }[roastLevel] || roastLevel; return `${name} (محمص-${l || ''})`; }
      if (t === 'blended') return `${name} (توليفة)`;
      if (t === 'flavor')  return `${name} (نكهة)`;
      return name || '';
    };

    // Prepare Items
    const orderItems = order.order_items && order.order_items.length > 0 
      ? order.order_items.map(i => ({
          name: fmtName(i.name, i.type, i.roast_level),
          weight: i.weight,
          price_per_kg: unitPrice,
          total: (parseFloat(i.weight) * unitPrice).toFixed(2)
        }))
      : (order.weight_kg > 0 ? [{
          name: fmtName(getProductName(order), order.product_type, ''), 
          weight: order.weight_kg,
          price_per_kg: unitPrice,
          total: order.total_amount
      }] : []);

    // Extract Fees & Discounts
    const tahnAmount = parseFloat(order.tahn_fee || 0);
    const tahnWeight = parseFloat(order.tahn_weight || 0);
    const khidmaAmount = parseFloat(order.khidma_fee || 0);
    const khidmaWeight = parseFloat(order.khidma_weight || 0);
    const discountAmount = parseFloat(order.discount_amount || 0);
    
    const itemsSubtotal = orderItems.reduce((sum, item) => sum + parseFloat(item.total), 0);
    const hasExtras = tahnAmount > 0 || khidmaAmount > 0 || discountAmount > 0;

    pw.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><title>فاتورة #${order.id}</title>
    <style>
      body{font-family:'Segoe UI',Tahoma,sans-serif;margin:0;padding:20px;color:#000}
      .container{max-width:210mm;margin:0 auto;border:1px solid #eee;padding:40px;min-height:297mm}
      .header{text-align:center;margin-bottom:40px;border-bottom:2px solid #000;padding-bottom:20px}
      .logo{width:100px;filter:grayscale(100%);margin-bottom:15px}
      .info-grid{display:flex;justify-content:space-between;margin-bottom:30px;border-bottom:1px solid #ccc;padding-bottom:20px}
      .info-item{font-size:16px;font-weight:bold}
      table{width:100%;border-collapse:collapse;margin-bottom:30px}
      th{border-bottom:2px solid #000;padding:10px;text-align:right;font-weight:bold}
      td{border-bottom:1px solid #eee;padding:10px;text-align:right}
      .svc-row td{background:#f9f5e7;font-style:italic}
      .totals{margin-left:auto;width:320px}
      .total-row{display:flex;justify-content:space-between;padding:8px 0;font-size:16px}
      .final-total{border-top:2px solid #000;border-bottom:2px solid #000;padding:15px 0;font-weight:900;font-size:20px;margin-top:10px}
      .footer{text-align:center;margin-top:50px;font-size:12px;color:#555;border-top:1px solid #eee;padding-top:20px}
      @media print{body{padding:0}.container{border:none;padding:0}@page{size:A4;margin:20mm}}
    </style></head><body><div class="container">
      <div class="header">
        <img src="/logo.png" class="logo" alt="Patria Coffee"/>
        <h1>فاتورة مبيعات (نسخة)</h1><h3>Patria Coffee Beans</h3>
      </div>
      <div class="info-grid">
        <div class="info-item">رقم الفاتورة: INV-${order.id}</div>
        <div class="info-item">التاريخ: ${order.date}</div>
        <div class="info-item">العميل: ${order.customer_name}</div>
      </div>
      <table><thead><tr>
        <th style="width:40%">الصنف</th><th style="width:20%">الوزن (كجم)</th><th style="width:20%">سعر الكيلو</th><th style="width:20%">الإجمالي</th>
      </tr></thead><tbody>
        ${orderItems.map(item => `<tr><td>${item.name}</td><td>${parseFloat(item.weight||0).toFixed(3)}</td><td>${parseFloat(item.price_per_kg||0).toFixed(2)}</td><td>${parseFloat(item.total||0).toFixed(2)}</td></tr>`).join('')}
        ${tahnAmount > 0 ? `<tr class="svc-row"><td>⚙️ طحن${tahnWeight > 0 ? ` (${tahnWeight.toFixed(3)} كجم)` : ''}</td><td>${tahnWeight > 0 ? tahnWeight.toFixed(3) : '-'}</td><td>-</td><td>${tahnAmount.toFixed(2)}</td></tr>` : ''}
        ${khidmaAmount > 0 ? `<tr class="svc-row"><td>🔧 خدمة${khidmaWeight > 0 ? ` (${khidmaWeight.toFixed(3)} كجم)` : ''}</td><td>${khidmaWeight > 0 ? khidmaWeight.toFixed(3) : '-'}</td><td>-</td><td>${khidmaAmount.toFixed(2)}</td></tr>` : ''}
      </tbody></table>
      <div class="totals">
        ${hasExtras ? `<div class="total-row"><span>المجموع الفرعي:</span><span>${itemsSubtotal.toFixed(2)}</span></div>` : ''}
        ${discountAmount > 0 ? `<div class="total-row" style="color:#555"><span>قيمة الخصم:</span><span>-${discountAmount.toFixed(2)}</span></div>` : ''}
        <div class="total-row final-total"><span>الإجمالي النهائي:</span><span>${parseFloat(order.total_amount).toFixed(2)}</span></div>
        <div class="total-row"><span>المدفوع:</span><span>${parseFloat(order.paid_amount).toFixed(2)}</span></div>
        <div class="total-row"><span>${order.remaining_debt > 0 ? 'المبلغ المتبقي:' : 'حالة الدفع:'}</span><span>${order.remaining_debt > 0 ? parseFloat(order.remaining_debt).toFixed(2) : 'خالص'}</span></div>
      </div>
      <div class="footer"><p>شكراً لتعاملكم معنا</p><p>Patria Coffee Beans</p></div>
    </div><script>window.onload=function(){window.print()}</script></body></html>`);
    pw.document.close();
  };

  // Stats calculations
  const stats = {
    totalRevenue: filteredOrders.reduce((sum, o) => sum + parseFloat(o.total_amount), 0),
    totalProfit: filteredOrders.reduce((sum, o) => sum + parseFloat(o.profit), 0),
    totalDebt: filteredOrders.reduce((sum, o) => sum + parseFloat(o.remaining_debt), 0),
    paidOrders: filteredOrders.filter(o => o.status === 'paid').length,
    partialOrders: filteredOrders.filter(o => o.status === 'partial').length,
    unpaidOrders: filteredOrders.filter(o => o.status === 'unpaid').length,
  };

  // Generate month options
  const months = Array.from({ length: 12 }, (_, i) => ({
    value: i,
    label: new Date(2000, i).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long' })
  }));

  // Generate year options (last 5 years)
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  if (loading) {
    return (
      <div className={`${lang === 'ar' ? 'font-arabic' : ''}`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <div className="flex items-center justify-center min-h-screen bg-[#F7F3EA] dark:bg-[#060608]">
          <div className="text-center space-y-4">
            <div className="loading-spinner mx-auto"></div>
            <p className="text-gray-600 dark:text-white/70 font-medium">{lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${lang === 'ar' ? 'font-arabic' : ''}`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="min-h-screen bg-[#F7F3EA] dark:bg-[#060608]">
        <div className="max-w-7xl mx-auto px-4 py-8 pb-24">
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
          <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 border border-black/10 dark:border-white/10 hover:shadow-xl transition-shadow duration-300 mb-8">
            <h1 className="font-black text-3xl sm:text-4xl text-[#1D1510] dark:text-white tracking-tight flex items-center gap-3">
              <span className="bg-[#556B2F] dark:bg-red-600 text-white p-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10">
                <i className="fas fa-clipboard-list text-xl"></i>
              </span>
              {lang === 'ar' ? 'سجل المبيعات' : 'Sales History'}
            </h1>
            <p className="text-sm font-bold text-gray-600 dark:text-white/60">
              {lang === 'ar' ? 'عرض وإدارة جميع الفواتير والمدفوعات' : 'View and manage all invoices and payments'}
            </p>
          </div>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className={`p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all ${
              stats.totalProfit >= 0 ? 'bg-gradient-to-br from-green-500 to-green-600' : 'bg-gradient-to-br from-red-500 to-red-600'
            }`}>
              <div className="flex items-center justify-between mb-3">
                <i className="fas fa-coins text-3xl opacity-80"></i>
                <div className="bg-white/20 dark:bg-white/5 px-3 py-1 rounded-full text-xs font-bold">
                  {stats.totalRevenue > 0 ? ((stats.totalProfit / stats.totalRevenue) * 100).toFixed(1) : 0}%
                </div>
              </div>
              <p className="text-xs font-bold opacity-90 uppercase mb-1">
                {lang === 'ar' ? 'صافي الأرباح' : 'Net Profit'}
              </p>
              <p className={`text-3xl font-black ${
                parseFloat(stats.totalProfit) >= 0 ? 'text-green-600' : 'text-red-600'
              }`}>
                {parseFloat(stats.totalProfit).toFixed(2)} EGP
              </p>
            </div>

            <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
              <div className="flex items-center justify-between mb-3">
                <i className="fas fa-chart-line text-3xl opacity-80"></i>
                <div className="bg-white/20 dark:bg-white/5 px-3 py-1 rounded-full text-xs font-bold">
                  {filteredOrders.length} {lang === 'ar' ? 'فاتورة' : 'invoices'}
                </div>
              </div>
              <p className="text-xs font-bold opacity-90 uppercase mb-1">
                {lang === 'ar' ? 'إجمالي المبيعات' : 'Total Revenue'}
              </p>
              <p className="text-3xl font-black">{stats.totalRevenue.toFixed(2)} EGP</p>
            </div>

            <div className="bg-gradient-to-br from-red-500 to-red-600 p-6 rounded-3xl shadow-xl text-white transform hover:scale-105 transition-all">
              <div className="flex items-center justify-between mb-3">
                <i className="fas fa-exclamation-triangle text-3xl opacity-80"></i>
                <div className="bg-white/20 dark:bg-white/5 px-3 py-1 rounded-full text-xs font-bold">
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
                <div className="bg-white/20 dark:bg-white/5 px-3 py-1 rounded-full text-xs font-bold">
                  {stats.paidOrders} / {filteredOrders.length}
                </div>
              </div>
              <p className="text-xs font-bold opacity-90 uppercase mb-1">
                {lang === 'ar' ? 'معدل الدفع' : 'Payment Rate'}
              </p>
              <p className="text-3xl font-black">
                {filteredOrders.length > 0 ? ((stats.paidOrders / filteredOrders.length) * 100).toFixed(1) : 0}%
              </p>
            </div>
          </div>

          {/* Filters and Search */}
          <div className="bg-white dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border-2 border-gray-100 dark:border-white/10 mb-6">
            {/* Date Filter Tabs */}
            <div className="flex gap-2 mb-6 flex-wrap">
              <button 
                onClick={() => setDateFilter('all')}
                className={`px-6 py-3 rounded-2xl font-bold transition-all ${
                  dateFilter === 'all' 
                    ? 'bg-gradient-to-r from-[#3E2723] to-[#4E342E] text-white shadow-lg scale-105' 
                    : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-white/70 hover:bg-gray-200 dark:hover:bg-white/10'
                }`}
              >
                <i className="fas fa-infinity mr-2"></i>
                {lang === 'ar' ? 'الكل' : 'All'}
              </button>
              <button 
                onClick={() => setDateFilter('today')}
                className={`px-6 py-3 rounded-2xl font-bold transition-all ${
                  dateFilter === 'today' 
                    ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg scale-105' 
                    : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-white/70 hover:bg-gray-200 dark:hover:bg-white/10'
                }`}
              >
                <i className="fas fa-calendar-day mr-2"></i>
                {lang === 'ar' ? 'اليوم' : 'Today'}
              </button>
              <button 
                onClick={() => setDateFilter('month')}
                className={`px-6 py-3 rounded-2xl font-bold transition-all ${
                  dateFilter === 'month' 
                    ? 'bg-gradient-to-r from-green-500 to-green-600 text-white shadow-lg scale-105' 
                    : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-white/70 hover:bg-gray-200 dark:hover:bg-white/10'
                }`}
              >
                <i className="fas fa-calendar-alt mr-2"></i>
                {lang === 'ar' ? 'شهر محدد' : 'Specific Month'}
              </button>
              <button 
                onClick={() => setDateFilter('custom')}
                className={`px-6 py-3 rounded-2xl font-bold transition-all ${
                  dateFilter === 'custom' 
                    ? 'bg-gradient-to-r from-purple-500 to-purple-600 text-white shadow-lg scale-105' 
                    : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-white/70 hover:bg-gray-200 dark:hover:bg-white/10'
                }`}
              >
                <i className="fas fa-calendar-week mr-2"></i>
                {lang === 'ar' ? 'فترة مخصصة' : 'Custom Range'}
              </button>
            </div>

            {/* Month/Year Selector */}
            {dateFilter === 'month' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 p-4 bg-green-50 dark:bg-[#556B2F]/10 rounded-2xl border-2 border-green-200 dark:border-[#556B2F]/40 animate-fade-in">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-white/70 mb-2 uppercase">
                    <i className="fas fa-calendar mr-2 text-green-600"></i>
                    {lang === 'ar' ? 'الشهر' : 'Month'}
                  </label>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                    className="w-full p-3 border-2 border-gray-300 dark:border-white/20 rounded-xl font-bold text-gray-700 dark:text-white bg-white dark:bg-[#1a1b1e] outline-none focus:border-green-500 dark:focus:border-[#556B2F] transition-all"
                  >
                    {months.map(month => (
                      <option key={month.value} value={month.value}>{month.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-white/70 mb-2 uppercase">
                    <i className="fas fa-calendar-check mr-2 text-green-600"></i>
                    {lang === 'ar' ? 'السنة' : 'Year'}
                  </label>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                    className="w-full p-3 border-2 border-gray-300 dark:border-white/20 rounded-xl font-bold text-gray-700 dark:text-white bg-white dark:bg-[#1a1b1e] outline-none focus:border-green-500 dark:focus:border-[#556B2F] transition-all"
                  >
                    {years.map(year => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Custom Range Selector */}
            {dateFilter === 'custom' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 p-4 bg-purple-50 dark:bg-purple-900/10 rounded-2xl border-2 border-purple-200 dark:border-purple-500/30 animate-fade-in">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-white/70 mb-2 uppercase">
                    <i className="fas fa-calendar-plus mr-2 text-purple-600"></i>
                    {lang === 'ar' ? 'من تاريخ' : 'Start Date'}
                  </label>
                  <input 
                    type="date" 
                    value={customRange.start}
                    onChange={(e) => setCustomRange({...customRange, start: e.target.value})}
                    className="w-full p-3 border-2 border-gray-300 dark:border-white/20 rounded-xl font-bold text-gray-700 dark:text-white bg-white dark:bg-[#1a1b1e] outline-none focus:border-purple-500 dark:focus:border-purple-400 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-white/70 mb-2 uppercase">
                    <i className="fas fa-calendar-minus mr-2 text-purple-600"></i>
                    {lang === 'ar' ? 'إلى تاريخ' : 'End Date'}
                  </label>
                  <input 
                    type="date" 
                    value={customRange.end}
                    onChange={(e) => setCustomRange({...customRange, end: e.target.value})}
                    className="w-full p-3 border-2 border-gray-300 dark:border-white/20 rounded-xl font-bold text-gray-700 dark:text-white bg-white dark:bg-[#1a1b1e] outline-none focus:border-purple-500 dark:focus:border-purple-400 transition-all"
                  />
                </div>
              </div>
            )}

            {/* Search, Status, Sort, and Excel */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Search */}
              <div className="relative">
                <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></i>
                <input
                  type="text"
                  placeholder={lang === 'ar' ? 'بحث بالعميل أو رقم الفاتورة...' : 'Search by customer or invoice #...'}
                  className="w-full pl-12 pr-4 py-3 bg-gray-50 dark:bg-[#1a1b1e] text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-white/30 border-2 border-gray-200 dark:border-white/10 rounded-2xl outline-none focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F] transition-all"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              {/* Status Filter */}
              <div className="relative">
                <i className="fas fa-filter absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></i>
                <select
                  className="w-full pl-12 pr-4 py-3 bg-gray-50 dark:bg-[#1a1b1e] text-gray-800 dark:text-white border-2 border-gray-200 dark:border-white/10 rounded-2xl outline-none focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F] transition-all appearance-none"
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
                  className="w-full pl-12 pr-4 py-3 bg-gray-50 dark:bg-[#1a1b1e] text-gray-800 dark:text-white border-2 border-gray-200 dark:border-white/10 rounded-2xl outline-none focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F] transition-all appearance-none"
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

              {/* Excel Export Button */}
              <button 
                onClick={handleExportExcel}
                className="bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white px-6 py-3 rounded-2xl font-black transition-all shadow-lg hover:shadow-xl transform hover:scale-105 flex items-center justify-center gap-3"
              >
                <i className="fas fa-file-excel text-xl"></i>
                <span>{lang === 'ar' ? 'تصدير Excel' : 'Export Excel'}</span>
              </button>
            </div>

            {(searchTerm || filterStatus !== 'all' || dateFilter !== 'all') && (
              <div className="mt-4 flex items-center gap-2 text-sm text-gray-600 dark:text-white/50">
                <i className="fas fa-info-circle"></i>
                <span>
                  {lang === 'ar' ? 'عرض' : 'Showing'} {filteredOrders.length} {lang === 'ar' ? 'من' : 'of'} {orders.length} {lang === 'ar' ? 'فاتورة' : 'invoices'}
                </span>
                <button
                  onClick={() => {
                    setSearchTerm('');
                    setFilterStatus('all');
                    setDateFilter('all');
                  }}
                  className="ml-auto text-[#556B2F] dark:text-[#8aab4f] hover:underline font-bold"
                >
                  {lang === 'ar' ? 'إعادة تعيين' : 'Reset filters'}
                </button>
              </div>
            )}
          </div>

          {/* Orders Table */}
          <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-xl border-2 border-gray-100 dark:border-white/10 overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full">
                <thead className="table-header">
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
                <tbody className="divide-y divide-gray-200 dark:divide-white/10">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="p-12 text-center">
                        <div className="text-gray-400 dark:text-white/30 space-y-3">
                          <i className="fas fa-inbox text-6xl"></i>
                          <p className="font-bold text-lg">
                            {lang === 'ar' ? 'لا توجد فواتير' : 'No invoices found'}
                          </p>
                          <p className="text-sm">
                            {searchTerm || filterStatus !== 'all' || dateFilter !== 'all'
                              ? (lang === 'ar' ? 'جرب تغيير معايير البحث' : 'Try changing your search criteria')
                              : (lang === 'ar' ? 'ابدأ بإنشاء فاتورة جديدة' : 'Start by creating a new invoice')}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map(order => (
                      <React.Fragment key={order.id}>
                        <tr className={`table-row-hover ${
                          expandedOrder === order.id ? 'bg-blue-50/50 dark:bg-[#556B2F]/10' : ''
                        }`}>
                          <td className="p-4">
                            <span className="font-black text-[#3E2723] dark:text-white bg-gray-100 dark:bg-white/10 px-3 py-1 rounded-full text-sm">
                              INV-{order.id}
                            </span>
                          </td>
                          <td className="p-4 font-medium text-gray-600 dark:text-white/60">
                            <i className="fas fa-calendar-day mr-2 text-gray-400 dark:text-white/30"></i>
                            {order.date}
                          </td>
                          <td className="p-4 font-bold text-[#3E2723] dark:text-white">
                            {order.customer_name}
                            {order.order_items && order.order_items.length > 1 && (
                              <div className="text-xs text-gray-500 dark:text-white/40 mt-1">
                                <i className="fas fa-boxes mr-1"></i>
                                {order.order_items.length} {lang === 'ar' ? 'أصناف' : 'items'}
                              </div>
                            )}
                          </td>
                          <td className="p-4 text-right font-black text-lg dark:text-white">
                            {parseFloat(order.total_amount).toFixed(2)}
                            <span className="text-xs text-gray-500 dark:text-white/40 ml-1">EGP</span>
                          </td>
                          <td className={`p-4 text-right font-black text-lg ${
                            parseFloat(order.profit) >= 0 ? 'profit-positive' : 'profit-negative'
                          }`}>
                            {parseFloat(order.profit) >= 0 ? '+' : ''}{parseFloat(order.profit).toFixed(2)}
                            <span className="text-xs text-gray-500 dark:text-white/40 ml-1">EGP</span>
                          </td>
                          <td className="p-4 text-center">
                            <span className={`status-badge ${
                              order.status === 'paid' ? 'status-paid' : 
                              order.status === 'partial' ? 'status-partial' : 
                              'status-unpaid'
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
                            <div className="flex items-center justify-center gap-2">
                              <button 
                                onClick={() => handlePrintInvoice(order)}
                                className="bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 hover:bg-purple-600 hover:text-white p-2 rounded-xl transition-all duration-300 transform hover:scale-110 shadow-sm"
                                title={lang === 'ar' ? 'طباعة الفاتورة' : 'Print Invoice'}
                              >
                                <i className="fas fa-print text-lg"></i>
                              </button>

                              <button 
                                onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
                                className="bg-gradient-to-r from-gray-100 to-gray-200 dark:from-white/10 dark:to-white/5 dark:text-white/80 hover:from-[#3E2723] hover:to-[#556B2F] hover:text-white px-4 py-2 rounded-xl font-bold transition-all duration-300 text-sm transform hover:scale-105 shadow-md"
                              >
                                <i className={`fas ${expandedOrder === order.id ? 'fa-chevron-up' : 'fa-chevron-down'} mr-2`}></i>
                                {expandedOrder === order.id 
                                  ? (lang === 'ar' ? 'إغلاق' : 'Close')
                                  : (lang === 'ar' ? 'التفاصيل' : 'Details')}
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* EXPANDED DETAILS PANEL */}
                        {expandedOrder === order.id && (
                          <tr className="expanded-panel">
                            <td colSpan="7" className="p-8">
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                
                                {/* Payment Collection Section */}
                                <div className="bg-white dark:bg-[#111214] p-6 rounded-3xl card-shadow-lg border-2 border-gray-200 dark:border-white/10">
                                  <div className="flex items-center gap-3 mb-6 pb-4 border-b-2 border-gray-200 dark:border-white/10">
                                    <div className="bg-gradient-to-br from-green-500 to-green-600 p-3 rounded-xl text-white">
                                      <i className="fas fa-hand-holding-usd text-2xl"></i>
                                    </div>
                                    <div>
                                      <h5 className="font-black text-lg text-[#3E2723] dark:text-white">
                                        {lang === 'ar' ? 'تحصيل المديونية' : 'Debt Collection'}
                                      </h5>
                                      <p className="text-xs text-gray-500 dark:text-white/50">
                                        {lang === 'ar' ? 'إدارة المدفوعات المتبقية' : 'Manage remaining payments'}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="space-y-6">
                                    {/* Remaining Debt Display */}
                                    <div className="bg-gradient-to-br from-gray-50 to-gray-100 dark:from-white/5 dark:to-white/5 p-6 rounded-2xl border-2 border-gray-200 dark:border-white/10">
                                      <div className="flex items-center justify-between">
                                        <div>
                                          <p className="text-xs font-bold text-gray-500 dark:text-white/50 uppercase mb-2">
                                            {lang === 'ar' ? 'المبلغ المتبقي' : 'Remaining Balance'}
                                          </p>
                                          <p className={`text-4xl font-black ${
                                            order.remaining_debt > 0 ? 'text-red-600' : 'text-green-600'
                                          }`}>
                                            {parseFloat(order.remaining_debt).toFixed(2)}
                                            <span className="text-lg text-gray-500 dark:text-white/40 ml-2">EGP</span>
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
                                            <label className="text-xs font-bold text-gray-500 dark:text-white/50 uppercase mb-2 block">
                                              {lang === 'ar' ? 'مبلغ التحصيل' : 'Collection Amount'}
                                            </label>
                                            <input 
                                              type="number" 
                                              step="0.01"
                                              placeholder="0.00"
                                              className="w-full border-2 border-gray-300 dark:border-white/20 bg-white dark:bg-[#1a1b1e] text-gray-900 dark:text-white rounded-xl px-4 py-3 text-center font-black text-xl outline-none focus:border-[#556B2F] focus:ring-2 focus:ring-[#556B2F]/20 transition-all"
                                              value={paymentAmount[order.id] || ''}
                                              onChange={(e) => setPaymentAmount({...paymentAmount, [order.id]: e.target.value})}
                                            />
                                          </div>
                                        </div>

                                        <div className="flex gap-3">
                                          <button 
                                            onClick={() => handleQuickPayFull(order.id)}
                                            className="flex-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 px-4 py-3 rounded-xl font-bold hover:bg-blue-600 hover:text-white transition-all border-2 border-blue-200 dark:border-blue-500/30"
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

                                {/* Order Details Section */}
                                <div className="bg-white dark:bg-[#111214] p-6 rounded-3xl card-shadow-lg border-2 border-gray-200 dark:border-white/10">
                                  <div className="flex items-center gap-3 mb-6 pb-4 border-b-2 border-gray-200 dark:border-white/10">
                                    <div className="bg-gradient-to-br from-[#556B2F] to-green-600 p-3 rounded-xl text-white">
                                      <i className="fas fa-box-open text-2xl"></i>
                                    </div>
                                    <div>
                                      <h5 className="font-black text-lg text-[#3E2723] dark:text-white">
                                        {lang === 'ar' ? 'تفاصيل الطلب' : 'Order Details'}
                                      </h5>
                                      <p className="text-xs text-gray-500 dark:text-white/50">
                                        {lang === 'ar' ? 'المنتجات والربحية' : 'Products & profitability'}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="space-y-4">
                                    {/* Order Items List */}
                                    {order.order_items && order.order_items.length > 0 ? (
                                      <div className="space-y-3">
                                        <p className="text-xs font-bold text-gray-500 dark:text-white/50 uppercase mb-3">
                                          <i className="fas fa-list mr-2"></i>
                                          {lang === 'ar' ? 'الأصناف المطلوبة' : 'Order Items'}
                                        </p>
                                        {order.order_items.map((item, idx) => (
                                          <div key={idx} className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 p-4 rounded-2xl border-2 border-blue-200 dark:border-blue-500/20">
                                            <div className="flex justify-between items-center">
                                              <div>
                                                <p className="font-black text-[#3E2723] dark:text-white text-base">
                                                  <i className="fas fa-coffee mr-2 text-[#556B2F]"></i>
                                                  {formatItemName(item.name, item.type, item.roast_level)}
                                                </p>
                                                <p className="text-xs text-gray-500 dark:text-white/40 mt-1">
                                                  {lang === 'ar' ? 'النوع:' : 'Type:'} <span className="font-bold capitalize">{item.type}</span>
                                                </p>
                                              </div>
                                              <div className="text-right">
                                                <p className="font-black text-xl text-blue-700 dark:text-blue-400">
                                                  {parseFloat(item.weight).toFixed(3)}
                                                  <span className="text-xs text-gray-500 dark:text-white/40 ml-1">kg</span>
                                                </p>
                                              </div>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 p-4 rounded-2xl border-2 border-blue-200 dark:border-blue-500/20">
                                        <p className="text-xs font-bold text-gray-500 dark:text-white/50 uppercase mb-2">
                                          {lang === 'ar' ? 'نوع المنتج' : 'Product Type'}
                                        </p>
                                        <p className="font-black text-[#3E2723] dark:text-white text-lg capitalize">
                                          <i className="fas fa-coffee mr-2 text-[#556B2F]"></i>
                                          {formatItemName(getProductName(order), order.product_type, '')}
                                        </p>
                                      </div>
                                    )}

                                    {/* Profit Highlight */}
                                    <div className={`p-10 rounded-3xl border-2 shadow-lg mt-4 ${
                                      parseFloat(order.profit) >= 0 
                                        ? 'bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/30 dark:to-emerald-900/20 border-green-300 dark:border-green-700/40' 
                                        : 'bg-gradient-to-br from-red-50 to-rose-50 dark:from-red-900/30 dark:to-rose-900/20 border-red-300 dark:border-red-700/40'
                                    }`}>
                                      <div className="flex items-center justify-between">
                                        <div>
                                          <p className={`text-xs font-bold uppercase mb-2 flex items-center gap-2 ${
                                            parseFloat(order.profit) >= 0 ? 'text-green-700' : 'text-red-700'
                                          }`}>
                                            <i className="fas fa-chart-line"></i>
                                            {lang === 'ar' ? 'الربح المحقق' : 'Realized Profit'}
                                          </p>
                                          <p className={`text-4xl font-black ${
                                            parseFloat(order.profit) >= 0 ? 'text-green-700' : 'text-red-700'
                                          }`}>
                                            {parseFloat(order.profit) >= 0 ? '+' : ''}{parseFloat(order.profit).toFixed(2)}
                                            <span className={`text-lg ${parseFloat(order.profit) >= 0 ? 'text-green-700' : 'text-red-700'} dark:text-white/40 ml-2`}>EGP</span>
                                          </p>
                                        </div>
                                        <div className={`p-4 rounded-full text-white ${
                                          parseFloat(order.profit) >= 0 ? 'bg-green-500' : 'bg-red-500'
                                        }`}>
                                          <i className={`fas ${
                                            parseFloat(order.profit) >= 0 ? 'fa-dollar-sign' : 'fa-exclamation-triangle'
                                          }`}></i>
                                        </div>
                                      </div>
                                      <div className={`mt-3 pt-3 ${
                                        parseFloat(order.profit) >= 0 ? 'border-t border-green-200' : 'border-t border-red-200'
                                      }`}>
                                        <p className={`text-xs font-medium ${
                                          parseFloat(order.profit) >= 0 ? 'text-green-700' : 'text-red-700'
                                        }`}>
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
        </div>
      </div>
    </div>
  );
};

export default SalesHistory;