import React, { useState, useEffect } from 'react';
import api from '../api';


// Toast Notification Component
const Toast = ({ message, type, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColor = type === 'success' ? 'bg-green-500' : type === 'error' ? 'bg-red-500' : 'bg-blue-500';
  const icon = type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-circle-xmark' : 'fa-info-circle';

  return (
    <div className={`fixed top-4 right-4 ${bgColor} text-white px-6 py-4 rounded-lg shadow-2xl flex items-center gap-3 animate-slide-in z-50 min-w-[300px]`}>
      <i className={`fa-solid ${icon} text-xl`}></i>
      <span className="font-medium">{message}</span>
      <button onClick={onClose} className="ml-auto hover:opacity-70 transition-opacity">
        <i className="fa-solid fa-times"></i>
      </button>
    </div>
  );
};

// Confirmation Modal Component
const ConfirmModal = ({ isOpen, onClose, onConfirm, title, message, lang }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-md w-full mx-4 animate-scale-in">
        <div className="flex items-start gap-4 mb-4">
          <div className="bg-orange-100 p-3 rounded-full">
            <i className="fa-solid fa-exclamation-triangle text-orange-600 text-xl"></i>
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-gray-900 mb-2">{title}</h3>
            <p className="text-gray-600">{message}</p>
          </div>
        </div>
        <div className="flex gap-3 justify-end mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors font-medium"
          >
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-orange-600 text-white hover:bg-orange-700 transition-colors font-medium"
          >
            {lang === 'ar' ? 'تأكيد' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
};

// Loading Spinner Component
const LoadingSpinner = () => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#556B2F]"></div>
  </div>
);

const Costs = ({ lang }) => {
  const [activeSubTab, setActiveSubTab] = useState('green');
  const [reportData, setReportData] = useState([]);
  const [physicalBalances, setPhysicalBalances] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [toast, setToast] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, itemId: null, value: null });
  const [searchQuery, setSearchQuery] = useState('');
  const [groupBy, setGroupBy] = useState('category'); // Default to 'category' for total view

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  const fetchReport = async () => {
    try {
      setLoading(true);
      
      if (activeSubTab === 'total') {
        // Fetch ALL categories in parallel
        const [green, blended, light, medium, dark, specialty, flavor] = await Promise.all([
          api.get('/api/products/reports/inventory-costs/?type=green'),
          api.get('/api/products/reports/inventory-costs/?type=blended'),
          api.get('/api/products/reports/inventory-costs/?type=light'),
          api.get('/api/products/reports/inventory-costs/?type=medium'),
          api.get('/api/products/reports/inventory-costs/?type=dark'),
          api.get('/api/products/reports/inventory-costs/?type=specialty'),
          api.get('/api/products/reports/inventory-costs/?type=flavor'),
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
        const response = await api.get(`/api/products/reports/inventory-costs/?type=${activeSubTab}`);
        setReportData(response.data.map((i, idx) => ({...i, uniqueKey: `${activeSubTab}-${i.id}-${idx}`})));
      }
      setPhysicalBalances({});
    } catch (error) {
      showToast(lang === 'ar' ? 'فشل في تحميل البيانات' : 'Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);
  
  // Re-fetch when tab changes
  useEffect(() => {
    fetchReport();
  }, [activeSubTab]);

  const savePhysicalBalance = async (id, value, itemType) => {
    try {
      setSaving({ ...saving, [id]: true });
      
      await api.post('/api/products/reports/update-physical/', {
        id: id,
        type: itemType || activeSubTab, // Use item's type if available
        physical_balance: parseFloat(value)
      });

      await fetchReport();
      showToast(
        lang === 'ar' ? 'تم الحفظ بنجاح!' : 'Saved successfully!',
        'success'
      );
      setConfirmModal({ isOpen: false, itemId: null, value: null, itemType: null });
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
      itemId: id,
      value: value,
      itemType: itemType
    });
  };

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const getSortedData = () => {
    let sortedData = [...reportData];

    // Apply search filter
    if (searchQuery) {
      sortedData = sortedData.filter(item =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Apply sorting
    if (sortConfig.key) {
      sortedData.sort((a, b) => {
        let aValue = a[sortConfig.key];
        let bValue = b[sortConfig.key];

        // Handle physical balance from state
        if (sortConfig.key === 'physical_balance') {
          aValue = physicalBalances[a.id] !== undefined ? parseFloat(physicalBalances[a.id]) : parseFloat(a.physical_balance);
          bValue = physicalBalances[b.id] !== undefined ? parseFloat(physicalBalances[b.id]) : parseFloat(b.physical_balance);
        }

        // Convert to numbers if possible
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

    return sortedData;
  };

  const SortIcon = ({ columnKey }) => {
    if (sortConfig.key !== columnKey) {
      return <i className="fa-solid fa-sort text-white/40 ml-1"></i>;
    }
    return sortConfig.direction === 'asc' 
      ? <i className="fa-solid fa-sort-up ml-1"></i>
      : <i className="fa-solid fa-sort-down ml-1"></i>;
  };

  const sortedData = getSortedData();

  // Get item type from category for total view
  const getItemTypeFromCategory = (category) => {
    if (category === 'Green Coffee') return 'green';
    if (category === 'Blended') return 'blended';
    if (category === 'Roasted - Light') return 'light';
    if (category === 'Roasted - Medium') return 'medium';
    if (category === 'Roasted - Dark') return 'dark';
    if (category === 'Roasted - Specialty') return 'specialty';
    if (category === 'Flavors') return 'flavor';
    return activeSubTab;
  };

  // Helper function to render a single row
  const renderRow = (item) => {
    const currentPhysical = physicalBalances[item.id] !== undefined 
      ? physicalBalances[item.id] 
      : item.physical_balance;
    const diff = parseFloat(currentPhysical) - item.book_balance;
    const hasUnsavedChanges = physicalBalances[item.id] !== undefined;
    const itemType = getItemTypeFromCategory(item.category);
    
    return (
      <tr key={item.uniqueKey} className="hover:bg-gray-50 transition-colors">
        <td className="p-3 font-bold text-left">{item.name}</td>
        <td className="p-3 text-gray-500">{parseFloat(item.opening_stock).toFixed(2)}</td>
        <td className="p-3 text-gray-500">{parseFloat(item.opening_cost).toFixed(2)}</td>
        <td className="p-3">
          <div className="flex flex-col items-center">
            <span className="font-bold text-red-500">-{parseFloat(item.usage_qty).toFixed(2)}</span>
            <div className="flex gap-2 text-[9px] opacity-60 font-black">
              {(activeSubTab === 'green' || item.category === 'Green Coffee') && (
                <><span>P: {item.prod_usage.toFixed(1)}</span><span>S: {item.sales_usage.toFixed(1)}</span></>
              )}
              {(activeSubTab === 'blended' || item.category === 'Blended') && (
                <><span>R: {item.prod_usage.toFixed(1)}</span><span>S: {item.sales_usage.toFixed(1)}</span></>
              )}
              {(['light', 'medium', 'dark', 'specialty', 'flavor'].includes(activeSubTab) || 
                (item.category && item.category.includes('Roasted')) || item.category === 'Flavors') && (
                <span>S: {item.sales_usage.toFixed(1)}</span>
              )}
            </div>
          </div>
        </td>
        <td className="p-3 font-black bg-gray-50">{parseFloat(item.book_balance).toFixed(3)}</td>
        <td className="p-2 bg-orange-50">
          <div className="flex items-center gap-2 justify-center">
            <input 
              type="number" 
              step="0.001"
              className={`w-24 bg-white border ${hasUnsavedChanges ? 'border-orange-500 ring-2 ring-orange-200' : 'border-gray-300'} text-center font-bold outline-none text-orange-900 p-2 rounded transition-all`}
              value={currentPhysical}
              onChange={(e) => setPhysicalBalances({...physicalBalances, [item.id]: e.target.value})}
            />
            {hasUnsavedChanges && (
              <button 
                onClick={() => handleSaveClick(item.id, physicalBalances[item.id], itemType)}
                disabled={saving[item.id]}
                className="bg-orange-600 text-white px-3 py-2 rounded-lg hover:bg-orange-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
                title={lang === 'ar' ? 'حفظ' : 'Save'}
              >
                {saving[item.id] ? <i className="fa-solid fa-spinner fa-spin"></i> : <i className="fa-solid fa-floppy-disk"></i>}
              </button>
            )}
          </div>
        </td>
        <td className="p-3 font-bold text-[#556B2F]">{parseFloat(item.ending_cost).toFixed(2)}</td>
        <td className="p-3">
          <span className={`font-black px-3 py-1 rounded-full ${diff < 0 ? 'bg-red-100 text-red-700' : diff > 0 ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
            {diff > 0 ? '+' : ''}{diff.toFixed(3)}
          </span>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Toast Notifications */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal({ isOpen: false, itemId: null, value: null, itemType: null })}
        onConfirm={() => savePhysicalBalance(confirmModal.itemId, confirmModal.value, confirmModal.itemType)}
        title={lang === 'ar' ? 'تأكيد الحفظ' : 'Confirm Save'}
        message={lang === 'ar' ? 'هل أنت متأكد من حفظ الرصيد الفعلي؟' : 'Are you sure you want to save the physical balance?'}
        lang={lang}
      />

      {/* Updated Tabs */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex gap-4 border-b-2 border-gray-200 flex-1 overflow-x-auto">
          <button 
            className={`pb-2 px-4 font-black transition-all ${activeSubTab === 'total' ? 'border-b-4 border-purple-600 text-purple-600' : 'text-gray-400'}`}
            onClick={() => { setActiveSubTab('total'); setGroupBy('category'); }}
          >
            {lang === 'ar' ? 'الكل' : 'Total'}
          </button>
          <button 
            className={`pb-2 px-4 font-black transition-all ${activeSubTab === 'green' ? 'border-b-4 border-[#3E2723] text-[#3E2723]' : 'text-gray-400'}`}
            onClick={() => setActiveSubTab('green')}
          >
            {lang === 'ar' ? 'البن الأخضر' : 'Green Coffee'}
          </button>
          <button 
            className={`pb-2 px-4 font-black transition-all ${activeSubTab === 'blended' ? 'border-b-4 border-blue-600 text-blue-600' : 'text-gray-400'}`}
            onClick={() => setActiveSubTab('blended')}
          >
            {lang === 'ar' ? 'التوليفات' : 'Blended'}
          </button>
          
          {/* Roasted Categories */}
          {['light', 'medium', 'dark', 'specialty'].map(lvl => (
            <button 
              key={lvl}
              className={`pb-2 px-2 text-[10px] font-black transition-all ${activeSubTab === lvl ? 'border-b-4 border-orange-500 text-orange-600' : 'text-gray-400'}`}
              onClick={() => setActiveSubTab(lvl)}
            >
              {lvl === 'light' ? (lang === 'ar' ? 'فاتح' : 'Light') : 
               lvl === 'medium' ? (lang === 'ar' ? 'وسط' : 'Medium') : 
               lvl === 'dark' ? (lang === 'ar' ? 'غامق' : 'Dark') : 'Specialty'}
            </button>
          ))}

          <button 
            className={`pb-2 px-4 font-black transition-all ${activeSubTab === 'flavor' ? 'border-b-4 border-pink-600 text-pink-600' : 'text-gray-400'}`}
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
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 bg-white font-bold text-gray-700"
            >
              <option value="none">{lang === 'ar' ? 'بدون تجميع' : 'No Grouping'}</option>
              <option value="category">{lang === 'ar' ? 'تجميع حسب النوع' : 'Group by Category'}</option>
            </select>
          )}

          <div className="relative flex-1 sm:flex-initial">
            <input
              type="text"
              placeholder={lang === 'ar' ? 'بحث...' : 'Search...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-64 px-4 py-2 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#556B2F] focus:border-transparent outline-none"
            />
            <i className="fa-solid fa-search absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
          </div>
          
          <button
            onClick={fetchReport}
            disabled={loading}
            className="px-4 py-2 bg-[#556B2F] text-white rounded-lg hover:bg-[#3E2723] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <i className={`fa-solid fa-refresh ${loading ? 'animate-spin' : ''}`}></i>
            <span className="hidden sm:inline">{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-300">
        {loading ? (
          <LoadingSpinner />
        ) : sortedData.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <i className="fa-solid fa-inbox text-4xl mb-3"></i>
            <p>{lang === 'ar' ? 'لا توجد بيانات' : 'No data available'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-[12px] text-center border-collapse">
              <thead className={`${
                activeSubTab === 'total' ? 'bg-purple-700' :
                activeSubTab === 'green' ? 'bg-[#556B2F]' : 
                activeSubTab === 'blended' ? 'bg-blue-700' : 
                ['light', 'medium', 'dark', 'specialty'].includes(activeSubTab) ? 'bg-orange-700' : 
                'bg-pink-700'} text-white`}>
                <tr className="divide-x divide-white/20">
                  <th 
                    className="p-2 cursor-pointer hover:bg-black/20 transition-colors"
                    onClick={() => handleSort('name')}
                  >
                    <div className="flex items-center justify-center">
                      {lang === 'ar' ? 'اسم الصنف' : 'Item Name'}
                      <SortIcon columnKey="name" />
                    </div>
                  </th>
                  <th 
                    className="p-2 cursor-pointer hover:bg-black/20 transition-colors"
                    onClick={() => handleSort('opening_stock')}
                  >
                    <div className="flex items-center justify-center">
                      {lang === 'ar' ? 'رصيد أول' : 'Opening Stock'}
                      <SortIcon columnKey="opening_stock" />
                    </div>
                  </th>
                  <th 
                    className="p-2 cursor-pointer hover:bg-black/20 transition-colors"
                    onClick={() => handleSort('opening_cost')}
                  >
                    <div className="flex items-center justify-center">
                      {lang === 'ar' ? 'تكلفة أول' : 'Opening Cost'}
                      <SortIcon columnKey="opening_cost" />
                    </div>
                  </th>
                  <th 
                    className="p-2 cursor-pointer hover:bg-black/20 transition-colors"
                    onClick={() => handleSort('usage_qty')}
                  >
                    <div className="flex items-center justify-center">
                      {lang === 'ar' ? 'كمية السحب' : 'Usage Qty'}
                      <SortIcon columnKey="usage_qty" />
                    </div>
                  </th>
                  <th 
                    className="p-2 bg-black/20 cursor-pointer hover:bg-black/30 transition-colors"
                    onClick={() => handleSort('book_balance')}
                  >
                    <div className="flex items-center justify-center">
                      {lang === 'ar' ? 'رصيد دفتري' : 'Book Balance'}
                      <SortIcon columnKey="book_balance" />
                    </div>
                  </th>
                  <th 
                    className="p-2 bg-orange-700 cursor-pointer hover:bg-orange-800 transition-colors"
                    onClick={() => handleSort('physical_balance')}
                  >
                    <div className="flex items-center justify-center">
                      {lang === 'ar' ? 'رصيد فعلي' : 'Physical Balance'}
                      <SortIcon columnKey="physical_balance" />
                    </div>
                  </th>
                  <th 
                    className="p-2 cursor-pointer hover:bg-black/20 transition-colors"
                    onClick={() => handleSort('ending_cost')}
                  >
                    <div className="flex items-center justify-center">
                      {lang === 'ar' ? 'تكلفة آخر' : 'Ending Cost'}
                      <SortIcon columnKey="ending_cost" />
                    </div>
                  </th>
                  <th className="p-2">
                    {lang === 'ar' ? 'فرق الأرصدة' : 'Stock Diff'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {activeSubTab === 'total' && groupBy === 'category' ? (
                  // GROUPED VIEW
                  Object.entries(sortedData.reduce((acc, item) => {
                    const cat = item.category || 'Other';
                    if (!acc[cat]) acc[cat] = [];
                    acc[cat].push(item);
                    return acc;
                  }, {})).map(([category, items]) => (
                    <React.Fragment key={category}>
                      {/* Category Header */}
                      <tr className="bg-gray-100">
                        <td colSpan="8" className="p-3 font-black text-gray-700 uppercase tracking-wider border-y-2 border-white">
                          <div className="flex items-center gap-2">
                            <i className="fa-solid fa-layer-group text-purple-500"></i>
                            {category} <span className="bg-gray-200 text-gray-600 px-2 rounded-full text-xs">{items.length}</span>
                          </div>
                        </td>
                      </tr>
                      
                      {/* Rows */}
                      {items.map(item => renderRow(item))}
                      
                      {/* Category Summary */}
                      <tr className="bg-gray-50 border-b-4 border-white font-bold text-xs text-gray-500">
                        <td colSpan="6" className="p-2 text-right uppercase tracking-wider">
                          {lang === 'ar' ? `إجمالي ${category}` : `Total ${category} Value`}:
                        </td>
                        <td className="p-2 text-[#556B2F] font-black text-sm">
                          {items.reduce((sum, i) => sum + parseFloat(i.ending_cost), 0).toFixed(2)}
                        </td>
                        <td></td>
                      </tr>
                    </React.Fragment>
                  ))
                ) : (
                  // STANDARD VIEW (No Grouping)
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
          <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl p-4 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm opacity-90">{lang === 'ar' ? 'إجمالي الأصناف' : 'Total Items'}</p>
                <p className="text-3xl font-black mt-1">{sortedData.length}</p>
              </div>
              <i className="fa-solid fa-boxes-stacked text-4xl opacity-20"></i>
            </div>
          </div>
          
          <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-4 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm opacity-90">{lang === 'ar' ? 'تغييرات غير محفوظة' : 'Unsaved Changes'}</p>
                <p className="text-3xl font-black mt-1">{Object.keys(physicalBalances).length}</p>
              </div>
              <i className="fa-solid fa-exclamation-triangle text-4xl opacity-20"></i>
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#556B2F] to-[#3E2723] rounded-xl p-4 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm opacity-90">{lang === 'ar' ? 'إجمالي التكلفة' : 'Total Cost'}</p>
                <p className="text-3xl font-black mt-1">
                  {sortedData.reduce((sum, item) => sum + parseFloat(item.ending_cost), 0).toFixed(2)}
                </p>
              </div>
              <i className="fa-solid fa-dollar-sign text-4xl opacity-20"></i>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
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

        .animate-fade-in {
          animation: fade-in 0.3s ease-out;
        }

        .animate-slide-in {
          animation: slide-in 0.3s ease-out;
        }

        .animate-scale-in {
          animation: scale-in 0.2s ease-out;
        }

        /* Remove number input arrows */
        input[type=number]::-webkit-inner-spin-button,
        input[type=number]::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input[type=number] {
          -moz-appearance: textfield;
        }
      `}</style>
    </div>
  );
};

export default Costs;