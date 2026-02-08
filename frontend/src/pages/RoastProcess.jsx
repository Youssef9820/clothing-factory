import React, { useState, useEffect } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import './RoastProcess.css';

const RoastProcess = ({ lang }) => {
  const navigate = useNavigate();
  
  // Data States
  const [greenStock, setGreenStock] = useState([]);
  
  // Form States
  const [selectedGreenCoffee, setSelectedGreenCoffee] = useState('');
  const [roastLevel, setRoastLevel] = useState('medium');
  const [inputWeight, setInputWeight] = useState('');
  const [outputWeight, setOutputWeight] = useState('');

  // UI States
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [roasting, setRoasting] = useState(false);
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      // Fetch Green Coffee because that is what we roast now
      const res = await api.get('/api/products/green-coffee/');
      setGreenStock(res.data || []);
    } catch (err) {
      setError(lang === 'ar' ? 'فشل في تحميل المخزون' : 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  };

  const showNotification = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const handleRoast = async () => {
    // Validation
    if (!selectedGreenCoffee) {
      showNotification('error', lang === 'ar' ? 'اختر البن الأخضر' : 'Select Green Coffee');
      return;
    }
    if (!inputWeight || parseFloat(inputWeight) <= 0) {
      showNotification('error', lang === 'ar' ? 'أدخل وزن الدخول' : 'Enter Input Weight');
      return;
    }
    if (!outputWeight || parseFloat(outputWeight) <= 0) {
      showNotification('error', lang === 'ar' ? 'أدخل وزن الخروج' : 'Enter Output Weight');
      return;
    }

    // Stock Check
    const greenItem = greenStock.find(g => g.id === parseInt(selectedGreenCoffee));
    if (!greenItem || parseFloat(greenItem.total_weight) < parseFloat(inputWeight)) {
      showNotification('error', lang === 'ar' ? 'رصيد البن الأخضر غير كافٍ' : 'Insufficient Green Coffee Stock');
      return;
    }

    try {
      setRoasting(true);
      // New Payload matching the updated backend view
      await api.post('/api/products/roast/', {
        coffee_type_id: selectedGreenCoffee,
        roast_level: roastLevel,
        input_weight: inputWeight,
        output_weight: outputWeight
      });

      showNotification('success', lang === 'ar' ? 'تم التحميص بنجاح!' : 'Roasting Successful!');
      
      // Delay navigation slightly so user sees success message
      setTimeout(() => {
        navigate('/roasted-inventory');
      }, 1500);

    } catch (err) {
      const msg = err.response?.data?.error || (lang === 'ar' ? 'فشل التحميص' : 'Roasting Failed');
      showNotification('error', msg);
    } finally {
      setRoasting(false);
    }
  };

  // Calculations for UI
  const selectedGreenItem = greenStock.find(g => g.id === parseInt(selectedGreenCoffee));
  const availableStock = selectedGreenItem ? parseFloat(selectedGreenItem.total_weight) : 0;
  
  const lossWeight = (parseFloat(inputWeight || 0) - parseFloat(outputWeight || 0)).toFixed(2);
  const lossPercent = parseFloat(inputWeight) > 0 
    ? ((lossWeight / parseFloat(inputWeight)) * 100).toFixed(1) 
    : 0;

  if (loading) return <div className="text-center p-10 font-bold text-gray-500">Loading...</div>;

  return (
    <div className="space-y-6 pb-20 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <div className="w-14 h-14 bg-gradient-to-br from-orange-600 to-red-600 rounded-2xl flex items-center justify-center shadow-xl">
          <i className="fa-solid fa-fire text-white text-2xl"></i>
        </div>
        <div>
          <h1 className="text-3xl font-black text-[#3E2723]">
            {lang === 'ar' ? 'عملية التحميص' : 'Roasting Process'}
          </h1>
          <p className="text-sm text-gray-500 font-bold">
            {lang === 'ar' ? 'تحويل البن الأخضر إلى محمص' : 'Convert Green Coffee to Roasted'}
          </p>
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div className={`p-4 rounded-xl mb-4 text-white font-bold shadow-lg ${notification.type === 'success' ? 'bg-green-500' : 'bg-red-500'}`}>
          {notification.message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* LEFT COLUMN: INPUTS */}
        <div className="space-y-6">
          
          {/* 1. Select Green Coffee */}
          <div className="bg-white p-6 rounded-3xl shadow-lg border-2 border-gray-100">
            <label className="block text-sm font-black text-gray-700 mb-3 uppercase tracking-wide">
              {lang === 'ar' ? 'اختر البن الأخضر' : 'Select Green Coffee'}
            </label>
            <select
              className="w-full p-4 border-2 border-gray-200 rounded-2xl font-bold text-lg outline-none focus:border-orange-500 transition-all cursor-pointer"
              value={selectedGreenCoffee}
              onChange={(e) => setSelectedGreenCoffee(e.target.value)}
            >
              <option value="">-- {lang === 'ar' ? 'اختر الصنف' : 'Select Origin'} --</option>
              {greenStock.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name} (Stock: {item.total_weight}kg)
                </option>
              ))}
            </select>
            {selectedGreenCoffee && (
              <div className="mt-3 flex justify-between text-sm font-bold">
                <span className="text-gray-400">{lang === 'ar' ? 'المتوفر:' : 'Available:'}</span>
                <span className={availableStock < parseFloat(inputWeight || 0) ? 'text-red-500' : 'text-[#556B2F]'}>
                  {availableStock} kg
                </span>
              </div>
            )}
          </div>

          {/* 2. Roast Level */}
          <div className="bg-white p-6 rounded-3xl shadow-lg border-2 border-gray-100">
            <label className="block text-sm font-black text-gray-700 mb-3 uppercase tracking-wide">
              {lang === 'ar' ? 'درجة التحميص' : 'Roast Level'}
            </label>
            <div className="grid grid-cols-2 gap-3">
              {[
                { id: 'light', name: lang === 'ar' ? 'فاتح' : 'Light', color: 'bg-orange-200 text-orange-800' },
                { id: 'medium', name: lang === 'ar' ? 'وسط' : 'Medium', color: 'bg-orange-500 text-white' },
                { id: 'dark', name: lang === 'ar' ? 'غامق' : 'Dark', color: 'bg-[#3E2723] text-white' },
                { id: 'specialty', name: 'Specialty', color: 'bg-purple-600 text-white' },
              ].map(lvl => (
                <button
                  key={lvl.id}
                  onClick={() => setRoastLevel(lvl.id)}
                  className={`py-3 rounded-xl font-bold border-2 transition-all ${
                    roastLevel === lvl.id 
                      ? `${lvl.color} border-transparent shadow-md scale-105` 
                      : 'bg-gray-50 text-gray-400 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  {lvl.name}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Weights */}
          <div className="bg-white p-6 rounded-3xl shadow-lg border-2 border-gray-100 grid grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-black text-gray-400 uppercase mb-2">
                {lang === 'ar' ? 'وزن الدخول (أخضر)' : 'Input Weight (Green)'}
              </label>
              <div className="relative">
                <input
                  type="number"
                  className="w-full p-4 bg-gray-50 rounded-2xl font-black text-xl text-[#3E2723] outline-none border-2 border-transparent focus:border-[#3E2723] transition-all"
                  placeholder="0.0"
                  value={inputWeight}
                  onChange={(e) => setInputWeight(e.target.value)}
                />
                <span className="absolute top-1/2 right-4 -translate-y-1/2 text-gray-400 font-bold text-xs">KG</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-black text-gray-400 uppercase mb-2">
                {lang === 'ar' ? 'وزن الخروج (محمص)' : 'Output Weight (Roasted)'}
              </label>
              <div className="relative">
                <input
                  type="number"
                  className="w-full p-4 bg-orange-50 rounded-2xl font-black text-xl text-orange-700 outline-none border-2 border-transparent focus:border-orange-500 transition-all"
                  placeholder="0.0"
                  value={outputWeight}
                  onChange={(e) => setOutputWeight(e.target.value)}
                />
                <span className="absolute top-1/2 right-4 -translate-y-1/2 text-orange-300 font-bold text-xs">KG</span>
              </div>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: SUMMARY & ACTION */}
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-[#3E2723] to-[#251614] text-white p-8 rounded-3xl shadow-2xl flex flex-col justify-between h-full min-h-[300px]">
            <div>
              <h3 className="text-xl font-bold opacity-50 mb-6 uppercase tracking-widest">
                {lang === 'ar' ? 'ملخص العملية' : 'Process Summary'}
              </h3>
              
              <div className="space-y-4">
                <div className="flex justify-between items-center border-b border-white/10 pb-4">
                  <span className="font-medium opacity-80">{lang === 'ar' ? 'الفاقد (وزن)' : 'Loss (Weight)'}</span>
                  <span className="font-bold text-xl">{lossWeight > 0 ? lossWeight : 0} kg</span>
                </div>
                <div className="flex justify-between items-center border-b border-white/10 pb-4">
                  <span className="font-medium opacity-80">{lang === 'ar' ? 'نسبة الفاقد' : 'Loss Percentage'}</span>
                  <span className={`font-black text-2xl ${lossPercent > 20 ? 'text-red-400' : 'text-green-400'}`}>
                    {lossPercent}%
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={handleRoast}
              disabled={roasting || !selectedGreenCoffee || !inputWeight || !outputWeight}
              className="w-full mt-8 bg-orange-600 hover:bg-orange-500 text-white py-5 rounded-2xl font-black text-lg shadow-xl transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-3"
            >
              {roasting ? (
                <div className="w-6 h-6 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  <i className="fa-solid fa-fire-burner"></i>
                  {lang === 'ar' ? 'تأكيد التحميص' : 'Confirm Roast'}
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default RoastProcess;