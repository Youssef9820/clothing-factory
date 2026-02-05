import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import './RoastProcess.css';

const API_BASE = 'http://127.0.0.1:8000/api/products';

const RoastProcess = ({ lang }) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('recipe');
  
  // Data States
  const [blendedStock, setBlendedStock] = useState([]);
  const [flavorStock, setFlavorStock] = useState([]);
  const [savedRoastRecipes, setSavedRoastRecipes] = useState([]);
  const [allBlendNames, setAllBlendNames] = useState([]);

  // Loading and Error States
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [roasting, setRoasting] = useState(false);
  
  // Notification State
  const [notification, setNotification] = useState(null);

  // Recipe Form State
  const [recipeName, setRecipeName] = useState("");
  const [recipeIngredients, setRecipeIngredients] = useState([{ type: 'blended', id: '', weight: '' }]);
  const [recipeErrors, setRecipeErrors] = useState({});

  // Production State
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [roastLevel, setRoastLevel] = useState('medium');
  const [prodIngredients, setProdIngredients] = useState([]);
  const [outputWeight, setOutputWeight] = useState('');

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [blended, flavors, recipes, blendNames] = await Promise.all([
        axios.get(`${API_BASE}/blended-inventory/`, { timeout: 10000 }),
        axios.get(`${API_BASE}/flavors/`, { timeout: 10000 }),
        axios.get(`${API_BASE}/roast-recipes/`, { timeout: 10000 }),
        axios.get(`${API_BASE}/blends-list/`, { timeout: 10000 })
      ]);
      
      setBlendedStock(blended.data || []);
      setFlavorStock(flavors.data || []);
      setSavedRoastRecipes(recipes.data || []);
      setAllBlendNames(blendNames.data || []);
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          err.message || 
                          (lang === 'ar' ? 'فشل في تحميل البيانات' : 'Failed to load data');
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
    setTimeout(() => {
      setNotification(null);
    }, 5000);
  };

  const validateRecipe = () => {
    const errors = {};
    
    if (!recipeName.trim()) {
      errors.recipeName = lang === 'ar' ? 'الرجاء إدخال اسم الوصفة' : 'Please enter recipe name';
    }
    
    if (recipeIngredients.length === 0) {
      errors.ingredients = lang === 'ar' ? 'الرجاء إضافة مكون واحد على الأقل' : 'Please add at least one ingredient';
    }
    
    recipeIngredients.forEach((ing, idx) => {
      if (!ing.id) {
        errors[`ingredient_${idx}`] = lang === 'ar' ? 'اختر المكون' : 'Select ingredient';
      }
      if (!ing.weight || parseFloat(ing.weight) <= 0) {
        errors[`weight_${idx}`] = lang === 'ar' ? 'أدخل وزن صحيح' : 'Enter valid weight';
      }
    });
    
    setRecipeErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveRecipe = async () => {
    if (!validateRecipe()) {
      return;
    }
    
    try {
      setSaving(true);
      await axios.post(`${API_BASE}/create-roast-recipe/`, {
        name: recipeName,
        ingredients: recipeIngredients
      }, { timeout: 10000 });
      
      showNotification('success', lang === 'ar' ? 'تم حفظ وصفة التحميص بنجاح!' : 'Roast recipe saved successfully!');
      
      setRecipeName("");
      setRecipeIngredients([{ type: 'blended', id: '', weight: '' }]);
      setRecipeErrors({});
      
      await fetchInitialData();
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          (lang === 'ar' ? 'فشل في حفظ الوصفة' : 'Failed to save recipe');
      showNotification('error', errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleRoast = async (e) => {
    e.preventDefault();
    
    if (!selectedRecipe?.target_blend_name_id) {
      showNotification('error', lang === 'ar' ? 'الرجاء اختيار اسم المنتج النهائي' : 'Please select target product name');
      return;
    }
    
    if (!outputWeight || parseFloat(outputWeight) <= 0) {
      showNotification('error', lang === 'ar' ? 'الرجاء إدخال وزن الإنتاج' : 'Please enter output weight');
      return;
    }
    
    // Validate stock
    const stockIssues = [];
    prodIngredients.forEach((ing) => {
      const stockItem = (ing.type === 'blended' ? blendedStock : flavorStock).find(x => x.id === parseInt(ing.id));
      const available = stockItem ? parseFloat(stockItem.total_weight || 0) : 0;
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
    
    try {
      setRoasting(true);
      await axios.post(`${API_BASE}/roast/`, {
        blend_id: selectedRecipe.target_blend_name_id,
        roast_level: roastLevel,
        output_weight: outputWeight,
        ingredients: prodIngredients
      }, { timeout: 10000 });
      
      showNotification('success', 
        `${lang === 'ar' ? 'نجح التحميص! الوزن المحمص:' : 'Roasting successful! Roasted weight:'} ${outputWeight}kg`
      );
      
      setTimeout(() => {
        navigate('/roasted-inventory');
      }, 2000);
    } catch (err) {
      const errorMessage = err.response?.data?.error || 
                          err.response?.data?.message || 
                          (lang === 'ar' ? 'فشل التحميص' : 'Roasting failed');
      showNotification('error', errorMessage);
    } finally {
      setRoasting(false);
    }
  };

  const updateProdWeight = (idx, newWeight) => {
    const updated = [...prodIngredients];
    updated[idx].weight = newWeight;
    setProdIngredients(updated);
  };

  const addProdIngredient = () => {
    setProdIngredients([...prodIngredients, {
      type: 'blended',
      id: '',
      weight: '',
      name: ''
    }]);
  };

  const removeProdIngredient = (idx) => {
    setProdIngredients(prodIngredients.filter((_, i) => i !== idx));
  };

  const updateProdIngredientType = (idx, newType) => {
    const updated = [...prodIngredients];
    updated[idx].type = newType;
    updated[idx].id = '';
    updated[idx].name = '';
    setProdIngredients(updated);
  };

  const updateProdIngredientItem = (idx, itemId) => {
    const updated = [...prodIngredients];
    const currentType = updated[idx].type;
    
    const item = (currentType === 'blended' ? blendedStock : flavorStock).find(x => x.id === parseInt(itemId));
    updated[idx].id = itemId;
    updated[idx].name = item ? (item.blend_name || item.name) : '';
    setProdIngredients(updated);
  };

  // Calculations
  const totalInput = prodIngredients.reduce((sum, ing) => sum + parseFloat(ing.weight || 0), 0);
  const totalRawCost = prodIngredients.reduce((sum, ing) => {
    const item = (ing.type === 'blended' ? blendedStock : flavorStock).find(x => x.id === parseInt(ing.id));
    const totalWeight = item ? parseFloat(item.total_weight || 0) : 0;
    const totalValue = item ? parseFloat(item.total_value || 0) : 0;
    const price = totalWeight > 0 ? (totalValue / totalWeight) : 0;
    return sum + (price * parseFloat(ing.weight || 0));
  }, 0);
  const finalCostPerKg = outputWeight > 0 ? (totalRawCost / outputWeight).toFixed(2) : 0;
  const lossPercent = totalInput > 0 ? (((totalInput - parseFloat(outputWeight || 0)) / totalInput) * 100).toFixed(1) : 0;

  // Loading State
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[600px]">
        <div className="text-center space-y-4">
          <div className="relative w-24 h-24 mx-auto">
            <div className="absolute inset-0 border-4 border-[#3E2723]/20 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-[#556B2F] border-t-transparent rounded-full animate-spin"></div>
            <i className="fa-solid fa-fire absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl text-orange-600"></i>
          </div>
          <p className="text-lg font-bold text-gray-600">
            {lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}
          </p>
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[600px]">
        <div className="bg-white rounded-3xl shadow-2xl border-2 border-red-100 p-10 max-w-md w-full text-center space-y-6">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto">
            <i className="fa-solid fa-triangle-exclamation text-4xl text-red-600"></i>
          </div>
          <div>
            <h3 className="text-2xl font-black text-gray-900 mb-2">
              {lang === 'ar' ? 'حدث خطأ' : 'Error Occurred'}
            </h3>
            <p className="text-gray-600 font-medium">{error.message}</p>
          </div>
          <button
            onClick={fetchInitialData}
            className="w-full bg-gradient-to-r from-[#556B2F] to-[#6B8E23] hover:from-[#6B8E23] hover:to-[#556B2F] text-white font-bold py-4 px-6 rounded-2xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 flex items-center justify-center gap-3"
          >
            <i className="fa-solid fa-rotate-right"></i>
            <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Try Again'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 roast-container pb-20">
      {/* Notification Toast */}
      {notification && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className={`flex items-center gap-4 p-5 rounded-2xl shadow-2xl border-2 min-w-[300px] max-w-md ${
            notification.type === 'success' 
              ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-green-500' 
              : 'bg-gradient-to-r from-red-50 to-rose-50 border-red-500'
          }`}>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
              notification.type === 'success' 
                ? 'bg-green-500' 
                : 'bg-red-500'
            }`}>
              <i className={`fa-solid ${
                notification.type === 'success' ? 'fa-check' : 'fa-xmark'
              } text-white text-2xl`}></i>
            </div>
            <div className="flex-1">
              <p className={`font-black text-sm mb-1 ${
                notification.type === 'success' ? 'text-green-900' : 'text-red-900'
              }`}>
                {notification.type === 'success' 
                  ? (lang === 'ar' ? 'نجح!' : 'Success!') 
                  : (lang === 'ar' ? 'خطأ!' : 'Error!')}
              </p>
              <p className={`text-sm font-semibold whitespace-pre-line ${
                notification.type === 'success' ? 'text-green-700' : 'text-red-700'
              }`}>
                {notification.message}
              </p>
            </div>
            <button
              onClick={() => setNotification(null)}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                notification.type === 'success' 
                  ? 'hover:bg-green-100 text-green-600' 
                  : 'hover:bg-red-100 text-red-600'
              }`}
            >
              <i className="fa-solid fa-times"></i>
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-gradient-to-br from-orange-600 to-red-600 rounded-2xl flex items-center justify-center shadow-xl">
            <i className="fa-solid fa-fire text-white text-2xl"></i>
          </div>
          <div>
            <h1 className="text-3xl font-black text-[#3E2723]">
              {lang === 'ar' ? 'عملية التحميص' : 'Roasting Process'}
            </h1>
            <p className="text-sm text-gray-500 font-semibold mt-1">
              {lang === 'ar' ? 'إنشاء وصفات وبدء التحميص' : 'Create recipes and start roasting'}
            </p>
          </div>
        </div>
        
        <button
          onClick={fetchInitialData}
          className="bg-white hover:bg-gray-50 border-2 border-gray-200 text-gray-700 font-bold py-3 px-5 rounded-xl shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-300"
        >
          <i className="fa-solid fa-rotate-right text-orange-600"></i>
        </button>
      </div>

      {/* TABS */}
      <div className="flex bg-white p-2 rounded-2xl shadow-lg border-2 border-gray-100 gap-2">
        <button 
          onClick={() => setActiveTab('recipe')} 
          className={`flex-1 py-4 rounded-xl font-black text-lg transition-all duration-300 relative overflow-hidden ${
            activeTab === 'recipe' 
              ? 'bg-gradient-to-r from-[#3E2723] to-[#4E342E] text-white shadow-xl scale-105' 
              : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
          }`}
        >
          <span className="relative z-10 flex items-center justify-center gap-2">
            <i className="fa-solid fa-scroll"></i>
            {lang === 'ar' ? 'وصفة تحميص' : 'Roast Recipe'}
          </span>
          {activeTab === 'recipe' && (
            <div className="absolute inset-0 bg-white/10 animate-pulse"></div>
          )}
        </button>
        
        <button 
          onClick={() => setActiveTab('production')} 
          className={`flex-1 py-4 rounded-xl font-black text-lg transition-all duration-300 relative overflow-hidden ${
            activeTab === 'production' 
              ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-xl scale-105' 
              : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
          }`}
        >
          <span className="relative z-10 flex items-center justify-center gap-2">
            <i className="fa-solid fa-fire-flame-curved"></i>
            {lang === 'ar' ? 'بدء التحميص' : 'Start Roast'}
          </span>
          {activeTab === 'production' && (
            <div className="absolute inset-0 bg-white/10 animate-pulse"></div>
          )}
        </button>
      </div>

      {activeTab === 'recipe' ? (
        /* TAB 1: CREATE RECIPE */
        <div className="bg-white p-8 rounded-3xl shadow-2xl border-2 border-gray-100 tab-content">
          <div className="mb-8">
            <label className="block text-sm font-black text-gray-700 mb-2 uppercase tracking-wide">
              {lang === 'ar' ? 'اسم وصفة التحميص' : 'Roast Recipe Name'}
            </label>
<input 
  type="text" 
  placeholder=""
  className={`w-full border-3 p-5 rounded-2xl outline-none text-xl font-bold transition-all duration-300 ${
                recipeErrors.recipeName 
                  ? 'border-red-500 bg-red-50/50 focus:border-red-600' 
                  : 'border-gray-200 focus:border-orange-600 focus:shadow-lg'
              }`}
              value={recipeName}
              onChange={(e) => {
                setRecipeName(e.target.value);
                if (recipeErrors.recipeName) {
                  const { recipeName, ...rest } = recipeErrors;
                  setRecipeErrors(rest);
                }
              }}
            />
            {recipeErrors.recipeName && (
              <p className="text-red-600 text-sm font-semibold mt-2 flex items-center gap-2">
                <i className="fa-solid fa-circle-exclamation"></i>
                {recipeErrors.recipeName}
              </p>
            )}
          </div>

          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <label className="block text-sm font-black text-gray-700 uppercase tracking-wide">
                {lang === 'ar' ? 'المكونات' : 'Ingredients'}
              </label>
              <span className="text-xs font-bold text-gray-400 bg-gray-100 px-3 py-1 rounded-full">
                {recipeIngredients.length} {lang === 'ar' ? 'مكونات' : 'items'}
              </span>
            </div>

            <div className="space-y-4">
              {recipeIngredients.map((ing, idx) => {
                const hasError = recipeErrors[`ingredient_${idx}`] || recipeErrors[`weight_${idx}`];
                
                return (
                  <div 
                    key={idx} 
                    className={`flex gap-3 p-4 rounded-2xl border-2 transition-all duration-300 ${
                      hasError 
                        ? 'border-red-300 bg-red-50/30' 
                        : 'border-gray-100 bg-gradient-to-r from-gray-50 to-white hover:border-orange-600/30 hover:shadow-md'
                    }`}
                  >
                    {/* Type Selector */}
                    <select 
                      className="w-40 border-2 border-gray-200 p-3 rounded-xl text-xs font-black bg-white hover:border-orange-600 transition-all cursor-pointer"
                      value={ing.type}
                      onChange={(e) => {
                        let newIng = [...recipeIngredients];
                        newIng[idx].type = e.target.value;
                        newIng[idx].id = '';
                        setRecipeIngredients(newIng);
                      }}
                    >
<option value="blended">
  {lang === 'ar' ? ' بن متولف' : ' Raw Blend'}
</option>
                      <option value="flavor">
                        {lang === 'ar' ? ' نكهة' : ' Flavor'}
                      </option>
                    </select>

                    {/* Item Selector */}
                    <select 
                      className={`flex-1 border-2 p-3 rounded-xl font-semibold bg-white transition-all cursor-pointer ${
                        recipeErrors[`ingredient_${idx}`]
                          ? 'border-red-500'
                          : 'border-gray-200 hover:border-orange-600'
                      }`}
                      value={ing.id}
                      onChange={(e) => {
                        let newIng = [...recipeIngredients];
                        newIng[idx].id = e.target.value;
                        setRecipeIngredients(newIng);
                        
                        const { [`ingredient_${idx}`]: _, ...rest } = recipeErrors;
                        setRecipeErrors(rest);
                      }}
                    >
                      <option value="">
                        -- {lang === 'ar' ? 'اختر المكون' : 'Select Ingredient'} --
                      </option>
                      {(ing.type === 'blended' ? blendedStock : flavorStock).map(i => (
                        <option key={i.id} value={i.id}>
                          {i.blend_name || i.name}
                        </option>
                      ))}
                    </select>

                    {/* Weight Input */}
                    <div className="relative">
                      <input 
                        type="number" 
                        placeholder="0.00"
                        className={`w-32 border-2 p-3 rounded-xl text-center font-black text-lg bg-white transition-all ${
                          recipeErrors[`weight_${idx}`]
                            ? 'border-red-500 text-red-600'
                            : 'border-gray-200 hover:border-orange-600 text-orange-600'
                        }`}
                        value={ing.weight}
                        onChange={(e) => {
                          let newIng = [...recipeIngredients];
                          newIng[idx].weight = e.target.value;
                          setRecipeIngredients(newIng);
                          
                          const { [`weight_${idx}`]: _, ...rest } = recipeErrors;
                          setRecipeErrors(rest);
                        }}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">
                        KG
                      </span>
                    </div>

                    {/* Remove Button */}
                    {recipeIngredients.length > 1 && (
                      <button
                        onClick={() => {
                          setRecipeIngredients(recipeIngredients.filter((_, i) => i !== idx));
                        }}
                        className="w-12 h-12 rounded-xl bg-red-50 hover:bg-red-100 text-red-500 hover:text-red-600 transition-all duration-300 flex items-center justify-center group"
                      >
                        <i className="fa-solid fa-trash-can group-hover:scale-110 transition-transform"></i>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <button 
              onClick={() => setRecipeIngredients([...recipeIngredients, { type: 'blended', id: '', weight: '' }])} 
              className="mt-4 text-orange-600 hover:text-orange-700 font-bold flex items-center gap-2 bg-orange-600/5 hover:bg-orange-600/10 px-4 py-2 rounded-xl transition-all duration-300"
            >
              <i className="fa-solid fa-circle-plus text-xl"></i> 
              {lang === 'ar' ? 'إضافة مكون آخر' : 'Add Another Ingredient'}
            </button>
          </div>

          <button 
            onClick={handleSaveRecipe} 
            disabled={saving}
            className="w-full mt-8 bg-gradient-to-r from-[#3E2723] to-[#4E342E] hover:from-[#4E342E] hover:to-[#3E2723] text-white py-5 rounded-2xl font-black text-xl shadow-2xl hover:shadow-3xl transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-3"
          >
            {saving ? (
              <>
                <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>{lang === 'ar' ? 'جاري الحفظ...' : 'Saving...'}</span>
              </>
            ) : (
              <>
                <i className="fa-solid fa-floppy-disk"></i>
                {lang === 'ar' ? 'حفظ وصفة التحميص' : 'Save Roast Recipe'}
              </>
            )}
          </button>
        </div>
      ) : (
        /* TAB 2: ROAST PRODUCTION */
        <div className="bg-white p-8 rounded-3xl shadow-2xl border-2 border-gray-100 space-y-6 tab-content">
          <div>
            <label className="block text-sm font-black text-gray-700 mb-3 uppercase tracking-wide">
              {lang === 'ar' ? 'اختر الوصفة' : 'Select Recipe'}
            </label>
            <select 
              className="w-full border-3 border-gray-200 p-5 rounded-2xl font-bold text-[#3E2723] text-lg hover:border-orange-600 focus:border-orange-600 focus:shadow-lg transition-all duration-300 cursor-pointer bg-white"
              onChange={(e) => {
                const recipe = savedRoastRecipes.find(r => r.id === parseInt(e.target.value));
                setSelectedRecipe(recipe);
                if (recipe) {
                  setProdIngredients(recipe.ingredients.map(i => ({
                    type: i.type,
                    id: i.blended_item || i.flavor_type,
                    weight: i.standard_weight_kg,
                    name: i.name
                  })));
                } else {
                  setProdIngredients([]);
                  setOutputWeight('');
                }
              }}
              value={selectedRecipe?.id || ""}
            >
              <option value="">
                -- {lang === 'ar' ? 'اختر الوصفة للتحميص' : 'Select Recipe to Roast'} --
              </option>
              {savedRoastRecipes.map(r => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>

          {selectedRecipe && (
            <div className="space-y-8 production-form">
              {/* ROAST LEVEL SELECTOR */}
              <div className="space-y-4">
                <label className="block text-sm font-black text-gray-700 uppercase tracking-wide flex items-center gap-2">
                  <i className="fa-solid fa-temperature-three-quarters text-orange-600"></i>
                  {lang === 'ar' ? 'درجة التحميص' : 'Roast Level'}
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { id: 'light', name: lang === 'ar' ? 'فاتح' : 'Light', color: 'from-orange-200 to-orange-300', border: 'border-orange-400' },
                    { id: 'medium', name: lang === 'ar' ? 'وسط' : 'Medium', color: 'from-amber-600 to-orange-700', border: 'border-amber-700' },
                    { id: 'dark', name: lang === 'ar' ? 'غامق' : 'Dark', color: 'from-[#3E2723] to-black', border: 'border-black' },
                    { id: 'specialty', name: 'Specialty', color: 'from-purple-500 to-pink-500', border: 'border-purple-600' },
                  ].map(level => (
                    <button 
                      key={level.id} 
                      onClick={() => setRoastLevel(level.id)} 
                      className={`p-5 rounded-2xl font-black border-4 transition-all duration-300 ${
                        roastLevel === level.id 
                          ? `bg-gradient-to-br ${level.color} text-white ${level.border} scale-105 shadow-xl` 
                          : `bg-white text-gray-400 border-gray-200 hover:${level.border} hover:scale-105`
                      }`}
                    >
                      {level.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* PRODUCT NAME MAPPING */}
              <div className="space-y-3">
                <label className="block text-sm font-black text-gray-700 uppercase tracking-wide flex items-center gap-2">
                  <i className="fa-solid fa-tag text-orange-600"></i>
                  {lang === 'ar' ? 'اسم المنتج النهائي' : 'Target Product Name'}
                </label>
                <select 
                  className="w-full border-3 border-gray-200 p-4 rounded-2xl font-bold bg-white hover:border-orange-600 focus:border-orange-600 transition-all cursor-pointer"
                  value={selectedRecipe.target_blend_name_id || ''}
                  onChange={e => setSelectedRecipe({ ...selectedRecipe, target_blend_name_id: e.target.value })}
                >
                  <option value="">
                    -- {lang === 'ar' ? 'اختر المنتج' : 'Select Product'} --
                  </option>
                  {allBlendNames.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>

              {/* INGREDIENTS WITH ADD/EDIT */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-black text-gray-700 uppercase tracking-wide flex items-center gap-2">
                    <i className="fa-solid fa-list text-orange-600"></i>
                    {lang === 'ar' ? 'المكونات' : 'Ingredients'}
                  </label>
                  <button 
                    onClick={addProdIngredient}
                    className="text-xs bg-orange-600 hover:bg-orange-700 text-white font-bold px-5 py-2.5 rounded-full transition-all duration-300 transform hover:scale-105 shadow-lg"
                  >
                    <i className="fa-solid fa-plus mr-1"></i>
                    {lang === 'ar' ? 'إضافة مكون' : 'Add Item'}
                  </button>
                </div>

                <div className="space-y-3">
                  {prodIngredients.map((ing, i) => {
                    const stockItem = (ing.type === 'blended' ? blendedStock : flavorStock).find(x => x.id === parseInt(ing.id));
                    const available = stockItem ? parseFloat(stockItem.total_weight || 0) : 0;
                    const isOver = parseFloat(ing.weight || 0) > available;
                    const hasName = ing.name && ing.name.trim() !== '';

                    return (
                      <div 
                        key={i} 
                        className={`flex gap-3 items-center p-4 rounded-2xl border-2 transition-all duration-300 ${
                          isOver 
                            ? 'border-red-500 bg-red-50 shake' 
                            : 'border-gray-100 bg-white hover:border-orange-600/30 hover:shadow-md'
                        }`}
                      >
                        {!hasName ? (
                          <>
                            {/* Type Selector */}
                            <select 
                              className="w-40 border-2 border-blue-300 p-3 rounded-xl text-xs font-black bg-blue-50 hover:border-blue-500 transition-all cursor-pointer"
                              value={ing.type}
                              onChange={(e) => updateProdIngredientType(i, e.target.value)}
                            >
                              <option value="blended">
  {lang === 'ar' ? ' بن متولف' : ' Raw Blend'}
</option>
                              <option value="flavor">
                                {lang === 'ar' ? ' نكهة' : ' Flavor'}
                              </option>
                            </select>

                            {/* Item Selector */}
                            <select
                              className="flex-1 border-2 border-blue-300 p-3 rounded-xl font-bold bg-blue-50 hover:border-blue-500 focus:border-blue-500 transition-all cursor-pointer text-[#3E2723]"
                              value={ing.id}
                              onChange={(e) => updateProdIngredientItem(i, e.target.value)}
                            >
                              <option value="">
                                -- {lang === 'ar' ? 'اختر المكون' : 'Select Item'} --
                              </option>
                              {(ing.type === 'blended' ? blendedStock : flavorStock).map(item => (
                                <option key={item.id} value={item.id}>
                                  {item.blend_name || item.name}
                                </option>
                              ))}
                            </select>
                          </>
                        ) : (
                          <div className="flex-1 flex flex-col px-2">
                            <span className="font-black text-base text-[#3E2723]">
                              {ing.name}
                            </span>
                            <div className="flex justify-between text-[11px] font-bold mt-1">
                              <span className="text-gray-500">
                                {lang === 'ar' ? 'النوع: ' : 'Type: '}
                                <span className="text-orange-600">
  {ing.type === 'blended' ? (lang === 'ar' ? 'بن متولف' : 'Raw Blend') : (lang === 'ar' ? 'نكهة' : 'Flavor')}
</span>
                              </span>
                              <span className={isOver ? 'text-red-600 animate-pulse' : 'text-orange-600'}>
                                {lang === 'ar' ? 'المتوفر: ' : 'Stock: '} 
                                <span className="font-black">{available.toFixed(2)} kg</span>
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Weight Input */}
                        <div className="relative">
                          <input 
                            type="number"
                            value={ing.weight}
                            className={`w-28 border-2 p-3 rounded-xl text-center font-black text-lg transition-all duration-300 ${
                              isOver 
                                ? 'border-red-600 bg-red-50 text-red-600' 
                                : 'border-gray-200 hover:border-orange-600 text-orange-600 bg-white'
                            }`}
                            onChange={(e) => updateProdWeight(i, e.target.value)}
                          />
                          {isOver && (
                            <div className="absolute -top-10 right-0 bg-red-600 text-white text-[9px] font-bold px-3 py-1 rounded-lg animate-bounce shadow-lg whitespace-nowrap">
                              {lang === 'ar' ? '⚠️ رصيد غير كافٍ' : '⚠️ Low Stock'}
                            </div>
                          )}
                        </div>

                        {/* Remove Button */}
                        <button 
                          onClick={() => removeProdIngredient(i)}
                          className="w-12 h-12 rounded-xl bg-red-50 hover:bg-red-100 text-red-500 hover:text-red-600 transition-all duration-300 flex items-center justify-center group"
                        >
                          <i className="fa-solid fa-trash-can group-hover:scale-110 transition-transform"></i>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* OUTPUT & COST CALCULATOR */}
              <div className="bg-gradient-to-br from-[#3E2723] to-[#4E342E] p-8 rounded-3xl text-white grid grid-cols-1 md:grid-cols-2 gap-8 shadow-2xl">
                <div className="space-y-3">
                  <label className="font-black text-orange-300 uppercase text-xs tracking-widest flex items-center gap-2">
                    <i className="fa-solid fa-weight-scale"></i>
                    {lang === 'ar' ? 'الوزن المحمص الناتج' : 'Final Roasted Yield'}
                  </label>
                  <div className="relative">
<input 
  type="number" 
  className="w-full bg-white/10 p-5 rounded-3xl text-5xl font-black outline-none border-3 border-white/20 focus:border-orange-400 hover:bg-white/15 transition-all"
  value={outputWeight} 
  onChange={e => setOutputWeight(e.target.value)}
  placeholder=""
/>
                    <span className="absolute right-5 bottom-5 text-lg font-bold text-white/50">KG</span>
                  </div>
                </div>
                
                <div className="flex flex-col justify-center border-l border-white/10 pl-8">
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-bold opacity-60 uppercase tracking-wider">
                        {lang === 'ar' ? 'تكلفة الكيلو بعد التحميص' : 'Final Cost/kg'}
                      </p>
                      <p className="text-5xl font-black text-green-400 mt-2">
                        {finalCostPerKg} 
                        <small className="text-sm ml-2">EGP</small>
                      </p>
                    </div>
                    
                    <div className="bg-white/10 rounded-2xl p-4">
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold opacity-80">
                          {lang === 'ar' ? 'إجمالي المدخلات:' : 'Total Input:'}
                        </span>
                        <span className="font-black">{totalInput.toFixed(2)} kg</span>
                      </div>
                      <div className="flex justify-between text-sm mt-2">
                        <span className="font-semibold opacity-80">
                          {lang === 'ar' ? 'نسبة الفاقد:' : 'Loss %:'}
                        </span>
                        <span className="font-black text-orange-300">{lossPercent}%</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* SUBMIT BUTTON */}
              <button 
                onClick={handleRoast}
                disabled={roasting || !selectedRecipe?.target_blend_name_id || !outputWeight || prodIngredients.some(ing => {
                  if (!ing.name) return false;
                  const stockItem = (ing.type === 'blended' ? blendedStock : flavorStock).find(x => x.id === parseInt(ing.id));
                  const available = stockItem ? parseFloat(stockItem.total_weight || 0) : 0;
                  return parseFloat(ing.weight || 0) > available;
                }) || prodIngredients.some(ing => !ing.name)}
                className="w-full bg-gradient-to-r from-orange-600 to-red-600 hover:from-red-600 hover:to-orange-600 text-white py-6 rounded-2xl font-black text-xl shadow-2xl hover:shadow-3xl transform hover:scale-105 transition-all duration-300 disabled:bg-gray-400 disabled:cursor-not-allowed disabled:transform-none disabled:from-gray-400 disabled:to-gray-500 flex items-center justify-center gap-3"
              >
                {roasting ? (
                  <>
                    <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>{lang === 'ar' ? 'جاري التحميص...' : 'Roasting...'}</span>
                  </>
                ) : prodIngredients.some(ing => !ing.name) ? (
                  <>
                    <i className="fa-solid fa-hand-point-up"></i>
                    {lang === 'ar' ? 'الرجاء اختيار جميع المكونات' : 'Please Select All Items'}
                  </>
                ) : !selectedRecipe?.target_blend_name_id ? (
                  <>
                    <i className="fa-solid fa-tag"></i>
                    {lang === 'ar' ? 'الرجاء اختيار المنتج النهائي' : 'Select Target Product'}
                  </>
                ) : !outputWeight ? (
                  <>
                    <i className="fa-solid fa-weight-scale"></i>
                    {lang === 'ar' ? 'أدخل وزن الإنتاج' : 'Enter Output Weight'}
                  </>
                ) : prodIngredients.some(ing => {
                  const stockItem = (ing.type === 'blended' ? blendedStock : flavorStock).find(x => x.id === parseInt(ing.id));
                  const available = stockItem ? parseFloat(stockItem.total_weight || 0) : 0;
                  return parseFloat(ing.weight || 0) > available;
                }) ? (
                  <>
                    <i className="fa-solid fa-triangle-exclamation"></i>
                    {lang === 'ar' ? 'رصيد غير كافٍ' : 'Insufficient Stock'}
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-fire-flame-curved"></i>
                    {lang === 'ar' ? 'اعتماد ونقل للمخزن' : 'Authorize & Move to Shelf'}
                  </>
                )}
              </button>
            </div>
          )}

          {!selectedRecipe && (
            <div className="text-center py-20 text-gray-400">
              <i className="fa-solid fa-fire text-6xl mb-4 opacity-30"></i>
              <p className="font-bold text-lg">
                {lang === 'ar' ? 'اختر وصفة لبدء التحميص' : 'Select a recipe to start roasting'}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default RoastProcess;