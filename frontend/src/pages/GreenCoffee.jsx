import React, { useState, useEffect, useMemo } from 'react';
import api from '../api';

// Toast notification component
const Toast = ({ message, type, onClose }) => (
  <div
    className={`fixed top-4 right-4 z-[100] animate-slide-in ${
      type === 'success' ? 'bg-green-500' : type === 'error' ? 'bg-red-500' : 'bg-blue-500'
    } text-white px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3`}
  >
    <span className="text-xl">{type === 'success' ? '✓' : type === 'error' ? '⚠' : 'ℹ'}</span>
    <span className="font-bold">{message}</span>
    <button onClick={onClose} className="ml-4 text-2xl hover:scale-110 transition">
      &times;
    </button>
  </div>
);

// Loading spinner component
const LoadingSpinner = () => (
  <div className="flex justify-center items-center py-20">
    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#3E2723]"></div>
  </div>
);

const translations = {
  en: {
    title: 'Green Coffee Inventory',
    addType: '+ Add Coffee Type',
    addInventory: '+ Add Inventory',
    coffeeType: 'Coffee Type',
    totalWeight: 'Total Weight',
    actions: 'Actions',
    save: 'Save',
    cancel: 'Cancel',
    langBtn: 'العربية',
    noData: 'No types found. Add a type first.',
    details: 'Details',
    close: 'Close',
    totalDebt: 'Total Debt',
    totalValue: 'Total Inventory Value',
    inventoryValue: 'Inventory Value',
    date: 'Date',
    qty: 'Qty',
    pricePerKg: 'Price/kg',
    total: 'Total',
    settle: 'Settle',
    paid: 'Paid',
    activityHistory: 'Activity History',
    noBatches: 'No batches yet',
    selectType: 'Select Type',
    weightKg: 'Weight (kg)',
    pricePer: 'Price/kg',
    totalCost: 'Total Cost',
    paymentStatus: 'Payment Status',
    fullPayment: 'Full Payment',
    fullCredit: 'Full Credit',
    orEnter: 'Or enter amount paid...',
    settleDebt: 'Settle Debt',
    full: 'Full',
    credit: 'Credit',
    partial: 'Partial',
    enterAmount: 'Enter amount...',
    amountToPay: 'Amount to pay:',
    confirmPayment: 'Confirm Payment',
    typeNamePlaceholder: 'Coffee name here...',
    errorSelectType: 'Please select type and enter weight',
    errorPositiveWeight: 'Weight must be positive',
    errorPositivePrice: 'Price cannot be negative',
    errorPaymentExceeds: 'Payment exceeds total cost',
    successTypeAdded: 'Coffee type added successfully!',
    successBatchAdded: 'Inventory added successfully!',
    successPaymentSettled: 'Payment settled successfully!',
    errorServer: 'Server error. Please try again.',
    errorFetchData: 'Failed to load data',
    remaining: 'Remaining',
    loading: 'Loading...',
  },
  ar: {
    title: 'مخزون البن الأخضر',
    addType: '+ إضافة نوع بن',
    addInventory: '+ إضافة مخزون',
    coffeeType: 'نوع البن',
    totalWeight: 'إجمالي الوزن',
    actions: 'إجراءات',
    save: 'حفظ',
    cancel: 'إلغاء',
    langBtn: 'English',
    noData: 'لا توجد أنواع. أضف نوعاً أولاً.',
    details: 'التفاصيل',
    close: 'إغلاق',
    totalDebt: 'إجمالي المديونية (آجل)',
    totalValue: 'إجمالي قيمة المخزون',
    inventoryValue: 'سعر المخزون',
    date: 'التاريخ',
    qty: 'الكمية',
    pricePerKg: 'سعر الكيلو',
    total: 'الإجمالي',
    settle: 'تسوية',
    paid: 'مدفوع',
    activityHistory: 'سجل النشاط',
    noBatches: 'لا توجد شحنات بعد',
    selectType: 'اختر النوع',
    weightKg: 'الوزن (كجم)',
    pricePer: 'سعر الكيلو',
    totalCost: 'التكلفة الإجمالية',
    paymentStatus: 'حالة الدفع للمورد',
    fullPayment: 'دفع كامل',
    fullCredit: 'آجل كلي',
    orEnter: 'أو اكتب المبلغ المدفوع...',
    settleDebt: 'تسوية مديونية',
    full: 'كامل',
    credit: 'آجل',
    partial: 'جزء',
    enterAmount: 'أدخل المبلغ...',
    amountToPay: 'سيتم دفع:',
    confirmPayment: 'تأكيد العملية',
    typeNamePlaceholder: 'اسم البن هنا...',
    errorSelectType: 'الرجاء اختيار النوع وإدخال الوزن',
    errorPositiveWeight: 'الوزن يجب أن يكون موجباً',
    errorPositivePrice: 'السعر لا يمكن أن يكون سالباً',
    errorPaymentExceeds: 'المبلغ المدفوع يتجاوز الإجمالي',
    successTypeAdded: 'تم إضافة نوع البن بنجاح!',
    successBatchAdded: 'تم إضافة المخزون بنجاح!',
    successPaymentSettled: 'تم تسوية الدفع بنجاح!',
    errorServer: 'خطأ في الخادم. حاول مرة أخرى.',
    errorFetchData: 'فشل تحميل البيانات',
    remaining: 'المتبقي',
    loading: 'جاري التحميل...',
  },
};



const App = () => {
  const [lang, setLang] = useState(localStorage.getItem('patria_lang') || 'en');
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [expandedRows, setExpandedRows] = useState({});
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [settleData, setSettleData] = useState({ batchId: null, remaining: 0, amount: 0, mode: 'full' });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const [newBatch, setNewBatch] = useState({
    coffee_type: '',
    weight_kg: '',
    price_per_kg: '',
    total_cost: '',
    paid_amount: '',
  });

// --- Edit Name State ---
  const [editTypeModal, setEditTypeModal] = useState({ isOpen: false, id: null });
  const [editTypeName, setEditTypeName] = useState('');

// --- Opening Stock State ---
  const [initBalModal, setInitBalModal] = useState({ isOpen: false, item: null });
  const [initBalData, setInitBalData] = useState({ weight: '', price: '', date: new Date().toISOString().split('T')[0] });

  useEffect(() => {
    localStorage.setItem('patria_lang', lang);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const t = translations[lang];

  useEffect(() => {
    fetchData();
  }, []);

  // Memoized calculations
  const totalDebt = useMemo(() => types.reduce((sum, t) => sum + (parseFloat(t.total_debt) || 0), 0), [types]);

  const totalValue = useMemo(() => types.reduce((sum, t) => sum + (parseFloat(t.total_value) || 0), 0), [types]);

  // Pagination over types
  const totalTypes = types.length;
  const totalPages =
    pageSize === 'all'
      ? 1
      : Math.max(1, Math.ceil(totalTypes / (pageSize || 1)));
  const startIndex =
    pageSize === 'all'
      ? 0
      : (currentPage - 1) * (pageSize || 1);
  const endIndex =
    pageSize === 'all'
      ? totalTypes
      : Math.min(startIndex + (pageSize || 1), totalTypes);
  const paginatedTypes =
    pageSize === 'all' ? types : types.slice(startIndex, endIndex);

  // Reset page when data or page size changes
  useEffect(() => {
    setCurrentPage(1);
    setExpandedRows({});
  }, [pageSize, totalTypes]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = async () => {
    setLoading(true);
try {
      const res = await api.get('/api/products/green-coffee/');
      // Sort by ID so the order never changes on edit
      const sortedData = res.data.sort((a, b) => a.id - b.id);
      setTypes(sortedData);
    } catch (err) {
      showToast(t.errorFetchData, 'error');
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const validateTypeName = (name) => {
    if (!name || name.trim().length === 0) {
      return 'Name is required';
    }
    if (name.length > 100) {
      return 'Name too long (max 100 characters)';
    }
    return null;
  };

  const validateBatch = () => {
    const errors = {};

    if (!newBatch.coffee_type) {
      errors.coffee_type = t.errorSelectType;
    }

    const weight = parseFloat(newBatch.weight_kg);
    if (!weight || weight <= 0) {
      errors.weight_kg = t.errorPositiveWeight;
    }

    const price = parseFloat(newBatch.price_per_kg);
    if (price < 0) {
      errors.price_per_kg = t.errorPositivePrice;
    }

    const paid = parseFloat(newBatch.paid_amount) || 0;
    const total = parseFloat(newBatch.total_cost) || 0;
    if (paid > total) {
      errors.paid_amount = t.errorPaymentExceeds;
    }

    return errors;
  };

const handleSaveType = async () => {
    const error = validateTypeName(newTypeName);
    if (error) {
      setFormErrors({ name: error });
      return;
    }

    setFormErrors({});

    try {
      await api.post('/api/products/green-coffee/', {
        name: newTypeName.trim(),
      });
      await fetchData();
      setShowTypeModal(false);
      setNewTypeName('');
      showToast(t.successTypeAdded, 'success');
    } catch (err) {
      console.error('Error details:', err.response?.data);
      showToast(t.errorServer, 'error');
    }
  };

const handleUpdateType = async () => {
    if (!editTypeName.trim()) return;

    try {
      setLoading(true);
      await api.put(`/api/products/green-coffee/${editTypeModal.id}/`, {
        name: editTypeName.trim()
      });
      
      showToast(lang === 'ar' ? 'تم تحديث الاسم بنجاح' : 'Name updated successfully', 'success');
      setEditTypeModal({ isOpen: false, id: null });
      fetchData();
    } catch (err) {
      showToast(lang === 'ar' ? 'فشل التحديث' : 'Update failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveBatch = async () => {
    const errors = validateBatch();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});

    try {
      await api.post('/api/products/batches/', {
        coffee_type: newBatch.coffee_type,
        date: new Date().toISOString().split('T')[0],
        weight_kg: parseFloat(newBatch.weight_kg),
        price_per_kg: parseFloat(newBatch.price_per_kg),
        total_cost: parseFloat(newBatch.total_cost),
        paid_amount: parseFloat(newBatch.paid_amount) || 0,
      });

      await fetchData();
      setShowBatchModal(false);
      setNewBatch({
        coffee_type: '',
        weight_kg: '',
        price_per_kg: '',
        total_cost: '',
        paid_amount: '',
      });
      showToast(t.successBatchAdded, 'success');
    } catch (err) {
      console.error('Error:', err);
      showToast(t.errorServer, 'error');
    }
  };

  const openSettleModal = (batchId, remaining) => {
    setSettleData({
      batchId,
      remaining: parseFloat(remaining),
      amount: parseFloat(remaining),
      mode: 'full',
    });
    setShowSettleModal(true);
  };

  const submitSettlePayment = async () => {
    // Safety check
    if (parseFloat(settleData.amount) > settleData.remaining) {
      showToast(lang === 'ar' ? 'المبلغ أكبر من المديونية!' : 'Amount exceeds debt!', 'error');
      return;
    }

    try {
      await api.post('/api/products/settle-payment/', {
        batch_id: settleData.batchId,
        amount: parseFloat(settleData.amount),
      });
      await fetchData();
      setShowSettleModal(false);
      showToast(t.successPaymentSettled, 'success');
    } catch (err) {
      showToast(err.response?.data?.error || t.errorServer, 'error');
    }
  };
  // --- Submit Opening Stock ---
  const submitInitialBalance = async (e) => {
    e.preventDefault();
    if (!initBalData.weight || !initBalData.price) return;

    try {
      setLoading(true);
      await api.post('/api/products/add-initial-balance/', {
        type: 'green',
        id: initBalModal.item.id,
        weight: initBalData.weight,
        price_per_kg: initBalData.price,
        date: initBalData.date
      });
      
      showToast(lang === 'ar' ? 'تم إضافة الرصيد الافتتاحي بنجاح' : 'Opening stock added successfully', 'success');
      setInitBalModal({ isOpen: false, item: null });
      setInitBalData({ weight: '', price: '', date: new Date().toISOString().split('T')[0] });
      fetchData();
    } catch (err) {
      showToast(lang === 'ar' ? 'فشل إضافة الرصيد' : 'Failed to add stock', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenInitBal = (typeItem) => {
    // Check if this type already has an opening stock batch
    // We look inside the batches array attached to the CoffeeType
    const existingBatch = typeItem.batches?.find(b => b.is_opening_stock);

    if (existingBatch) {
      // Pre-fill data with existing values
      setInitBalData({
        weight: existingBatch.weight_kg, 
        price: existingBatch.price_per_kg,
        date: existingBatch.date
      });
    } else {
      // Reset to empty for new entry
      setInitBalData({ 
        weight: '', 
        price: '', 
        date: new Date().toISOString().split('T')[0] 
      });
    }

    setInitBalModal({ isOpen: true, item: typeItem });
  };

  const updatePrice = (field, value) => {
    const val = value === '' ? '' : parseFloat(value) || 0;
    let updated = { ...newBatch, [field]: value };

    if (field === 'price_per_kg' || field === 'weight_kg') {
      const weight = parseFloat(updated.weight_kg) || 0;
      const price = parseFloat(updated.price_per_kg) || 0;
      updated.total_cost = weight && price ? (price * weight).toFixed(2) : '';
    } else if (field === 'total_cost') {
      const weight = parseFloat(updated.weight_kg) || 0;
      if (weight > 0 && val) {
        updated.price_per_kg = (val / weight).toFixed(2);
      }
    }

    setNewBatch(updated);
  };

  return (
    <div className={`min-h-screen bg-[#F3F4F6] ${lang === 'ar' ? 'font-arabic' : ''}`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="max-w-7xl mx-auto space-y-6 p-4 md:p-8">
        {/* Header Card */}
        <div className="bg-white p-6 rounded-2xl shadow-lg flex justify-between items-center border border-gray-200 hover:shadow-xl transition-shadow duration-300">
          <h2 className="font-bold text-3xl text-[#3E2723] flex items-center gap-3">
            <span className="text-4xl">☕</span>
            {t.title}
          </h2>
          <div className="flex gap-3">
            <button
              onClick={() => setShowTypeModal(true)}
              className="bg-[#3E2723] text-white px-5 py-3 rounded-xl font-bold hover:bg-black hover:scale-105 transition-all duration-300 shadow-md hover:shadow-lg"
            >
              {t.addType}
            </button>
            <button
              onClick={() => setShowBatchModal(true)}
              className="bg-[#556B2F] text-white px-5 py-3 rounded-xl font-bold hover:bg-[#3e4f21] hover:scale-105 transition-all duration-300 shadow-md hover:shadow-lg"
            >
              {t.addInventory}
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-6 rounded-2xl shadow-lg border-l-8 border-red-600 hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
            <p className="text-xs text-gray-400 font-bold uppercase mb-2">{t.totalDebt}</p>
            <p className="text-3xl font-black text-red-600">{totalDebt.toFixed(2)} EGP</p>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-lg border-l-8 border-[#556B2F] hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
            <p className="text-xs text-gray-400 font-bold uppercase mb-2">{t.totalValue}</p>
            <p className="text-3xl font-black text-[#556B2F]">{totalValue.toFixed(2)} EGP</p>
          </div>
        </div>

        {/* Table Area */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-300">
          {loading ? (
            <LoadingSpinner />
          ) : types.length === 0 ? (
            <div className="p-20 text-center">
              <div className="text-6xl mb-4">📦</div>
              <p className="text-gray-400 font-bold text-lg">{t.noData}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-[#3E2723] text-white text-center">
                  <tr>
                    <th className="px-6 py-4 font-bold">{t.coffeeType}</th>
                    <th className="px-6 py-4 font-bold">{t.totalWeight}</th>
                    <th className="px-6 py-4 font-bold">{t.inventoryValue}</th>
                    <th className="px-6 py-4 font-bold">{t.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-center">
                  {paginatedTypes.map((type) => (
                    <React.Fragment key={type.id}>
                      <tr className="hover:bg-gray-50 transition-colors duration-200">
                        <td className="px-6 py-5 font-bold text-[#3E2723]">{type.name}</td>
                        <td className="px-6 py-5 font-black text-xl text-gray-700">{type.total_weight || 0} kg</td>
                        <td className="px-6 py-5 font-bold text-[#556B2F]">{type.total_value || 0} EGP</td>
                        <td className="px-6 py-5 flex items-center justify-center gap-2">
<button 
                            onClick={() => handleOpenInitBal(type)}
                            className="bg-purple-100 text-purple-600 px-3 py-2 rounded-lg font-bold hover:bg-purple-600 hover:text-white transition-all shadow-sm"
                          >
                            <i className="fa-solid fa-box-archive"></i>
                          </button>
                          <button 
                            onClick={() => {
                              setEditTypeModal({ isOpen: true, id: type.id });
                              setEditTypeName(type.name);
                            }}
                            className="bg-orange-100 text-orange-600 px-3 py-2 rounded-lg font-bold hover:bg-orange-500 hover:text-white transition-all shadow-sm"
                            title={lang === 'ar' ? 'تعديل الاسم' : 'Edit Name'}
                          >
                            <i className="fa-solid fa-pen-to-square"></i>
                          </button>

                          <button
                            onClick={() => setExpandedRows({ ...expandedRows, [type.id]: !expandedRows[type.id] })}
                            className="bg-[#F3F4F6] px-4 py-2 rounded-lg font-bold border hover:bg-[#3E2723] hover:text-white transition-all duration-300 hover:scale-105 shadow-sm"
                          >
                            {expandedRows[type.id] ? t.close : t.details}
                          </button>
                        </td>
                      </tr>

                      {expandedRows[type.id] && (
                        <tr className="bg-gray-100/50">
                          <td colSpan="4" className="p-6">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-fade-in">
                              {/* SECTION 1: المسحوبات (GLOBAL CONSUMPTION LOG) */}
                              <div className="space-y-4">
                                <h4 className="font-black text-red-700 flex items-center gap-2 border-b-2 border-red-200 pb-2">
                                  <i className="fa-solid fa-right-from-bracket"></i>
                                  {lang === 'ar' ? 'سجل المسحوبات' : 'Outgoing / Consumption Log'}
                                </h4>
                                <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
                                  <table className="w-full text-sm text-center">
                                    <thead className="bg-gray-50 text-gray-500">
                                      <tr>
                                        <th className="p-3">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                                        <th className="p-3">{lang === 'ar' ? 'الوجهة' : 'Destination'}</th>
                                        <th className="p-3">{lang === 'ar' ? 'الكمية' : 'Qty'}</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                      {type.batches.flatMap((b) => b.usage_history).length > 0 ? (
                                        type.batches
                                          .flatMap((b) => b.usage_history)
                                          .sort((a, b) => new Date(b.date) - new Date(a.date))
                                          .map((usage, i) => (
                                            <tr key={i} className="hover:bg-red-50/30 transition-colors">
                                              <td className="p-3 text-gray-500">{usage.date}</td>
                                              <td className="p-3 font-bold">{usage.name}</td>
                                              <td className="p-3 font-black text-red-600">-{parseFloat(usage.weight).toFixed(2)} kg</td>
                                            </tr>
                                          ))
                                      ) : (
                                        <tr>
                                          <td colSpan="3" className="p-10 text-gray-400 italic">
                                            {lang === 'ar' ? 'لا توجد مسحوبات' : 'No outgoing records'}
                                          </td>
                                        </tr>
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                              </div>

                              {/* SECTION 2: الوارد (INCOMING BATCHES WITH NESTED DETAILS) */}
                              <div className="space-y-4">
                                <h4 className="font-black text-[#556B2F] flex items-center gap-2 border-b-2 border-green-200 pb-2">
                                  <i className="fa-solid fa-truck-ramp-box"></i>
                                  {lang === 'ar' ? 'سجل الوارد (الشحنات)' : 'Incoming Inventory (Batches)'}
                                </h4>

<div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                                  {[...type.batches]
                                    .sort((a, b) => {
                                        // 1. Initial Balance always on top
                                        if (a.is_opening_stock && !b.is_opening_stock) return -1;
                                        if (!a.is_opening_stock && b.is_opening_stock) return 1;
                                        // 2. Then sort by date (newest first)
                                        return new Date(b.date) - new Date(a.date);
                                    })
                                    .map((batch, index) => {
                                    const remainingDebt = parseFloat(batch.total_cost) - parseFloat(batch.paid_amount);
                                    const totalUsedFromThisBatch = (batch.usage_history || []).reduce(
                                      (sum, u) => sum + parseFloat(u.weight),
                                      0
                                    );
                                    const originalWeight = parseFloat(batch.weight_kg) + totalUsedFromThisBatch;
                                    
                                    // Special Styling for Opening Stock
                                    const isOpening = batch.is_opening_stock;

                                    return (
                                      <div key={index} className={`rounded-2xl border-2 shadow-sm overflow-hidden ${
                                          isOpening 
                                            ? 'border-purple-200 shadow-purple-100 ring-2 ring-purple-100 ring-offset-1' 
                                            : 'border-gray-100 bg-white'
                                        }`}>
                                        
                                        {/* BATCH HEADER */}
                                        <div className={`p-4 border-b flex justify-between items-center ${
                                            isOpening ? 'bg-purple-50' : 'bg-gray-50'
                                        }`}>
                                          <div>
                                            <div className="flex items-center gap-2">
                                                <p className="text-[10px] font-black text-gray-400 uppercase leading-none">
                                                {lang === 'ar' ? 'تاريخ الوارد' : 'Purchase Date'}
                                                </p>
                                                {isOpening && (
                                                    <span className="bg-purple-600 text-white text-[9px] px-2 py-0.5 rounded-full font-bold">
                                                        {lang === 'ar' ? 'رصيد أول المدة' : 'Opening Stock'}
                                                    </span>
                                                )}
                                            </div>
                                            <p className={`font-bold ${isOpening ? 'text-purple-900' : 'text-[#3E2723]'}`}>
                                                {batch.date}
                                            </p>
                                          </div>
                                          
                                          <div className="text-center">
                                            <p className="text-[10px] font-black text-gray-400 uppercase leading-none">
                                              {lang === 'ar' ? 'سعر الشراء' : 'Buy Price'}
                                            </p>
                                            <p className="font-bold">{batch.price_per_kg} EGP</p>
                                          </div>
                                          <div className="text-right">
                                            <p className="text-[10px] font-black text-gray-400 uppercase leading-none">
                                              {lang === 'ar' ? 'المتبقي في هذه الشحنة' : 'Remaining in this Batch'}
                                            </p>
                                            <p className={`font-black text-lg ${isOpening ? 'text-purple-700' : 'text-[#556B2F]'}`}>
                                              {parseFloat(batch.weight_kg).toFixed(2)} / {originalWeight.toFixed(2)} kg
                                            </p>
                                          </div>
                                        </div>

                                        {/* DETAILS BODY */}
                                        <div className="p-4 bg-white">
                                          <p className="text-[10px] font-black text-blue-500 uppercase mb-2">
                                            {lang === 'ar' ? 'تفاصيل استهلاك هذه الشحنة:' : 'Consumption breakdown for this batch:'}
                                          </p>
                                          
                                          <div className="space-y-2">
                                            {(batch.usage_history || []).map((u, i) => (
                                              <div
                                                key={i}
                                                className="flex justify-between items-center text-xs bg-blue-50/50 p-2 rounded-lg border-r-4 border-blue-400"
                                              >
                                                <span className="text-gray-600 italic">
                                                  {u.date} - {u.name}
                                                </span>
                                                <span className="font-black text-blue-700">-{parseFloat(u.weight).toFixed(2)} kg</span>
                                              </div>
                                            ))}
                                            {(!batch.usage_history || batch.usage_history.length === 0) && (
                                              <p className="text-[10px] text-gray-400 italic">
                                                {lang === 'ar' ? 'لم يتم الاستهلاك بعد' : 'Not yet consumed'}
                                              </p>
                                            )}
                                          </div>

                                          {/* DEBT SECTION */}
                                          <div className="mt-4 pt-4 border-t flex justify-between items-center">
                                            <div className="flex flex-col">
                                              <span className="text-[10px] font-bold text-gray-400 uppercase">
                                                {lang === 'ar' ? 'مديونية الشحنة' : 'Batch Debt'}
                                              </span>
                                              <span className={`font-black ${remainingDebt > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                                {remainingDebt.toFixed(2)} EGP
                                              </span>
                                            </div>
                                            {remainingDebt > 0 && (
                                              <button
                                                onClick={() => openSettleModal(batch.id, remainingDebt)}
                                                className="bg-red-600 text-white text-[10px] px-4 py-1.5 rounded-full font-black hover:bg-black transition-all"
                                              >
                                                {t.settle}
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination footer for types */}
        {types.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 sm:p-6 border border-t-0 border-gray-300 bg-gray-50/80 rounded-b-2xl">
            <div className="flex items-center gap-4 flex-wrap">
              <span className="text-sm text-gray-600 font-medium">
                {lang === 'ar' ? 'عرض' : 'Show'}
                <select
                  value={pageSize}
                  onChange={(e) =>
                    setPageSize(
                      e.target.value === 'all' ? 'all' : Number(e.target.value)
                    )
                  }
                  className="mx-2 px-3 py-1.5 border border-gray-300 rounded-lg bg-white font-bold text-[#3E2723] outline-none focus:ring-2 focus:ring-[#556B2F]"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value="all">{lang === 'ar' ? 'الكل' : 'All'}</option>
                </select>
                {lang === 'ar' ? 'في الصفحة' : 'per page'}
              </span>
              <span className="text-sm text-gray-600">
                {lang === 'ar' ? 'عرض' : 'Showing'}{' '}
                {totalTypes === 0 ? 0 : startIndex + 1}-
                {Math.min(endIndex, totalTypes)} {lang === 'ar' ? 'من' : 'of'}{' '}
                {totalTypes}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#3E2723]">
                {lang === 'ar' ? 'صفحة' : 'Page'} {currentPage}{' '}
                {lang === 'ar' ? 'من' : 'of'} {totalPages}
              </span>
              <div className="flex gap-1">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  className="px-3 py-2 rounded-lg bg-white border-2 border-gray-200 font-bold text-gray-700 hover:bg-[#556B2F] hover:text-white hover:border-[#556B2F] transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-gray-700"
                >
                  <i className="fas fa-chevron-left" />
                </button>
                <button
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={currentPage >= totalPages}
                  className="px-3 py-2 rounded-lg bg-white border-2 border-gray-200 font-bold text-gray-700 hover:bg-[#556B2F] hover:text-white hover:border-[#556B2F] transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-gray-700"
                >
                  <i className="fas fa-chevron-right" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: ADD TYPE */}
      {showTypeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-scale-in">
            <div className="bg-[#3E2723] p-5 text-white flex justify-between items-center">
              <h3 className="font-bold text-xl">{t.addType}</h3>
              <button
                onClick={() => {
                  setShowTypeModal(false);
                  setFormErrors({});
                  setNewTypeName('');
                }}
                className="text-2xl hover:scale-110 transition-transform"
              >
                &times;
              </button>
            </div>
            <div className="p-8">
              <input
                type="text"
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
                className={`w-full border-2 p-4 rounded-xl mb-2 outline-none focus:border-[#556B2F] transition-all ${
                  formErrors.name ? 'border-red-500' : ''
                }`}
                placeholder={t.typeNamePlaceholder}
                maxLength={100}
              />
              {formErrors.name && <p className="text-red-500 text-sm mb-4">{formErrors.name}</p>}
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowTypeModal(false);
                    setFormErrors({});
                    setNewTypeName('');
                  }}
                  className="flex-1 bg-gray-200 text-gray-700 py-4 rounded-xl font-bold hover:bg-gray-300 transition-all"
                >
                  {t.cancel}
                </button>
                <button
                  onClick={handleSaveType}
                  className="flex-1 bg-[#3E2723] text-white py-4 rounded-xl font-bold hover:bg-black transition-all hover:scale-105"
                >
                  {t.save}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD INVENTORY (BATCH) */}
      {showBatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-scale-in">
            <div className="bg-[#556B2F] p-5 text-white flex justify-between items-center">
              <h3 className="font-bold text-xl">{t.addInventory}</h3>
              <button
                onClick={() => {
                  setShowBatchModal(false);
                  setFormErrors({});
                  setNewBatch({ coffee_type: '', weight_kg: '', price_per_kg: '', total_cost: '', paid_amount: '' });
                }}
                className="text-2xl hover:scale-110 transition-transform"
              >
                &times;
              </button>
            </div>
            <div className="p-8 space-y-4 text-sm">
              <div>
                <select
                  className={`w-full border-2 p-3 rounded-xl ${formErrors.coffee_type ? 'border-red-500' : ''}`}
                  value={newBatch.coffee_type}
                  onChange={(e) => setNewBatch({ ...newBatch, coffee_type: e.target.value })}
                >
                  <option value="">-- {t.selectType} --</option>
                  {types.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                {formErrors.coffee_type && <p className="text-red-500 text-xs mt-1">{formErrors.coffee_type}</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <input
                    type="number"
                    value={newBatch.weight_kg}
                    placeholder={t.weightKg}
                    className={`w-full border-2 p-3 rounded-xl ${formErrors.weight_kg ? 'border-red-500' : ''}`}
                    onChange={(e) => updatePrice('weight_kg', e.target.value)}
                  />
                  {formErrors.weight_kg && <p className="text-red-500 text-xs mt-1">{formErrors.weight_kg}</p>}
                </div>
                <div>
                  <input
                    type="number"
                    value={newBatch.price_per_kg}
                    placeholder={t.pricePer}
                    className={`w-full border-2 p-3 rounded-xl ${formErrors.price_per_kg ? 'border-red-500' : ''}`}
                    onChange={(e) => updatePrice('price_per_kg', e.target.value)}
                  />
                  {formErrors.price_per_kg && <p className="text-red-500 text-xs mt-1">{formErrors.price_per_kg}</p>}
                </div>
              </div>

              <input
                type="number"
                value={newBatch.total_cost}
                placeholder={t.totalCost}
                className="w-full border-2 p-3 rounded-xl font-bold bg-gray-50"
                onChange={(e) => updatePrice('total_cost', e.target.value)}
              />

              <div className="bg-red-50 p-4 rounded-xl border border-red-100">
                <label className="block text-xs font-bold text-red-800 uppercase mb-2">{t.paymentStatus}</label>
                <div className="flex gap-2 mb-3">
                  <button
                    onClick={() => setNewBatch({ ...newBatch, paid_amount: newBatch.total_cost })}
                    className="bg-green-600 text-white text-xs px-3 py-2 rounded-lg font-bold hover:bg-green-700 transition-all hover:scale-105"
                  >
                    {t.fullPayment}
                  </button>
                  <button
                    onClick={() => setNewBatch({ ...newBatch, paid_amount: '0' })}
                    className="bg-red-600 text-white text-xs px-3 py-2 rounded-lg font-bold hover:bg-red-700 transition-all hover:scale-105"
                  >
                    {t.fullCredit}
                  </button>
                </div>
                <div>
                  <input
                    type="number"
                    value={newBatch.paid_amount}
                    onChange={(e) => setNewBatch({ ...newBatch, paid_amount: e.target.value })}
                    className={`w-full border-2 p-2 rounded-lg text-sm ${formErrors.paid_amount ? 'border-red-500' : ''}`}
                    placeholder={t.orEnter}
                  />
                  {formErrors.paid_amount && <p className="text-red-500 text-xs mt-1">{formErrors.paid_amount}</p>}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => {
                    setShowBatchModal(false);
                    setFormErrors({});
                    setNewBatch({ coffee_type: '', weight_kg: '', price_per_kg: '', total_cost: '', paid_amount: '' });
                  }}
                  className="flex-1 bg-gray-200 text-gray-700 py-4 rounded-xl font-bold hover:bg-gray-300 transition-all"
                >
                  {t.cancel}
                </button>
                <button
                  onClick={handleSaveBatch}
                  className="flex-1 bg-[#556B2F] text-white py-4 rounded-xl font-bold text-lg hover:bg-black transition-all hover:scale-105"
                >
                  {t.save}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: SETTLE PAYMENT */}
      {showSettleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-scale-in">
            <div className="bg-[#3E2723] p-5 text-white flex justify-between items-center">
              <h3 className="font-bold text-xl">{t.settleDebt}</h3>
              <button onClick={() => setShowSettleModal(false)} className="text-2xl hover:scale-110 transition-transform">
                &times;
              </button>
            </div>
            <div className="p-8 space-y-6">
              <div className="flex gap-2">
                <button
                  onClick={() => setSettleData({ ...settleData, mode: 'full', amount: settleData.remaining })}
                  className={`flex-1 p-3 rounded-lg border-2 font-bold transition-all hover:scale-105 ${
                    settleData.mode === 'full' ? 'border-[#556B2F] bg-green-50 shadow-md' : 'border-gray-200'
                  }`}
                >
                  {t.full}
                </button>
                <button
                  onClick={() => setSettleData({ ...settleData, mode: 'none', amount: 0 })}
                  className={`flex-1 p-3 rounded-lg border-2 font-bold transition-all hover:scale-105 ${
                    settleData.mode === 'none' ? 'border-red-600 bg-red-50 shadow-md' : 'border-gray-200'
                  }`}
                >
                  {t.credit}
                </button>
                <button
                  onClick={() => setSettleData({ ...settleData, mode: 'partial', amount: '' })}
                  className={`flex-1 p-3 rounded-lg border-2 font-bold transition-all hover:scale-105 ${
                    settleData.mode === 'partial' ? 'border-blue-600 bg-blue-50 shadow-md' : 'border-gray-200'
                  }`}
                >
                  {t.partial}
                </button>
              </div>

              {settleData.mode === 'partial' && (
                <input
                  type="number"
                  className="w-full border-2 p-4 rounded-xl outline-none focus:border-[#556B2F] text-center font-bold"
                  placeholder={t.enterAmount}
                  onChange={(e) => setSettleData({ ...settleData, amount: e.target.value })}
                />
              )}

              <div className="text-center font-bold text-gray-600 bg-gradient-to-r from-gray-50 to-gray-100 p-5 rounded-xl border-2 border-dashed">
                <p className="text-sm mb-2">{t.amountToPay}</p>
                <p className="text-[#556B2F] text-3xl">{settleData.amount} EGP</p>
              </div>

              <button
                onClick={submitSettlePayment}
                className="w-full bg-[#3E2723] text-white py-4 rounded-xl font-bold text-lg hover:bg-black transition-all hover:scale-105 shadow-lg"
              >
                {t.confirmPayment}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: EDIT TYPE NAME */}
      {editTypeModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-scale-in">
            <div className="bg-orange-500 p-5 text-white flex justify-between items-center">
              <h3 className="font-bold text-xl flex items-center gap-2">
                <i className="fa-solid fa-pen-to-square"></i>
                {lang === 'ar' ? 'تعديل الاسم' : 'Edit Name'}
              </h3>
              <button
                onClick={() => setEditTypeModal({ isOpen: false, id: null })}
                className="text-2xl hover:scale-110 transition-transform"
              >
                &times;
              </button>
            </div>
            
            <div className="p-6">
              <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
                {lang === 'ar' ? 'الاسم الجديد' : 'New Name'}
              </label>
              <input
                type="text"
                value={editTypeName}
                onChange={(e) => setEditTypeName(e.target.value)}
                className="w-full border-2 p-4 rounded-xl mb-4 outline-none focus:border-orange-500 transition-all font-bold"
                autoFocus
              />
              
              <button
                onClick={handleUpdateType}
                className="w-full bg-orange-500 text-white py-4 rounded-xl font-bold hover:bg-orange-600 transition-all shadow-lg hover:shadow-xl"
              >
                {t.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: OPENING STOCK (INITIAL BALANCE) */}
      {initBalModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-scale-in">
            <div className="bg-purple-700 p-5 text-white flex justify-between items-center">
              <h3 className="font-bold text-xl flex items-center gap-2">
                <i className="fa-solid fa-box-archive"></i>
                {lang === 'ar' ? 'إضافة رصيد أول المدة' : 'Add Opening Stock'}
              </h3>
              <button
                onClick={() => setInitBalModal({ isOpen: false, item: null })}
                className="text-2xl hover:scale-110 transition-transform"
              >
                &times;
              </button>
            </div>
            
            <form onSubmit={submitInitialBalance} className="p-8 space-y-4">
              <div className="bg-purple-50 p-4 rounded-xl border border-purple-100 text-center">
                <p className="text-xs font-bold text-purple-400 uppercase mb-1">
                  {lang === 'ar' ? 'الصنف' : 'Item'}
                </p>
                <p className="text-lg font-black text-purple-900">
                  {initBalModal.item?.name}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                  {lang === 'ar' ? 'تاريخ الرصيد' : 'Date'}
                </label>
                <input 
                  type="date" 
                  required
                  className="w-full p-3 border-2 border-gray-200 rounded-xl font-bold focus:border-purple-500 focus:ring-0 outline-none transition-all"
                  value={initBalData.date}
                  onChange={e => setInitBalData({...initBalData, date: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    {lang === 'ar' ? 'الوزن (كجم)' : 'Weight (KG)'}
                  </label>
                  <input 
                    type="number" 
                    step="0.001"
                    required
                    placeholder="0.00"
                    className="w-full p-3 border-2 border-gray-200 rounded-xl font-bold focus:border-purple-500 outline-none transition-all"
                    value={initBalData.weight}
                    onChange={e => setInitBalData({...initBalData, weight: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    {lang === 'ar' ? 'السعر / كجم' : 'Price / KG'}
                  </label>
                  <input 
                    type="number" 
                    step="0.01"
                    required
                    placeholder="0.00"
                    className="w-full p-3 border-2 border-gray-200 rounded-xl font-bold focus:border-purple-500 outline-none transition-all"
                    value={initBalData.price}
                    onChange={e => setInitBalData({...initBalData, price: e.target.value})}
                  />
                </div>
              </div>

              <div className="bg-gray-50 p-3 rounded-lg flex justify-between items-center text-sm font-bold text-gray-600">
                <span>{lang === 'ar' ? 'الإجمالي:' : 'Total Value:'}</span>
                <span className="text-purple-700 text-lg">
                  {((parseFloat(initBalData.weight) || 0) * (parseFloat(initBalData.price) || 0)).toFixed(2)} EGP
                </span>
              </div>

              <button 
                type="submit" 
                disabled={loading}
                className="w-full bg-purple-600 hover:bg-purple-800 text-white py-4 rounded-xl font-black shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 mt-4 hover:scale-105"
              >
                {loading ? <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div> : <i className="fa-solid fa-save"></i>}
                {lang === 'ar' ? 'حفظ الرصيد' : 'Save Balance'}
              </button>
            </form>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fade-in {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes scale-in {
          from {
            transform: scale(0.9);
            opacity: 0;
          }
          to {
            transform: scale(1);
            opacity: 1;
          }
        }
        @keyframes slide-in {
          from {
            transform: translateX(100%);
          }
          to {
            transform: translateX(0);
          }
        }
        .animate-fade-in {
          animation: fade-in 0.2s ease-out;
        }
        .animate-scale-in {
          animation: scale-in 0.3s ease-out;
        }
        .animate-slide-in {
          animation: slide-in 0.3s ease-out;
        }
      `}</style>
    </div>
  );
};

export default App;
