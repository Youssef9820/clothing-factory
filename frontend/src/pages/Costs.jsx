import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../api';
import * as XLSX from 'xlsx';

// Toast Notification Component
const Toast = React.memo(({ message, type, onClose }) => {

  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColor = type === 'success' ? 'bg-green-500' : type === 'error' ? 'bg-red-500' : 'bg-blue-500';
  const icon = type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-circle-xmark' : 'fa-info-circle';

  return (
    <div className={`fixed top-4 right-4 ${bgColor} text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-slide-in z-50 min-w-[300px] border border-black/10 dark:border-white/10`}>
      <i className={`fa-solid ${icon} text-xl`}></i>
      <span className="font-medium">{message}</span>
      <button onClick={onClose} className="ml-auto hover:opacity-70 transition-opacity">
        <i className="fa-solid fa-times"></i>
</button>
    </div>
  );
});

// Confirmation Modal Component
const ConfirmModal = React.memo(({ isOpen, onClose, onConfirm, title, message, lang }) => {
    if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 animate-fade-in">
      <div className="bg-white dark:bg-[#0A0B0D] rounded-2xl shadow-2xl p-6 max-w-md w-full mx-4 animate-scale-in border border-black/10 dark:border-white/10">
        <div className="flex items-start gap-4 mb-4">
          <div className="bg-orange-100 dark:bg-orange-500/15 p-3 rounded-full">
            <i className="fa-solid fa-exclamation-triangle text-orange-600 dark:text-orange-300 text-xl"></i>
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{title}</h3>
            <p className="text-gray-600 dark:text-white/70">{message}</p>
          </div>
        </div>
        <div className="flex gap-3 justify-end mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-gray-300 dark:border-white/15 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors font-medium text-gray-700 dark:text-white"
          >
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-orange-600 dark:bg-orange-500 text-white hover:bg-orange-700 dark:hover:bg-orange-400 transition-colors font-medium"
          >
            {lang === 'ar' ? 'تأكيد' : 'Confirm'}
          </button>
</div>
      </div>
    </div>
  );
});

// Loading Spinner Component

const LoadingSpinner = React.memo(() => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#3E2723] dark:border-b-red-500"></div>
  </div>
));

const Costs = ({ lang }) => {
  const [activeSubTab, setActiveSubTab] = useState('green');
  const [reportData, setReportData] = useState([]);
  const [physicalBalances, setPhysicalBalances] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [toast, setToast] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, mode: null, payload: null });
  const [searchQuery, setSearchQuery] = useState('');
  const [groupBy, setGroupBy] = useState('category');

  // TIME MACHINE STATE
  const [selectedMonth, setSelectedMonth] = useState(2);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [availableDates, setAvailableDates] = useState({ months: [], years: [], months_by_year: {} });
  const [isMonthClosed, setIsMonthClosed] = useState(false);
  const [closingMonth, setClosingMonth] = useState(false);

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

  const hideToast = useCallback(() => {
    setToast(null);
  }, []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      setPhysicalBalances({}); // Reset edits on tab switch
      
      // Check if this specific month is already closed
      const statusRes = await api.get(`/api/products/reports/month-status/?month=${selectedMonth}&year=${selectedYear}`);
      setIsMonthClosed(statusRes.data.is_closed);
      
      const queryParams = `?month=${selectedMonth}&year=${selectedYear}&type=`;

      if (activeSubTab === 'total') {
        const [green, blended, light, medium, dark, specialty, flavor] = await Promise.all([
          api.get(`/api/products/reports/inventory-costs/${queryParams}green`),
          api.get(`/api/products/reports/inventory-costs/${queryParams}blended`),
          api.get(`/api/products/reports/inventory-costs/${queryParams}light`),
          api.get(`/api/products/reports/inventory-costs/${queryParams}medium`),
          api.get(`/api/products/reports/inventory-costs/${queryParams}dark`),
          api.get(`/api/products/reports/inventory-costs/${queryParams}specialty`),
          api.get(`/api/products/reports/inventory-costs/${queryParams}flavor`),
        ]);

        // Tag them with a 'category' field and unique composite key for grouping
        const combined = [
          ...green.data.map((i, idx) => ({...i, category: 'Green Coffee', uniqueKey: `green-${i.id}-${idx}`})),
          ...blended.data.map((i, idx) => ({...i, category: 'Blended', uniqueKey: `blended-${i.id}-${idx}`})),
          ...light.data.map((i, idx) => ({...i, category: 'Roasted - Light', uniqueKey: `light-${i.id}-${idx}`})),
          ...medium.data.map((i, idx) => ({...i, category: 'Roasted - Medium', uniqueKey: `medium-${i.id}-${idx}`})),
          ...dark.data.map((i, idx) => ({...i, category: 'Roasted - Dark', uniqueKey: `dark-${i.id}-${idx}`})),
          ...specialty.data.map((i, idx) => ({...i, category: 'Roasted - Specialty', uniqueKey: `specialty-${i.id}-${idx}`})),
          ...flavor.data.map((i, idx) => ({...i, category: 'Flavors', uniqueKey: `flavor-${i.id}-${idx}`})),
        ];
        setReportData(combined);
} else {
        // Normal single fetch
        const response = await api.get(`/api/products/reports/inventory-costs/?month=${selectedMonth}&year=${selectedYear}&type=${activeSubTab}`);
        setReportData(response.data.map((i, idx) => ({...i, uniqueKey: `${activeSubTab}-${i.id}-${idx}`})));
      }
} catch (error) {
      showToast(lang === 'ar' ? 'فشل في تحميل البيانات' : 'Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
}, [activeSubTab, lang, selectedMonth, selectedYear]); // Fix: Now it updates when you change the date!

 useEffect(() => {
    fetchReport();
  }, [fetchReport, selectedMonth, selectedYear]); 

  const handleCloseMonth = async () => {
    if (isMonthClosed) return;
    setConfirmModal({
      isOpen: true,
      mode: 'close_month',
      payload: { month: selectedMonth, year: selectedYear },
    });
  };

  const handleUnlockMonth = async () => {
    if (!isMonthClosed) return;
    setConfirmModal({
      isOpen: true,
      mode: 'unlock_month',
      payload: { month: selectedMonth, year: selectedYear },
    });
  };

  const savePhysicalBalance = async (id, value, itemType) => {
    try {
      setSaving({ ...saving, [id]: true });
      
      // Safety: Ensure we send a valid number
      const safeValue = parseFloat(value) || 0;

      await api.post('/api/products/reports/update-physical/', {
        id: id,
        type: itemType || activeSubTab,
        physical_balance: safeValue,
        month: selectedMonth,   // Pass current view month
        year: selectedYear      // Pass current view year
      });

      await fetchReport();
      showToast(
        lang === 'ar' ? 'تم الحفظ بنجاح!' : 'Saved successfully!',
        'success'
      );
      setConfirmModal({ isOpen: false, mode: null, payload: null });
    } catch (error) {
      showToast(
        lang === 'ar' ? 'فشل في الحفظ. حاول مرة أخرى.' : 'Save failed. Please try again.',
        'error'
      );
      console.error('Error saving physical balance:', error);
    } finally {
      setSaving({ ...saving, [id]: false });
    }
  };

  const handleSaveClick = (id, value, itemType) => {
    setConfirmModal({
      isOpen: true,
      mode: 'save_physical',
      payload: { id, value, itemType },
    });
  };

  const handleConfirmAction = async () => {
    const mode = confirmModal.mode;
    const payload = confirmModal.payload || {};
    if (!mode) return;

    if (mode === 'save_physical') {
      await savePhysicalBalance(payload.id, payload.value, payload.itemType);
      return;
    }

    if (mode === 'close_month') {
      try {
        setClosingMonth(true);
        await api.post('/api/products/reports/close-month/', payload);
        showToast(lang === 'ar' ? 'تم إغلاق الشهر بنجاح' : 'Month closed successfully', 'success');
        fetchReport();
      } catch (error) {
        showToast(error.response?.data?.error || 'Failed to close month', 'error');
      } finally {
        setClosingMonth(false);
        setConfirmModal({ isOpen: false, mode: null, payload: null });
      }
      return;
    }

    if (mode === 'unlock_month') {
      try {
        setClosingMonth(true);
        await api.post('/api/products/reports/unlock-month/', payload);
        showToast(lang === 'ar' ? 'تم فتح الشهر بنجاح' : 'Month unlocked successfully', 'success');
        fetchReport();
      } catch (error) {
        showToast(error.response?.data?.error || 'Failed to unlock month', 'error');
      } finally {
        setClosingMonth(false);
        setConfirmModal({ isOpen: false, mode: null, payload: null });
      }
    }
  };

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const sortedData = useMemo(() => {
    let result = [...reportData];

    // Apply search filter
    if (searchQuery) {
      result = result.filter(item =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Apply sorting
    if (sortConfig.key) {
      result.sort((a, b) => {
        let aValue = a[sortConfig.key];
        let bValue = b[sortConfig.key];

        // Handle physical balance from state if edited
        if (sortConfig.key === 'physical_balance') {
          aValue = physicalBalances[a.id] !== undefined ? parseFloat(physicalBalances[a.id]) : parseFloat(a.physical_balance || 0);
          bValue = physicalBalances[b.id] !== undefined ? parseFloat(physicalBalances[b.id]) : parseFloat(b.physical_balance || 0);
        }

        // Convert to numbers if possible for correct sorting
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
    } else {
      // FIX: Default stable sort by ID so rows never jump when editing
      result.sort((a, b) => a.id - b.id);
    }

    return result;
  }, [reportData, searchQuery, sortConfig, physicalBalances]);

const handleExportExcel = () => {
    const dataToExport = sortedData.map(item => {
      const row = {};
      
      // Define headers based on lang
      const headers = lang === 'ar' ? {
        name: 'اسم الصنف',
        category: 'النوع',
        opening_stock: 'رصيد أول',
        opening_cost: 'تكلفة أول',
        added_qty: 'إضافة/شراء',
        usage_qty: 'الاستهلاك',
        book_balance: 'رصيد دفتري',
        physical_balance: 'رصيد فعلي',
        ending_cost: 'تكلفة آخر',
        diff: 'الفارق'
      } : {
        name: 'Item Name',
        category: 'Category',
        opening_stock: 'Opening Stock',
        opening_cost: 'Opening Cost',
        added_qty: 'Added/Purchased',
        usage_qty: 'Usage Qty',
        book_balance: 'Book Balance',
        physical_balance: 'Physical Balance',
        ending_cost: 'Ending Cost',
        diff: 'Stock Diff'
      };

      row[headers.name] = item.name;
      
      // Add Category column if in Total view
      if (activeSubTab === 'total') {
        row[headers.category] = item.category;
      }
      
      row[headers.opening_stock] = parseFloat(item.opening_stock || 0).toFixed(2);
      row[headers.opening_cost] = parseFloat(item.opening_cost || 0).toFixed(2);
      row[headers.added_qty] = parseFloat(item.added_qty || 0).toFixed(2);
      row[headers.usage_qty] = parseFloat(item.usage_qty || 0).toFixed(2);
      row[headers.book_balance] = parseFloat(item.book_balance || 0).toFixed(3);
      
      // Get current physical balance (edited or saved)
      const currentPhysical = physicalBalances[item.uniqueKey] !== undefined 
          ? physicalBalances[item.uniqueKey] 
          : item.physical_balance;
      
      row[headers.physical_balance] = parseFloat(currentPhysical || 0).toFixed(3);
      row[headers.ending_cost] = parseFloat(item.ending_cost || 0).toFixed(2);
      
      const diff = parseFloat(currentPhysical || 0) - parseFloat(item.book_balance || 0);
      row[headers.diff] = diff.toFixed(3);

      return row;
    });

    // Create Worksheet
    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    
    // Set column widths
    const wscols = Object.keys(dataToExport[0] || {}).map(() => ({ wch: 15 }));
    worksheet['!cols'] = wscols;

    // Create Workbook
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Inventory Report");
    
    // Generate Filename
    const dateStr = new Date().toISOString().split('T')[0];
    const fileName = `Inventory_${activeSubTab}_${dateStr}.xlsx`;
    
    XLSX.writeFile(workbook, fileName);
  };
  const SortIcon = ({ columnKey }) => {
    if (sortConfig.key !== columnKey) {
      return <i className="fa-solid fa-sort text-white/40 ml-1"></i>;
    }
    return sortConfig.direction === 'asc' 
      ? <i className="fa-solid fa-sort-up ml-1"></i>
      : <i className="fa-solid fa-sort-down ml-1"></i>;
  };

  // Get correct item type for API update based on Category name
  const getItemTypeFromCategory = (category) => {
    if (category === 'Green Coffee') return 'green';
    if (category === 'Blended') return 'blended';
    if (category === 'Roasted - Light') return 'light';
    if (category === 'Roasted - Medium') return 'medium';
    if (category === 'Roasted - Dark') return 'dark';
    if (category === 'Roasted - Specialty') return 'specialty';
    if (category === 'Flavors') return 'flavor';
    return activeSubTab; // Fallback
  };

// Helper function to render a single row
  const renderRow = (item) => {
    // FIX: If the backend sends an empty string '', we MUST respect it and show a blank input.
    const currentPhysical = physicalBalances[item.uniqueKey] !== undefined 
      ? physicalBalances[item.uniqueKey] 
      : (item.physical_balance === '' || item.physical_balance === null ? '' : item.physical_balance);
    
    const bookBalance = parseFloat(item.book_balance || 0);
    const physicalVal = parseFloat(currentPhysical || 0);
    const diff = physicalVal - bookBalance;
    
    const hasUnsavedChanges = physicalBalances[item.uniqueKey] !== undefined;
    const itemType = getItemTypeFromCategory(item.category);
    
    const openingStock = parseFloat(item.opening_stock || 0);
    const openingCost = parseFloat(item.opening_cost || 0);
    const addedQty = parseFloat(item.added_qty || 0);
    const usageQty = parseFloat(item.usage_qty || 0);
    const endingCost = parseFloat(item.ending_cost || 0);

    return (
      <tr key={item.uniqueKey} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
        <td className="p-3 font-black text-left text-[#1D1510] dark:text-white">{item.name}</td>
        
        {activeSubTab === 'total' && groupBy === 'none' && (
          <td className="p-3 text-xs font-black text-gray-500 dark:text-white/60 bg-black/5 dark:bg-white/10 border-x border-black/5 dark:border-white/10">
            {item.category}
          </td>
        )}
        
        <td className="p-3 text-gray-600 dark:text-white/70 font-bold">{openingStock.toFixed(2)}</td>
        <td className="p-3 text-gray-600 dark:text-white/70 font-bold">{openingCost.toFixed(2)}</td>
        <td className="p-3 text-blue-700 dark:text-blue-300 font-black bg-blue-50/50 dark:bg-blue-500/10">{addedQty.toFixed(2)}</td>
        
        <td className="p-3">
          <div className="flex flex-col items-center">
            <span className={`font-black ${usageQty > 0 ? 'text-red-600 dark:text-red-300' : 'text-gray-400 dark:text-white/40'}`}>
                {usageQty > 0 ? '-' : ''}{usageQty.toFixed(2)}
            </span>
            <div className="flex gap-2 text-[9px] opacity-60 font-black mt-1 text-gray-600 dark:text-white/60">
              {(item.category === 'Green Coffee' || activeSubTab === 'green') && (
                <>
                    <span title="Production Usage">P: {(item.prod_usage || 0).toFixed(1)}</span>
                    <span title="Direct Sales">S: {(item.sales_usage || 0).toFixed(1)}</span>
                </>
              )}
              {item.category !== 'Green Coffee' && activeSubTab !== 'green' && (
                  <>
                    {(item.prod_usage || 0) > 0 && <span>Prod: {(item.prod_usage || 0).toFixed(1)}</span>}
                    {(item.sales_usage || 0) > 0 && <span>Sale: {(item.sales_usage || 0).toFixed(1)}</span>}
                  </>
              )}
            </div>
          </div>
        </td>
        
        <td className="p-3 font-black bg-black/5 dark:bg-white/10 text-[#1D1510] dark:text-white">{bookBalance.toFixed(3)}</td>
        
{/* Physical Balance Input */}
        <td className="p-2 bg-orange-50 dark:bg-orange-500/10">
          <div className="flex items-center gap-2 justify-center">
            <input 
              type="number" 
              step="0.001"
              className={`w-24 bg-white dark:bg-white/5 border ${hasUnsavedChanges ? 'border-orange-500 ring-2 ring-orange-200 dark:ring-orange-500/20' : 'border-gray-300 dark:border-white/15'} text-center font-black outline-none text-orange-900 dark:text-orange-200 p-2 rounded-xl transition-all`}
              disabled={isMonthClosed}
              value={currentPhysical || ''}
              placeholder="0.000"
              onChange={(e) => setPhysicalBalances({...physicalBalances, [item.uniqueKey]: e.target.value})}
            />
            {hasUnsavedChanges && (
              <button 
                onClick={() => handleSaveClick(item.id, physicalBalances[item.uniqueKey], itemType)}
                disabled={saving[item.id] || isMonthClosed}
                className="bg-orange-600 text-white px-3 py-2 rounded-xl hover:bg-orange-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg border border-black/10 dark:border-white/10"
                title={lang === 'ar' ? 'حفظ' : 'Save'}
              >
                {saving[item.id] ? <i className="fa-solid fa-spinner fa-spin"></i> : <i className="fa-solid fa-floppy-disk"></i>}
              </button>
            )}
          </div>
        </td>
        
        <td className="p-3 font-black text-[#556B2F] dark:text-green-300">{endingCost.toFixed(2)}</td>
        
        <td className="p-3">
          <span className={`font-black px-3 py-1 rounded-full text-xs ${
              Math.abs(diff) < 0.001 ? 'bg-black/5 dark:bg-white/10 text-gray-400 dark:text-white/50' : 
              diff > 0 ? 'bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-200' : 
              'bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-200'
            }`}>
            {diff > 0 ? '+' : ''}{diff.toFixed(3)}
          </span>
        </td>
      </tr>
    );
  };

  return (
    <div className={`${lang === 'ar' ? 'font-arabic' : ''} space-y-6 animate-fade-in pb-20`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
{/* Toast Notifications */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={hideToast}
        />
      )}

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal({ isOpen: false, mode: null, payload: null })}
        onConfirm={handleConfirmAction}
        title={
          confirmModal.mode === 'close_month'
            ? (lang === 'ar' ? 'تأكيد إغلاق الشهر' : 'Confirm Close Month')
            : confirmModal.mode === 'unlock_month'
              ? (lang === 'ar' ? 'تأكيد فتح الشهر' : 'Confirm Unlock Month')
              : (lang === 'ar' ? 'تأكيد الحفظ' : 'Confirm Save')
        }
        message={
          confirmModal.mode === 'close_month'
            ? (lang === 'ar'
                ? 'هل أنت متأكد من إغلاق هذا الشهر؟ لا يمكن التعديل بعد الإغلاق!'
                : 'Are you sure you want to close this month? This cannot be undone!')
            : confirmModal.mode === 'unlock_month'
              ? (lang === 'ar'
                  ? 'هل تريد فتح هذا الشهر مرة أخرى؟'
                  : 'Do you want to unlock this month?')
              : (lang === 'ar'
                  ? 'هل أنت متأكد من حفظ الرصيد الفعلي؟'
                  : 'Are you sure you want to save the physical balance?')
        }
        lang={lang}
      />

      {/* TIME MACHINE HEADER */}
      <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 flex flex-col md:flex-row justify-between items-center gap-4 mb-4">
        <div className="flex gap-2">
          <select
            value={selectedMonth}
            onChange={e => setSelectedMonth(parseInt(e.target.value))}
            className="p-2 border-2 border-gray-200 dark:border-white/15 rounded-xl font-bold text-gray-700 dark:text-white outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5"
          >
            {(availableDates.months_by_year?.[String(selectedYear)] || availableDates.months || []).map(m => (
              <option key={m} value={m} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">
                {new Date(2000, m - 1).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long' })}
              </option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={e => setSelectedYear(parseInt(e.target.value))}
            className="p-2 border-2 border-gray-200 dark:border-white/15 rounded-xl font-bold text-gray-700 dark:text-white outline-none focus:border-[#556B2F] dark:focus:border-red-400 bg-white dark:bg-white/5"
          >
            {(availableDates.years || [2026]).map(y => (
              <option key={y} value={y} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{y}</option>
            ))}
          </select>

          <button
            onClick={isMonthClosed ? handleUnlockMonth : handleCloseMonth}
            disabled={closingMonth}
            className={`px-4 py-2 rounded-2xl font-black transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed border border-black/10 dark:border-white/10 ${
              isMonthClosed
                ? 'bg-amber-600 text-white hover:bg-amber-700'
                : 'bg-red-600 text-white hover:bg-red-700'
            }`}
          >
            <i className={`fa-solid ${closingMonth ? 'fa-spinner fa-spin' : (isMonthClosed ? 'fa-lock-open' : 'fa-lock')}`}></i>
            <span className="hidden sm:inline">
              {isMonthClosed
                ? (lang === 'ar' ? 'فتح الشهر' : 'Unlock Month')
                : (lang === 'ar' ? 'إغلاق الشهر' : 'Close Month')}
            </span>
          </button>
        </div>

        <div className="text-sm font-bold text-gray-600 dark:text-white/70">
          <i className="fa-solid fa-info-circle mr-2"></i>
          {lang === 'ar'
            ? 'حفظ الرصيد الفعلي سيجعله رصيد أول المدة للشهر التالي تلقائياً'
            : 'Saving physical balance sets it as opening stock for the next month.'}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex gap-4 border-b-2 border-gray-200 dark:border-white/10 flex-1 overflow-x-auto w-full pb-1">
          <button
            className={`pb-2 px-4 font-black transition-all whitespace-nowrap ${activeSubTab === 'total' ? 'border-b-4 border-purple-600 text-purple-600' : 'text-gray-400 dark:text-white/60'}`}
            onClick={() => { setActiveSubTab('total'); setGroupBy('category'); }}
          >
            {lang === 'ar' ? 'الكل' : 'Total'}
          </button>
          <button
            className={`pb-2 px-4 font-black transition-all whitespace-nowrap ${activeSubTab === 'green' ? 'border-b-4 border-[#3E2723] text-[#3E2723] dark:text-[#D8C2A8]' : 'text-gray-400 dark:text-white/60'}`}
            onClick={() => setActiveSubTab('green')}
          >
            {lang === 'ar' ? 'البن الأخضر' : 'Green Coffee'}
          </button>
          <button
            className={`pb-2 px-4 font-black transition-all whitespace-nowrap ${activeSubTab === 'blended' ? 'border-b-4 border-blue-600 text-blue-600' : 'text-gray-400 dark:text-white/60'}`}
            onClick={() => setActiveSubTab('blended')}
          >
            {lang === 'ar' ? 'التوليفات' : 'Blended'}
          </button>

          {['light', 'medium', 'dark', 'specialty'].map(lvl => (
            <button
              key={lvl}
              className={`pb-2 px-2 text-[10px] font-black transition-all whitespace-nowrap ${activeSubTab === lvl ? 'border-b-4 border-orange-500 text-orange-600' : 'text-gray-400 dark:text-white/60'}`}
              onClick={() => setActiveSubTab(lvl)}
            >
              {lvl === 'light' ? (lang === 'ar' ? 'فاتح' : 'Light') :
               lvl === 'medium' ? (lang === 'ar' ? 'وسط' : 'Medium') :
               lvl === 'dark' ? (lang === 'ar' ? 'غامق' : 'Dark') : 'Specialty'}
            </button>
          ))}

          <button
            className={`pb-2 px-4 font-black transition-all whitespace-nowrap ${activeSubTab === 'flavor' ? 'border-b-4 border-pink-600 text-pink-600' : 'text-gray-400 dark:text-white/60'}`}
            onClick={() => setActiveSubTab('flavor')}
          >
            {lang === 'ar' ? 'النكهات' : 'Flavors'}
          </button>
        </div>

        <div className="flex gap-3 w-full sm:w-auto">
          {activeSubTab === 'total' && (
            <select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value)}
              className="px-4 py-2 border-2 border-gray-200 dark:border-white/15 rounded-xl focus:ring-0 focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5 font-bold text-gray-700 dark:text-white text-sm outline-none"
            >
              <option value="none" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'بدون تجميع' : 'No Grouping'}</option>
              <option value="category" className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{lang === 'ar' ? 'تجميع حسب النوع' : 'Group by Category'}</option>
            </select>
          )}

          <div className="relative flex-1 sm:flex-initial">
            <input
              type="text"
              placeholder={lang === 'ar' ? 'بحث...' : 'Search...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-64 px-4 py-2 pr-10 border-2 border-gray-200 dark:border-white/15 rounded-xl focus:ring-0 focus:border-[#556B2F] dark:focus:border-red-400 outline-none text-sm bg-white dark:bg-white/5 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/40"
            />
            <i className="fa-solid fa-search absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-white/40"></i>
          </div>

          <button
            onClick={handleExportExcel}
            disabled={loading || sortedData.length === 0}
            className="px-4 py-2 bg-green-600 text-white rounded-2xl hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 border border-black/10 dark:border-white/10 font-black"
          >
            <i className="fa-solid fa-file-excel"></i>
            <span className="hidden sm:inline">{lang === 'ar' ? 'إكسل' : 'Excel'}</span>
          </button>

          <button
            onClick={fetchReport}
            disabled={loading}
            className="px-4 py-2 bg-[#556B2F] dark:bg-red-600 text-white rounded-2xl hover:bg-[#3E2723] dark:hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 border border-black/10 dark:border-white/10 font-black"
          >
            <i className={`fa-solid fa-rotate-right ${loading ? 'animate-spin' : ''}`}></i>
            <span className="hidden sm:inline">{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] rounded-3xl shadow-xl overflow-hidden border border-black/10 dark:border-white/10">
        {loading ? (
          <LoadingSpinner />
        ) : sortedData.length === 0 ? (
          <div className="text-center py-12 text-gray-500 dark:text-white/60">
            <i className="fa-solid fa-inbox text-4xl mb-3"></i>
            <p>{lang === 'ar' ? 'لا توجد بيانات' : 'No data available'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-[12px] text-center border-collapse">
              <thead className="bg-[#3E2723] text-white text-center">
                <tr className="divide-x divide-white/20">
                  <th 
                    className="p-3 cursor-pointer hover:bg-black/20 transition-colors"
                    onClick={() => handleSort('name')}
                  >
                    <div className="flex items-center justify-center gap-1">
                      {lang === 'ar' ? 'اسم الصنف' : 'Item Name'}
                      <SortIcon columnKey="name" />
                    </div>
                  </th>
                  {activeSubTab === 'total' && groupBy === 'none' && (
                    <th className="p-3 border-l border-white/10">
                      {lang === 'ar' ? 'النوع' : 'Type'}
                    </th>
                  )}
                  <th 
                    className="p-3 cursor-pointer hover:bg-black/20 transition-colors"
                    onClick={() => handleSort('opening_stock')}
                  >
                    <div className="flex items-center justify-center gap-1">
                      {lang === 'ar' ? 'رصيد أول' : 'Opening Stock'}
                      <SortIcon columnKey="opening_stock" />
                    </div>
                  </th>
                  <th 
                    className="p-3 cursor-pointer hover:bg-black/20 transition-colors"
                    onClick={() => handleSort('opening_cost')}
                  >
                    <div className="flex items-center justify-center gap-1">
                      {lang === 'ar' ? 'تكلفة أول' : 'Opening Cost'}
                      <SortIcon columnKey="opening_cost" />
                    </div>
                  </th>
                  <th 
                    className="p-3 cursor-pointer hover:bg-black/20 transition-colors bg-blue-900/20"
                    onClick={() => handleSort('added_qty')}
                  >
                    <div className="flex items-center justify-center gap-1">
                      {lang === 'ar' ? 'إضافة/شراء' : 'Added/Purchased'}
                      <SortIcon columnKey="added_qty" />
                    </div>
                  </th>
                  <th 
                    className="p-3 cursor-pointer hover:bg-black/20 transition-colors"
                    onClick={() => handleSort('usage_qty')}
                  >
                    <div className="flex items-center justify-center gap-1">
                      {lang === 'ar' ? 'الاستهلاك' : 'Usage Qty'}
                      <SortIcon columnKey="usage_qty" />
                    </div>
                  </th>
                  <th 
                    className="p-3 bg-black/20 cursor-pointer hover:bg-black/30 transition-colors"
                    onClick={() => handleSort('book_balance')}
                  >
                    <div className="flex items-center justify-center gap-1">
                      {lang === 'ar' ? 'رصيد دفتري' : 'Book Balance'}
                      <SortIcon columnKey="book_balance" />
                    </div>
                  </th>
                  <th 
                    className="p-3 bg-orange-700 cursor-pointer hover:bg-orange-800 transition-colors"
                    onClick={() => handleSort('physical_balance')}
                  >
                    <div className="flex items-center justify-center gap-1">
                      {lang === 'ar' ? 'رصيد فعلي' : 'Physical Balance'}
                      <SortIcon columnKey="physical_balance" />
                    </div>
                  </th>
                  <th 
                    className="p-3 cursor-pointer hover:bg-black/20 transition-colors"
                    onClick={() => handleSort('ending_cost')}
                  >
                    <div className="flex items-center justify-center gap-1">
                      {lang === 'ar' ? 'تكلفة آخر' : 'Ending Cost'}
                      <SortIcon columnKey="ending_cost" />
                    </div>
                  </th>
                  <th className="p-3">
                    {lang === 'ar' ? 'الفارق' : 'Stock Diff'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/10">
                {activeSubTab === 'total' && groupBy === 'category' ? (
                  Object.entries(sortedData.reduce((acc, item) => {
                    const cat = item.category || 'Other';
                    if (!acc[cat]) acc[cat] = [];
                    acc[cat].push(item);
                    return acc;
                  }, {})).map(([category, items]) => (
                    <React.Fragment key={category}>
                      <tr className="bg-black/5 dark:bg-white/10">
                        <td colSpan="10" className="p-3 font-black text-gray-700 dark:text-white uppercase tracking-wider border-y border-black/10 dark:border-white/10 text-left px-6">
                          <div className="flex items-center gap-2">
                            <i className="fa-solid fa-layer-group text-purple-500"></i>
                            {category} <span className="bg-black/10 dark:bg-white/10 text-gray-600 dark:text-white/70 px-2 rounded-full text-xs">{items.length}</span>
                          </div>
                        </td>
                      </tr>
                      {items.map(item => renderRow(item))}
                      <tr className="bg-black/5 dark:bg-white/5 border-b-4 border-white/40 dark:border-white/10 font-bold text-xs text-gray-500 dark:text-white/60">
                        <td colSpan="7" className="p-2 text-right uppercase tracking-wider">{lang === 'ar' ? `إجمالي قيمة ${category}` : `Total ${category} Value`}:</td>
                        <td className="p-2 text-[#556B2F] font-black text-sm">{items.reduce((sum, i) => sum + parseFloat(i.ending_cost || 0), 0).toFixed(2)}</td>
                        <td></td>
                      </tr>
                    </React.Fragment>
                  ))
                ) : (
                  sortedData.map(item => renderRow(item))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Summary Stats */}
      {!loading && sortedData.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 hover:shadow-xl transition-all duration-300">
            <p className="text-xs text-gray-500 dark:text-white/50 font-black uppercase mb-2">{lang === 'ar' ? 'إجمالي الأصناف' : 'Total Items'}</p>
            <div className="flex items-end justify-between gap-4">
              <p className="text-3xl font-black text-[#1D1510] dark:text-white">{sortedData.length}</p>
              <span className="bg-[#556B2F] dark:bg-red-600 text-white p-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10">
                <i className="fa-solid fa-boxes-stacked"></i>
              </span>
            </div>
          </div>
          
          <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 hover:shadow-xl transition-all duration-300">
            <p className="text-xs text-gray-500 dark:text-white/50 font-black uppercase mb-2">{lang === 'ar' ? 'تغييرات غير محفوظة' : 'Unsaved Changes'}</p>
            <div className="flex items-end justify-between gap-4">
              <p className="text-3xl font-black text-orange-600 dark:text-orange-300">{Object.keys(physicalBalances).length}</p>
              <span className="bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-200 p-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10">
                <i className="fa-solid fa-pen-to-square"></i>
              </span>
            </div>
          </div>

          <div className="bg-[#FBF8F1] dark:bg-[#0A0B0D] p-6 rounded-3xl shadow-lg border border-black/10 dark:border-white/10 hover:shadow-xl transition-all duration-300">
            <p className="text-xs text-gray-500 dark:text-white/50 font-black uppercase mb-2">{lang === 'ar' ? 'إجمالي قيمة المخزون' : 'Total Inventory Value'}</p>
            <div className="flex items-end justify-between gap-4">
              <p className="text-3xl font-black text-[#556B2F] dark:text-green-300">
                {sortedData.reduce((sum, item) => sum + parseFloat(item.ending_cost || 0), 0).toFixed(2)}
              </p>
              <span className="bg-[#3E2723] dark:bg-white/10 text-white p-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10">
                <i className="fa-solid fa-sack-dollar"></i>
              </span>
            </div>
          </div>
        </div>
      )}
      <style>{`
        .animate-slide-in { animation: slide-in 0.3s ease-out; }
        .animate-scale-in { animation: scale-in 0.2s ease-out; }
        
        /* Remove number input arrows */
        input[type=number]::-webkit-inner-spin-button,
        input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        input[type=number] { -moz-appearance: textfield; }
      `}</style>
    </div>
  );
};

export default Costs;