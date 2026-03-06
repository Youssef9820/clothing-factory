import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import api from '../api';
import SearchableSelect from './SearchableSelect';

const Blends = ({ lang }) => {
  const [activeTab, setActiveTab] = useState('recipe');
  
  // Data Lists
  const [coffeeTypes, setCoffeeTypes] = useState([]);
  const [roastedStock, setRoastedStock] = useState([]);
  const [savedRecipes, setSavedRecipes] = useState([]);
  const [flavors, setFlavors] = useState([]);

  const [selectedMonth, setSelectedMonth] = useState(2);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [availableDates, setAvailableDates] = useState({ months: [], years: [], months_by_year: {} });
  
  // Loading and Error States
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [producing, setProducing] = useState(false);
  
  // Notification State
  const [notification, setNotification] = useState(null);

  // Recipe Form State
  const [recipeName, setRecipeName] = useState("");
  const [recipeIngredients, setRecipeIngredients] = useState([{ type: 'coffee', coffee_type: "", roast_level: "", flavor_type: "", weight: "" }]);
  const [recipeErrors, setRecipeErrors] = useState({});
  const [editingRecipeId, setEditingRecipeId] = useState(null);
  
  // Saved Recipes UI State
  const [showSavedRecipes, setShowSavedRecipes] = useState(false);
  const [expandedRecipeId, setExpandedRecipeId] = useState(null);

  // Production State
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [productionWaste, setProductionWaste] = useState(0);
  const [prodIngredients, setProdIngredients] = useState([]);

  // Target Total Weight for scaling
  const [targetTotalWeight, setTargetTotalWeight] = useState("");

  const fetchSeqRef = useRef(0);
  const producingRef = useRef(false);

  const months = (availableDates.months_by_year?.[String(selectedYear)] || availableDates.months || []);
  const years = (availableDates.years || [2026]);

  // ── helpers ──────────────────────────────────────────────────────────────
  const searchLabel = lang === 'ar' ? 'بحث' : 'Search';

  const fetchInitialData = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    try {
      setLoading(true);
      setError(null);
      
      const [greenRes, roastedRes, blendsRes, flavorsRes] = await Promise.all([
        api.get('/api/products/green-coffee/', { timeout: 10000 }),
        api.get(`/api/products/roasted-inventory/?month=${selectedMonth}&year=${selectedYear}`, { timeout: 10000 }),
        api.get('/api/products/blends-list/', { timeout: 10000 }),
        api.get('/api/products/flavors/', { timeout: 10000 })
      ]);
      
      if (seq === fetchSeqRef.current) {
        setCoffeeTypes(greenRes.data || []);
        setRoastedStock(roastedRes.data || []);
        setSavedRecipes(blendsRes.data || []);
        setFlavors(flavorsRes.data || []);
      }
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          err.message || 
                          (lang === 'ar' ? 'فشل في تحميل البيانات' : 'Failed to load data');
      if (seq === fetchSeqRef.current) {
        setError({
          message: errorMessage,
          isNetworkError: !err.response,
        });
      }
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [lang, selectedMonth, selectedYear]);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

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

  const showNotification = useCallback((type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  }, []);

  const validateRecipe = useCallback(() => {
    const errors = {};
    
    if (!recipeName.trim()) {
      errors.recipeName = lang === 'ar' ? 'الرجاء إدخال اسم التوليفة' : 'Please enter blend name';
    }
    
    if (recipeIngredients.length === 0) {
      errors.ingredients = lang === 'ar' ? 'الرجاء إضافة مكون واحد على الأقل' : 'Please add at least one ingredient';
    }
    
    recipeIngredients.forEach((ing, idx) => {
      if (ing.type === 'coffee') {
        if (!ing.coffee_type) {
          errors[`ingredient_${idx}`] = lang === 'ar' ? 'اختر البن المحمص' : 'Select roasted coffee';
        }
      }
      if (ing.type === 'flavor' && !ing.flavor_type) {
        errors[`ingredient_${idx}`] = lang === 'ar' ? 'اختر النكهة' : 'Select flavor';
      }
      if (!ing.weight || parseFloat(ing.weight) <= 0) {
        errors[`weight_${idx}`] = lang === 'ar' ? 'أدخل وزن صحيح' : 'Enter valid weight';
      }
    });
    
    setRecipeErrors(errors);
    return Object.keys(errors).length === 0;
  }, [recipeName, recipeIngredients, lang]);

  const handleSaveRecipe = async () => {
    if (!validateRecipe()) {
      showNotification('error', lang === 'ar' ? 'الرجاء تعبئة الحقول المطلوبة' : 'Please fill required fields');
      return;
    }
    
    try {
      setSaving(true);
      const payload = {
        name: recipeName,
        ingredients: recipeIngredients.map(ing => ({
          type: ing.type,
          coffee_type: ing.type === 'coffee' ? ing.coffee_type : null,
          roast_level: ing.type === 'coffee' ? ing.roast_level : null,
          flavor_type: ing.type === 'flavor' ? ing.flavor_type : null,
          weight: ing.weight
        }))
      };

      if (editingRecipeId) {
        await api.put(`/api/products/update-recipe/${editingRecipeId}/`, payload, { timeout: 10000 });
        showNotification('success', lang === 'ar' ? 'تم تحديث الوصفة بنجاح!' : 'Recipe updated successfully!');
      } else {
        await api.post('/api/products/create-recipe/', payload, { timeout: 10000 });
        showNotification('success', lang === 'ar' ? 'تم حفظ الوصفة بنجاح!' : 'Recipe saved successfully!');
      }
      
      setRecipeName("");
      setRecipeIngredients([{ type: 'coffee', coffee_type: "", roast_level: "", flavor_type: "", weight: "" }]);
      setRecipeErrors({});
      setEditingRecipeId(null);
      
      await fetchInitialData();
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          (lang === 'ar' ? 'فشل في حفظ الوصفة' : 'Failed to save recipe');
      showNotification('error', errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleEditRecipe = (recipe) => {
    setEditingRecipeId(recipe.id);
    setRecipeName(recipe.name);
    
    const mappedIngredients = recipe.ingredients.map(ing => ({
      type: ing.flavor_type ? 'flavor' : 'coffee',
      coffee_type: ing.coffee_type || "",
      roast_level: ing.roast_level || "",
      flavor_type: ing.flavor_type || "",
      weight: ing.standard_weight_kg
    }));
    
    setRecipeIngredients(mappedIngredients);
    setShowSavedRecipes(false);
    setExpandedRecipeId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = useCallback(() => {
    setEditingRecipeId(null);
    setRecipeName("");
    setRecipeIngredients([{ type: 'coffee', coffee_type: "", roast_level: "", flavor_type: "", weight: "" }]);
  }, []);

  const handleRecipeItemChange = useCallback((idx, uniqueKey) => {
    const newIng = [...recipeIngredients];
    const selectedRoastedItem = roastedStock.find(r => 
      r.coffee_name === coffeeTypes.find(c => c.id === newIng[idx].coffee_type)?.name && 
      r.roast_level === newIng[idx].roast_level
    );
    
    if (selectedRoastedItem) {
      newIng[idx].coffee_type = selectedRoastedItem.coffee_type;
      newIng[idx].roast_level = selectedRoastedItem.roast_level;
    }
    setRecipeIngredients(newIng);
    const { [`ingredient_${idx}`]: _, ...rest } = recipeErrors;
    setRecipeErrors(rest);
  }, [recipeIngredients, roastedStock, coffeeTypes, recipeErrors]);

  // Production handlers
  const handleProduction = async () => {
    if (producingRef.current || producing) return;
    producingRef.current = true;

    try {
      if (!selectedRecipe || prodIngredients.length === 0) {
        showNotification('error', lang === 'ar' ? 'اختر وصفة أولاً' : 'Select a recipe first');
        return;
      }
      
      if (prodIngredients.some(ing => !ing.id)) { 
        showNotification('error', lang === 'ar' ? 'الرجاء اختيار جميع المكونات' : 'Please select all ingredients');
        return;
      }

      if (prodIngredients.some(ing => !ing.weight || isNaN(parseFloat(ing.weight)) || parseFloat(ing.weight) <= 0)) {
        showNotification('error', lang === 'ar' ? 'تأكد من إدخال أوزان صحيحة لكل المكونات' : 'Please enter valid weights for all ingredients');
        return;
      }

      const totalInput = prodIngredients.reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);
      const waste = parseFloat(productionWaste) || 0;
      if (waste < 0 || isNaN(waste)) {
        showNotification('error', lang === 'ar' ? 'الهالك يجب أن يكون رقم صحيح' : 'Waste must be a valid number');
        return;
      }
      if (waste > totalInput) {
        showNotification('error', lang === 'ar' ? 'الهالك لا يمكن أن يكون أكبر من إجمالي المدخلات' : 'Waste cannot exceed total input');
        return;
      }

      const stockIssues = [];
      prodIngredients.forEach((ing) => {
        const isFlavor = ing.type === 'flavor';
        const item = isFlavor 
          ? flavors.find(f => f.id === parseInt(ing.id))
          : roastedStock.find(r => r.id === parseInt(ing.id));

        if (!item) {
          stockIssues.push(`${ing.name}: ${lang === 'ar' ? 'غير موجود' : 'not found'}`);
          return;
        }
        
        const available = parseFloat(item.total_weight || 0);
        const requested = parseFloat(ing.weight || 0);
        
        if (requested > available) {
          stockIssues.push(
            `${ing.name}: ${lang === 'ar' ? 'مطلوب' : 'requested'} ${requested}kg, ${lang === 'ar' ? 'متوفر' : 'available'} ${available.toFixed(2)}kg`
          );
        }
      });
      
      if (stockIssues.length > 0) {
        showNotification('error', 
          `${lang === 'ar' ? 'رصيد غير كافٍ:' : 'Insufficient stock:'}\n${stockIssues.join('\n')}`
        );
        return;
      }

      setProducing(true);
      
      const formattedIngredients = prodIngredients.map(ing => ({
        type: ing.type,
        id: ing.id,
        weight: ing.weight
      }));
      
      const res = await api.post('/api/products/produce/', {
        blend_id: selectedRecipe.id,
        ingredients: formattedIngredients,
        waste_weight: productionWaste,
        month: selectedMonth,
        year: selectedYear,
      }, { timeout: 10000 });
      
      showNotification('success', 
        `${lang === 'ar' ? 'نجح الإنتاج! الوزن المنتج:' : 'Production successful! Produced:'} ${res.data.produced}kg`
      );

      setSelectedRecipe(null);
      setProdIngredients([]);
      setProductionWaste(0);
      
      await fetchInitialData();
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          (lang === 'ar' ? 'فشل الإنتاج أو رصيد غير كافٍ' : 'Production failed or insufficient inventory');
      showNotification('error', errorMessage);
    } finally {
      setProducing(false);
      producingRef.current = false;
    }
  };

  const updateProdWeight = useCallback((idx, val) => {
    setProdIngredients(prev => {
      const updated = [...prev];
      updated[idx].weight = val;
      return updated;
    });
  }, []);

  const removeProdIngredient = useCallback((idx) => {
    setProdIngredients(prev => prev.filter((_, i) => i !== idx));
  }, []);

  const addProdIngredient = useCallback(() => {
    setProdIngredients(prev => [...prev, { type: 'coffee', id: "", name: "", weight: "", stock: 0 }]);
  }, []);

  const updateProdIngredientType = useCallback((idx, type) => {
    setProdIngredients(prev => {
      const updated = [...prev];
      updated[idx].type = type;
      updated[idx].id = "";
      updated[idx].name = "";
      updated[idx].stock = 0;
      return updated;
    });
  }, []);

  const updateProdIngredientItem = useCallback((idx, id) => {
    setProdIngredients(prev => {
      const updated = [...prev];
      const type = updated[idx].type;
      
      if (type === 'flavor') {
        const f = flavors.find(x => x.id === parseInt(id));
        updated[idx].id = id;
        updated[idx].name = f ? f.name : "";
        updated[idx].stock = f ? parseFloat(f.total_weight) : 0;
      } else {
        const r = roastedStock.find(x => x.id === parseInt(id));
        updated[idx].id = id;
        updated[idx].name = r ? `${r.coffee_name} - ${r.roast_level}` : "";
        updated[idx].stock = r ? parseFloat(r.total_weight) : 0;
      }
      return updated;
    });
  }, [flavors, roastedStock]);

  const handleTargetWeightChange = useCallback((newTotal) => {
    setTargetTotalWeight(newTotal);
    const total = parseFloat(newTotal);
    
    if (!isNaN(total) && total > 0) {
      const updated = prodIngredients.map(ing => ({
        ...ing,
        weight: (total * (ing.ratio || 0)).toFixed(3)
      }));
      setProdIngredients(updated);
    }
  }, [prodIngredients]);

  // ── option builders ───────────────────────────────────────────────────────
  const typeOptions = useMemo(() => ([
    { value: 'coffee', label: `☕ ${lang === 'ar' ? 'بن محمص' : 'Roasted Bean'}` },
    { value: 'flavor', label: `🌸 ${lang === 'ar' ? 'نكهة' : 'Flavor'}` },
  ]), [lang]);

  const roastedOptions = useMemo(() => roastedStock.map(r => ({
    value: String(r.id),
    label: `${r.coffee_name} - ${r.roast_level} (${(parseFloat(r.total_weight || 0)).toFixed(2)}kg)`,
  })), [roastedStock]);

  const flavorOptions = useMemo(() => flavors.map(f => ({
    value: String(f.id),
    label: f.name,
  })), [flavors]);

  const recipeOptions = useMemo(() => savedRecipes.map(r => ({
    value: String(r.id),
    label: r.name,
  })), [savedRecipes]);

  const productionTotals = useMemo(() => {
    const totalIn = prodIngredients.reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);
    const waste = parseFloat(productionWaste) || 0;
    const safeWaste = !isNaN(waste) && waste > 0 ? waste : 0;
    const totalOut = Math.max(0, totalIn - safeWaste);
    return { totalIn, waste: safeWaste, totalOut };
  }, [prodIngredients, productionWaste]);

  // ── loading / error screens (unchanged) ──────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-6">
          <div className="relative w-24 h-24 mx-auto">
            <div className="absolute inset-0 border-4 border-[#3E2723]/20 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-[#556B2F] border-t-transparent rounded-full animate-spin"></div>
            <i className="fas fa-blender absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl text-[#556B2F]"></i>
          </div>
          <p className="text-lg font-bold text-gray-600">
            {lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-2xl border-2 border-red-100 p-10 max-w-md w-full text-center space-y-6">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center">
            <i className="fas fa-triangle-exclamation text-4xl text-red-600"></i>
          </div>
          <div>
            <h3 className="text-2xl font-black text-gray-900 mb-2">
              {lang === 'ar' ? 'حدث خطأ' : 'Error Occurred'}
            </h3>
            <p className="text-gray-600 font-medium">{error.message}</p>
          </div>
          <button
            onClick={fetchInitialData}
            className="w-full bg-gradient-to-r from-[#556B2F] to-[#6B8E23] hover:from-[#6B8E23] hover:to-[#556B2F] text-white font-bold py-4 px-6 rounded-2xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
          >
            <i className="fas fa-rotate-right"></i>
            <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Try Again'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 pb-24 text-[#1D1510] dark:text-white">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-4 right-4 z-50 px-6 py-4 rounded-2xl shadow-2xl transform transition-all duration-300 animate-slide-in">
          <div className={`flex items-center gap-4 ${
            notification.type === 'success' 
              ? 'bg-green-500' 
              : 'bg-red-500'
          } text-white rounded-2xl p-4`}>
            <i className={`fas ${
              notification.type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'
            } text-2xl`}></i>
            <div>
              <p className="font-black text-sm mb-1">
                {notification.type === 'success' 
                  ? (lang === 'ar' ? 'نجح!' : 'Success!') 
                  : (lang === 'ar' ? 'خطأ!' : 'Error!')}
              </p>
              <p className="text-sm font-semibold whitespace-pre-line">{notification.message}</p>
            </div>
            <button
              onClick={() => setNotification(null)}
              className="ml-auto w-8 h-8 rounded-lg hover:bg-white/20 flex items-center justify-center transition-all"
            >
              <i className="fas fa-times"></i>
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="mb-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-gradient-to-br from-[#3E2723] to-[#556B2F] rounded-2xl flex items-center justify-center shadow-xl">
              <i className="fas fa-blender text-white text-3xl"></i>
            </div>
            <div>
              <h1 className="text-4xl font-black text-[#3E2723] dark:text-white">
                {lang === 'ar' ? 'إدارة التوليفات' : 'Blend Management'}
              </h1>
              <p className="text-gray-500 dark:text-white/60 font-medium mt-1">
                {lang === 'ar' ? 'إنشاء وصفات وبدء الإنتاج' : 'Create recipes and start production'}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white border-2 border-gray-200 dark:border-white/10 rounded-xl px-4 py-2 font-bold outline-none focus:border-[#556B2F] dark:focus:border-[#556B2F]"
              >
                {months.map(m => (
                  <option key={m} value={m} className="text-gray-900 bg-white dark:bg-[#0A0B0D] dark:text-white">
                    {new Date(2000, m - 1).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long' })}
                  </option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                className="bg-white dark:bg-[#0A0B0D] text-gray-900 dark:text-white border-2 border-gray-200 dark:border-white/10 rounded-xl px-4 py-2 font-bold outline-none focus:border-[#556B2F] dark:focus:border-[#556B2F]"
              >
                {years.map(y => (
                  <option key={y} value={y} className="text-gray-900 bg-white dark:bg-[#0A0B0D] dark:text-white">{y}</option>
                ))}
              </select>
            </div>

            <button
              onClick={fetchInitialData}
              className="bg-white dark:bg-[#0A0B0D] hover:bg-gray-50 dark:hover:bg-white/5 border-2 border-gray-200 dark:border-white/10 text-gray-700 dark:text-white font-bold py-3 px-5 rounded-xl shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-300"
            >
              <i className="fas fa-rotate-right text-[#556B2F]"></i>
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-white dark:bg-[#0A0B0D] p-2 rounded-2xl shadow-lg border-2 border-gray-100 dark:border-white/10 gap-2 mb-8">
        <button 
          onClick={() => setActiveTab('recipe')} 
          className={`flex-1 py-5 rounded-xl font-black text-lg transition-all duration-300 ${
            activeTab === 'recipe' 
              ? 'bg-gradient-to-r from-[#3E2723] to-[#4E342E] text-white shadow-xl scale-105' 
              : 'text-gray-400 dark:text-white/60 hover:text-gray-600 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-white/5'
          }`}
        >
          <i className="fas fa-flask mr-2"></i>
          {lang === 'ar' ? 'إنشاء وصفة' : 'Create Recipe'}
        </button>
        
        <button 
          onClick={() => setActiveTab('production')} 
          className={`flex-1 py-5 rounded-xl font-black text-lg transition-all duration-300 ${
            activeTab === 'production' 
              ? 'bg-gradient-to-r from-[#556B2F] to-[#6B8E23] text-white shadow-xl scale-105' 
              : 'text-gray-400 dark:text-white/60 hover:text-gray-600 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-white/5'
          }`}
        >
          <i className="fas fa-industry mr-2"></i>
          {lang === 'ar' ? 'بدء إنتاج' : 'Start Production'}
        </button>
      </div>

      {activeTab === 'recipe' ? (
        <div className="space-y-8">
          {/* Recipe Form */}
          <div className="bg-white dark:bg-[#0A0B0D] p-8 rounded-3xl shadow-xl border-2 border-gray-100 dark:border-white/10">
            {editingRecipeId && (
              <div className="mb-6 p-4 bg-blue-50 border-2 border-blue-200 rounded-2xl flex items-center gap-3">
                <div className="bg-blue-500 text-white w-10 h-10 rounded-full flex items-center justify-center">
                  <i className="fas fa-pen-to-square"></i>
                </div>
                <div>
                  <p className="font-black text-blue-900">
                    {lang === 'ar' ? 'وضع التعديل' : 'Edit Mode'}
                  </p>
                  <p className="text-sm text-blue-700">
                    {lang === 'ar' ? 'تقوم بتحديث وصفة موجودة' : 'You are updating an existing recipe'}
                  </p>
                </div>
              </div>
            )}

            <div className="mb-8">
              <label className="block text-sm font-black text-gray-700 dark:text-white/80 mb-3 uppercase tracking-wide flex items-center gap-2">
                <i className="fas fa-tag text-[#556B2F]"></i>
                {lang === 'ar' ? 'اسم التوليفة' : 'Blend Name'}
                <span className="text-red-500">*</span>
              </label>
              <input 
                type="text" 
                value={recipeName}
                className={`w-full border-2 p-5 rounded-2xl outline-none text-xl font-bold transition-all duration-300 ${
                  recipeErrors.recipeName 
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/20 focus:border-red-600' 
                    : 'border-gray-200 dark:border-white/10 focus:border-[#556B2F] focus:shadow-lg focus:ring-4 focus:ring-[#556B2F]/10'
                }`}
                onChange={(e) => {
                  setRecipeName(e.target.value);
                  if (recipeErrors.recipeName) {
                    const { recipeName, ...rest } = recipeErrors;
                    setRecipeErrors(rest);
                  }
                }}
              />
              {recipeErrors.recipeName && (
                <p className="text-red-600 dark:text-red-400 text-sm font-semibold mt-2 flex items-center gap-2 animate-shake">
                  <i className="fas fa-circle-exclamation"></i>
                  {recipeErrors.recipeName}
                </p>
              )}
            </div>

            <div className="mb-6">
              <div className="flex items-center justify-between mb-4">
                <label className="block text-sm font-black text-gray-700 dark:text-white/80 uppercase tracking-wide flex items-center gap-2">
                  <i className="fas fa-layer-group text-[#556B2F]"></i>
                  {lang === 'ar' ? 'المكونات' : 'Ingredients'}
                </label>
                <span className="text-xs font-bold text-gray-500 dark:text-white/60 bg-gray-100 dark:bg-white/5 px-4 py-2 rounded-full">
                  {recipeIngredients.length} {lang === 'ar' ? 'مكونات' : 'items'}
                </span>
              </div>

              <div className="space-y-4">
                {recipeIngredients.map((ing, idx) => {
                  const hasError = recipeErrors[`ingredient_${idx}`] || recipeErrors[`weight_${idx}`];
                  
                  // current roasted item id for this ingredient
                  const currentRoastedId = roastedStock.find(r => 
                    r.coffee_name === coffeeTypes.find(c => c.id === ing.coffee_type)?.name && 
                    r.roast_level === ing.roast_level
                  )?.id || "";

                  return (
                    <div 
                      key={idx} 
                      className={`flex gap-3 p-5 rounded-2xl border-2 transition-all duration-300 ${
                        hasError 
                          ? 'border-red-300 bg-red-50 dark:bg-red-950/20 animate-shake' 
                          : 'border-gray-200 dark:border-white/10 bg-gradient-to-r from-gray-50 to-white dark:from-white/5 dark:to-white/5 hover:border-[#556B2F]/50 dark:hover:border-white/20 hover:shadow-md'
                      }`}
                    >
                      <div className="flex items-center justify-center w-12 h-12 bg-[#556B2F] text-white rounded-xl font-black text-lg flex-shrink-0">
                        {idx + 1}
                      </div>

                      <SearchableSelect
                        value={ing.type || 'coffee'}
                        onChange={(val) => {
                          const newIng = [...recipeIngredients];
                          newIng[idx].type = val;
                          newIng[idx].coffee_type = "";
                          newIng[idx].flavor_type = "";
                          newIng[idx].roast_level = "";
                          setRecipeIngredients(newIng);
                        }}
                        options={typeOptions}
                        searchPlaceholder={searchLabel}
                        className="w-44"
                      />

                      {/* Item selector */}
                      {ing.type === 'flavor' ? (
                        <SearchableSelect
                          value={String(ing.flavor_type)}
                          onChange={(val) => {
                            const newIng = [...recipeIngredients];
                            newIng[idx].flavor_type = val;
                            setRecipeIngredients(newIng);
                            const { [`ingredient_${idx}`]: _, ...rest } = recipeErrors;
                            setRecipeErrors(rest);
                          }}
                          options={flavorOptions}
                          placeholder={`-- ${lang === 'ar' ? 'اختر النكهة' : 'Select Flavor'} --`}
                          searchPlaceholder={searchLabel}
                          className={`flex-1 ${recipeErrors[`ingredient_${idx}`] ? 'ring-2 ring-red-400 rounded-xl' : ''}`}
                        />
                      ) : (
                        <SearchableSelect
                          value={String(currentRoastedId)}
                          onChange={(val) => handleRecipeItemChange(idx, val)}
                          options={roastedOptions}
                          placeholder={`-- ${lang === 'ar' ? 'اختر البن المحمص' : 'Select Roasted Coffee'} --`}
                          searchPlaceholder={searchLabel}
                          className={`flex-1 ${recipeErrors[`ingredient_${idx}`] ? 'ring-2 ring-red-400 rounded-xl' : ''}`}
                        />
                      )}

                      {/* Weight input */}
                      <div className="relative">
                        <input 
                          type="number" 
                          className={`w-32 border-2 p-3 rounded-xl text-center font-black text-lg bg-white transition-all ${
                            recipeErrors[`weight_${idx}`]
                              ? 'border-red-500 text-red-600'
                              : 'border-gray-200 hover:border-[#556B2F] text-[#556B2F]'
                          }`}
                          value={ing.weight}
                          onChange={(e) => {
                            const newIng = [...recipeIngredients];
                            newIng[idx].weight = e.target.value;
                            setRecipeIngredients(newIng);
                            const { [`weight_${idx}`]: _, ...rest } = recipeErrors;
                            setRecipeErrors(rest);
                          }}
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">KG</span>
                      </div>

                      {recipeIngredients.length > 1 && (
                        <button
                          onClick={() => setRecipeIngredients(recipeIngredients.filter((_, i) => i !== idx))}
                          className="w-12 h-12 rounded-xl bg-red-50 hover:bg-red-500 text-red-500 hover:text-white transition-all duration-300 flex items-center justify-center group"
                        >
                          <i className="fas fa-trash-can group-hover:scale-110 transition-transform"></i>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <button 
                onClick={() => setRecipeIngredients([...recipeIngredients, { type: 'coffee', coffee_type: "", roast_level: "", flavor_type: "", weight: "" }])} 
                className="mt-4 w-full text-[#556B2F] hover:text-white hover:bg-[#556B2F] font-bold flex items-center justify-center gap-2 bg-[#556B2F]/10 hover:bg-[#556B2F] px-6 py-4 rounded-xl transition-all duration-300 border-2 border-dashed border-[#556B2F]/30"
              >
                <i className="fas fa-circle-plus text-xl"></i> 
                {lang === 'ar' ? 'إضافة مكون آخر' : 'Add Another Ingredient'}
              </button>
            </div>

            <div className="flex gap-3">
              <button 
                onClick={handleSaveRecipe} 
                disabled={saving}
                className="flex-1 bg-gradient-to-r from-[#3E2723] to-[#4E342E] hover:from-[#4E342E] hover:to-[#3E2723] text-white py-5 rounded-2xl font-black text-xl shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-3"
              >
                {saving ? (
                  <>
                    <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>{lang === 'ar' ? 'جاري الحفظ...' : 'Saving...'}</span>
                  </>
                ) : (
                  <>
                    <i className={`fas ${editingRecipeId ? 'fa-pen-to-square' : 'fa-floppy-disk'}`}></i>
                    {editingRecipeId 
                      ? (lang === 'ar' ? 'تحديث الوصفة' : 'Update Recipe') 
                      : (lang === 'ar' ? 'حفظ الوصفة' : 'Create Recipe')}
                  </>
                )}
              </button>
              
              {editingRecipeId && (
                <button 
                  onClick={cancelEdit}
                  className="px-8 bg-gray-100 text-gray-600 hover:bg-gray-200 py-5 rounded-2xl font-bold transition-all"
                >
                  <i className="fas fa-times mr-2"></i>
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
              )}
            </div>
          </div>

          {/* Saved Recipes Section */}
          <div className="bg-white dark:bg-[#0A0B0D] rounded-3xl shadow-xl border-2 border-gray-100 dark:border-white/10 overflow-hidden">
            <button
              onClick={() => setShowSavedRecipes(!showSavedRecipes)}
              className="w-full p-6 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-white/5 transition-all"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center text-white">
                  <i className="fas fa-book text-xl"></i>
                </div>
                <div className="text-left">
                  <h3 className="font-black text-xl text-[#3E2723] dark:text-white">
                    {lang === 'ar' ? 'الوصفات المحفوظة' : 'Saved Recipes'}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-white/60">
                    {savedRecipes.length} {lang === 'ar' ? 'وصفة محفوظة' : 'recipes saved'}
                  </p>
                </div>
              </div>
              <i className={`fas fa-chevron-${showSavedRecipes ? 'up' : 'down'} text-2xl text-gray-400 transition-transform duration-300`}></i>
            </button>

            {showSavedRecipes && (
              <div className="p-6 pt-0 border-t-2 border-gray-100 dark:border-white/10">
                {savedRecipes.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="w-20 h-20 bg-gray-100 dark:bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
                      <i className="fas fa-inbox text-4xl text-gray-300"></i>
                    </div>
                    <p className="font-bold text-lg">
                      {lang === 'ar' ? 'لا توجد وصفات بعد' : 'No recipes created yet'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {savedRecipes.map(recipe => (
                      <div key={recipe.id} className="border-2 border-gray-200 dark:border-white/10 rounded-2xl overflow-hidden hover:border-[#556B2F] transition-all">
                        <button
                          onClick={() => setExpandedRecipeId(expandedRecipeId === recipe.id ? null : recipe.id)}
                          className="w-full p-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-white/5 transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-[#556B2F] text-white rounded-lg flex items-center justify-center font-black">
                              {recipe.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="text-left">
                              <p className="font-black text-[#3E2723] dark:text-white">{recipe.name}</p>
                              <p className="text-xs text-gray-500 dark:text-white/60">
                                {recipe.ingredients.length} {lang === 'ar' ? 'مكونات' : 'ingredients'}
                              </p>
                            </div>
                          </div>
                          <i className={`fas fa-chevron-${expandedRecipeId === recipe.id ? 'up' : 'down'} text-gray-400`}></i>
                        </button>

                        {expandedRecipeId === recipe.id && (
                          <div className="p-4 bg-gray-50 dark:bg-[#0A0B0D] border-t-2 border-gray-200 dark:border-white/10 space-y-3">
                            <div className="space-y-2">
                              {recipe.ingredients.map((ing, idx) => (
                                <div key={idx} className="flex items-center justify-between p-3 bg-white dark:bg-[#0A0B0D] rounded-lg border border-gray-200 dark:border-white/10">
                                  <div className="flex items-center gap-3">
                                    <span className="w-6 h-6 bg-[#556B2F] text-white rounded-full flex items-center justify-center text-xs font-bold">
                                      {idx + 1}
                                    </span>
                                    <span className="font-bold text-sm">
                                      {ing.flavor_type
                                        ? flavors.find(f => f.id === ing.flavor_type)?.name
                                        : `${coffeeTypes.find(c => c.id === ing.coffee_type)?.name} - ${ing.roast_level}`}
                                    </span>
                                  </div>
                                  <span className="font-black text-[#556B2F]">
                                    {ing.standard_weight_kg} kg
                                  </span>
                                </div>
                              ))}
                            </div>

                            <button
                              onClick={() => handleEditRecipe(recipe)}
                              className="w-full bg-[#3E2723] hover:bg-black text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
                            >
                              <i className="fas fa-pen-to-square"></i>
                              {lang === 'ar' ? 'تعديل هذه الوصفة' : 'Edit This Recipe'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Production Tab */
        <div className="space-y-8">
          <div className="bg-white dark:bg-[#0A0B0D] p-8 rounded-3xl shadow-xl border-2 border-gray-100 dark:border-white/10 space-y-6">
            <div>
              <label className="block text-sm font-black text-gray-700 dark:text-white/80 mb-3 uppercase tracking-wide">
                {lang === 'ar' ? 'اختر الوصفة' : 'Select Recipe'}
              </label>
              <SearchableSelect
                value={selectedRecipe ? String(selectedRecipe.id) : ""}
                onChange={(val) => {
                  const recipe = savedRecipes.find(r => r.id === parseInt(val));
                  setSelectedRecipe(recipe || null);

                  if (recipe) {
                    const totalStandard = recipe.ingredients.reduce(
                      (sum, i) => sum + parseFloat(i.standard_weight_kg || i.weight || 0),
                      0
                    );
                    setTargetTotalWeight(totalStandard);

                    const resolved = recipe.ingredients.map(ing => {
                      const stdWeight = parseFloat(ing.standard_weight_kg || ing.weight || 0);
                      const ratio = totalStandard > 0 ? (stdWeight / totalStandard) : 0;

                      if (ing.flavor_type) {
                        const f = flavors.find(x => x.id === ing.flavor_type);
                        return {
                          type: 'flavor',
                          id: String(ing.flavor_type),
                          name: f ? f.name : 'Unknown',
                          weight: String(stdWeight),
                          stock: f ? parseFloat(f.total_weight || 0) : 0,
                          ratio,
                        };
                      }

                      const greenCoffee = coffeeTypes.find(c => c.id === ing.coffee_type);
                      const rItem = roastedStock.find(r =>
                        r.coffee_name === greenCoffee?.name &&
                        r.roast_level === ing.roast_level
                      );

                      return {
                        type: 'coffee',
                        id: rItem ? String(rItem.id) : '',
                        name: `${greenCoffee?.name || 'Unknown'} - ${ing.roast_level}`,
                        weight: String(stdWeight),
                        stock: rItem ? parseFloat(rItem.total_weight || 0) : 0,
                        ratio,
                      };
                    });

                    setProdIngredients(resolved);
                  } else {
                    setProdIngredients([]);
                    setTargetTotalWeight("");
                    setProductionWaste(0);
                  }
                }}
                options={recipeOptions}
                placeholder={`-- ${lang === 'ar' ? 'اختر التوليفة للإنتاج' : 'Select Recipe to Produce'} --`}
                searchPlaceholder={searchLabel}
                className="w-full"
              />
            </div>

            {!selectedRecipe ? (
              <div className="text-center py-16 text-gray-400 dark:text-white/40">
                <i className="fas fa-box-open text-6xl mb-4 opacity-30"></i>
                <p className="font-bold text-lg">
                  {lang === 'ar' ? 'اختر وصفة لبدء الإنتاج' : 'Select a recipe to start production'}
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 bg-gray-50 dark:bg-white/5 rounded-2xl p-6 border-2 border-gray-100 dark:border-white/10">
                    <div className="flex items-center justify-between gap-4 mb-4">
                      <div>
                        <h3 className="text-xl font-black text-[#3E2723] dark:text-white">
                          {lang === 'ar' ? 'مكونات الإنتاج' : 'Production Ingredients'}
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-white/60 font-semibold">
                          {lang === 'ar'
                            ? 'يمكنك تعديل الكميات قبل الإنتاج'
                            : 'You can adjust quantities before producing'}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-gray-500 dark:text-white/60 bg-white dark:bg-[#0A0B0D] px-4 py-2 rounded-full border border-gray-200 dark:border-white/10">
                        {prodIngredients.length} {lang === 'ar' ? 'عنصر' : 'items'}
                      </span>
                    </div>

                    <div className="space-y-4">
                      {prodIngredients.map((ing, idx) => {
                        const isFlavor = ing.type === 'flavor';
                        const itemOptions = isFlavor ? flavorOptions : roastedOptions;

                        const currentItem = isFlavor
                          ? flavors.find(f => f.id === parseInt(ing.id))
                          : roastedStock.find(r => r.id === parseInt(ing.id));

                        const available = currentItem ? parseFloat(currentItem.total_weight || 0) : 0;
                        const requested = parseFloat(ing.weight || 0);
                        const shortage = !isNaN(requested) && requested > available;

                        return (
                          <div
                            key={idx}
                            className={`p-5 rounded-2xl border-2 transition-all duration-300 ${
                              shortage
                                ? 'border-red-300 bg-red-50 dark:bg-red-950/20'
                                : 'border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A0B0D]'}
                          `}
                          >
                            <div className="flex flex-col xl:flex-row gap-3 xl:items-center">
                              <div className="flex items-center justify-center w-12 h-12 bg-[#556B2F] text-white rounded-xl font-black text-lg flex-shrink-0">
                                {idx + 1}
                              </div>

                              <SearchableSelect
                                value={ing.type || 'coffee'}
                                onChange={(val) => updateProdIngredientType(idx, val)}
                                options={typeOptions}
                                searchPlaceholder={searchLabel}
                                className="w-44"
                              />

                              <SearchableSelect
                                value={String(ing.id || '')}
                                onChange={(val) => updateProdIngredientItem(idx, val)}
                                options={itemOptions}
                                placeholder={`-- ${lang === 'ar' ? 'اختر العنصر' : 'Select item'} --`}
                                searchPlaceholder={searchLabel}
                                className="flex-1"
                              />

                              <div className="flex items-center gap-3">
                                <div className="relative">
                                  <input
                                    type="number"
                                    value={ing.weight}
                                    onChange={(e) => updateProdWeight(idx, e.target.value)}
                                    className={`w-36 border-2 p-3 rounded-xl text-center font-black text-lg bg-white dark:bg-[#0A0B0D] outline-none transition-all ${
                                      shortage
                                        ? 'border-red-400 text-red-600 dark:text-red-400'
                                        : 'border-gray-200 dark:border-white/10 text-[#556B2F] dark:text-white'}
                                  `}
                                  />
                                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">KG</span>
                                </div>

                                <button
                                  onClick={() => removeProdIngredient(idx)}
                                  className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white transition-all duration-300 flex items-center justify-center"
                                  title={lang === 'ar' ? 'حذف' : 'Remove'}
                                >
                                  <i className="fas fa-trash-can"></i>
                                </button>
                              </div>
                            </div>

                            <div className="mt-3 flex items-center justify-between text-xs font-bold">
                              <div className="text-gray-500 dark:text-white/60">
                                {lang === 'ar' ? 'المتوفر:' : 'Available:'}
                                <span className={`ml-2 ${shortage ? 'text-red-600 dark:text-red-400' : 'text-[#556B2F]'}`}>
                                  {available.toFixed(2)} kg
                                </span>
                              </div>
                              {shortage && (
                                <div className="text-red-600 dark:text-red-400">
                                  {lang === 'ar' ? 'رصيد غير كافٍ' : 'Insufficient stock'}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      onClick={addProdIngredient}
                      className="mt-4 w-full text-[#556B2F] hover:text-white hover:bg-[#556B2F] font-bold flex items-center justify-center gap-2 bg-[#556B2F]/10 dark:bg-white/5 dark:hover:bg-white/10 px-6 py-4 rounded-xl transition-all duration-300 border-2 border-dashed border-[#556B2F]/30 dark:border-white/15"
                    >
                      <i className="fas fa-circle-plus text-xl"></i>
                      {lang === 'ar' ? 'إضافة مكون' : 'Add Ingredient'}
                    </button>
                  </div>

                  <div className="bg-gray-50 dark:bg-white/5 rounded-2xl p-6 border-2 border-gray-100 dark:border-white/10 space-y-5">
                    <div>
                      <label className="block text-sm font-black text-gray-700 dark:text-white/80 mb-3 uppercase tracking-wide">
                        {lang === 'ar' ? 'الوزن المستهدف (للتعديل النسبي)' : 'Target Total Weight (scale)'}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={targetTotalWeight}
                          onChange={(e) => handleTargetWeightChange(e.target.value)}
                          className="w-full border-2 border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A0B0D] p-4 rounded-2xl font-black text-lg outline-none focus:border-[#556B2F] dark:focus:border-[#556B2F]"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">KG</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-black text-gray-700 dark:text-white/80 mb-3 uppercase tracking-wide">
                        {lang === 'ar' ? 'الهالك' : 'Waste'}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={productionWaste}
                          onChange={(e) => setProductionWaste(e.target.value)}
                          className="w-full border-2 border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A0B0D] p-4 rounded-2xl font-black text-lg outline-none focus:border-[#556B2F] dark:focus:border-[#556B2F]"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">KG</span>
                      </div>
                    </div>

                    <div className="rounded-2xl border-2 border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A0B0D] p-5 space-y-3">
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-gray-500 dark:text-white/60 uppercase tracking-wider">
                            {lang === 'ar' ? 'إجمالي المدخلات' : 'Total Input'}
                          </span>
                          <span className="font-black text-[#556B2F]">{productionTotals.totalIn.toFixed(3)} kg</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-gray-500 dark:text-white/60 uppercase tracking-wider">
                            {lang === 'ar' ? 'الهالك' : 'Waste'}
                          </span>
                          <span className="font-black text-red-600 dark:text-red-400">-{productionTotals.waste.toFixed(3)} kg</span>
                        </div>
                        <div className="h-px bg-gray-100 dark:bg-white/10"></div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-gray-500 dark:text-white/60 uppercase tracking-wider">
                            {lang === 'ar' ? 'المخرجات المتوقعة' : 'Expected Output'}
                          </span>
                          <span className="font-black text-[#3E2723] dark:text-white text-lg">{productionTotals.totalOut.toFixed(3)} kg</span>
                        </div>
                      </>
                    </div>

                    <button
                      onClick={handleProduction}
                      disabled={producing || !selectedRecipe || prodIngredients.length === 0}
                      className="w-full bg-gradient-to-r from-[#556B2F] to-[#6B8E23] hover:from-[#6B8E23] hover:to-[#556B2F] text-white font-black py-5 rounded-2xl shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-3"
                    >
                      {producing ? (
                        <>
                          <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
                          <span>{lang === 'ar' ? 'جاري الإنتاج...' : 'Producing...'}</span>
                        </>
                      ) : (
                        <>
                          <i className="fas fa-industry"></i>
                          <span>{lang === 'ar' ? 'بدء الإنتاج' : 'Produce Blend'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes slide-in {
          from { opacity: 0; transform: translateX(100px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .animate-slide-in {
          animation: slide-in 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        .animate-shake {
          animation: shake 0.3s ease-in-out;
        }
      `}</style>
    </div>
  );
};

export default Blends;