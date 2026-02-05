import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_BASE = 'http://127.0.0.1:8000/api/products';

const BlendedInventory = ({ lang }) => {
  const [inventory, setInventory] = useState([]);
  const [expandedRows, setExpandedRows] = useState({});

  useEffect(() => {
    fetchInventory();
  }, []);

  const fetchInventory = () => {
    axios.get(`${API_BASE}/blended-inventory/`).then(res => setInventory(res.data));
  };

  const t = {
    title: lang === 'ar' ? 'مخزن البن المتولف' : 'Blended Coffee Inventory',
    blendName: lang === 'ar' ? 'اسم التوليفة' : 'Blend Name',
    totalWeight: lang === 'ar' ? 'إجمالي الوزن' : 'Total Weight',
    totalValue: lang === 'ar' ? 'قيمة المخزون' : 'Stock Value',
    details: lang === 'ar' ? 'التفاصيل' : 'Details',
    history: lang === 'ar' ? 'سجل الإنتاج' : 'Production History'
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-white p-6 rounded-2xl shadow-lg border-l-8 border-[#3E2723]">
        <h2 className="text-3xl font-black text-[#3E2723] flex items-center gap-3">
          <span className="text-4xl">📦</span> {t.title}
        </h2>
      </div>

      <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-300">
        <table className="min-w-full text-center">
<thead className="bg-[#3E2723] text-white">
            <tr>
              <th className="px-6 py-4">{t.blendName}</th>
              <th className="px-6 py-4">{t.totalWeight}</th>
              <th className="px-6 py-4">{lang === 'ar' ? 'سعر الكيلو' : 'Price / KG'}</th>
              <th className="px-6 py-4">{t.totalValue}</th>
              <th className="px-6 py-4">{t.details}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {inventory.map(item => (
              <React.Fragment key={item.id}>
                <tr className="hover:bg-gray-50">
                  <td className="px-6 py-5 font-bold text-lg">{item.blend_name}</td>
                  <td className="px-6 py-5 font-black text-xl text-[#556B2F]">{item.total_weight} kg</td>
                  <td className="px-6 py-5 font-bold text-orange-700">
                    {parseFloat(item.price_per_kg).toFixed(2)} EGP
                  </td>
                  <td className="px-6 py-5 font-bold text-gray-500">{parseFloat(item.total_value).toFixed(2)} EGP</td>
                  <td className="px-6 py-5">
                    <button 
                      onClick={() => setExpandedRows({...expandedRows, [item.id]: !expandedRows[item.id]})}
                      className="bg-gray-100 px-4 py-2 rounded-lg font-bold border hover:bg-[#3E2723] hover:text-white transition-all"
                    >
                      {expandedRows[item.id] ? 'X' : t.details}
                    </button>
                  </td>
                </tr>
                {expandedRows[item.id] && (
                  <tr className="bg-gray-50">
                    <td colSpan="4" className="p-6">
                      <div className="bg-white border-2 border-dashed rounded-xl p-4">
                        <h4 className="font-bold mb-4 text-[#3E2723] border-b pb-2">{t.history}</h4>
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-gray-400 border-b">
                              <th>{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                              <th>{lang === 'ar' ? 'الوزن المنتج' : 'Weight'}</th>
                              <th>{lang === 'ar' ? 'التكلفة' : 'Cost'}</th>
                            </tr>
                          </thead>
                            <tbody>
                            {item.production_history.map(log => (
                              <React.Fragment key={log.id}>
                                <tr className="border-b bg-white">
                                  <td className="py-3 px-2 font-medium">{log.date}</td>
                                  <td className="py-3 px-2 font-bold text-[#556B2F]">{log.weight_produced} kg</td>
                                  <td className="py-3 px-2 font-bold">{parseFloat(log.total_cost).toFixed(2)} EGP</td>
                                </tr>
                                {/* Source Details Row */}
                                <tr>
                                  <td colSpan="3" className="px-4 pb-4">
                                    <div className="bg-gray-50 rounded-lg p-3 text-[11px]">
                                      <p className="text-gray-400 uppercase font-black mb-2 tracking-tighter">
                                        {lang === 'ar' ? 'الباشات المستخدمة (FIFO):' : 'Source Batches Used (FIFO):'}
                                      </p>
                                      <div className="grid grid-cols-2 gap-2">
                                        {log.batch_usages?.map((usage, idx) => (
                                          <div key={idx} className="flex justify-between border-b border-gray-200 py-1">
                                            <span className="text-[#3E2723] font-bold">{usage.coffee_name} ({usage.batch_date})</span>
                                            <span className="text-blue-600 font-black">{usage.weight_used} kg</span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              </React.Fragment>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default BlendedInventory;