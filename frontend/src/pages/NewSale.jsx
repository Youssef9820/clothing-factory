import React, { useState, useEffect, useMemo } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';


const NewSale = ({ lang }) => {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [inventories, setInventories] = useState({ 
    green: [], 
    blended: [], 
    roasted: [], 
    flavor: [] 
  });
  
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [items, setItems] = useState([]); 
  const [discount, setDiscount] = useState({ value: 0, isPercent: false });
  const [payment, setPayment] = useState({ value: 0, isPercent: false, date: new Date().toISOString().split('T')[0] });
  
  // UI State
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [toast, setToast] = useState(null);

  // Load data with error handling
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
          green: green.data,
          blended: blend.data.map(b => ({ id: b.id, name: b.blend_name, total_weight: b.total_weight })),
          roasted: roast.data.map(r => ({ 
  id: r.id, 
  name: r.coffee_name, // CHANGED: Matches backend serializer
  total_weight: r.total_weight,
  total_value: r.total_value,
  roast_level: r.roast_level // CRITICAL: This allows the filter to work
})),
          flavor: flavors.data
        });
        setLoading(false);
      } catch (err) {
        showToast(lang === 'ar' ? 'فشل تحميل البيانات' : 'Failed to load data', 'error');
        setLoading(false);
      }
    };
    fetchData();
  }, [lang]);

  const suggestions = useMemo(() => {
    const customer = customers.find(c => c.id === parseInt(selectedCustomerId));
    if (!customer || !customer.orders) return [];
    const unique = {};
    customer.orders.forEach(o => {
      const key = `${o.coffee_name}-${o.weight_kg}`;
      unique[key] = { name: o.coffee_name, weight: o.weight_kg, price: o.price_per_kg, id: o.coffee_type, type: o.product_type };
    });
    return Object.values(unique).slice(0, 5);
  }, [selectedCustomerId, customers]);

  const subtotal = items.reduce((sum, i) => sum + (parseFloat(i.total) || 0), 0);
  const discountAmount = discount.isPercent ? (subtotal * (discount.value / 100)) : parseFloat(discount.value || 0);
  const finalTotal = Math.max(0, subtotal - discountAmount);
  const paymentAmount = payment.isPercent ? (finalTotal * (payment.value / 100)) : parseFloat(payment.value || 0);
  const remainingBalance = finalTotal - paymentAmount;

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!selectedCustomerId) {
      newErrors.customer = lang === 'ar' ? 'يرجى اختيار العميل' : 'Please select a customer';
    }
    
    if (items.length === 0) {
      newErrors.items = lang === 'ar' ? 'يرجى إضافة صنف واحد على الأقل' : 'Please add at least one item';
    }
    
    items.forEach((item, idx) => {
      if (!item.product_id) {
        newErrors[`item_${idx}_product`] = lang === 'ar' ? 'يرجى اختيار الصنف' : 'Please select a product';
      }
      if (!item.weight || parseFloat(item.weight) <= 0) {
        newErrors[`item_${idx}_weight`] = lang === 'ar' ? 'الوزن مطلوب' : 'Weight is required';
      }
      if (!item.price_per_kg || parseFloat(item.price_per_kg) <= 0) {
        newErrors[`item_${idx}_price`] = lang === 'ar' ? 'السعر مطلوب' : 'Price is required';
      }
      
      // Check inventory availability
      const inventory = inventories[item.product_type]?.find(i => i.id == item.product_id);
      if (inventory && parseFloat(item.weight) > parseFloat(inventory.total_weight || 0)) {
        newErrors[`item_${idx}_weight`] = lang === 'ar' 
          ? `المخزون المتاح: ${inventory.total_weight}kg` 
          : `Available stock: ${inventory.total_weight}kg`;
      }
    });
    
    if (discountAmount > subtotal) {
      newErrors.discount = lang === 'ar' ? 'الخصم أكبر من الإجمالي' : 'Discount exceeds subtotal';
    }
    
    if (paymentAmount > finalTotal) {
      newErrors.payment = lang === 'ar' ? 'المبلغ المدفوع أكبر من الإجمالي' : 'Payment exceeds total';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const addItem = (type = 'green', prodId = '', weight = '', price = '', name = '', rLevel = 'medium') => {
    setItems([...items, { 
      product_type: type, 
      product_id: prodId, 
      roast_level: type === 'roasted' ? rLevel : '', // Added this line
      name, 
      weight, 
      price_per_kg: price, 
      total: (weight * price) || 0 
    }]);
    setErrors(prev => ({ ...prev, items: null }));
  };

  const updateItem = (index, field, val) => {
    const newItems = [...items];
    const item = newItems[index];
    item[field] = val;

    if (field === 'weight' || field === 'price_per_kg') {
      item.total = (parseFloat(item.weight || 0) * parseFloat(item.price_per_kg || 0)).toFixed(2);
    } else if (field === 'total') {
      if (parseFloat(item.weight) > 0) {
        item.price_per_kg = (parseFloat(val) / parseFloat(item.weight)).toFixed(2);
      }
    }
    
    setItems(newItems);
    // Clear specific item errors
    setErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[`item_${index}_${field}`];
      return newErrors;
    });
  };

const removeItem = (index) => {
    setItems(items.filter((_, i) => i !== index));
    showToast(lang === 'ar' ? 'تم حذف الصنف' : 'Item removed', 'info');
  };

const printReceipt = (orderId, customerName, orderItems, financials) => {
    const printWindow = window.open('', '_blank');
    const { subtotal, discountAmount, finalTotal, paymentAmount, remainingBalance } = financials;

    // Helper to format names exactly like SalesHistory
    const formatItemName = (name, type, roastLevel) => {
      if (!name) return '';
      const cleanType = (type || '').toLowerCase();
      
      if (cleanType === 'green') return `${name} (أخضر)`;
      
      if (cleanType === 'roasted') {
        let levelName = roastLevel;
        if (roastLevel === 'light') levelName = 'فاتح';
        else if (roastLevel === 'medium') levelName = 'وسط';
        else if (roastLevel === 'dark') levelName = 'غامق';
        else if (roastLevel === 'specialty') levelName = 'Specialty';
        return `${name} (محمص-${levelName || ''})`;
      }

      if (cleanType === 'blended') return `${name} (توليفة)`;
      if (cleanType === 'flavor') return `${name} (نكهة)`;
      
      return name;
    };
    
    const htmlContent = `
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <title>فاتورة #${orderId}</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 20px; color: #000; }
          .container { max-width: 210mm; margin: 0 auto; border: 1px solid #eee; padding: 40px; min-height: 297mm; }
          .header { text-align: center; margin-bottom: 40px; border-bottom: 2px solid #000; padding-bottom: 20px; }
          .logo { width: 100px; height: auto; filter: grayscale(100%); margin-bottom: 15px; }
          .info-grid { display: flex; justify-content: space-between; margin-bottom: 30px; border-bottom: 1px solid #ccc; padding-bottom: 20px; }
          .info-item { font-size: 16px; font-weight: bold; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
          th { border-bottom: 2px solid #000; padding: 10px; text-align: right; font-weight: bold; }
          td { border-bottom: 1px solid #eee; padding: 10px; text-align: right; }
          .totals { margin-left: auto; width: 300px; }
          .total-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 16px; }
          .final-total { border-top: 2px solid #000; border-bottom: 2px solid #000; padding: 15px 0; font-weight: 900; font-size: 20px; margin-top: 10px; }
          .footer { text-align: center; margin-top: 50px; font-size: 12px; color: #555; border-top: 1px solid #eee; padding-top: 20px; }
          @media print {
            body { padding: 0; }
            .container { border: none; padding: 0; }
            @page { size: A4; margin: 20mm; }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <img src="/logo.png" class="logo" alt="Patria Coffee" />
            <h1>فاتورة مبيعات</h1>
            <h3>Patria Coffee Beans</h3>
          </div>

          <div class="info-grid">
            <div class="info-item">رقم الفاتورة: INV-${orderId}</div>
            <div class="info-item">التاريخ: ${new Date().toLocaleDateString('ar-EG')}</div>
            <div class="info-item">العميل: ${customerName}</div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 40%">الصنف</th>
                <th style="width: 20%">الوزن (كجم)</th>
                <th style="width: 20%">سعر الكيلو</th>
                <th style="width: 20%">الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              ${orderItems.map(item => `
                <tr>
                  <td>${formatItemName(item.name, item.product_type, item.roast_level)}</td>
                  <td>${parseFloat(item.weight).toFixed(3)}</td>
                  <td>${parseFloat(item.price_per_kg).toFixed(2)}</td>
                  <td>${parseFloat(item.total).toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="totals">
            ${discountAmount > 0 ? `
              <div class="total-row">
                <span>المجموع الفرعي:</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <div class="total-row" style="color: #555;">
                <span>قيمة الخصم:</span>
                <span>-${discountAmount.toFixed(2)}</span>
              </div>
            ` : ''}
            
            <div class="total-row final-total">
              <span>الإجمالي النهائي:</span>
              <span>${finalTotal.toFixed(2)}</span>
            </div>
            <div class="total-row">
              <span>المدفوع:</span>
              <span>${paymentAmount.toFixed(2)}</span>
            </div>
            <div class="total-row">
              <span>${remainingBalance > 0 ? 'المبلغ المتبقي:' : 'حالة الدفع:'}</span>
              <span>${remainingBalance > 0 ? remainingBalance.toFixed(2) : 'خالص'}</span>
            </div>
          </div>

          <div class="footer">
            <p>شكراً لتعاملكم معنا</p>
            <p>Patria Coffee Beans</p>
          </div>
        </div>
        <script>
          window.onload = function() { window.print(); }
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      showToast(lang === 'ar' ? 'يرجى تصحيح الأخطاء' : 'Please fix the errors', 'error');
      return;
    }

   try {
      setSaving(true);
      // Fixed: Capture the response to get the Order ID
      const res = await api.post('/api/products/create-sale/', {
        customer_id: selectedCustomerId,
        date: orderDate,
        items: items,
        discount_amount: discountAmount,
        initial_payment_amount: paymentAmount,
        payment_date: payment.date
      });
      
      // Print Receipt Logic
      const customer = customers.find(c => c.id === parseInt(selectedCustomerId));
      const customerName = customer ? customer.name : 'Unknown';
      
      printReceipt(res.data.order_id, customerName, items, {
        subtotal,
        discountAmount,
        finalTotal,
        paymentAmount,
        remainingBalance
      });

      showToast(lang === 'ar' ? 'تم حفظ الفاتورة بنجاح' : 'Invoice saved successfully', 'success');
      // Slightly increased delay to allow print window to open safely before navigation
      setTimeout(() => navigate('/sales-history'), 2000);
    } catch (err) {
      const errorMsg = err.response?.data?.error || err.response?.data?.message || (lang === 'ar' ? 'حدث خطأ في حفظ الفاتورة' : 'Error saving invoice');
      showToast(errorMsg, 'error');
      setSaving(false);
    }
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
          {lang === 'ar' ? 'فاتورة جديدة' : 'New Invoice'}
        </h1>
        <p className="text-gray-500">
          {lang === 'ar' ? 'أنشئ فاتورة مبيعات جديدة' : 'Create a new sales invoice'}
        </p>
      </div>

      <div className="space-y-6">
        {/* Customer & Date Card */}
        <div className="bg-white p-8 rounded-3xl shadow-lg border-2 border-gray-100 hover:shadow-xl transition-shadow">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <label className="flex items-center gap-2 font-bold text-[#3E2723]">
                <i className="fas fa-user text-[#556B2F]"></i>
                {lang === 'ar' ? 'العميل' : 'Customer'}
                <span className="text-red-500">*</span>
              </label>
              <select 
                className={`w-full p-4 bg-gray-50 border-2 rounded-2xl outline-none transition-all ${
                  errors.customer 
                    ? 'border-red-300 focus:ring-2 focus:ring-red-200' 
                    : 'border-gray-200 focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F]'
                }`}
                value={selectedCustomerId}
                onChange={e => {
                  setSelectedCustomerId(e.target.value);
                  setErrors(prev => ({ ...prev, customer: null }));
                }}
              >
                <option value="">{lang === 'ar' ? 'اختر العميل' : 'Select Customer'}</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              {errors.customer && (
                <p className="text-red-500 text-sm flex items-center gap-2">
                  <i className="fas fa-exclamation-circle"></i>
                  {errors.customer}
                </p>
              )}

              {/* Suggestions */}
              {suggestions.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-gray-500 font-medium">
                    {lang === 'ar' ? 'طلبات سابقة:' : 'Previous orders:'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((s, idx) => (
                      <button 
                        key={idx} 
                        onClick={() => addItem(s.type, s.id, s.weight, s.price, s.name)}
                        className="group text-xs bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-700 px-4 py-2 rounded-full border-2 border-blue-200 hover:from-blue-600 hover:to-indigo-600 hover:text-white hover:border-blue-600 transition-all duration-300 transform hover:scale-105 hover:shadow-md"
                      >
                        <i className="fas fa-plus-circle mr-1 opacity-0 group-hover:opacity-100 transition-opacity"></i>
                        {s.name} ({s.weight}kg @ {s.price}/kg)
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <label className="flex items-center gap-2 font-bold text-[#3E2723]">
                <i className="fas fa-calendar-alt text-[#556B2F]"></i>
                {lang === 'ar' ? 'تاريخ الفاتورة' : 'Invoice Date'}
              </label>
              <input 
                type="date" 
                className="w-full p-4 bg-gray-50 border-2 border-gray-200 rounded-2xl outline-none focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F] transition-all" 
                value={orderDate} 
                onChange={e => setOrderDate(e.target.value)} 
              />
            </div>
          </div>
        </div>

        {/* Items Section */}
        <div className="bg-white rounded-3xl shadow-lg border-2 border-gray-100 overflow-hidden hover:shadow-xl transition-shadow">
          <div className="p-6 bg-gradient-to-r from-[#3E2723] to-[#4a312d] text-white flex justify-between items-center">
            <div className="flex items-center gap-3">
              <i className="fas fa-box-open text-2xl"></i>
              <div>
                <h3 className="font-black text-lg">
                  {lang === 'ar' ? 'الأصناف المطلوبة' : 'Order Items'}
                </h3>
                <p className="text-xs text-gray-300">
                  {items.length} {lang === 'ar' ? 'صنف' : 'items'}
                </p>
              </div>
            </div>
            <button 
              onClick={() => addItem()} 
              className="bg-[#556B2F] px-6 py-3 rounded-xl font-bold hover:bg-white hover:text-[#3E2723] transition-all duration-300 transform hover:scale-105 shadow-lg flex items-center gap-2"
            >
              <i className="fas fa-plus"></i>
              {lang === 'ar' ? 'إضافة صنف' : 'Add Item'}
            </button>
          </div>

          {errors.items && (
            <div className="mx-6 mt-4 p-4 bg-red-50 border-l-4 border-red-500 rounded-lg">
              <p className="text-red-700 font-medium flex items-center gap-2">
                <i className="fas fa-exclamation-triangle"></i>
                {errors.items}
              </p>
            </div>
          )}

          <div className="p-6 space-y-4">
            {items.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <i className="fas fa-inbox text-6xl mb-4"></i>
                <p className="font-medium">
                  {lang === 'ar' ? 'لا توجد أصناف بعد' : 'No items yet'}
                </p>
                <p className="text-sm">
                  {lang === 'ar' ? 'انقر "إضافة صنف" للبدء' : 'Click "Add Item" to start'}
                </p>
              </div>
            ) : (
              items.map((item, idx) => (
                <div 
                  key={idx} 
                  className="grid grid-cols-1 md:grid-cols-12 gap-4 p-5 bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl border-2 border-gray-200 hover:border-[#556B2F] transition-all group"
                >
                  {/* Item Number Badge */}
                  <div className="md:col-span-12 flex items-center gap-3 mb-2">
                    <span className="bg-[#556B2F] text-white px-3 py-1 rounded-full text-xs font-bold">
                      #{idx + 1}
                    </span>
                    <div className="h-px flex-1 bg-gray-300"></div>
                  </div>

                  {/* Type */}
                  <div className="md:col-span-2">
                    <label className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1 mb-2">
                      <i className="fas fa-tag"></i>
                      {lang === 'ar' ? 'النوع' : 'Type'}
                    </label>
                    <select 
                      className="w-full p-3 bg-white border-2 border-gray-300 rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#556B2F] focus:border-[#556B2F] outline-none transition-all" 
                      value={item.product_type} 
                      onChange={e => updateItem(idx, 'product_type', e.target.value)}
                    >
                      <option value="green">{lang === 'ar' ? 'بن أخضر' : 'Green'}</option>
                      <option value="blended">{lang === 'ar' ? 'توليفة خام' : 'Blended'}</option>
                      <option value="roasted">{lang === 'ar' ? 'بن محمص' : 'Roasted'}</option>
                      <option value="flavor">{lang === 'ar' ? 'نكهة/إضافة' : 'Flavor'}</option>
                    </select>
                  </div>

 {/* Roast Level (Only shows for Roasted Type) */}
                  {item.product_type === 'roasted' && (
                    <div className="md:col-span-2">
                      <label className="text-xs font-bold text-orange-500 uppercase flex items-center gap-1 mb-2">
                        <i className="fas fa-temperature-high"></i>
                        {lang === 'ar' ? 'درجة التحميص' : 'Roast Level'}
                      </label>
                      <select 
                        className="w-full p-3 bg-orange-50 border-2 border-orange-200 rounded-xl text-sm font-black text-orange-700 outline-none focus:ring-2 focus:ring-orange-400 transition-all"
                        value={item.roast_level}
                        onChange={e => {
                          updateItem(idx, 'roast_level', e.target.value);
                          updateItem(idx, 'product_id', ''); // Clear selected product when level changes
                        }}
                      >
                        <option value="light">{lang === 'ar' ? 'فاتح' : 'Light'}</option>
                        <option value="medium">{lang === 'ar' ? 'وسط' : 'Medium'}</option>
                        <option value="dark">{lang === 'ar' ? 'غامق' : 'Dark'}</option>
                        <option value="specialty">Specialty</option>
                      </select>
                    </div>
                  )}

                  {/* Product Selection (Filtered by Roast Level if applicable) */}
                  <div className={item.product_type === 'roasted' ? "md:col-span-3" : "md:col-span-5"}>
                    <label className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1 mb-2">
                      <i className="fas fa-coffee"></i>
                      {lang === 'ar' ? 'الصنف' : 'Product'}
                      <span className="text-red-500">*</span>
                    </label>
                    <select 
                      className={`w-full p-3 bg-white border-2 rounded-xl text-sm font-medium focus:ring-2 outline-none transition-all ${
                        errors[`item_${idx}_product`]
                          ? 'border-red-300 focus:ring-red-200'
                          : 'border-gray-300 focus:ring-[#556B2F] focus:border-[#556B2F]'
                      }`}
                      value={item.product_id} 
                      onChange={e => {
                        const p = inventories[item.product_type].find(i => i.id == e.target.value);
                        updateItem(idx, 'product_id', e.target.value);
                        updateItem(idx, 'name', p?.name || '');
                      }}
                    >
                      <option value="">--</option>
                      {item.product_type === 'roasted' 
                        ? inventories.roasted
                            .filter(i => i.roast_level === item.roast_level) // Only show products for selected level
                            .map(i => (
                              <option key={i.id} value={i.id}>
                                {i.name} ({parseFloat(i.total_weight || 0).toFixed(1)}kg)
                              </option>
                            ))
                        : inventories[item.product_type]?.map(i => (
                            <option key={i.id} value={i.id}>
                              {i.name} ({parseFloat(i.total_weight || 0).toFixed(1)}kg)
                            </option>
                          ))
                      }
                    </select>
                    {errors[`item_${idx}_product`] && (
                      <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                        <i className="fas fa-exclamation-circle"></i>
                        {errors[`item_${idx}_product`]}
                      </p>
                    )}
                  </div>

                  {/* Weight */}
                  <div className="md:col-span-2">
                    <label className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1 mb-2">
                      <i className="fas fa-weight"></i>
                      {lang === 'ar' ? 'الوزن (كجم)' : 'Weight (kg)'}
                      <span className="text-red-500">*</span>
                    </label>
                    <input 
                      type="number" 
                      step="0.001" 
                      className={`w-full p-3 border-2 rounded-xl font-bold text-sm focus:ring-2 outline-none transition-all ${
                        errors[`item_${idx}_weight`]
                          ? 'border-red-300 bg-red-50 focus:ring-red-200'
                          : 'border-gray-300 bg-white focus:ring-[#556B2F] focus:border-[#556B2F]'
                      }`}
                      value={item.weight} 
                      onChange={e => updateItem(idx, 'weight', e.target.value)} 
                      placeholder="0.000"
                    />
                    {errors[`item_${idx}_weight`] && (
                      <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                        <i className="fas fa-exclamation-circle"></i>
                        {errors[`item_${idx}_weight`]}
                      </p>
                    )}
                  </div>

                  {/* Price per kg */}
                  <div className="md:col-span-2">
                    <label className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1 mb-2">
                      <i className="fas fa-dollar-sign"></i>
                      {lang === 'ar' ? 'سعر/كجم' : 'Price/kg'}
                      <span className="text-red-500">*</span>
                    </label>
                    <input 
                      type="number" 
                      step="0.01" 
                      className={`w-full p-3 border-2 rounded-xl font-bold text-sm focus:ring-2 outline-none transition-all ${
                        errors[`item_${idx}_price`]
                          ? 'border-red-300 bg-red-50 focus:ring-red-200'
                          : 'border-gray-300 bg-white focus:ring-[#556B2F] focus:border-[#556B2F]'
                      }`}
                      value={item.price_per_kg} 
                      onChange={e => updateItem(idx, 'price_per_kg', e.target.value)}
                      placeholder="0.00"
                    />
                    {errors[`item_${idx}_price`] && (
                      <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                        <i className="fas fa-exclamation-circle"></i>
                        {errors[`item_${idx}_price`]}
                      </p>
                    )}
                  </div>

                  {/* Total */}
                  <div className="md:col-span-2">
                    <label className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1 mb-2">
                      <i className="fas fa-calculator"></i>
                      {lang === 'ar' ? 'الإجمالي' : 'Total'}
                    </label>
                    <input 
                      type="number" 
                      step="0.01" 
                      className="w-full p-3 border-2 border-green-300 rounded-xl bg-green-50 font-black text-[#3E2723] text-sm focus:ring-2 focus:ring-green-400 outline-none transition-all" 
                      value={item.total} 
                      onChange={e => updateItem(idx, 'total', e.target.value)}
                      placeholder="0.00"
                    />
                  </div>

                  {/* Delete Button */}
                  <div className="md:col-span-1 flex items-end justify-center">
                    <button 
                      onClick={() => removeItem(idx)} 
                      className="w-full md:w-auto px-4 py-3 text-red-500 hover:bg-red-500 hover:text-white rounded-xl transition-all duration-300 transform hover:scale-110 border-2 border-red-200 hover:border-red-500"
                      title={lang === 'ar' ? 'حذف' : 'Delete'}
                    >
                      <i className="fas fa-trash-alt"></i>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Summary & Payment Card */}
        <div className="bg-gradient-to-br from-white to-gray-50 p-8 rounded-3xl shadow-2xl border-2 border-gray-200">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Discount */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-3">
                <i className="fas fa-percent text-blue-600 text-xl"></i>
                <h4 className="font-black text-gray-700 text-lg">
                  {lang === 'ar' ? 'الخصم' : 'Discount'}
                </h4>
              </div>
              <div className="flex gap-3">
                <input 
                  type="number" 
                  step="0.01"
                  className={`flex-1 p-4 border-2 rounded-xl font-bold text-lg focus:ring-2 outline-none transition-all ${
                    errors.discount
                      ? 'border-red-300 bg-red-50 focus:ring-red-200'
                      : 'border-blue-200 bg-blue-50 focus:ring-blue-400'
                  }`}
                  value={discount.value} 
                  onChange={e => {
                    setDiscount({...discount, value: e.target.value});
                    setErrors(prev => ({ ...prev, discount: null }));
                  }}
                  placeholder="0.00"
                />
                <button 
                  onClick={() => setDiscount({...discount, isPercent: !discount.isPercent})} 
                  className={`px-6 rounded-xl font-black text-lg transition-all duration-300 transform hover:scale-105 ${
                    discount.isPercent 
                      ? 'bg-blue-600 text-white shadow-lg' 
                      : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                  }`}
                >
                  <i className="fas fa-percent"></i>
                </button>
              </div>
              {errors.discount && (
                <p className="text-red-500 text-sm flex items-center gap-2">
                  <i className="fas fa-exclamation-circle"></i>
                  {errors.discount}
                </p>
              )}
              <div className="text-sm text-gray-600 bg-blue-50 p-3 rounded-lg">
                {lang === 'ar' ? 'مبلغ الخصم:' : 'Discount amount:'} 
                <span className="font-bold text-blue-700 ml-2">{discountAmount.toFixed(2)}</span>
              </div>
            </div>

            {/* Payment */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-3">
                <i className="fas fa-money-bill-wave text-green-600 text-xl"></i>
                <h4 className="font-black text-gray-700 text-lg">
                  {lang === 'ar' ? 'المبلغ المدفوع' : 'Initial Payment'}
                </h4>
              </div>
              <div className="flex gap-3">
                <input 
                  type="number" 
                  step="0.01"
                  className={`flex-1 p-4 border-2 rounded-xl font-bold text-lg focus:ring-2 outline-none transition-all ${
                    errors.payment
                      ? 'border-red-300 bg-red-50 focus:ring-red-200'
                      : 'border-green-200 bg-green-50 focus:ring-green-400'
                  }`}
                  value={payment.value} 
                  onChange={e => {
                    setPayment({...payment, value: e.target.value});
                    setErrors(prev => ({ ...prev, payment: null }));
                  }}
                  placeholder="0.00"
                />
                <button 
                  onClick={() => setPayment({...payment, isPercent: !payment.isPercent})} 
                  className={`px-6 rounded-xl font-black text-lg transition-all duration-300 transform hover:scale-105 ${
                    payment.isPercent 
                      ? 'bg-green-600 text-white shadow-lg' 
                      : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                  }`}
                >
                  <i className="fas fa-percent"></i>
                </button>
              </div>
              {errors.payment && (
                <p className="text-red-500 text-sm flex items-center gap-2">
                  <i className="fas fa-exclamation-circle"></i>
                  {errors.payment}
                </p>
              )}
              <div className="text-sm text-gray-600 bg-green-50 p-3 rounded-lg">
                {lang === 'ar' ? 'المبلغ المدفوع:' : 'Payment amount:'} 
                <span className="font-bold text-green-700 ml-2">{paymentAmount.toFixed(2)}</span>
              </div>
            </div>

            {/* Total Summary */}
            <div className="bg-gradient-to-br from-[#3E2723] to-[#556B2F] p-6 rounded-2xl text-white space-y-4 shadow-xl">
              <div className="flex items-center gap-2 mb-4">
                <i className="fas fa-receipt text-2xl"></i>
                <h4 className="font-black text-xl">
                  {lang === 'ar' ? 'الملخص' : 'Summary'}
                </h4>
              </div>
              
              <div className="space-y-3 text-sm">
                <div className="flex justify-between pb-2 border-b border-white/20">
                  <span className="opacity-90">{lang === 'ar' ? 'المجموع الفرعي:' : 'Subtotal:'}</span>
                  <span className="font-bold">{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between pb-2 border-b border-white/20">
                  <span className="opacity-90">{lang === 'ar' ? 'الخصم:' : 'Discount:'}</span>
                  <span className="font-bold text-yellow-300">-{discountAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-2xl font-black pt-2">
                  <span>{lang === 'ar' ? 'الصافي:' : 'Total:'}</span>
                  <span>{finalTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm pt-2 border-t border-white/20">
                  <span className="opacity-90">{lang === 'ar' ? 'المدفوع:' : 'Paid:'}</span>
                  <span className="font-bold text-green-300">{paymentAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-lg font-black">
                  <span>{lang === 'ar' ? 'المتبقي:' : 'Balance:'}</span>
                  <span className={remainingBalance > 0 ? 'text-yellow-300' : 'text-green-300'}>
                    {remainingBalance.toFixed(2)}
                  </span>
                </div>
              </div>

              <button 
                onClick={handleSubmit} 
                disabled={!selectedCustomerId || items.length === 0 || saving}
                className="w-full mt-6 bg-white text-[#3E2723] py-4 rounded-xl font-black text-lg hover:bg-yellow-300 disabled:bg-gray-400 disabled:text-gray-200 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 hover:shadow-2xl flex items-center justify-center gap-3"
              >
                {saving ? (
                  <>
                    <i className="fas fa-spinner fa-spin"></i>
                    {lang === 'ar' ? 'جاري الحفظ...' : 'Saving...'}
                  </>
                ) : (
                  <>
                    <i className="fas fa-save"></i>
                    {lang === 'ar' ? 'حفظ الفاتورة' : 'Save Invoice'}
                  </>
                )}
              </button>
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

export default NewSale;