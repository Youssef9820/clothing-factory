import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_BASE = 'http://127.0.0.1:8000/api/products';

const RoastedCoffee = ({ lang }) => {
  const [activeTab, setActiveTab] = useState('inventory');
  const [blendedStock, setBlendedStock] = useState([]);
  const [roastedStock, setRoastedStock] = useState([]);
  const [roastForm, setRoastForm] = useState({ blend_id: '', input: '', output: '' });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [blended, roasted] = await Promise.all([
      axios.get(`${API_BASE}/blended-inventory/`),
      axios.get(`${API_BASE}/roasted-inventory/`)
    ]);
    setBlendedStock(blended.data);
    setRoastedStock(roasted.data);
  };

  const handleRoast = () => {
    axios.post(`${API_BASE}/roast/`, {
      blend_id: roastForm.blend_id,
      input_weight: roastForm.input,
      output_weight: roastForm.output
    }).then(() => {
      alert("Roasting Successful!");
      fetchData();
      setActiveTab('inventory');
    }).catch(err => alert("Error in roasting"));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex bg-white p-2 rounded-2xl shadow-sm border border-gray-200">
        <button onClick={() => setActiveTab('inventory')} className={`flex-1 py-3 rounded-xl font-bold transition ${activeTab === 'inventory' ? 'bg-[#3E2723] text-white' : 'text-gray-400'}`}>
          {lang === 'ar' ? 'مخزن المحمص' : 'Roasted Inventory'}
        </button>
        <button onClick={() => setActiveTab('process')} className={`flex-1 py-3 rounded-xl font-bold transition ${activeTab === 'process' ? 'bg-[#556B2F] text-white' : 'text-gray-400'}`}>
          {lang === 'ar' ? 'عملية تحميص' : 'Roast Process'}
        </button>
      </div>

      {activeTab === 'inventory' ? (
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-300">
          <table className="min-w-full text-center">
            <thead className="bg-[#3E2723] text-white">
              <tr>
                <th className="p-4">{lang === 'ar' ? 'التوليفة' : 'Blend'}</th>
                <th className="p-4">{lang === 'ar' ? 'الوزن المحمص' : 'Roasted Weight'}</th>
                <th className="p-4">{lang === 'ar' ? 'القيمة' : 'Value'}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {roastedStock.map(item => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="p-4 font-bold">{item.blend_name}</td>
                  <td className="p-4 font-black text-[#556B2F]">{item.total_weight} kg</td>
                  <td className="p-4">{item.total_value} EGP</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white p-8 rounded-3xl shadow-xl border border-gray-200 space-y-6">
          <select className="w-full border-2 p-4 rounded-xl" onChange={(e) => setRoastForm({...roastForm, blend_id: e.target.value})}>
            <option value="">-- {lang === 'ar' ? 'اختر بن متولف للتحميص' : 'Select Blend to Roast'} --</option>
            {blendedStock.map(b => <option key={b.id} value={b.blend_id || b.id}>{b.blend_name} ({b.total_weight}kg in stock)</option>)}
          </select>
          <div className="grid grid-cols-2 gap-4">
            <input type="number" placeholder={lang === 'ar' ? 'الوزن قبل التحميص' : 'Input Weight (Green)'} className="border-2 p-4 rounded-xl" onChange={(e) => setRoastForm({...roastForm, input: e.target.value})} />
            <input type="number" placeholder={lang === 'ar' ? 'الوزن بعد التحميص' : 'Output Weight (Roasted)'} className="border-2 p-4 rounded-xl" onChange={(e) => setRoastForm({...roastForm, output: e.target.value})} />
          </div>
          <button onClick={handleRoast} className="w-full bg-[#556B2F] text-white py-4 rounded-2xl font-black">
            {lang === 'ar' ? 'إتمام التحميص' : 'Confirm Roast'}
          </button>
        </div>
      )}
    </div>
  );
};

export default RoastedCoffee;