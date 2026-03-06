import React, { useState, useEffect } from 'react';
import api from '../api';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import './RoastedDetails.css';



const RoastedDetails = ({ lang }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  
  // States
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('timeline');
  const [notification, setNotification] = useState(null);
  const [imageUrl, setImageUrl] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [notes, setNotes] = useState([]);
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [noteForm, setNoteForm] = useState({ title: '', description: '' });
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [savingNote, setSavingNote] = useState(false);
  const [availableDates, setAvailableDates] = useState({ months: [], years: [], months_by_year: {} });
  const [selectedYear, setSelectedYear] = useState(() => {
    const y = queryParams.get('year');
    return y ? parseInt(y) : new Date().getFullYear();
  });
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const m = queryParams.get('month');
    return m ? parseInt(m) : new Date().getMonth() + 1;
  });

  useEffect(() => {
    const fetchAvailableDates = async () => {
      try {
        const res = await api.get('/api/products/reports/available-dates/');
        setAvailableDates(res.data || { months: [], years: [], months_by_year: {} });
      } catch {
        setAvailableDates({ months: [], years: [], months_by_year: {} });
      }
    };

    fetchAvailableDates();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const month = params.get('month');
    const year = params.get('year');

    if (month) setSelectedMonth(parseInt(month));
    if (year) setSelectedYear(parseInt(year));
  }, [location.search]);

  useEffect(() => {
    const monthsForYear =
      availableDates.months_by_year?.[String(selectedYear)] || availableDates.months || [];
    if (monthsForYear.length && !monthsForYear.includes(selectedMonth)) {
      setSelectedMonth(monthsForYear[0]);
    }
  }, [availableDates, selectedYear, selectedMonth]);

  const months = (availableDates.months_by_year?.[String(selectedYear)] || availableDates.months || []);
  const years = (availableDates.years || []);

  const updateQuery = (nextMonth, nextYear) => {
    const params = new URLSearchParams(location.search);
    if (nextMonth) params.set('month', String(nextMonth));
    if (nextYear) params.set('year', String(nextYear));
    navigate(`${location.pathname}?${params.toString()}`, { replace: true });
  };

  useEffect(() => {
    fetchDetails();
  }, [id, location.search]);

  useEffect(() => {
    if (data?.image_url) setImageUrl(data.image_url);
  }, [data]);

  useEffect(() => {
    const fetchNotes = async () => {
      try {
        const res = await api.get(`/api/products/roasted-inventory/${id}/notes/`);
        setNotes(res.data);
      } catch {}
    };
    fetchNotes();
  }, [id]);

  const fetchDetails = async () => {
    try {
      setLoading(true);
      setError(null); 
      const params = new URLSearchParams(location.search);
      const month = params.get('month');
      const year = params.get('year');
      const qs = month && year ? `?month=${month}&year=${year}` : '';
      const res = await api.get(`/api/products/roasted-inventory/${id}/${qs}`, { timeout: 10000 });
      setData(res.data);
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          err.message || 
                          (lang === 'ar' ? 'فشل في تحميل التفاصيل' : 'Failed to load details');
      setError({
        message: errorMessage,
        isNetworkError: !err.response,
      });
    } finally {
      setLoading(false);
    }
  };

  const showNotification = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await api.post(`/api/products/roasted-inventory/${id}/image/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImageUrl(res.data.image_url);
      showNotification('success', lang === 'ar' ? 'تم رفع الصورة بنجاح' : 'Image uploaded successfully');
    } catch {
      showNotification('error', lang === 'ar' ? 'فشل رفع الصورة' : 'Failed to upload image');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDeleteImage = async () => {
    setUploadingImage(true);
    try {
      await api.delete(`/api/products/roasted-inventory/${id}/image/delete/`);
      setImageUrl(null);
      showNotification('success', lang === 'ar' ? 'تم حذف الصورة' : 'Image deleted');
    } catch {
      showNotification('error', lang === 'ar' ? 'فشل حذف الصورة' : 'Failed to delete image');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveNote = async () => {
    if (!noteForm.title.trim()) return;
    setSavingNote(true);
    try {
      if (editingNoteId) {
        const res = await api.put(`/api/products/roasted-inventory/${id}/notes/${editingNoteId}/`, noteForm);
        setNotes(notes.map(n => n.id === editingNoteId ? res.data : n));
        showNotification('success', lang === 'ar' ? 'تم تحديث الملاحظة' : 'Note updated');
      } else {
        const res = await api.post(`/api/products/roasted-inventory/${id}/notes/`, noteForm);
        setNotes([res.data, ...notes]);
        showNotification('success', lang === 'ar' ? 'تمت إضافة الملاحظة' : 'Note added');
      }
      setNoteForm({ title: '', description: '' });
      setEditingNoteId(null);
      setShowNoteForm(false);
    } catch {
      showNotification('error', lang === 'ar' ? 'فشل حفظ الملاحظة' : 'Failed to save note');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId) => {
    try {
      await api.delete(`/api/products/roasted-inventory/${id}/notes/${noteId}/`);
      setNotes(notes.filter(n => n.id !== noteId));
      showNotification('success', lang === 'ar' ? 'تم حذف الملاحظة' : 'Note deleted');
    } catch {
      showNotification('error', lang === 'ar' ? 'فشل حذف الملاحظة' : 'Failed to delete note');
    }
  };

  const startEditNote = (note) => {
    setNoteForm({ title: note.title, description: note.description });
    setEditingNoteId(note.id);
    setShowNoteForm(true);
  };

  const cancelNoteForm = () => {
    setNoteForm({ title: '', description: '' });
    setEditingNoteId(null);
    setShowNoteForm(false);
  };

  // Get roast level config
  const getRoastConfig = (level) => {
    const configs = {
      light: {
        gradient: 'from-orange-400 via-amber-500 to-yellow-500',
        bg: 'bg-gradient-to-br from-orange-50 via-amber-50 to-yellow-50 dark:from-[#0A0B0D] dark:via-[#121418] dark:to-[#1A1410]',
        icon: 'fa-sun',
        textColor: 'text-orange-600',
        borderColor: 'border-orange-300',
        name: lang === 'ar' ? 'بن فاتح' : 'Light Roast'
      },
      medium: {
        gradient: 'from-amber-600 via-orange-700 to-red-600',
        bg: 'bg-gradient-to-br from-amber-50 via-orange-50 to-red-50 dark:from-[#0A0B0D] dark:via-[#121418] dark:to-[#1A1210]',
        icon: 'fa-fire',
        textColor: 'text-amber-700',
        borderColor: 'border-amber-400',
        name: lang === 'ar' ? 'بن وسط' : 'Medium Roast'
      },
      dark: {
        gradient: 'from-stone-800 via-zinc-900 to-black',
        bg: 'bg-gradient-to-br from-stone-100 via-gray-100 to-zinc-100 dark:from-[#0A0B0D] dark:via-[#0C0E12] dark:to-black',
        icon: 'fa-fire-flame-curved',
        textColor: 'text-stone-900',
        borderColor: 'border-stone-500',
        name: lang === 'ar' ? 'بن غامق' : 'Dark Roast'
      },
      specialty: {
        gradient: 'from-purple-600 via-pink-600 to-rose-600',
        bg: 'bg-gradient-to-br from-purple-50 via-pink-50 to-rose-50 dark:from-[#0A0B0D] dark:via-[#121418] dark:to-[#1A1020]',
        icon: 'fa-gem',
        textColor: 'text-purple-700',
        borderColor: 'border-purple-400',
        name: 'Specialty Coffee'
      }
    };
    return configs[level] || configs.medium;
  };

  // Calculate stats
  const getStats = () => {
    if (!data) return null;
    
    const totalRoasted = data.incoming.reduce((sum, run) => sum + parseFloat(run.output_weight || 0), 0);
    const totalSold = data.outgoing.reduce((sum, sale) => sum + parseFloat(sale.weight_kg || 0), 0);
    const avgLoss = data.incoming.length > 0 
      ? data.incoming.reduce((sum, run) => sum + parseFloat(run.loss_percentage || 0), 0) / data.incoming.length 
      : 0;
    const totalRevenue = data.outgoing.reduce((sum, sale) => sum + (parseFloat(sale.weight_kg || 0) * parseFloat(sale.price_per_kg || 0)), 0);
    
    return { totalRoasted, totalSold, avgLoss, totalRevenue };
  };

  const stats = getStats();
  const roastConfig = data ? getRoastConfig(data.roast_level_id) : null;

  // Loading State - Premium
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-[#3E2723] via-[#4E342E] to-black">
        <div className="text-center space-y-8">
          <div className="relative w-32 h-32 mx-auto">
            {/* Outer ring */}
            <div className="absolute inset-0 border-8 border-amber-500/20 rounded-full"></div>
            {/* Spinning ring */}
            <div className="absolute inset-0 border-8 border-transparent border-t-amber-500 border-r-orange-500 rounded-full animate-spin-slow"></div>
            {/* Inner glow ring */}
            <div className="absolute inset-4 border-4 border-transparent border-b-yellow-400 rounded-full animate-spin-reverse"></div>
            {/* Center icon */}
            <div className="absolute inset-0 flex items-center justify-center">
              <i className="fa-solid fa-mug-hot text-5xl text-amber-400 animate-pulse-slow"></i>
            </div>
          </div>
          
          <div className="space-y-3">
            <p className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-orange-400 to-yellow-400 animate-gradient-text">
              {lang === 'ar' ? 'جاري التحميل...' : 'Loading Journey...'}
            </p>
            <div className="flex items-center justify-center gap-2">
              <div className="w-2 h-2 bg-amber-400 rounded-full animate-bounce-delay-0"></div>
              <div className="w-2 h-2 bg-orange-400 rounded-full animate-bounce-delay-1"></div>
              <div className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce-delay-2"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Error State - Premium
  if (error || !data) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-red-900 via-rose-900 to-pink-900 p-6">
        <div className="bg-white/10 backdrop-blur-xl rounded-[3rem] border-2 border-white/20 p-12 max-w-lg w-full text-center space-y-8 shadow-2xl">
          <div className="relative w-32 h-32 mx-auto">
            <div className="absolute inset-0 bg-gradient-to-br from-red-500 to-rose-600 rounded-full animate-pulse-slow opacity-20"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-24 h-24 bg-gradient-to-br from-red-500 to-rose-600 rounded-full flex items-center justify-center">
                <i className="fa-solid fa-triangle-exclamation text-5xl text-white"></i>
              </div>
            </div>
          </div>
          
          <div className="space-y-4">
            <h3 className="text-3xl font-black text-white">
              {lang === 'ar' ? 'حدث خطأ' : 'Something Went Wrong'}
            </h3>
            <p className="text-white/80 font-semibold text-lg">
              {error?.message || (lang === 'ar' ? 'فشل في تحميل البيانات' : 'Failed to load data')}
            </p>
            {error?.isNetworkError && (
              <p className="text-white/60 text-sm font-medium">
                {lang === 'ar' ? 'تحقق من اتصال الإنترنت' : 'Check your internet connection'}
              </p>
            )}
          </div>
          
          <div className="flex gap-4">
            <button
              onClick={fetchDetails}
              className="flex-1 bg-gradient-to-r from-white to-gray-100 hover:from-gray-100 hover:to-white text-gray-900 font-black py-4 px-8 rounded-2xl shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 flex items-center justify-center gap-3"
            >
              <i className="fa-solid fa-rotate-right"></i>
              <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Try Again'}</span>
            </button>
            <button
              onClick={() => navigate('/roasted-inventory')}
              className="flex-1 bg-white/10 backdrop-blur-sm border-2 border-white/30 hover:bg-white/20 text-white font-black py-4 px-8 rounded-2xl shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 flex items-center justify-center gap-3"
            >
              <i className="fa-solid fa-arrow-left"></i>
              <span>{lang === 'ar' ? 'رجوع' : 'Back'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100 dark:from-[#07080A] dark:via-[#0A0B0D] dark:to-black pb-20">
      {/* Notification Toast */}
      {notification && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className={`flex items-center gap-4 p-5 rounded-2xl shadow-2xl border-2 min-w-[300px] backdrop-blur-xl ${
            notification.type === 'success' 
              ? 'bg-gradient-to-r from-green-500/90 to-emerald-500/90 border-green-400' 
              : 'bg-gradient-to-r from-red-500/90 to-rose-500/90 border-red-400'
          }`}>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-white/20`}>
              <i className={`fa-solid ${
                notification.type === 'success' ? 'fa-check' : 'fa-xmark'
              } text-white text-2xl`}></i>
            </div>
            <p className="text-white font-bold flex-1">{notification.message}</p>
            <button
              onClick={() => setNotification(null)}
              className="w-8 h-8 rounded-lg flex items-center justify-center transition-all hover:bg-white/20 text-white"
            >
              <i className="fa-solid fa-times"></i>
            </button>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8 details-container">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Back Button - Floating Premium */}
          <button
            onClick={() => navigate('/roasted-inventory')}
            className="group bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 border-2 border-gray-200 dark:border-white/10 text-gray-700 dark:text-white font-bold py-3 px-6 rounded-2xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 flex items-center gap-3"
          >
            <i className="fa-solid fa-arrow-left text-[#556B2F] group-hover:-translate-x-1 transition-transform"></i>
            <span>{lang === 'ar' ? 'العودة للمخزن' : 'Back to Inventory'}</span>
          </button>

          {/* Month / Year Selector */}
          <div className="flex gap-2 items-center flex-wrap">
            <select
              value={selectedMonth}
              onChange={(e) => {
                const nextMonth = parseInt(e.target.value);
                setSelectedMonth(nextMonth);
                updateQuery(nextMonth, selectedYear);
              }}
              className="p-3 border-2 border-gray-200 dark:border-white/15 rounded-xl font-bold text-gray-700 dark:text-white outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5"
            >
              {months.map(m => (
                <option key={m} value={m} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">
                  {new Date(2000, m - 1).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long' })}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => {
                const nextYear = parseInt(e.target.value);
                setSelectedYear(nextYear);
                updateQuery(selectedMonth, nextYear);
              }}
              className="p-3 border-2 border-gray-200 dark:border-white/15 rounded-xl font-bold text-gray-700 dark:text-white outline-none focus:border-purple-500 dark:focus:border-purple-400 bg-white dark:bg-white/5"
            >
              {years.map(y => (
                <option key={y} value={y} className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white">{y}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Hero Header - Ultra Premium */}
        <div className={`relative overflow-hidden rounded-[3rem] shadow-2xl border-4 ${roastConfig.borderColor} premium-card`}>
          {/* Animated background gradient */}
          <div className={`absolute inset-0 bg-gradient-to-br ${roastConfig.gradient} opacity-10 animate-gradient-slow`}></div>
          
          {/* Content */}
          <div className={`relative ${roastConfig.bg} p-10`}>
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8">
              {/* Left: Product Identity */}
              <div className="flex items-start gap-6 flex-1">
                {/* Luxury Icon */}
                <div className="relative group">
                  <div className={`absolute inset-0 bg-gradient-to-br ${roastConfig.gradient} rounded-3xl blur-xl opacity-50 group-hover:opacity-75 transition-opacity`}></div>
                  <div className={`relative w-28 h-28 bg-gradient-to-br ${roastConfig.gradient} rounded-3xl flex items-center justify-center shadow-2xl transform group-hover:scale-110 transition-all duration-500`}>
                    <i className={`fa-solid ${roastConfig.icon} text-5xl text-white drop-shadow-lg`}></i>
                  </div>
                  {/* Floating particles */}
                  <div className="absolute -top-2 -right-2 w-4 h-4 bg-yellow-400 rounded-full animate-float-particle-1"></div>
                  <div className="absolute -bottom-2 -left-2 w-3 h-3 bg-orange-400 rounded-full animate-float-particle-2"></div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <h1 className="text-5xl font-black text-[#3E2723] dark:text-white tracking-tight">
                      {data.name}
                    </h1>
                    <div className={`px-4 py-2 rounded-full bg-gradient-to-r ${roastConfig.gradient} shadow-lg transform hover:scale-105 transition-all`}>
                      <p className="text-xs font-black text-white uppercase tracking-widest">
                        {roastConfig.name}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 bg-white/50 dark:bg-white/5 backdrop-blur-sm px-4 py-2 rounded-xl border border-white/60 dark:border-white/10">
                      <i className="fa-solid fa-barcode text-gray-500 dark:text-white/60"></i>
                      <span className="font-mono font-bold text-gray-700 dark:text-white/80">ID: #{id}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-white/50 dark:bg-white/5 backdrop-blur-sm px-4 py-2 rounded-xl border border-white/60 dark:border-white/10">
                      <i className="fa-solid fa-calendar text-gray-500 dark:text-white/60"></i>
                      <span className="font-bold text-gray-700 dark:text-white/80">
                        {data.incoming.length > 0 ? data.incoming[0].date : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Stats Grid */}
              <div className="grid grid-cols-2 gap-4 w-full lg:w-auto">
                {/* Current Stock */}
                <div className="bg-white/80 dark:bg-white/5 backdrop-blur-md rounded-2xl p-6 shadow-xl border-2 border-white/60 dark:border-white/10 hover:shadow-2xl hover:scale-105 transition-all duration-300">
                  <div className="flex items-center justify-between mb-2">
                    <i className="fa-solid fa-weight-scale text-2xl text-green-600"></i>
                    <div className="w-8 h-8 bg-gradient-to-br from-green-400 to-emerald-500 rounded-lg opacity-20"></div>
                  </div>
                  <p className="text-xs font-black text-gray-500 dark:text-white/60 uppercase tracking-wider mb-1">
                    {lang === 'ar' ? 'المخزون الحالي' : 'Current Stock'}
                  </p>
                  <p className="text-3xl font-black text-green-600">
                    {parseFloat(data.current_weight).toFixed(2)}
                  </p>
                  <p className="text-xs font-bold text-gray-400 dark:text-white/40 mt-1">KG</p>
                </div>

                {/* Current Value */}
                <div className="bg-white/80 dark:bg-white/5 backdrop-blur-md rounded-2xl p-6 shadow-xl border-2 border-white/60 dark:border-white/10 hover:shadow-2xl hover:scale-105 transition-all duration-300">
                  <div className="flex items-center justify-between mb-2">
                    <i className="fa-solid fa-coins text-2xl text-amber-600"></i>
                    <div className="w-8 h-8 bg-gradient-to-br from-amber-400 to-orange-500 rounded-lg opacity-20"></div>
                  </div>
                  <p className="text-xs font-black text-gray-500 dark:text-white/60 uppercase tracking-wider mb-1">
                    {lang === 'ar' ? 'القيمة الحالية' : 'Current Value'}
                  </p>
                  <p className="text-3xl font-black text-amber-600">
                    {parseFloat(data.current_value).toLocaleString()}
                  </p>
                  <p className="text-xs font-bold text-gray-400 dark:text-white/40 mt-1">EGP</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Photo Upload Section */}
        <div className="bg-white dark:bg-white/5 rounded-3xl shadow-xl border-2 border-gray-100 dark:border-white/10 overflow-hidden">
          <div className="flex items-center justify-between px-8 py-5 border-b border-gray-100 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 bg-gradient-to-br ${roastConfig.gradient} rounded-xl flex items-center justify-center shadow-md`}>
                <i className="fa-solid fa-camera text-white text-sm"></i>
              </div>
              <h3 className="text-lg font-black text-[#3E2723] dark:text-white">
                {lang === 'ar' ? 'صورة المنتج' : 'Product Photo'}
              </h3>
            </div>
            {imageUrl && !uploadingImage && (
              <button
                onClick={handleDeleteImage}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 font-bold text-sm hover:bg-red-100 dark:hover:bg-red-500/20 transition-all"
              >
                <i className="fa-solid fa-trash-can"></i>
                <span>{lang === 'ar' ? 'حذف' : 'Remove'}</span>
              </button>
            )}
          </div>

          <div className="p-6">
            {imageUrl ? (
              <div className="relative group rounded-2xl overflow-hidden shadow-lg bg-gray-50 dark:bg-white/5">
                <img
                  src={imageUrl}
                  alt={data.name}
                  className="w-full max-h-72 object-contain transition-transform duration-500 group-hover:scale-105"
                />
                <label className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                  <div className="bg-white/90 dark:bg-black/80 backdrop-blur-sm rounded-2xl px-6 py-3 flex items-center gap-3 shadow-xl">
                    <i className="fa-solid fa-arrow-up-from-bracket text-[#556B2F] dark:text-amber-400"></i>
                    <span className="font-black text-[#3E2723] dark:text-white text-sm">
                      {lang === 'ar' ? 'تغيير الصورة' : 'Change Photo'}
                    </span>
                  </div>
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
              </div>
            ) : (
              <label className={`flex flex-col items-center justify-center h-48 rounded-2xl border-2 border-dashed border-gray-200 dark:border-white/15 cursor-pointer hover:border-[#556B2F] dark:hover:border-amber-400 transition-all group bg-gray-50/50 dark:bg-white/3 ${uploadingImage ? 'pointer-events-none' : ''}`}>
                {uploadingImage ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-10 h-10 border-4 border-[#556B2F]/30 border-t-[#556B2F] rounded-full animate-spin"></div>
                    <span className="text-sm font-bold text-gray-500 dark:text-white/50">
                      {lang === 'ar' ? 'جاري الرفع...' : 'Uploading...'}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className={`w-16 h-16 bg-gradient-to-br ${roastConfig.gradient} rounded-2xl flex items-center justify-center mb-4 shadow-lg opacity-60 group-hover:opacity-100 transition-opacity`}>
                      <i className="fa-solid fa-image text-white text-2xl"></i>
                    </div>
                    <p className="font-black text-gray-500 dark:text-white/50 group-hover:text-[#556B2F] dark:group-hover:text-amber-400 transition-colors">
                      {lang === 'ar' ? 'انقر لرفع صورة' : 'Click to upload photo'}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-white/30 mt-1">JPG, PNG, WEBP</p>
                  </>
                )}
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </label>
            )}
          </div>
        </div>

        {/* Performance Dashboard */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Total Roasted */}
          <div className="stat-card bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 text-white shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
            <div className="relative">
              <i className="fa-solid fa-fire-burner text-3xl mb-3 opacity-80"></i>
              <p className="text-xs font-black opacity-80 uppercase tracking-wider mb-2">
                {lang === 'ar' ? 'إجمالي المحمص' : 'Total Roasted'}
              </p>
              <p className="text-4xl font-black">{stats.totalRoasted.toFixed(2)}</p>
              <p className="text-xs font-bold opacity-70 mt-1">KG</p>
            </div>
          </div>

          {/* Total Sold */}
          <div className="stat-card bg-gradient-to-br from-red-500 to-rose-600 rounded-2xl p-6 text-white shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
            <div className="relative">
              <i className="fa-solid fa-cart-shopping text-3xl mb-3 opacity-80"></i>
              <p className="text-xs font-black opacity-80 uppercase tracking-wider mb-2">
                {lang === 'ar' ? 'إجمالي المبيعات' : 'Total Sold'}
              </p>
              <p className="text-4xl font-black">{stats.totalSold.toFixed(2)}</p>
              <p className="text-xs font-bold opacity-70 mt-1">KG</p>
            </div>
          </div>

          {/* Average Loss */}
          <div className="stat-card bg-gradient-to-br from-orange-500 to-amber-600 rounded-2xl p-6 text-white shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
            <div className="relative">
              <i className="fa-solid fa-chart-line text-3xl mb-3 opacity-80"></i>
              <p className="text-xs font-black opacity-80 uppercase tracking-wider mb-2">
                {lang === 'ar' ? 'متوسط الفاقد' : 'Avg Loss'}
              </p>
              <p className="text-4xl font-black">{stats.avgLoss.toFixed(1)}</p>
              <p className="text-xs font-bold opacity-70 mt-1">%</p>
            </div>
          </div>

          {/* Total Revenue */}
          <div className="stat-card bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl p-6 text-white shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
            <div className="relative">
              <i className="fa-solid fa-sack-dollar text-3xl mb-3 opacity-80"></i>
              <p className="text-xs font-black opacity-80 uppercase tracking-wider mb-2">
                {lang === 'ar' ? 'إجمالي الإيرادات' : 'Revenue'}
              </p>
              <p className="text-4xl font-black">{stats.totalRevenue.toLocaleString()}</p>
              <p className="text-xs font-bold opacity-70 mt-1">EGP</p>
            </div>
          </div>
        </div>

        {/* Tab Navigation - Premium */}
        <div className="flex bg-white dark:bg-[#0A0B0D] p-2 rounded-3xl shadow-xl border-2 border-gray-100 dark:border-white/10 gap-2">
          <button 
            onClick={() => setActiveTab('timeline')} 
            className={`flex-1 py-4 px-6 rounded-2xl font-black text-base transition-all duration-300 relative overflow-hidden ${
              activeTab === 'timeline' 
                ? 'bg-gradient-to-r from-[#3E2723] to-[#4E342E] text-white shadow-2xl scale-105' 
                : 'text-gray-400 dark:text-white/60 hover:text-gray-600 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-white/5'
            }`}
          >
            <span className="relative z-10 flex items-center justify-center gap-3">
              <i className="fa-solid fa-timeline"></i>
              {lang === 'ar' ? 'الخط الزمني' : 'Timeline View'}
            </span>
            {activeTab === 'timeline' && (
              <div className="absolute inset-0 bg-white/10 animate-pulse-slow"></div>
            )}
          </button>
          
          <button 
            onClick={() => setActiveTab('split')} 
            className={`flex-1 py-4 px-6 rounded-2xl font-black text-base transition-all duration-300 relative overflow-hidden ${
              activeTab === 'split' 
                ? 'bg-gradient-to-r from-[#556B2F] to-[#6B8E23] text-white shadow-2xl scale-105' 
                : 'text-gray-400 dark:text-white/60 hover:text-gray-600 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-white/5'
            }`}
          >
            <span className="relative z-10 flex items-center justify-center gap-3">
              <i className="fa-solid fa-table-columns"></i>
              {lang === 'ar' ? 'العرض المقسّم' : 'Split View'}
            </span>
            {activeTab === 'split' && (
              <div className="absolute inset-0 bg-white/10 animate-pulse-slow"></div>
            )}
          </button>

          <button
            onClick={() => setActiveTab('notes')}
            className={`flex-1 py-4 px-6 rounded-2xl font-black text-base transition-all duration-300 relative overflow-hidden ${
              activeTab === 'notes'
                ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-2xl scale-105'
                : 'text-gray-400 dark:text-white/60 hover:text-gray-600 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-white/5'
            }`}
          >
            <span className="relative z-10 flex items-center justify-center gap-3">
              <i className="fa-solid fa-note-sticky"></i>
              {lang === 'ar' ? 'الملاحظات' : 'Notes'}
              {notes.length > 0 && (
                <span className={`text-xs font-black px-2 py-0.5 rounded-full ${activeTab === 'notes' ? 'bg-white/20 text-white' : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'}`}>
                  {notes.length}
                </span>
              )}
            </span>
            {activeTab === 'notes' && (
              <div className="absolute inset-0 bg-white/10 animate-pulse-slow"></div>
            )}
          </button>
        </div>

        {/* Content Area */}
        {activeTab === 'notes' ? (
          /* NOTES VIEW */
          <div className="space-y-6">
            {/* Header row */}
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-black text-[#3E2723] dark:text-white flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg">
                  <i className="fa-solid fa-note-sticky text-white"></i>
                </div>
                {lang === 'ar' ? 'الملاحظات' : 'Notes'}
              </h2>
              {!showNoteForm && (
                <button
                  onClick={() => setShowNoteForm(true)}
                  className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black rounded-2xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
                >
                  <i className="fa-solid fa-plus"></i>
                  <span>{lang === 'ar' ? 'إضافة ملاحظة' : 'Add Note'}</span>
                </button>
              )}
            </div>

            {/* Note Form */}
            {showNoteForm && (
              <div className="bg-white dark:bg-white/5 rounded-3xl border-2 border-amber-200 dark:border-amber-500/30 shadow-xl p-6 space-y-4">
                <h3 className="font-black text-[#3E2723] dark:text-white flex items-center gap-2 text-lg">
                  <i className={`fa-solid ${editingNoteId ? 'fa-pen' : 'fa-plus'} text-amber-600`}></i>
                  {editingNoteId
                    ? (lang === 'ar' ? 'تعديل الملاحظة' : 'Edit Note')
                    : (lang === 'ar' ? 'ملاحظة جديدة' : 'New Note')}
                </h3>
                <div>
                  <label className="block text-xs font-black text-gray-500 dark:text-white/60 uppercase tracking-wider mb-2">
                    {lang === 'ar' ? 'العنوان *' : 'Title *'}
                  </label>
                  <input
                    type="text"
                    value={noteForm.title}
                    onChange={e => setNoteForm({ ...noteForm, title: e.target.value })}
                    placeholder={lang === 'ar' ? 'عنوان الملاحظة...' : 'Note title...'}
                    className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-white/5 text-[#3E2723] dark:text-white font-semibold outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors placeholder-gray-400 dark:placeholder-white/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-gray-500 dark:text-white/60 uppercase tracking-wider mb-2">
                    {lang === 'ar' ? 'الوصف' : 'Description'}
                  </label>
                  <textarea
                    value={noteForm.description}
                    onChange={e => setNoteForm({ ...noteForm, description: e.target.value })}
                    placeholder={lang === 'ar' ? 'اكتب الملاحظة هنا...' : 'Write your note here...'}
                    rows={4}
                    className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-white/5 text-[#3E2723] dark:text-white font-semibold outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors placeholder-gray-400 dark:placeholder-white/30 resize-none"
                  />
                </div>
                <div className="flex gap-3 justify-end">
                  <button
                    onClick={cancelNoteForm}
                    className="px-5 py-2.5 rounded-xl border-2 border-gray-200 dark:border-white/15 text-gray-600 dark:text-white/70 font-bold hover:bg-gray-50 dark:hover:bg-white/5 transition-all"
                  >
                    {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    onClick={handleSaveNote}
                    disabled={savingNote || !noteForm.title.trim()}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {savingNote ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    ) : (
                      <i className="fa-solid fa-floppy-disk"></i>
                    )}
                    <span>{lang === 'ar' ? 'حفظ' : 'Save'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Notes List */}
            {notes.length === 0 && !showNoteForm ? (
              <div className="text-center py-20 bg-white dark:bg-white/5 rounded-3xl border-2 border-gray-100 dark:border-white/10">
                <div className="w-20 h-20 bg-amber-50 dark:bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="fa-solid fa-note-sticky text-4xl text-amber-300 dark:text-amber-500/50"></i>
                </div>
                <h3 className="text-xl font-black text-gray-400 dark:text-white/50 mb-2">
                  {lang === 'ar' ? 'لا توجد ملاحظات' : 'No Notes Yet'}
                </h3>
                <p className="text-gray-400 dark:text-white/30 font-semibold text-sm">
                  {lang === 'ar' ? 'أضف ملاحظة لتتبع تفاصيل هذا المنتج' : 'Add a note to track details about this product'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {notes.map((note) => (
                  <div
                    key={note.id}
                    className="bg-white dark:bg-white/5 rounded-2xl p-6 shadow-lg border-2 border-amber-50 dark:border-white/10 hover:border-amber-200 dark:hover:border-amber-500/30 hover:shadow-xl transition-all duration-300 group"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-4 flex-1 min-w-0">
                        <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center shadow-md flex-shrink-0 mt-0.5">
                          <i className="fa-solid fa-note-sticky text-white text-sm"></i>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-black text-[#3E2723] dark:text-white text-lg leading-tight mb-1 truncate">
                            {note.title}
                          </h4>
                          {note.description && (
                            <p className="text-gray-600 dark:text-white/60 font-semibold text-sm leading-relaxed whitespace-pre-wrap">
                              {note.description}
                            </p>
                          )}
                          <p className="text-xs font-bold text-gray-400 dark:text-white/30 mt-3 flex items-center gap-1.5">
                            <i className="fa-solid fa-clock"></i>
                            {note.created_at}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                        <button
                          onClick={() => startEditNote(note)}
                          className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-500/20 flex items-center justify-center transition-all"
                          title={lang === 'ar' ? 'تعديل' : 'Edit'}
                        >
                          <i className="fa-solid fa-pen text-xs"></i>
                        </button>
                        <button
                          onClick={() => handleDeleteNote(note.id)}
                          className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-500 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-500/20 flex items-center justify-center transition-all"
                          title={lang === 'ar' ? 'حذف' : 'Delete'}
                        >
                          <i className="fa-solid fa-trash-can text-xs"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeTab === 'timeline' ? (
          /* TIMELINE VIEW - Unified Journey */
          <div className="space-y-4">
            <h2 className="text-2xl font-black text-[#3E2723] dark:text-white flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-gradient-to-br from-[#3E2723] to-[#4E342E] rounded-2xl flex items-center justify-center">
                <i className="fa-solid fa-route text-white"></i>
              </div>
              {lang === 'ar' ? 'رحلة المنتج الكاملة' : 'Complete Product Journey'}
            </h2>

            {/* Combined Timeline */}
            <div className="relative">
              {/* Timeline Line */}
              <div className="absolute left-8 top-0 bottom-0 w-1 bg-gradient-to-b from-green-500 via-yellow-500 to-red-500 rounded-full timeline-line"></div>

              <div className="space-y-6">
                {/* Roasting Runs */}
                {data.incoming.map((run, i) => {
                  const isOpening =
                    parseFloat(run.loss_percentage) === 0 &&
                    parseFloat(run.input_weight) === 0;

                  return (
                    <div
                      key={`roast-${i}`}
                      className="relative pl-20 timeline-item"
                      style={{ animationDelay: `${i * 0.1}s` }}
                    >
                      {/* Timeline Dot */}
                      <div
                        className={`absolute left-4 top-6 w-9 h-9 rounded-full border-4 border-white dark:border-white/10 shadow-xl flex items-center justify-center timeline-dot ${
                          isOpening
                            ? 'bg-purple-600'
                            : 'bg-gradient-to-br from-green-400 to-emerald-500'
                        }`}
                      >
                        <i
                          className={`fa-solid ${
                            isOpening ? 'fa-box-archive' : 'fa-fire'
                          } text-white text-sm`}
                        ></i>
                      </div>

                      {/* Card */}
                      <div className="bg-white dark:bg-white/5 rounded-2xl p-6 shadow-lg border-2 border-green-100 dark:border-white/10 hover:shadow-2xl hover:border-green-300 dark:hover:border-white/20 transition-all duration-300 transform hover:-translate-y-1">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                          <div className="flex items-start gap-4">
                            <div className="w-14 h-14 bg-gradient-to-br from-green-400 to-emerald-500 rounded-2xl flex items-center justify-center shadow-lg">
                              <i className="fa-solid fa-fire-burner text-2xl text-white"></i>
                            </div>

                            <div>
                              <div className="flex items-center gap-3 mb-2">
                                <h3
                                  className={`text-xl font-black ${
                                    isOpening
                                      ? 'text-purple-800 dark:text-purple-200'
                                      : 'text-[#3E2723] dark:text-white'
                                  }`}
                                >
                                  {isOpening
                                    ? lang === 'ar'
                                      ? 'رصيد اولي'
                                      : 'Opening Balance'
                                    : lang === 'ar'
                                    ? 'عملية تحميص'
                                    : 'Roasting Run'}
                                </h3>

                                {!isOpening && (
                                  <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-black">
                                    #{i + 1}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-4 text-sm font-semibold text-gray-600 dark:text-white/70">
                                <span className="flex items-center gap-2">
                                  <i className="fa-solid fa-calendar text-gray-400 dark:text-white/40"></i>
                                  {run.date}
                                </span>

                                {!isOpening && (
                                  <span className="flex items-center gap-2">
                                    <i className="fa-solid fa-chart-line text-orange-500"></i>
                                    <span className="text-orange-600 font-black">
                                      {lang === 'ar' ? 'فاقد:' : 'Loss:'}{' '}
                                      {parseFloat(
                                        run.loss_percentage
                                      ).toFixed(1)}
                                      %
                                    </span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-6">
                            <div className="text-right">
                              <p className="text-xs font-bold text-gray-400 dark:text-white/40 uppercase tracking-wider mb-1">
                                {lang === 'ar' ? 'الإنتاج' : 'Output'}
                              </p>
                              <p className="text-3xl font-black text-green-600">
                                +{run.output_weight}
                              </p>
                              <p className="text-xs font-bold text-gray-400 dark:text-white/40">
                                KG
                              </p>
                            </div>
                            <div className="w-12 h-12 bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl flex items-center justify-center">
                              <i className="fa-solid fa-arrow-trend-up text-2xl text-green-600"></i>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Sales */}
                {data.outgoing.map((sale, i) => (
                  <div
                    key={`sale-${sale.id}`}
                    className="relative pl-20 timeline-item"
                    style={{
                      animationDelay: `${
                        (data.incoming.length + i) * 0.1
                      }s`,
                    }}
                  >
                    <div className="absolute left-4 top-6 w-9 h-9 bg-gradient-to-br from-red-400 to-rose-500 rounded-full border-4 border-white dark:border-white/10 shadow-xl flex items-center justify-center timeline-dot">
                      <i className="fa-solid fa-cart-shopping text-white text-sm"></i>
                    </div>

                    <div className="bg-white dark:bg-white/5 rounded-2xl p-6 shadow-lg border-2 border-red-100 dark:border-white/10 hover:shadow-2xl hover:border-red-300 dark:hover:border-white/20 transition-all duration-300 transform hover:-translate-y-1">
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div className="flex items-start gap-4">
                          <div className="w-14 h-14 bg-gradient-to-br from-red-400 to-rose-500 rounded-2xl flex items-center justify-center shadow-lg">
                            <i className="fa-solid fa-handshake text-2xl text-white"></i>
                          </div>
                          <div>
                            <h3 className="text-xl font-black text-[#3E2723] dark:text-white mb-2">
                              {sale.customer_name}
                            </h3>
                            <div className="flex items-center gap-4 text-sm font-semibold text-gray-600 dark:text-white/70">
                              <span className="flex items-center gap-2">
                                <i className="fa-solid fa-calendar text-gray-400 dark:text-white/40"></i>
                                {sale.date}
                              </span>
                              <span className="flex items-center gap-2">
                                <i className="fa-solid fa-receipt text-gray-400 dark:text-white/40"></i>
                                <span className="font-mono">
                                  INV-{sale.id}
                                </span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-6">
                          <div className="text-right">
                            <p className="text-xs font-bold text-gray-400 dark:text-white/40 uppercase tracking-wider mb-1">
                              {lang === 'ar' ? 'المبيع' : 'Sold'}
                            </p>
                            <p className="text-3xl font-black text-red-600">
                              -{sale.weight_kg}
                            </p>
                            <p className="text-xs font-bold text-gray-400 dark:text-white/40">
                              KG
                            </p>
                          </div>
                          <div className="w-12 h-12 bg-gradient-to-br from-red-50 to-rose-50 rounded-xl flex items-center justify-center">
                            <i className="fa-solid fa-arrow-trend-down text-2xl text-red-600"></i>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}

                {data.incoming.length === 0 &&
                  data.outgoing.length === 0 && (
                    <div className="text-center py-20">
                      <div className="w-32 h-32 bg-gray-100 dark:bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-black/5 dark:border-white/10">
                        <i className="fa-solid fa-clock-rotate-left text-6xl text-gray-300 dark:text-white/30"></i>
                      </div>
                      <h3 className="text-2xl font-black text-gray-400 dark:text-white/60 mb-2">
                        {lang === 'ar'
                          ? 'لا توجد سجلات'
                          : 'No History Yet'}
                      </h3>
                      <p className="text-gray-500 dark:text-white/60 font-semibold">
                        {lang === 'ar'
                          ? 'لم يتم تسجيل أي عمليات'
                          : 'No transactions recorded'}
                      </p>
                    </div>
                  )}
              </div>
            </div>
          </div>
        ) : (
          /* SPLIT VIEW - Incoming vs Outgoing */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Incoming */}
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-black text-[#556B2F] flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center shadow-lg">
                    <i className="fa-solid fa-fire-burner text-white"></i>
                  </div>
                  {lang === 'ar'
                    ? 'الوارد (التحميص)'
                    : 'Incoming (Roasting)'}
                </h2>
                <span className="bg-green-100 text-green-700 px-4 py-2 rounded-full text-sm font-black">
                  {data.incoming.length}{' '}
                  {lang === 'ar' ? 'عمليات' : 'runs'}
                </span>
              </div>

              <div className="space-y-4">
                {data.incoming.map((run, i) => {
                  const isOpening =
                    parseFloat(run.loss_percentage) === 0 &&
                    parseFloat(run.input_weight) === 0;

                  return (
                    <div
                      key={i}
                      className={`bg-white dark:bg-white/5 rounded-2xl p-6 shadow-lg border-2 dark:border-white/10 hover:shadow-2xl transition-all duration-300 split-item ${
                        isOpening
                          ? 'border-purple-100 dark:border-white/10 hover:border-purple-300 dark:hover:border-white/20'
                          : 'border-green-100 dark:border-white/10 hover:border-green-300 dark:hover:border-white/20'
                      }`}
                      style={{ animationDelay: `${i * 0.1}s` }}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center font-black ${
                              isOpening
                                ? 'bg-purple-100 text-purple-700'
                                : 'bg-gradient-to-br from-green-100 to-emerald-100 text-green-700'
                            }`}
                          >
                            {isOpening ? (
                              <i className="fa-solid fa-box-archive"></i>
                            ) : (
                              `#${i + 1}`
                            )}
                          </div>
                          <div>
                            <p className="font-black text-[#3E2723] dark:text-white text-lg">
                              {isOpening
                                ? lang === 'ar'
                                  ? 'رصيد افتتاحي'
                                  : 'Opening Stock'
                                : run.date}
                            </p>
                            {!isOpening ? (
                              <p className="text-xs font-bold text-orange-600 uppercase">
                                {lang === 'ar' ? 'فاقد:' : 'Loss:'}{' '}
                                {parseFloat(
                                  run.loss_percentage
                                ).toFixed(1)}
                                %
                              </p>
                            ) : (
                              <p className="text-xs font-bold text-purple-600 uppercase">
                                {run.date}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-3xl font-black text-green-600">
                            +{run.output_weight}
                          </p>
                          <p className="text-xs font-bold text-gray-400 dark:text-white/40">
                            KG
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {data.incoming.length === 0 && (
                  <div className="text-center py-16 bg-white dark:bg-white/5 rounded-2xl border-2 border-gray-100 dark:border-white/10">
                    <i className="fa-solid fa-fire text-5xl text-gray-300 dark:text-white/30 mb-4"></i>
                    <p className="text-gray-400 dark:text-white/60 font-bold">
                      {lang === 'ar'
                        ? 'لا توجد عمليات تحميص'
                        : 'No roasting runs yet'}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Outgoing */}
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-black text-red-700 flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-rose-600 rounded-2xl flex items-center justify-center shadow-lg">
                    <i className="fa-solid fa-cart-shopping text-white"></i>
                  </div>
                  {lang === 'ar'
                    ? 'الصادر (المبيعات)'
                    : 'Outgoing (Sales)'}
                </h2>
                <span className="bg-red-100 text-red-700 px-4 py-2 rounded-full text-sm font-black">
                  {data.outgoing.length}{' '}
                  {lang === 'ar' ? 'عمليات' : 'sales'}
                </span>
              </div>

              <div className="space-y-4">
                {data.outgoing.map((sale, i) => (
                  <div
                    key={sale.id}
                    className="bg-white dark:bg-white/5 rounded-2xl p-6 shadow-lg border-2 border-red-100 dark:border-white/10 hover:shadow-2xl hover:border-red-300 dark:hover:border-white/20 transition-all duration-300 split-item"
                    style={{ animationDelay: `${i * 0.1}s` }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <p className="font-black text-[#3E2723] dark:text-white text-lg mb-1">
                          {sale.customer_name}
                        </p>
                        <div className="flex items-center gap-3 text-xs font-semibold text-gray-500 dark:text-white/60">
                          <span className="flex items-center gap-1">
                            <i className="fa-solid fa-calendar"></i>
                            {sale.date}
                          </span>
                          <span className="flex items-center gap-1 font-mono">
                            <i className="fa-solid fa-receipt"></i>
                            INV-{sale.id}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-3xl font-black text-red-600">
                          -{sale.weight_kg}
                        </p>
                        <p className="text-xs font-bold text-gray-400 dark:text-white/40">
                          KG
                        </p>
                      </div>
                    </div>
                  </div>
                ))}

                {data.outgoing.length === 0 && (
                  <div className="text-center py-16 bg-white dark:bg-white/5 rounded-2xl border-2 border-gray-100 dark:border-white/10">
                    <i className="fa-solid fa-cart-shopping text-5xl text-gray-300 dark:text-white/30 mb-4"></i>
                    <p className="text-gray-400 dark:text-white/60 font-bold">
                      {lang === 'ar'
                        ? 'لا توجد مبيعات'
                        : 'No sales yet'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RoastedDetails;
