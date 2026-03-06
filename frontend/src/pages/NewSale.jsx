import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';

const NewSale = ({ lang }) => {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [inventories, setInventories] = useState({ green: [], blended: [], roasted: [], flavor: [] });

  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [items, setItems] = useState([]);
  const [discount, setDiscount] = useState({ value: '', isPercent: false });
  const [payment, setPayment] = useState({ value: '', isPercent: false });

  const [tahn, setTahn]     = useState({ enabled: false, weight: '', fee: '' });
  const [khidma, setKhidma] = useState({ enabled: false, weight: '', fee: '' });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [errors, setErrors]   = useState({});
  const [toast, setToast]     = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [cust, green, blend, roast, flavors] = await Promise.all([
          api.get('/api/products/customers/'),
          api.get('/api/products/green-coffee/'),
          api.get('/api/products/blended-inventory/'),
          api.get('/api/products/roasted-inventory/'),
          api.get('/api/products/flavors/'),
        ]);
        setCustomers(cust.data);
        setInventories({
          green:   green.data,
          blended: blend.data.map(b => ({ id: b.id, name: b.blend_name, total_weight: b.total_weight })),
          roasted: roast.data.map(r => ({ id: r.id, name: r.coffee_name, total_weight: r.total_weight, total_value: r.total_value, roast_level: r.roast_level })),
          flavor:  flavors.data,
        });
      } catch {
        showToast(lang === 'ar' ? 'فشل تحميل البيانات' : 'Failed to load data', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [lang]);

  const suggestions = useMemo(() => {
    const customer = customers.find(c => c.id === parseInt(selectedCustomerId));
    if (!customer?.orders) return [];
    const unique = {};
    customer.orders.forEach(o => {
      const key = `${o.coffee_name}-${o.weight_kg}`;
      unique[key] = { name: o.coffee_name, weight: o.weight_kg, price: o.price_per_kg, id: o.coffee_type, type: o.product_type };
    });
    return Object.values(unique).slice(0, 5);
  }, [selectedCustomerId, customers]);

  const itemsSubtotal  = items.reduce((s, i) => s + (parseFloat(i.total) || 0), 0);
  const tahnAmount     = tahn.enabled   ? parseFloat(tahn.fee   || 0) : 0;
  const khidmaAmount   = khidma.enabled ? parseFloat(khidma.fee || 0) : 0;
  const subtotal       = itemsSubtotal + tahnAmount + khidmaAmount;
  const discountAmount = discount.isPercent
    ? subtotal * (parseFloat(discount.value || 0) / 100)
    : parseFloat(discount.value || 0);
  const finalTotal       = Math.max(0, subtotal - discountAmount);
  const paymentAmount    = payment.isPercent
    ? finalTotal * (parseFloat(payment.value || 0) / 100)
    : parseFloat(payment.value || 0);
const remainingBalance = finalTotal - paymentAmount;

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const validateForm = useCallback(() => {
    const e = {};
    if (!selectedCustomerId) e.customer = lang === 'ar' ? 'يرجى اختيار العميل' : 'Please select a customer';

    const hasService = tahn.enabled || khidma.enabled;
    if (items.length === 0 && !hasService)
      e.items = lang === 'ar' ? 'أضف صنفاً أو فعّل طحن / خدمة' : 'Add an item or enable Grind / Service';

    items.forEach((item, idx) => {
      if (!item.product_id) e[`item_${idx}_product`] = lang === 'ar' ? 'اختر الصنف' : 'Select a product';
      if (!item.weight || parseFloat(item.weight) <= 0) e[`item_${idx}_weight`] = lang === 'ar' ? 'الوزن مطلوب' : 'Weight required';
      if (!item.price_per_kg || parseFloat(item.price_per_kg) <= 0) e[`item_${idx}_price`] = lang === 'ar' ? 'السعر مطلوب' : 'Price required';
      const inv = inventories[item.product_type]?.find(i => i.id == item.product_id);
      if (inv && parseFloat(item.weight) > parseFloat(inv.total_weight || 0))
        e[`item_${idx}_weight`] = lang === 'ar' ? `المتاح: ${inv.total_weight}kg` : `Available: ${inv.total_weight}kg`;
    });

    if (tahn.enabled   && (!tahn.fee   || parseFloat(tahn.fee)   <= 0)) e.tahn_fee   = lang === 'ar' ? 'أدخل رسوم الطحن' : 'Enter grind fee';
    if (khidma.enabled && (!khidma.fee || parseFloat(khidma.fee) <= 0)) e.khidma_fee = lang === 'ar' ? 'أدخل رسوم الخدمة' : 'Enter service fee';
    if (discountAmount > subtotal) e.discount = lang === 'ar' ? 'الخصم أكبر من الإجمالي' : 'Discount exceeds total';
    if (paymentAmount  > finalTotal) e.payment = lang === 'ar' ? 'المدفوع أكبر من الإجمالي' : 'Payment exceeds total';

    setErrors(e);
    return Object.keys(e).length === 0;
  }, [selectedCustomerId, tahn, khidma, items, inventories, discountAmount, subtotal, paymentAmount, finalTotal, lang]);

const addItem = useCallback((type = 'green', prodId = '', weight = '', price = '', name = '', rLevel = 'medium') => {
    setItems(prev => [...prev, { product_type: type, product_id: prodId, roast_level: type === 'roasted' ? rLevel : '', name, weight, price_per_kg: price, total: (parseFloat(weight) * parseFloat(price)) || 0 }]);
    setErrors(prev => ({ ...prev, items: null }));
  }, []);

  const updateItem = useCallback((idx, field, val) => {
    setItems(prev => {
      const next = [...prev];
      const item = { ...next[idx] };
      item[field] = val;
      if (field === 'product_type') { item.name = ''; item.product_id = ''; item.roast_level = val === 'roasted' ? 'medium' : ''; }
      if (field === 'weight' || field === 'price_per_kg') item.total = (parseFloat(item.weight || 0) * parseFloat(item.price_per_kg || 0)).toFixed(2);
      if (field === 'total' && parseFloat(item.weight) > 0) item.price_per_kg = (parseFloat(val) / parseFloat(item.weight)).toFixed(2);
      next[idx] = item;
      return next;
    });
    setErrors(prev => { const e = { ...prev }; delete e[`item_${idx}_${field}`]; return e; });
  }, []);

  const removeItem = useCallback((idx) => { 
    setItems(prev => prev.filter((_, i) => i !== idx)); 
  }, []);

  const printReceipt = (orderId, customerName, orderItems, fin) => {
    const pw = window.open('', '_blank');
    const fmtName = (name, type, roastLevel) => {
      const t = (type || '').toLowerCase();
      if (t === 'green')   return `${name} (أخضر)`;
      if (t === 'roasted') { const l = { light: 'فاتح', medium: 'وسط', dark: 'غامق', specialty: 'Specialty' }[roastLevel] || roastLevel; return `${name} (محمص-${l})`; }
      if (t === 'blended') return `${name} (توليفة)`;
      if (t === 'flavor')  return `${name} (نكهة)`;
      return name;
    };
    const hasExtras = fin.tahnAmount > 0 || fin.khidmaAmount > 0 || fin.discountAmount > 0;

    pw.document.write(`<!DOCTYPE html><html dir="rtl" lang="ar"><head><title>فاتورة #${orderId}</title>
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
        <h1>فاتورة مبيعات</h1><h3>Patria Coffee Beans</h3>
      </div>
      <div class="info-grid">
        <div class="info-item">رقم الفاتورة: INV-${orderId}</div>
        <div class="info-item">التاريخ: ${new Date().toLocaleDateString('ar-EG')}</div>
        <div class="info-item">العميل: ${customerName}</div>
      </div>
      <table><thead><tr>
        <th style="width:40%">الصنف</th><th style="width:20%">الوزن (كجم)</th><th style="width:20%">سعر الكيلو</th><th style="width:20%">الإجمالي</th>
      </tr></thead><tbody>
        ${orderItems.map(item => `<tr><td>${fmtName(item.name, item.product_type, item.roast_level)}</td><td>${parseFloat(item.weight||0).toFixed(3)}</td><td>${parseFloat(item.price_per_kg||0).toFixed(2)}</td><td>${parseFloat(item.total||0).toFixed(2)}</td></tr>`).join('')}
        ${fin.tahnAmount > 0 ? `<tr class="svc-row"><td>⚙️ طحن${fin.tahnWeight ? ` (${parseFloat(fin.tahnWeight).toFixed(3)} كجم)` : ''}</td><td>${fin.tahnWeight ? parseFloat(fin.tahnWeight).toFixed(3) : '-'}</td><td>-</td><td>${fin.tahnAmount.toFixed(2)}</td></tr>` : ''}
        ${fin.khidmaAmount > 0 ? `<tr class="svc-row"><td>🔧 خدمة${fin.khidmaWeight ? ` (${parseFloat(fin.khidmaWeight).toFixed(3)} كجم)` : ''}</td><td>${fin.khidmaWeight ? parseFloat(fin.khidmaWeight).toFixed(3) : '-'}</td><td>-</td><td>${fin.khidmaAmount.toFixed(2)}</td></tr>` : ''}
      </tbody></table>
      <div class="totals">
        ${hasExtras ? `<div class="total-row"><span>المجموع الفرعي:</span><span>${fin.itemsSubtotal.toFixed(2)}</span></div>` : ''}
        ${fin.discountAmount > 0 ? `<div class="total-row" style="color:#555"><span>قيمة الخصم:</span><span>-${fin.discountAmount.toFixed(2)}</span></div>` : ''}
        <div class="total-row final-total"><span>الإجمالي النهائي:</span><span>${fin.finalTotal.toFixed(2)}</span></div>
        <div class="total-row"><span>المدفوع:</span><span>${fin.paymentAmount.toFixed(2)}</span></div>
        <div class="total-row"><span>${fin.remainingBalance > 0 ? 'المبلغ المتبقي:' : 'حالة الدفع:'}</span><span>${fin.remainingBalance > 0 ? fin.remainingBalance.toFixed(2) : 'خالص'}</span></div>
      </div>
      <div class="footer"><p>شكراً لتعاملكم معنا</p><p>Patria Coffee Beans</p></div>
    </div><script>window.onload=function(){window.print()}</script></body></html>`);
    pw.document.close();
  };

  const handleSubmit = async () => {
    if (!validateForm()) { showToast(lang === 'ar' ? 'يرجى تصحيح الأخطاء' : 'Please fix the errors', 'error'); return; }
    try {
      setSaving(true);
      const res = await api.post('/api/products/create-sale/', {
        customer_id: selectedCustomerId,
        date: orderDate,
        items,
        tahn_fee:      tahnAmount,
        tahn_weight:   tahn.enabled   ? parseFloat(tahn.weight   || 0) : 0,
        khidma_fee:    khidmaAmount,
        khidma_weight: khidma.enabled ? parseFloat(khidma.weight || 0) : 0,
        discount_amount: discountAmount,
        initial_payment_amount: paymentAmount,
      });
      const customer = customers.find(c => c.id === parseInt(selectedCustomerId));
      printReceipt(res.data.order_id, customer?.name || '', items, { itemsSubtotal, tahnAmount, tahnWeight: tahn.weight, khidmaAmount, khidmaWeight: khidma.weight, discountAmount, finalTotal, paymentAmount, remainingBalance });
      showToast(lang === 'ar' ? 'تم حفظ الفاتورة بنجاح' : 'Invoice saved successfully');
      setTimeout(() => navigate('/sales-history'), 2000);
    } catch (err) {
      showToast(err.response?.data?.error || err.response?.data?.message || (lang === 'ar' ? 'حدث خطأ' : 'Error saving'), 'error');
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen bg-[#F7F3EA] dark:bg-[#060608]">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 border-4 border-[#556B2F] dark:border-red-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-gray-600 dark:text-white/70 font-medium">{lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}</p>
      </div>
    </div>
  );

const ServicePanel = React.memo(({ state, setState, icon, colorClass, bgClass, borderClass, ringClass, label, feeKey, feeError }) => (
    <div className={`rounded-2xl border-2 overflow-hidden transition-all duration-300 ${state.enabled ? borderClass + ' shadow-lg' : 'border-gray-200 dark:border-white/15'} bg-white/70 dark:bg-white/5`}>
      <button
        type="button"
        onClick={() => setState(p => ({ ...p, enabled: !p.enabled }))}
        className={`w-full p-4 flex items-center justify-between font-black text-lg transition-all duration-300 ${state.enabled ? colorClass + ' text-white' : 'bg-black/5 dark:bg-white/10 text-gray-600 dark:text-white/70 hover:text-gray-800 dark:hover:text-white'}`}>
        <div className="flex items-center gap-3">
          <i className={`fas ${icon} text-xl`}></i>
          <span>{label}</span>
        </div>
        <div className={`w-12 h-6 rounded-full transition-all duration-300 flex items-center px-1 ${state.enabled ? 'bg-white/30' : 'bg-gray-300 dark:bg-white/20'}`}>
          <div className={`w-4 h-4 rounded-full bg-white shadow transition-all duration-300 ${state.enabled ? 'translate-x-6' : 'translate-x-0'}`}></div>
        </div>
      </button>

      {state.enabled && (
        <div className={`p-5 ${bgClass} space-y-4`} onClick={(e) => e.stopPropagation()}>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-gray-600 uppercase mb-2 block">
                <i className="fas fa-weight mr-1"></i>
                {lang === 'ar' ? 'الوزن (كجم)' : 'Weight (kg)'}
              </label>
              <input
                type="number" step="0.001" placeholder="0.000"
                className={`w-full p-3 border-2 ${borderClass} bg-white dark:bg-white/5 rounded-xl font-bold text-sm ${ringClass} outline-none transition-all no-arrows text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/40`}
                value={state.weight}
                onChange={e => setState(p => ({ ...p, weight: e.target.value }))}
                onClick={(e) => e.stopPropagation()}
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-600 uppercase mb-2 block">
                <i className="fas fa-dollar-sign mr-1"></i>
                {lang === 'ar' ? 'الرسوم' : 'Fee'} <span className="text-red-500">*</span>
              </label>
              <input
                type="number" step="0.01" placeholder="0.00"
                className={`w-full p-3 border-2 bg-white dark:bg-white/5 rounded-xl font-bold text-sm outline-none transition-all no-arrows text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/40 ${errors[feeKey] ? 'border-red-300 focus:ring-2 focus:ring-red-200' : borderClass + ' ' + ringClass}`}
                value={state.fee}
                onChange={e => { setState(p => ({ ...p, fee: e.target.value })); setErrors(p => ({ ...p, [feeKey]: null })); }}
                onClick={(e) => e.stopPropagation()}
              />
              {errors[feeKey] && <p className="text-red-500 text-xs mt-1"><i className="fas fa-exclamation-circle mr-1"></i>{errors[feeKey]}</p>}
            </div>
          </div>

          {(state.weight || state.fee) && (
            <div className={`${bgClass} border ${borderClass} rounded-xl p-3 text-sm text-gray-700 dark:text-white/80 flex items-center gap-2`}>
              <i className={`fas ${icon}`}></i>
              <span>
                {state.weight ? `${parseFloat(state.weight).toFixed(3)} kg` : ''}
                {state.weight && state.fee ? ' — ' : ''}
                {state.fee ? `${parseFloat(state.fee).toFixed(2)} ${lang === 'ar' ? 'رسوم' : 'fee'}` : ''}
              </span>
              {state.fee && parseFloat(state.fee) > 0 && paymentAmount < finalTotal && (
                <span className="mr-auto text-xs bg-yellow-100 text-yellow-700 border border-yellow-300 px-2 py-1 rounded-full">
                  {lang === 'ar' ? 'قد يكون في ذمة العميل' : 'May be in customer debt'}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  ));

  return (
    <div className={`${lang === 'ar' ? 'font-arabic' : ''}`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="min-h-screen bg-[#F7F3EA] dark:bg-[#060608]">
        <div className="max-w-7xl mx-auto px-4 py-8 pb-24">

      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-6 py-4 rounded-2xl shadow-2xl transform transition-all duration-300 animate-slide-in text-white font-medium flex items-center gap-3 border border-black/10 dark:border-white/10 ${toast.type === 'success' ? 'bg-green-500' : toast.type === 'error' ? 'bg-red-500' : 'bg-blue-500'}`}>
          <i className={`fas ${toast.type === 'success' ? 'fa-check-circle' : toast.type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'} text-xl`}></i>
          <span>{toast.message}</span>
        </div>
      )}

      <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 border border-black/10 dark:border-white/10 hover:shadow-xl transition-shadow duration-300 mb-8">
        <h1 className="font-black text-3xl sm:text-4xl text-[#1D1510] dark:text-white tracking-tight flex items-center gap-3">
          <span className="bg-[#556B2F] dark:bg-red-600 text-white p-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10">
            <i className="fas fa-receipt text-xl"></i>
          </span>
          {lang === 'ar' ? 'فاتورة جديدة' : 'New Invoice'}
        </h1>
        <p className="text-sm font-bold text-gray-600 dark:text-white/60">
          {lang === 'ar' ? 'أنشئ فاتورة مبيعات جديدة' : 'Create a new sales invoice'}
        </p>
      </div>

      <div className="space-y-6">

        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-8 rounded-3xl shadow-lg border border-black/10 dark:border-white/10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <label className="flex items-center gap-2 font-black text-[#1D1510] dark:text-white/80">
                <i className="fas fa-user text-[#556B2F]"></i>
                {lang === 'ar' ? 'العميل' : 'Customer'} <span className="text-red-500">*</span>
              </label>
              <select
                className={`w-full p-4 bg-white dark:bg-[#1a1b1e] border-2 rounded-2xl outline-none transition-all text-gray-900 dark:text-white ${errors.customer ? 'border-red-300 focus:ring-2 focus:ring-red-200' : 'border-gray-200 dark:border-white/15 focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400'}`}
                value={selectedCustomerId}
                onChange={e => { setSelectedCustomerId(e.target.value); setErrors(p => ({ ...p, customer: null })); }}>
                <option value="" className="bg-white dark:bg-[#1a1b1e] text-gray-900 dark:text-white">{lang === 'ar' ? 'اختر العميل' : 'Select Customer'}</option>
                {customers.map(c => <option key={c.id} value={c.id} className="bg-white dark:bg-[#1a1b1e] text-gray-900 dark:text-white">{c.name}</option>)}
              </select>
              {errors.customer && <p className="text-red-500 text-sm flex items-center gap-2"><i className="fas fa-exclamation-circle"></i>{errors.customer}</p>}

              {suggestions.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-gray-500 dark:text-white/60 font-bold">{lang === 'ar' ? 'طلبات سابقة:' : 'Previous orders:'}</p>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((s, i) => (
                      <button key={i} onClick={() => addItem(s.type, s.id, s.weight, s.price, s.name)}
                        className="text-xs bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-200 px-4 py-2 rounded-full border border-black/5 dark:border-white/10 hover:bg-blue-600 hover:text-white transition-all">
                        {s.name} ({s.weight}kg @ {s.price}/kg)
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <label className="flex items-center gap-2 font-black text-[#1D1510] dark:text-white/80">
                <i className="fas fa-calendar-alt text-[#556B2F]"></i>
                {lang === 'ar' ? 'تاريخ الفاتورة' : 'Invoice Date'}
              </label>
              <input type="date"
                className="w-full p-4 bg-white dark:bg-white/5 border-2 border-gray-200 dark:border-white/15 rounded-2xl outline-none focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400 transition-all text-gray-900 dark:text-white"
                value={orderDate} onChange={e => setOrderDate(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-lg border-2 border-gray-100 dark:border-white/10 overflow-hidden">
          <div className="p-6 bg-gradient-to-r from-[#3E2723] to-[#4a312d] text-white flex justify-between items-center">
            <div className="flex items-center gap-3">
              <i className="fas fa-box-open text-2xl"></i>
              <div>
                <h3 className="font-black text-lg">{lang === 'ar' ? 'الأصناف المطلوبة' : 'Order Items'}</h3>
                <p className="text-xs text-gray-300">{items.length} {lang === 'ar' ? 'صنف' : 'items'}</p>
              </div>
            </div>
            <button onClick={() => addItem()}
              className="bg-[#556B2F] dark:bg-red-600 px-6 py-3 rounded-2xl font-black hover:bg-[#4A5F29] dark:hover:bg-red-700 transition-all shadow-md hover:shadow-lg border border-black/10 dark:border-white/10 flex items-center gap-2">
              <i className="fas fa-plus"></i>
              {lang === 'ar' ? 'إضافة صنف' : 'Add Item'}
            </button>
          </div>

          {errors.items && (
            <div className="mx-6 mt-4 p-4 bg-red-50 dark:bg-red-500/10 border-l-4 border-red-500 dark:border-red-500/20 rounded-lg">
              <p className="text-red-700 font-medium flex items-center gap-2"><i className="fas fa-exclamation-triangle"></i>{errors.items}</p>
            </div>
          )}

          <div className="p-6 space-y-4">
            {items.length === 0 ? (
              <div className="text-center py-10 text-gray-400 dark:text-white/60">
                <i className="fas fa-inbox text-5xl mb-3 block"></i>
                <p className="font-medium">{lang === 'ar' ? 'لا توجد أصناف بعد' : 'No items yet'}</p>
              </div>
            ) : items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-4 p-5 bg-white/70 dark:bg-white/5 rounded-3xl border border-black/10 dark:border-white/10 hover:shadow-lg transition-all">
                <div className="md:col-span-12 flex items-center gap-3 mb-1">
                  <span className="bg-[#556B2F] dark:bg-red-600 text-white px-3 py-1 rounded-full text-xs font-black border border-black/10 dark:border-white/10">#{idx + 1}</span>
                  <div className="h-px flex-1 bg-black/10 dark:bg-white/10"></div>
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-gray-500 uppercase mb-2 block"><i className="fas fa-tag mr-1"></i>{lang === 'ar' ? 'النوع' : 'Type'}</label>
                  <select className="w-full p-3 bg-white dark:bg-[#1a1b1e] border-2 border-gray-300 dark:border-white/15 rounded-xl text-sm font-bold text-gray-900 dark:text-white outline-none focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400 transition-all"
                    value={item.product_type} onChange={e => updateItem(idx, 'product_type', e.target.value)}>
                    <option value="green">{lang === 'ar' ? 'بن أخضر' : 'Green'}</option>
                    <option value="blended">{lang === 'ar' ? 'توليفة' : 'Blended'}</option>
                    <option value="roasted">{lang === 'ar' ? 'بن محمص' : 'Roasted'}</option>
                    <option value="flavor">{lang === 'ar' ? 'نكهة' : 'Flavor'}</option>
                  </select>
                </div>

                {item.product_type === 'roasted' && (
                  <div className="md:col-span-2">
                    <label className="text-xs font-bold text-orange-500 uppercase mb-2 block"><i className="fas fa-temperature-high mr-1"></i>{lang === 'ar' ? 'التحميص' : 'Roast'}</label>
                    <select className="w-full p-3 bg-orange-50 dark:bg-[#1a1b1e] border-2 border-orange-200 dark:border-orange-500/20 rounded-xl text-sm font-black text-orange-700 dark:text-orange-200 outline-none focus:ring-0 focus:border-orange-400 transition-all"
                      value={item.roast_level}
                      onChange={e => { updateItem(idx, 'roast_level', e.target.value); updateItem(idx, 'product_id', ''); }}>
                      <option value="light">{lang === 'ar' ? 'فاتح' : 'Light'}</option>
                      <option value="medium">{lang === 'ar' ? 'وسط' : 'Medium'}</option>
                      <option value="dark">{lang === 'ar' ? 'غامق' : 'Dark'}</option>
                      <option value="specialty">Specialty</option>
                    </select>
                  </div>
                )}

                <div className={item.product_type === 'roasted' ? 'md:col-span-3' : 'md:col-span-5'}>
                  <label className="text-xs font-bold text-gray-500 uppercase mb-2 block"><i className="fas fa-coffee mr-1"></i>{lang === 'ar' ? 'الصنف' : 'Product'}<span className="text-red-500 ml-1">*</span></label>
                  <select
                    className={`w-full p-3 bg-white dark:bg-[#1a1b1e] border-2 rounded-xl text-sm font-bold outline-none transition-all text-gray-900 dark:text-white ${errors[`item_${idx}_product`] ? 'border-red-300 focus:ring-2 focus:ring-red-200' : 'border-gray-300 dark:border-white/15 focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400'}`}
                    value={item.product_id}
                    onChange={e => {
                      const p = inventories[item.product_type]?.find(i => i.id == e.target.value);
                      updateItem(idx, 'product_id', e.target.value);
                      updateItem(idx, 'name', p?.name || '');
                    }}>
                    <option value="">--</option>
                    {item.product_type === 'roasted'
                      ? inventories.roasted.filter(i => i.roast_level === item.roast_level).map(i => <option key={i.id} value={i.id}>{i.name} ({parseFloat(i.total_weight || 0).toFixed(1)}kg)</option>)
                      : inventories[item.product_type]?.map(i => <option key={i.id} value={i.id}>{i.name} ({parseFloat(i.total_weight || 0).toFixed(1)}kg)</option>)}
                  </select>
                  {errors[`item_${idx}_product`] && <p className="text-red-500 text-xs mt-1"><i className="fas fa-exclamation-circle mr-1"></i>{errors[`item_${idx}_product`]}</p>}
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-gray-500 uppercase mb-2 block"><i className="fas fa-weight mr-1"></i>{lang === 'ar' ? 'الوزن (كجم)' : 'Weight (kg)'}<span className="text-red-500 ml-1">*</span></label>
                  <input type="number" step="0.001" placeholder="0.000"
                    className={`w-full p-3 border-2 rounded-xl font-bold text-sm outline-none transition-all no-arrows bg-white dark:bg-white/5 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/40 ${errors[`item_${idx}_weight`] ? 'border-red-300 focus:ring-2 focus:ring-red-200' : 'border-gray-300 dark:border-white/15 focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400'}`}
                    value={item.weight} onChange={e => updateItem(idx, 'weight', e.target.value)} />
                  {errors[`item_${idx}_weight`] && <p className="text-red-500 text-xs mt-1"><i className="fas fa-exclamation-circle mr-1"></i>{errors[`item_${idx}_weight`]}</p>}
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-gray-500 uppercase mb-2 block"><i className="fas fa-dollar-sign mr-1"></i>{lang === 'ar' ? 'سعر/كجم' : 'Price/kg'}<span className="text-red-500 ml-1">*</span></label>
                  <input type="number" step="0.01" placeholder="0.00"
                    className={`w-full p-3 border-2 rounded-xl font-bold text-sm outline-none transition-all no-arrows bg-white dark:bg-white/5 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/40 ${errors[`item_${idx}_price`] ? 'border-red-300 focus:ring-2 focus:ring-red-200' : 'border-gray-300 dark:border-white/15 focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400'}`}
                    value={item.price_per_kg} onChange={e => updateItem(idx, 'price_per_kg', e.target.value)} />
                  {errors[`item_${idx}_price`] && <p className="text-red-500 text-xs mt-1"><i className="fas fa-exclamation-circle mr-1"></i>{errors[`item_${idx}_price`]}</p>}
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-gray-500 uppercase mb-2 block"><i className="fas fa-calculator mr-1"></i>{lang === 'ar' ? 'الإجمالي' : 'Total'}</label>
                  <input type="number" step="0.01" placeholder="0.00"
                    className="w-full p-3 border-2 border-green-300 dark:border-green-500/30 rounded-xl bg-green-50 dark:bg-green-500/10 font-black text-[#3E2723] dark:text-green-200 text-sm focus:ring-0 focus:border-green-400 outline-none transition-all no-arrows"
                    value={item.total} onChange={e => updateItem(idx, 'total', e.target.value)} />
                </div>

                <div className="md:col-span-1 flex items-end justify-center">
                  <button onClick={() => removeItem(idx)}
                    className="w-full px-4 py-3 text-red-600 dark:text-red-300 hover:bg-red-500 hover:text-white rounded-2xl transition-all border-2 border-red-200 dark:border-red-500/30 hover:border-red-500">
                    <i className="fas fa-trash-alt"></i>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-8 rounded-3xl shadow-2xl border border-black/10 dark:border-white/10 space-y-8">

          <div>
            <p className="text-xs font-bold text-gray-500 dark:text-white/60 uppercase tracking-wider mb-3">
              <i className="fas fa-concierge-bell mr-2"></i>
              {lang === 'ar' ? 'الخدمات الإضافية' : 'Additional Services'}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <ServicePanel
                state={tahn} setState={setTahn}
                icon="fa-cog"
                colorClass="bg-amber-500"
                bgClass="bg-amber-50 dark:bg-amber-500/10"
                borderClass="border-amber-300 dark:border-amber-500/20"
                ringClass="focus:ring-0 focus:border-amber-400"
                label={lang === 'ar' ? 'طحن' : 'Grind'}
                feeKey="tahn_fee"
              />

              <ServicePanel
                state={khidma} setState={setKhidma}
                icon="fa-tools"
                colorClass="bg-teal-500"
                bgClass="bg-teal-50 dark:bg-teal-500/10"
                borderClass="border-teal-300 dark:border-teal-500/20"
                ringClass="focus:ring-0 focus:border-teal-400"
                label={lang === 'ar' ? 'خدمة' : 'Service'}
                feeKey="khidma_fee"
              />

            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <i className="fas fa-percent text-blue-600 dark:text-blue-300 text-xl"></i>
                <h4 className="font-black text-gray-700 dark:text-white text-lg">{lang === 'ar' ? 'الخصم' : 'Discount'}</h4>
              </div>
              <div className="flex gap-3">
                <input type="number" step="0.01" placeholder="0.00"
                  className={`flex-1 p-4 border-2 rounded-xl font-black text-lg outline-none transition-all no-arrows bg-white dark:bg-white/5 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/40 ${errors.discount ? 'border-red-300 focus:ring-2 focus:ring-red-200' : 'border-blue-200 dark:border-white/15 focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400'}`}
                  value={discount.value}
                  onChange={e => { setDiscount(p => ({ ...p, value: e.target.value })); setErrors(p => ({ ...p, discount: null })); }} />
                <button onClick={() => setDiscount(p => ({ ...p, isPercent: !p.isPercent }))}
                  className={`px-6 rounded-xl font-black text-lg transition-all border border-black/10 dark:border-white/10 ${discount.isPercent ? 'bg-blue-600 text-white shadow-lg' : 'bg-white dark:bg-white/5 text-gray-600 dark:text-white/70 hover:bg-black/5 dark:hover:bg-white/10'}`}>
                  <i className="fas fa-percent"></i>
                </button>
              </div>
              {errors.discount && <p className="text-red-500 text-sm flex items-center gap-2"><i className="fas fa-exclamation-circle"></i>{errors.discount}</p>}
              <div className="text-sm text-gray-600 dark:text-white/70 bg-blue-50 dark:bg-blue-500/10 p-3 rounded-2xl border border-black/5 dark:border-white/10">
                {lang === 'ar' ? 'مبلغ الخصم:' : 'Discount:'} <span className="font-bold text-blue-700 dark:text-blue-200 ml-2">{discountAmount.toFixed(2)}</span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <i className="fas fa-money-bill-wave text-green-600 dark:text-green-300 text-xl"></i>
                <h4 className="font-black text-gray-700 dark:text-white text-lg">{lang === 'ar' ? 'المبلغ المدفوع' : 'Initial Payment'}</h4>
              </div>
              <div className="flex gap-3">
                <input type="number" step="0.01" placeholder="0.00"
                  className={`flex-1 p-4 border-2 rounded-xl font-black text-lg outline-none transition-all no-arrows bg-white dark:bg-white/5 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/40 ${errors.payment ? 'border-red-300 focus:ring-2 focus:ring-red-200' : 'border-green-200 dark:border-white/15 focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400'}`}
                  value={payment.value}
                  onChange={e => { setPayment(p => ({ ...p, value: e.target.value })); setErrors(p => ({ ...p, payment: null })); }} />
                <button onClick={() => setPayment(p => ({ ...p, isPercent: !p.isPercent }))}
                  className={`px-6 rounded-xl font-black text-lg transition-all border border-black/10 dark:border-white/10 ${payment.isPercent ? 'bg-green-600 text-white shadow-lg' : 'bg-white dark:bg-white/5 text-gray-600 dark:text-white/70 hover:bg-black/5 dark:hover:bg-white/10'}`}>
                  <i className="fas fa-percent"></i>
                </button>
              </div>
              {errors.payment && <p className="text-red-500 text-sm flex items-center gap-2"><i className="fas fa-exclamation-circle"></i>{errors.payment}</p>}
              <div className="text-sm text-gray-600 dark:text-white/70 bg-green-50 dark:bg-green-500/10 p-3 rounded-2xl border border-black/5 dark:border-white/10">
                {lang === 'ar' ? 'المبلغ المدفوع:' : 'Payment:'} <span className="font-bold text-green-700 dark:text-green-200 ml-2">{paymentAmount.toFixed(2)}</span>
              </div>
            </div>

            <div className="bg-[#FBF8F1] dark:bg-[#060608] p-6 rounded-3xl space-y-3 shadow-xl border border-black/10 dark:border-white/10">
              <div className="flex items-center gap-2 mb-2">
                <i className="fas fa-receipt text-2xl text-[#3E2723] dark:text-white"></i>
                <h4 className="font-black text-xl text-[#1D1510] dark:text-white">{lang === 'ar' ? 'الملخص' : 'Summary'}</h4>
              </div>

              <div className="space-y-2 text-sm text-gray-700 dark:text-white/80">
                {items.length > 0 && (
                  <div className="flex justify-between pb-2 border-b border-black/10 dark:border-white/10">
                    <span className="text-gray-600 dark:text-white/60 font-bold">{lang === 'ar' ? 'الأصناف:' : 'Items:'}</span>
                    <span className="font-bold">{itemsSubtotal.toFixed(2)}</span>
                  </div>
                )}
                {tahnAmount > 0 && (
                  <div className="flex justify-between pb-2 border-b border-black/10 dark:border-white/10">
                    <span className="text-gray-600 dark:text-white/60 font-bold">⚙️ {lang === 'ar' ? 'طحن' : 'Grind'}{tahn.weight ? ` (${parseFloat(tahn.weight).toFixed(2)}kg)` : ''}:</span>
                    <span className="font-black text-amber-700 dark:text-amber-200">+{tahnAmount.toFixed(2)}</span>
                  </div>
                )}
                {khidmaAmount > 0 && (
                  <div className="flex justify-between pb-2 border-b border-black/10 dark:border-white/10">
                    <span className="text-gray-600 dark:text-white/60 font-bold">🔧 {lang === 'ar' ? 'خدمة' : 'Service'}{khidma.weight ? ` (${parseFloat(khidma.weight).toFixed(2)}kg)` : ''}:</span>
                    <span className="font-black text-teal-700 dark:text-teal-200">+{khidmaAmount.toFixed(2)}</span>
                  </div>
                )}
                {discountAmount > 0 && (
                  <div className="flex justify-between pb-2 border-b border-black/10 dark:border-white/10">
                    <span className="text-gray-600 dark:text-white/60 font-bold">{lang === 'ar' ? 'الخصم:' : 'Discount:'}</span>
                    <span className="font-black text-yellow-700 dark:text-yellow-200">-{discountAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-2xl font-black pt-1 text-[#1D1510] dark:text-white">
                  <span>{lang === 'ar' ? 'الصافي:' : 'Total:'}</span>
                  <span>{finalTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm pt-2 border-t border-black/10 dark:border-white/10">
                  <span className="text-gray-600 dark:text-white/60 font-bold">{lang === 'ar' ? 'المدفوع:' : 'Paid:'}</span>
                  <span className="font-black text-green-700 dark:text-green-200">{paymentAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-lg font-black text-[#1D1510] dark:text-white">
                  <span>{lang === 'ar' ? 'المتبقي:' : 'Balance:'}</span>
                  <span className={remainingBalance > 0 ? 'text-yellow-700 dark:text-yellow-200' : 'text-green-700 dark:text-green-200'}>
                    {remainingBalance > 0 ? remainingBalance.toFixed(2) : (lang === 'ar' ? 'خالص ✓' : 'Paid ✓')}
                  </span>
                </div>
              </div>

              <button onClick={handleSubmit} disabled={!selectedCustomerId || saving}
                className="w-full mt-4 bg-[#556B2F] dark:bg-red-600 text-white py-4 rounded-2xl font-black text-lg hover:bg-[#4A5F29] dark:hover:bg-red-700 disabled:bg-gray-400 disabled:text-gray-200 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg border border-black/10 dark:border-white/10 flex items-center justify-center gap-3">
                {saving
                  ? <><i className="fas fa-spinner fa-spin"></i>{lang === 'ar' ? 'جاري الحفظ...' : 'Saving...'}</>
                  : <><i className="fas fa-save"></i>{lang === 'ar' ? 'حفظ الفاتورة' : 'Save Invoice'}</>}
              </button>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes slide-in { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        .animate-slide-in { animation: slide-in 0.3s ease-out; }
        
        input[type=number].no-arrows::-webkit-outer-spin-button,
        input[type=number].no-arrows::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        
        input[type=number].no-arrows {
          -moz-appearance: textfield;
        }

        .dark select option {
          background-color: #1a1b1e;
          color: #ffffff;
        }

        .dark select option:checked {
          background-color: #2a2b2e;
        }
      `}</style>
    </div>
  </div>
</div>
);
};

export default NewSale;