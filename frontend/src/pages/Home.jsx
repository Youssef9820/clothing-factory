import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';

const API_BASE = 'http://127.0.0.1:8000/api/products';

const Home = ({ lang }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${API_BASE}/dashboard-summary/`)
      .then(res => setStats(res.data))
      .catch(err => console.error("Dashboard failed to load", err))
      .finally(() => setLoading(false));
  }, []);

  // SAFETY CHECK: If loading is finished but stats is still null (because of the 404), 
  // show an error instead of crashing.
  if (loading) return <div className="p-20 text-center animate-pulse font-black text-[#3E2723]">PATRIA LOADING...</div>;
  if (!stats) return <div className="p-20 text-center text-red-500 font-bold">Error: Could not connect to Dashboard API. Check urls.py</div>;

  return (
    <div className="space-y-8 animate-fade-in pb-20">
      {/* 1. WELCOME & QUICK ACTIONS */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-4xl font-black text-[#3E2723]">
            {lang === 'ar' ? 'أهلاً بك في باتريا كوفي' : 'Welcome to Patria Coffee'}
          </h1>
          <p className="text-gray-500 font-medium">{lang === 'ar' ? 'نظرة عامة على أداء عملك اليوم' : 'Overview of your business performance today'}</p>
        </div>
        <div className="flex gap-3">
          <Link to="/new-sale" className="bg-[#556B2F] text-white px-6 py-3 rounded-2xl font-bold hover:shadow-lg transition-all flex items-center gap-2">
            <i className="fa-solid fa-plus"></i> {lang === 'ar' ? 'بيع جديد' : 'New Sale'}
          </Link>
          <Link to="/blends" className="bg-[#3E2723] text-white px-6 py-3 rounded-2xl font-bold hover:shadow-lg transition-all flex items-center gap-2">
            <i className="fa-solid fa-flask"></i> {lang === 'ar' ? 'بدء إنتاج' : 'Produce'}
          </Link>
        </div>
      </div>

      {/* 2. TOP STATS CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-3xl shadow-sm border-2 border-gray-100">
            <p className="text-xs font-bold text-gray-400 uppercase">{lang === 'ar' ? 'صافي الأرباح' : 'Net Profit'}</p>
            <p className="text-3xl font-black text-[#556B2F] mt-1">{stats.profit.toFixed(2)} EGP</p>
        </div>
        <div className="bg-white p-6 rounded-3xl shadow-sm border-2 border-gray-100">
            <p className="text-xs font-bold text-gray-400 uppercase">{lang === 'ar' ? 'مديونية العملاء' : 'Customer Debt'}</p>
            <p className="text-3xl font-black text-blue-600 mt-1">{stats.customer_debt.toFixed(2)} EGP</p>
        </div>
        <div className="bg-white p-6 rounded-3xl shadow-sm border-2 border-gray-100 text-red-600">
            <p className="text-xs font-bold opacity-60 uppercase">{lang === 'ar' ? 'ديون الموردين' : 'Supplier Debt'}</p>
            <p className="text-3xl font-black mt-1">{stats.supplier_debt.toFixed(2)} EGP</p>
        </div>
        <div className="bg-[#3E2723] p-6 rounded-3xl shadow-xl text-white">
            <p className="text-xs font-bold opacity-60 uppercase">{lang === 'ar' ? 'إجمالي المبيعات' : 'Total Revenue'}</p>
            <p className="text-3xl font-black mt-1">{stats.revenue.toFixed(2)} EGP</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* 3. RECENT SALES TABLE (Wider) */}
        <div className="lg:col-span-2 bg-white rounded-3xl shadow-xl border overflow-hidden">
          <div className="p-6 border-b flex justify-between items-center">
            <h3 className="font-black text-[#3E2723]">{lang === 'ar' ? 'آخر المبيعات' : 'Recent Sales'}</h3>
            <Link to="/sales-history" className="text-[#556B2F] text-xs font-bold underline">{lang === 'ar' ? 'عرض الكل' : 'View All'}</Link>
          </div>
          <table className="w-full text-center">
            <tbody className="divide-y">
              {stats.recent_sales.map(s => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="p-4 text-xs text-gray-400">#{s.id}</td>
                  <td className="p-4 font-bold text-[#3E2723]">{s.customer_name}</td>
                  <td className="p-4 font-black">{s.total_amount} EGP</td>
                  <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-black ${s.status === 'paid' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 4. LOW STOCK ALERTS */}
        <div className="bg-white rounded-3xl shadow-xl border p-6">
          <h3 className="font-black text-[#3E2723] mb-6 flex items-center gap-2">
            <i className="fa-solid fa-triangle-exclamation text-orange-500"></i>
            {lang === 'ar' ? 'تنبيهات المخزون' : 'Stock Alerts'}
          </h3>
          <div className="space-y-4">
            {stats.low_stock.map((item, i) => (
              <div key={i} className="flex justify-between items-center p-4 bg-orange-50 rounded-2xl border border-orange-100">
                <div>
                  <p className="font-bold text-orange-900">{item.name}</p>
                  <p className="text-[10px] font-bold text-orange-400 uppercase">{item.type}</p>
                </div>
                <p className="font-black text-orange-700">{item.weight} kg</p>
              </div>
            ))}
            {stats.low_stock.length === 0 && (
                <p className="text-center text-gray-400 text-sm py-10 italic">Excellent! All stock is healthy.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;