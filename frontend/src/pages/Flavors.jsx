import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import api from '../api';

// Toast notification component
const Toast = ({ message, type, onClose }) => (
  <div className="fixed top-4 right-4 z-50 animate-slide-in">
    <div className={`flex items-center gap-4 p-5 rounded-2xl shadow-2xl border min-w-[300px] max-w-md ${
      type === 'success'
        ? 'bg-green-50 dark:bg-green-500/10 border-green-500/30 dark:border-green-500/20'
        : type === 'error'
        ? 'bg-red-50 dark:bg-red-500/10 border-red-500/30 dark:border-red-500/20'
        : 'bg-blue-50 dark:bg-blue-500/10 border-blue-500/30 dark:border-blue-500/20'
    }`}>
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
        type === 'success'
          ? 'bg-green-500'
          : type === 'error'
          ? 'bg-red-500'
          : 'bg-blue-500'
      }`}>
        <i className={`fa-solid ${
          type === 'success' ? 'fa-check' : type === 'error' ? 'fa-xmark' : 'fa-info'
        } text-white text-2xl`}></i>
      </div>
      <div className="flex-1">
        <p className={`font-black text-sm mb-1 ${
          type === 'success' ? 'text-green-900 dark:text-green-200' : type === 'error' ? 'text-red-900 dark:text-red-200' : 'text-blue-900 dark:text-blue-200'
        }`}>
          {type === 'success'
            ? 'Success!'
            : type === 'error'
            ? 'Error!'
            : 'Info'}
        </p>
        <p className={`text-sm font-semibold ${
          type === 'success' ? 'text-green-700 dark:text-green-200/80' : type === 'error' ? 'text-red-700 dark:text-red-200/80' : 'text-blue-700 dark:text-blue-200/80'
        }`}>
          {message}
        </p>
      </div>
      <button
        onClick={onClose}
        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
          type === 'success'
            ? 'hover:bg-green-100 dark:hover:bg-green-500/20 text-green-600 dark:text-green-200'
            : type === 'error'
            ? 'hover:bg-red-100 dark:hover:bg-red-500/20 text-red-600 dark:text-red-200'
            : 'hover:bg-blue-100 dark:hover:bg-blue-500/20 text-blue-600 dark:text-blue-200'
        }`}
      >
        <i className="fa-solid fa-times"></i>
      </button>
    </div>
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
    title: "Flavors Inventory",
    addType: "+ Add Flavor",
    addInventory: "+ Add Inventory",
    coffeeType: "Flavor Name",
    totalWeight: "Total Weight",
    actions: "Actions",
    save: "Save",
    cancel: "Cancel",
    langBtn: "العربية",
    noData: "No types found. Add a type first.",
    details: "Details",
    close: "Close",
    totalDebt: "Total Debt",
    totalValue: "Total Inventory Value",
    inventoryValue: "Inventory Value",
    date: "Date",
    qty: "Qty",
    pricePerKg: "Price/kg",
    total: "Total",
    settle: "Settle",
    paid: "Paid",
    activityHistory: "Activity History",
    noBatches: "No batches yet",
    selectType: "Select Type",
    weightKg: "Weight (kg)",
    pricePer: "Price/kg",
    totalCost: "Total Cost",
    paymentStatus: "Payment Status",
    fullPayment: "Full Payment",
    fullCredit: "Full Credit",
    orEnter: "Or enter amount paid...",
    settleDebt: "Settle Debt",
    full: "Full",
    credit: "Credit",
    partial: "Partial",
    enterAmount: "Enter amount...",
    amountToPay: "Amount to pay:",
    confirmPayment: "Confirm Payment",
    typeNamePlaceholder: "Flavor name here...",
    errorSelectType: "Please select type and enter weight",
    errorPositiveWeight: "Weight must be positive",
    errorPositivePrice: "Price cannot be negative",
    errorPaymentExceeds: "Payment exceeds total cost",
    successTypeAdded: "Flavor added successfully!",
    successBatchAdded: "Inventory added successfully!",
    successPaymentSettled: "Payment settled successfully!",
    errorServer: "Server error. Please try again.",
    errorFetchData: "Failed to load data",
    remaining: "Remaining",
    loading: "Loading..."
    
  },
  ar: {
    title: "مخزون النكهات",
    addType: "+ إضافة نكهة",
    addInventory: "+ إضافة مخزون",
    coffeeType: "اسم النكهة",
    totalWeight: "إجمالي الوزن",
    actions: "إجراءات",
    save: "حفظ",
    cancel: "إلغاء",
    langBtn: "English",
    noData: "لا توجد أنواع. أضف نوعاً أولاً.",
    details: "التفاصيل",
    close: "إغلاق",
    totalDebt: "إجمالي المديونية (آجل)",
    totalValue: "إجمالي قيمة المخزون",
    inventoryValue: "سعر المخزون",
    date: "التاريخ",
    qty: "الكمية",
    pricePerKg: "سعر الكيلو",
    total: "الإجمالي",
    settle: "تسوية",
    paid: "مدفوع",
    activityHistory: "سجل النشاط",
    noBatches: "لا توجد شحنات بعد",
    selectType: "اختر النوع",
    weightKg: "الوزن (كجم)",
    pricePer: "سعر الكيلو",
    totalCost: "التكلفة الإجمالية",
    paymentStatus: "حالة الدفع للمورد",
    fullPayment: "دفع كامل",
    fullCredit: "آجل كلي",
    orEnter: "أو اكتب المبلغ المدفوع...",
    settleDebt: "تسوية مديونية",
    full: "كامل",
    credit: "آجل",
    partial: "جزء",
    enterAmount: "أدخل المبلغ...",
    amountToPay: "سيتم دفع:",
    confirmPayment: "تأكيد العملية",
    typeNamePlaceholder: "اسم النكهة هنا...",
    errorSelectType: "الرجاء اختيار النوع وإدخال الوزن",
    errorPositiveWeight: "الوزن يجب أن يكون موجباً",
    errorPositivePrice: "السعر لا يمكن أن يكون سالباً",
    errorPaymentExceeds: "المبلغ المدفوع يتجاوز الإجمالي",
    successTypeAdded: "تم إضافة النكهة بنجاح!",
    successBatchAdded: "تم إضافة المخزون بنجاح!",
    successPaymentSettled: "تم تسوية الدفع بنجاح!",
    errorServer: "خطأ في الخادم. حاول مرة أخرى.",
    errorFetchData: "فشل تحميل البيانات",
    remaining: "المتبقي",
    loading: "جاري التحميل..."
  }
};


const App = ({ lang }) => {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState(2);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [availableDates, setAvailableDates] = useState({ months: [], years: [], months_by_year: {} });
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [expandedRows, setExpandedRows] = useState({});
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [settleData, setSettleData] = useState({ batchId: null, remaining: 0, amount: 0, mode: 'full' });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  
  const [newBatch, setNewBatch] = useState({
    coffee_type: "",
    weight_kg: "",
    price_per_kg: "",
    total_cost: "",
    paid_amount: "",
  });
// --- Opening Stock State ---
  const [initBalModal, setInitBalModal] = useState({ isOpen: false, item: null });
  const fetchSeqRef = useRef(0);
  const getDefaultDateForSelectedMonth = useCallback(() => {
    // Use today's day number, but force the month/year to the selected period
    const now = new Date();
    const d = new Date(selectedYear, selectedMonth - 1, 1);
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    d.setDate(Math.min(now.getDate(), daysInMonth));
    return d.toISOString().split('T')[0];
  }, [selectedMonth, selectedYear]);

  const [initBalData, setInitBalData] = useState(() => ({
    weight: '',
    price: '',
    date: getDefaultDateForSelectedMonth(),
  }));

  const t = translations[lang];

  useEffect(() => {
    const fetchAvailableDates = async () => {
      try {
        const res = await api.get('/api/products/reports/available-dates/');
        const payload = res.data || {};
        setAvailableDates(payload);

        const years = payload.years || [];
        const monthsByYear = payload.months_by_year || {};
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
          const initMonths = monthsByYear[String(initYear)] || payload.months || [2];
          initMonth = initMonths.length ? initMonths[initMonths.length - 1] : 2;
        }

        setSelectedYear(initYear);
        setSelectedMonth(initMonth);
      } catch {
        setAvailableDates({ months: [2], years: [2026], months_by_year: { '2026': [2] } });
        setSelectedYear(2026);
        setSelectedMonth(2);
      }
    };

    fetchAvailableDates();
  }, []);

  useEffect(() => {
    const monthsForYear =
      availableDates.months_by_year?.[String(selectedYear)] || availableDates.months || [];
    if (monthsForYear.length && !monthsForYear.includes(selectedMonth)) {
      setSelectedMonth(monthsForYear[0]);
    }
  }, [availableDates, selectedYear, selectedMonth]);

  // Memoized calculations
  const totalDebt = useMemo(() => 
    types.reduce((sum, t) => sum + (parseFloat(t.total_debt) || 0), 0),
    [types]
  );

  const totalValue = useMemo(() => 
    types.reduce((sum, t) => sum + (parseFloat(t.total_value) || 0), 0),
    [types]
  );

  const totalTypes = types.length;
  const totalPages = Math.max(1, Math.ceil(totalTypes / (pageSize || 1)));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedTypes = types.slice(
    (safeCurrentPage - 1) * (pageSize || 1),
    safeCurrentPage * (pageSize || 1)
  );

  useEffect(() => {
    setCurrentPage(1);
    setExpandedRows({});
  }, [pageSize, totalTypes]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      const res = await api.get(`/api/products/flavors/?month=${selectedMonth}&year=${selectedYear}`);
      if (seq === fetchSeqRef.current) {
        setTypes(res.data);
      }
    } catch (err) {
      if (seq === fetchSeqRef.current) {
        showToast(t.errorFetchData, 'error');
      }
      console.error("Fetch error:", err);
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [selectedMonth, selectedYear, t.errorFetchData]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const months = (availableDates.months_by_year?.[String(selectedYear)] || availableDates.months || []);
  const years = (availableDates.years || [2026]);

  const validateTypeName = (name) => {
    if (!name || name.trim().length === 0) {
      return "Name is required";
    }
    if (name.length > 100) {
      return "Name too long (max 100 characters)";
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
      await api.post('/api/products/flavors/', {
        name: newTypeName.trim() 
      });
      await fetchData();
      setShowTypeModal(false);
      setNewTypeName("");
      showToast(t.successTypeAdded, 'success');
    } catch (err) {
      console.error("Error details:", err.response?.data);
      showToast(t.errorServer, 'error');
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
      await api.post('/api/products/flavor-batches/', {
        flavor_type: newBatch.coffee_type, // Changed key to flavor_type
        date: getDefaultDateForSelectedMonth(),
        weight_kg: parseFloat(newBatch.weight_kg),
        price_per_kg: parseFloat(newBatch.price_per_kg),
        total_cost: parseFloat(newBatch.total_cost),
        paid_amount: parseFloat(newBatch.paid_amount) || 0
      });
      
      await fetchData();
      setShowBatchModal(false);
      setNewBatch({ 
        coffee_type: "", 
        weight_kg: "", 
        price_per_kg: "", 
        total_cost: "", 
        paid_amount: "" 
      });
      showToast(t.successBatchAdded, 'success');
    } catch (err) {
      console.error("Error:", err);
      showToast(t.errorServer, 'error');
    }
  };

  const openSettleModal = (batchId, remaining) => {
    setSettleData({ 
      batchId, 
      remaining: parseFloat(remaining), 
      amount: parseFloat(remaining), 
      mode: 'full' 
    });
    setShowSettleModal(true);
  };

  const submitSettlePayment = async () => {
    try {
      await api.post('/api/products/settle-flavor-payment/', {
        batch_id: settleData.batchId, // Changed endpoint to settle-flavor-payment
        amount: parseFloat(settleData.amount)
      });
      await fetchData();
      setShowSettleModal(false);
      showToast(t.successPaymentSettled, 'success');
    } catch (err) {
      console.error("Settlement error:", err);
      showToast(t.errorServer, 'error');
    }
  };

  const submitInitialBalance = async (e) => {
    e.preventDefault();
    if (!initBalData.weight || !initBalData.price) return;

    try {
      setLoading(true);
      await api.post('/api/products/add-initial-balance/', {
        type: 'flavor',
        id: initBalModal.item.id,
        weight: initBalData.weight,
        price_per_kg: initBalData.price,
        date: initBalData.date
      });
      
      showToast(lang === 'ar' ? 'تم إضافة الرصيد الافتتاحي بنجاح' : 'Opening stock added successfully', 'success');
      setInitBalModal({ isOpen: false, item: null });
      setInitBalData({ weight: '', price: '', date: getDefaultDateForSelectedMonth() });
      fetchData();
    } catch (err) {
      showToast(lang === 'ar' ? 'فشل إضافة الرصيد' : 'Failed to add stock', 'error');
      setLoading(false);
    }
  };

  const handleOpenInitBal = (typeItem) => {
    // Check if this flavor type already has an opening stock batch
    const existingBatch = typeItem.batches?.find(b => b.is_opening_stock);

    if (existingBatch) {
      // Pre-fill data with existing values
      setInitBalData({
        weight: existingBatch.weight_kg,
        price: existingBatch.price_per_kg,
        date: existingBatch.date,
      });
    } else {
      // Reset to empty for new entry
      setInitBalData({
        weight: '',
        price: '',
        date: getDefaultDateForSelectedMonth(),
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
    <div className={`${lang === 'ar' ? 'font-arabic' : ''}`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <div className="max-w-7xl mx-auto space-y-6 px-4 py-8 pb-24">
        {/* Header Card */}
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 border border-black/10 dark:border-white/10 hover:shadow-xl transition-shadow duration-300">
          <h2 className="font-black text-3xl sm:text-4xl text-[#1D1510] dark:text-white tracking-tight flex items-center gap-3">
            <span className="bg-[#556B2F] dark:bg-red-600 text-white p-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10">
              <span className="text-xl">☕</span>
            </span>
            {t.title}
          </h2>
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center w-full lg:w-auto">
            <div className="flex gap-2 flex-1 sm:flex-initial">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                className="p-2 border-2 border-gray-200 dark:border-white/15 rounded-xl font-bold text-gray-700 dark:text-white outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5 flex-1"
              >
                {months.map(m => (
                  <option key={m} value={m} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">
                    {new Date(2000, m - 1).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long' })}
                  </option>
                ))}
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                className="p-2 border-2 border-gray-200 dark:border-white/15 rounded-xl font-bold text-gray-700 dark:text-white outline-none focus:border-[#556B2F] dark:focus:border-red-400 bg-white dark:bg-white/5"
              >
                {years.map(y => (
                  <option key={y} value={y} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{y}</option>
                ))}
              </select>
            </div>
            <button
              onClick={() => setShowTypeModal(true)}
              className="bg-[#3E2723] dark:bg-white/10 text-white dark:text-white px-5 py-3 rounded-2xl font-black hover:bg-black dark:hover:bg-white/15 transition-all duration-300 shadow-md hover:shadow-lg border border-black/10 dark:border-white/10"
            >
              {t.addType}
            </button>
            <button 
              onClick={() => setShowBatchModal(true)} 
              className="bg-[#556B2F] dark:bg-red-600 text-white px-5 py-3 rounded-2xl font-black hover:bg-[#4A5F29] dark:hover:bg-red-700 transition-all duration-300 shadow-md hover:shadow-lg border border-black/10 dark:border-white/10"
            >
              {t.addInventory}
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 hover:shadow-xl transition-all duration-300">
            <p className="text-xs text-gray-500 dark:text-white/50 font-black uppercase mb-2">{t.totalDebt}</p>
            <p className="text-3xl font-black text-red-600 dark:text-red-300">{totalDebt.toFixed(2)} EGP</p>
          </div>
          <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 hover:shadow-xl transition-all duration-300">
            <p className="text-xs text-gray-500 dark:text-white/50 font-black uppercase mb-2">{t.totalValue}</p>
            <p className="text-3xl font-black text-[#556B2F] dark:text-green-300">{totalValue.toFixed(2)} EGP</p>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="text-sm font-bold text-gray-600 dark:text-white/70">
            {lang === 'ar' ? 'النتائج:' : 'Results:'} {totalTypes}
          </div>

          <div className="flex gap-2 items-center flex-wrap">
            <label className="text-xs font-bold text-gray-500 dark:text-white/60 uppercase">
              {lang === 'ar' ? 'حجم الصفحة' : 'Page Size'}
            </label>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(parseInt(e.target.value))}
              className="p-2.5 border-2 border-gray-200 dark:border-white/15 rounded-xl font-bold text-gray-700 dark:text-white outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5"
            >
              <option value={5} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">5</option>
              <option value={10} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">10</option>
              <option value={20} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">20</option>
              <option value={50} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">50</option>
            </select>

            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={safeCurrentPage <= 1}
                className="px-4 py-2 rounded-xl font-bold text-sm transition-all bg-black/5 dark:bg-white/10 text-gray-700 dark:text-white hover:bg-black/10 dark:hover:bg-white/15 disabled:opacity-50 disabled:cursor-not-allowed border border-black/10 dark:border-white/10"
              >
                {lang === 'ar' ? 'السابق' : 'Prev'}
              </button>
              <div className="px-4 py-2 rounded-xl font-bold text-sm bg-white dark:bg-white/5 text-gray-700 dark:text-white border border-black/10 dark:border-white/10">
                {safeCurrentPage} / {totalPages}
              </div>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={safeCurrentPage >= totalPages}
                className="px-4 py-2 rounded-xl font-bold text-sm transition-all bg-black/5 dark:bg-white/10 text-gray-700 dark:text-white hover:bg-black/10 dark:hover:bg-white/15 disabled:opacity-50 disabled:cursor-not-allowed border border-black/10 dark:border-white/10"
              >
                {lang === 'ar' ? 'التالي' : 'Next'}
              </button>
            </div>
          </div>
        </div>

        {/* Table Area */}
        <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] rounded-3xl shadow-xl overflow-hidden border border-black/10 dark:border-white/10">
          {loading ? (
            <LoadingSpinner />
          ) : types.length === 0 ? (
            <div className="p-20 text-center">
              <div className="text-6xl mb-4">📦</div>
              <p className="text-gray-500 dark:text-white/60 font-bold text-lg">{t.noData}</p>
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
                <tbody className="divide-y divide-black/5 dark:divide-white/10 text-center">
                  {paginatedTypes.map(type => (
                    <React.Fragment key={type.id}>
                      <tr className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors duration-200">
                        <td className="px-6 py-5 font-black text-[#1D1510] dark:text-white">{type.name}</td>
                        <td className="px-6 py-5 font-black text-xl text-gray-700 dark:text-white/80">{type.total_weight || 0} kg</td>
                        <td className="px-6 py-5 font-black text-[#556B2F] dark:text-green-300">{type.total_value || 0} EGP</td>
                        <td className="px-6 py-5 flex items-center justify-center gap-2">
<button 
                            onClick={() => handleOpenInitBal(type)}
                            className="bg-purple-100 dark:bg-purple-500/10 text-purple-600 dark:text-purple-200 px-3 py-2 rounded-xl font-bold hover:bg-purple-600 dark:hover:bg-purple-600/80 hover:text-white transition-all shadow-sm border border-black/5 dark:border-white/10"                            title={lang === 'ar' ? 'رصيد أول المدة' : 'Opening Stock'}
                          >
                            <i className="fa-solid fa-box-archive"></i>
                          </button>

                          <button 
                            onClick={() => setExpandedRows({...expandedRows, [type.id]: !expandedRows[type.id]})} 
                            className="bg-black/5 dark:bg-white/10 px-4 py-2 rounded-xl font-bold border border-black/10 dark:border-white/10 hover:bg-[#3E2723] dark:hover:bg-white/15 hover:text-white transition-all duration-300 hover:scale-105 shadow-sm text-gray-700 dark:text-white"
                          >
                            {expandedRows[type.id] ? t.close : t.details}
                          </button>
                        </td>
                      </tr>
                      
                      {expandedRows[type.id] && (
                        <tr className="bg-black/5 dark:bg-white/5">
                          <td colSpan="4" className="p-6">
                            <div className="bg-white/70 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-3xl p-6 shadow-inner">
                              <h4 className="font-black mb-4 text-[#1D1510] dark:text-white border-b border-black/10 dark:border-white/10 pb-3 flex justify-between items-center">
                                <span className="text-lg">{t.activityHistory}</span>
                                <span className="text-xs text-gray-400 dark:text-white/40 bg-black/5 dark:bg-white/10 px-3 py-1 rounded-full border border-black/10 dark:border-white/10">ID: {type.id}</span>
                              </h4>
                              
                              {(!type.batches || type.batches.length === 0) ? (
                                <div className="text-center py-8 text-gray-400 dark:text-white/40">
                                  <div className="text-4xl mb-2">📭</div>
                                  <p>{t.noBatches}</p>
                                </div>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-sm">
                                    <thead className="text-gray-500 dark:text-white/60 border-b border-black/10 dark:border-white/10">
                                      <tr>
                                        <th className="pb-3 text-start px-2">{t.date}</th>
                                        <th className="pb-3 text-center px-2">{t.qty}</th>
                                        <th className="pb-3 text-center px-2">{t.pricePerKg}</th>
                                        <th className="pb-3 text-center px-2">{t.total}</th>
                                        <th className="pb-3 text-center px-2">{t.remaining}</th>
                                      </tr>
                                    </thead>
<tbody>
  {type.batches && [...type.batches]
    .sort((a, b) => {
      // 1. Initial Balance always on top
      if (a.is_opening_stock && !b.is_opening_stock) return -1;
      if (!a.is_opening_stock && b.is_opening_stock) return 1;
      // 2. Then sort by date
      return new Date(b.date) - new Date(a.date);
    })
    .map((batch, index) => {
    const remainingDebt = parseFloat(batch.total_cost) - parseFloat(batch.paid_amount);
    const currentValue = parseFloat(batch.weight_kg) * parseFloat(batch.price_per_kg);
    const isOpening = batch.is_opening_stock;
    
    return (
      <React.Fragment key={index}>
        <tr className={`border-t transition-colors ${isOpening ? 'bg-purple-50 dark:bg-purple-500/10 hover:bg-purple-100 dark:hover:bg-purple-500/15' : 'hover:bg-black/5 dark:hover:bg-white/5'} border-black/5 dark:border-white/10`}>
          <td className="py-4 px-2 text-start text-gray-600 dark:text-white/70 font-medium">
            <div className="flex flex-col gap-1">
              <span>{batch.date}</span>
              {isOpening && (
                <span className="bg-purple-600 text-white text-[9px] px-2 py-0.5 rounded-full font-bold w-fit">
                  {lang === 'ar' ? 'رصيد أول المدة' : 'Opening Stock'}
                </span>
              )}
            </div>
          </td>
          <td className="py-4 px-2 text-center">
            <div className="font-bold text-[#556B2F]">{batch.weight_kg} kg</div>
            <div className="text-[10px] text-gray-400 dark:text-white/40">{lang === 'ar' ? 'متبقي من الشحنة' : 'Remaining in Stock'}</div>
          </td>
          <td className="py-4 px-2 text-center text-gray-500 dark:text-white/60">{batch.price_per_kg} EGP</td>
          <td className="py-4 px-2 text-center">
            <div className="font-black text-[#1D1510] dark:text-white">{currentValue.toFixed(2)} EGP</div>
            <div className="text-[10px] text-blue-500 uppercase font-bold">{lang === 'ar' ? 'قيمة المتبقي' : 'Value of Stock'}</div>
          </td>
          <td className="py-4 px-2 text-center">
            {remainingDebt > 0 ? (
              <div className="flex flex-col items-center gap-1">
                <span className="text-red-600 font-bold bg-red-50 px-2 py-0.5 rounded text-xs">{remainingDebt.toFixed(2)}</span>
                <button 
                  onClick={() => openSettleModal(batch.id, remainingDebt)} 
                  className="bg-red-100 dark:bg-red-500/10 text-red-700 dark:text-red-200 px-3 py-1 rounded-xl text-[10px] font-black hover:bg-red-600 dark:hover:bg-red-600/80 hover:text-white transition-all border border-black/5 dark:border-white/10"
                >
                  {t.settle}
                </button>
              </div>
            ) : (
              <span className="text-green-600 dark:text-green-300 font-bold bg-green-50 dark:bg-green-500/10 px-3 py-1 rounded-full text-xs border border-black/5 dark:border-white/10">✓ {t.paid}</span>
            )}
          </td>
        </tr>
        
                                            {/* FIFO Usage details for this specific batch */}
                                            {batch.usages && batch.usages.length > 0 && (
                                            <tr>
                                                <td colSpan="5" className="px-8 pb-4">
                                                <div className="bg-black/5 dark:bg-white/5 rounded-xl p-3 border-l-4 border-blue-400 dark:border-blue-300">
                                                    <p className="text-[10px] font-black text-gray-400 uppercase mb-2 tracking-widest">
                                                    {lang === 'ar' ? 'سجل السحب للتوليف (FIFO):' : 'FIFO Deduction History:'}
                                                    </p>
                                                    <div className="space-y-1">
                                                    {batch.usages.map((u, i) => (
                                                        <div key={i} className="flex justify-between text-xs border-b border-black/10 dark:border-white/10 pb-1">
                                                        <span className="text-gray-600 italic">{u.usage_date} - {lang === 'ar' ? 'توليفة' : 'Blend'}: <b className="text-[#3E2723]">{u.blend_name}</b></span>
                                                        <span className="font-black text-red-500">-{u.weight_used} kg</span>
                                                    </div>
                                                    ))}
                                                    </div>
                                                </div>
                                                </td>
                                            </tr>
                                            )}
                                        </React.Fragment>
                                        );
                                    })}
                                    </tbody>
                                    </table>
                                </div>
                              )}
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
      </div>

      {/* MODAL 1: ADD TYPE */}
      {showTypeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-scale-in border border-black/10 dark:border-white/10">
            <div className="bg-[#3E2723] dark:bg-white/10 p-5 text-white flex justify-between items-center border-b border-black/10 dark:border-white/10">
              <h3 className="font-bold text-xl">{t.addType}</h3>
              <button 
                onClick={() => {
                  setShowTypeModal(false);
                  setFormErrors({});
                  setNewTypeName("");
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
                className={`w-full border-2 p-4 rounded-2xl mb-2 outline-none focus:border-[#556B2F] dark:focus:border-red-400 transition-all bg-white dark:bg-white/5 text-[#1D1510] dark:text-white border-gray-200 dark:border-white/15 ${
                  formErrors.name ? 'border-red-500' : ''
                }`}
                placeholder={t.typeNamePlaceholder}
                maxLength={100}
              />
              {formErrors.name && (
                <p className="text-red-500 text-sm mb-4">{formErrors.name}</p>
              )}
              <div className="flex gap-3">
                <button 
                  onClick={() => {
                    setShowTypeModal(false);
                    setFormErrors({});
                    setNewTypeName("");
                  }}
                  className="flex-1 bg-black/5 dark:bg-white/10 text-gray-700 dark:text-white py-4 rounded-2xl font-black hover:bg-black/10 dark:hover:bg-white/15 transition-all border border-black/10 dark:border-white/10"
                >
                  {t.cancel}
                </button>
                <button 
                  onClick={handleSaveType} 
                  className="flex-1 bg-[#3E2723] dark:bg-red-600 text-white py-4 rounded-2xl font-black hover:bg-black dark:hover:bg-red-700 transition-all border border-black/10 dark:border-white/10"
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
          <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-scale-in border border-black/10 dark:border-white/10">
            <div className="bg-[#556B2F] dark:bg-red-600 p-5 text-white flex justify-between items-center border-b border-black/10 dark:border-white/10">
              <h3 className="font-bold text-xl">{t.addInventory}</h3>
              <button 
                onClick={() => {
                  setShowBatchModal(false);
                  setFormErrors({});
                  setNewBatch({ coffee_type: "", weight_kg: "", price_per_kg: "", total_cost: "", paid_amount: "" });
                }} 
                className="text-2xl hover:scale-110 transition-transform"
              >
                &times;
              </button>
            </div>
            <div className="p-8 space-y-4 text-sm">
              <div>
                <select 
                  className={`w-full border-2 p-3 rounded-2xl bg-white dark:bg-white/5 text-[#1D1510] dark:text-white border-gray-200 dark:border-white/15 outline-none focus:border-[#556B2F] dark:focus:border-red-400 ${formErrors.coffee_type ? 'border-red-500' : ''}`}
                  value={newBatch.coffee_type}
                  onChange={(e) => setNewBatch({...newBatch, coffee_type: e.target.value})}
                >
                  <option value="" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">-- {t.selectType} --</option>
                  {types.map(t => (
                    <option key={t.id} value={t.id} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{t.name}</option>
                  ))}
                </select>
                {formErrors.coffee_type && (
                  <p className="text-red-500 text-xs mt-1">{formErrors.coffee_type}</p>
                )}
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <input 
                    type="number" 
                    value={newBatch.weight_kg}
                    placeholder={t.weightKg}
                    className={`w-full border-2 p-3 rounded-2xl bg-white dark:bg-white/5 text-[#1D1510] dark:text-white border-gray-200 dark:border-white/15 outline-none focus:border-[#556B2F] dark:focus:border-red-400 ${formErrors.weight_kg ? 'border-red-500' : ''}`}
                    onChange={(e) => updatePrice('weight_kg', e.target.value)} 
                  />
                  {formErrors.weight_kg && (
                    <p className="text-red-500 text-xs mt-1">{formErrors.weight_kg}</p>
                  )}
                </div>
                <div>
                  <input 
                    type="number" 
                    value={newBatch.price_per_kg} 
                    placeholder={t.pricePer}
                    className={`w-full border-2 p-3 rounded-2xl bg-white dark:bg-white/5 text-[#1D1510] dark:text-white border-gray-200 dark:border-white/15 outline-none focus:border-[#556B2F] dark:focus:border-red-400 ${formErrors.price_per_kg ? 'border-red-500' : ''}`}
                    onChange={(e) => updatePrice('price_per_kg', e.target.value)} 
                  />
                  {formErrors.price_per_kg && (
                    <p className="text-red-500 text-xs mt-1">{formErrors.price_per_kg}</p>
                  )}
                </div>
              </div>
              
              <input 
                type="number" 
                value={newBatch.total_cost} 
                placeholder={t.totalCost}
                className="w-full border-2 p-3 rounded-2xl font-black bg-black/5 dark:bg-white/10 text-[#1D1510] dark:text-white border-gray-200 dark:border-white/15 outline-none focus:border-[#556B2F] dark:focus:border-red-400" 
                onChange={(e) => updatePrice('total_cost', e.target.value)} 
              />
              
              <div className="bg-red-50 dark:bg-red-500/10 p-4 rounded-2xl border border-red-100 dark:border-red-500/20">
                <label className="block text-xs font-black text-red-800 dark:text-red-200 uppercase mb-2">
                  {t.paymentStatus}
                </label>
                <div className="flex gap-2 mb-3">
                  <button 
                    onClick={() => setNewBatch({...newBatch, paid_amount: newBatch.total_cost})} 
                    className="bg-green-600 text-white text-xs px-3 py-2 rounded-xl font-black hover:bg-green-700 transition-all border border-black/10 dark:border-white/10"
                  >
                    {t.fullPayment}
                  </button>
                  <button 
                    onClick={() => setNewBatch({...newBatch, paid_amount: "0"})} 
                    className="bg-red-600 text-white text-xs px-3 py-2 rounded-xl font-black hover:bg-red-700 transition-all border border-black/10 dark:border-white/10"
                  >
                    {t.fullCredit}
                  </button>
                </div>
                <div>
                  <input 
                    type="number" 
                    value={newBatch.paid_amount}
                    onChange={(e) => setNewBatch({...newBatch, paid_amount: e.target.value})}
                    className={`w-full border-2 p-3 rounded-2xl text-sm bg-white dark:bg-white/5 text-[#1D1510] dark:text-white border-gray-200 dark:border-white/15 outline-none focus:border-[#556B2F] dark:focus:border-red-400 ${formErrors.paid_amount ? 'border-red-500' : ''}`}
                    placeholder={t.orEnter}
                  />
                  {formErrors.paid_amount && (
                    <p className="text-red-500 text-xs mt-1">{formErrors.paid_amount}</p>
                  )}
                </div>
              </div>
              
              <div className="flex gap-3 pt-2">
                <button 
                  onClick={() => {
                    setShowBatchModal(false);
                    setFormErrors({});
                    setNewBatch({ coffee_type: "", weight_kg: "", price_per_kg: "", total_cost: "", paid_amount: "" });
                  }}
                  className="flex-1 bg-black/5 dark:bg-white/10 text-gray-700 dark:text-white py-4 rounded-2xl font-black hover:bg-black/10 dark:hover:bg-white/15 transition-all border border-black/10 dark:border-white/10"
                >
                  {t.cancel}
                </button>
                <button 
                  onClick={handleSaveBatch} 
                  className="flex-1 bg-[#556B2F] dark:bg-red-600 text-white py-4 rounded-2xl font-black text-lg hover:bg-black dark:hover:bg-red-700 transition-all border border-black/10 dark:border-white/10"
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
          <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-scale-in border border-black/10 dark:border-white/10">
            <div className="bg-[#3E2723] dark:bg-white/10 p-5 text-white flex justify-between items-center border-b border-black/10 dark:border-white/10">
              <h3 className="font-bold text-xl">{t.settleDebt}</h3>
              <button 
                onClick={() => setShowSettleModal(false)} 
                className="text-2xl hover:scale-110 transition-transform"
              >
                &times;
              </button>
            </div>
            <div className="p-8 space-y-6">
              <div className="flex gap-2">
                <button 
                  onClick={() => setSettleData({...settleData, mode: 'full', amount: settleData.remaining})} 
                  className={`flex-1 p-3 rounded-2xl border-2 font-black transition-all ${
                    settleData.mode === 'full' ? 'border-[#556B2F] dark:border-red-400 bg-green-50 dark:bg-green-500/10 shadow-md' : 'border-gray-200 dark:border-white/15 bg-white dark:bg-white/5'
                  }`}
                >
                  {t.full}
                </button>
                <button 
                  onClick={() => setSettleData({...settleData, mode: 'none', amount: 0})} 
                  className={`flex-1 p-3 rounded-2xl border-2 font-black transition-all ${
                    settleData.mode === 'none' ? 'border-red-600 bg-red-50 dark:bg-red-500/10 shadow-md' : 'border-gray-200 dark:border-white/15 bg-white dark:bg-white/5'
                  }`}
                >
                  {t.credit}
                </button>
                <button 
                  onClick={() => setSettleData({...settleData, mode: 'partial', amount: ''})} 
                  className={`flex-1 p-3 rounded-2xl border-2 font-black transition-all ${
                    settleData.mode === 'partial' ? 'border-blue-600 bg-blue-50 dark:bg-blue-500/10 shadow-md' : 'border-gray-200 dark:border-white/15 bg-white dark:bg-white/5'
                  }`}
                >
                  {t.partial}
                </button>
              </div>

              {settleData.mode === 'partial' && (
                <input 
                  type="number" 
                  className="w-full border-2 p-4 rounded-2xl outline-none focus:border-[#556B2F] dark:focus:border-red-400 text-center font-black bg-white dark:bg-white/5 text-[#1D1510] dark:text-white border-gray-200 dark:border-white/15" 
                  placeholder={t.enterAmount}
                  onChange={(e) => setSettleData({...settleData, amount: e.target.value})}
                />
              )}

              <div className="text-center font-black text-gray-600 dark:text-white/80 bg-black/5 dark:bg-white/10 p-5 rounded-2xl border border-black/10 dark:border-white/10">
                <p className="text-sm mb-2">{t.amountToPay}</p>
                <p className="text-[#556B2F] dark:text-green-300 text-3xl">{settleData.amount} EGP</p>
              </div>

              <button 
                onClick={submitSettlePayment} 
                className="w-full bg-[#3E2723] dark:bg-red-600 text-white py-4 rounded-2xl font-black text-lg hover:bg-black dark:hover:bg-red-700 transition-all shadow-lg border border-black/10 dark:border-white/10"
              >
                {t.confirmPayment}
              </button>
            </div>
          </div>
        </div>
      )}
{/* MODAL 4: OPENING STOCK (INITIAL BALANCE) */}
      {initBalModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-scale-in border border-black/10 dark:border-white/10">
            <div className="bg-purple-700 dark:bg-purple-700/90 p-5 text-white flex justify-between items-center border-b border-black/10 dark:border-white/10">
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
              <div className="bg-purple-50 dark:bg-purple-500/10 p-4 rounded-2xl border border-purple-100 dark:border-purple-500/20 text-center">
                <p className="text-xs font-black text-purple-400 dark:text-purple-200 uppercase mb-1">
                  {lang === 'ar' ? 'الصنف' : 'Item'}
                </p>
                <p className="text-lg font-black text-purple-900 dark:text-white">
                  {initBalModal.item?.name}
                </p>
              </div>

              <div>
                <label className="block text-xs font-black text-gray-500 dark:text-white/60 uppercase mb-1">
                  {lang === 'ar' ? 'تاريخ الرصيد' : 'Date'}
                </label>
                <input 
                  type="date" 
                  required
                  className="w-full p-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-bold focus:border-purple-500 dark:focus:border-purple-400 focus:ring-0 outline-none transition-all bg-white dark:bg-white/5 text-[#1D1510] dark:text-white"
                  value={initBalData.date}
                  onChange={e => setInitBalData({...initBalData, date: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black text-gray-500 dark:text-white/60 uppercase mb-1">
                    {lang === 'ar' ? 'الوزن (كجم)' : 'Weight (KG)'}
                  </label>
                  <input 
                    type="number" 
                    step="0.001"
                    required
                    placeholder="0.00"
                    className="w-full p-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-bold focus:border-purple-500 dark:focus:border-purple-400 outline-none transition-all bg-white dark:bg-white/5 text-[#1D1510] dark:text-white"
                    value={initBalData.weight}
                    onChange={e => setInitBalData({...initBalData, weight: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-gray-500 dark:text-white/60 uppercase mb-1">
                    {lang === 'ar' ? 'السعر / كجم' : 'Price / KG'}
                  </label>
                  <input 
                    type="number" 
                    step="0.01"
                    required
                    placeholder="0.00"
                    className="w-full p-3 border-2 border-gray-200 dark:border-white/15 rounded-2xl font-bold focus:border-purple-500 dark:focus:border-purple-400 outline-none transition-all bg-white dark:bg-white/5 text-[#1D1510] dark:text-white"
                    value={initBalData.price}
                    onChange={e => setInitBalData({...initBalData, price: e.target.value})}
                  />
                </div>
              </div>

              <div className="bg-black/5 dark:bg-white/5 p-3 rounded-2xl flex justify-between items-center text-sm font-bold text-gray-600 dark:text-white/70 border border-black/5 dark:border-white/10">
                <span>{lang === 'ar' ? 'الإجمالي:' : 'Total Value:'}</span>
                <span className="text-purple-700 text-lg">
                  {((parseFloat(initBalData.weight) || 0) * (parseFloat(initBalData.price) || 0)).toFixed(2)} EGP
                </span>
              </div>

              <button 
                type="submit" 
                disabled={loading}
                className="w-full bg-purple-600 hover:bg-purple-800 text-white py-4 rounded-2xl font-black shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 mt-4 border border-black/10 dark:border-white/10"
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
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scale-in {
          from { transform: scale(0.9); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        @keyframes slide-in {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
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
