import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './Blends.css';

const API_BASE = 'http://127.0.0.1:8000/api/products';

const Blends = ({ lang }) => {
  const [activeTab, setActiveTab] = useState('recipe');
  const [coffeeTypes, setCoffeeTypes] = useState([]);
  const [savedRecipes, setSavedRecipes] = useState([]);
  const [flavors, setFlavors] = useState([]);
  
  // Loading and Error States
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [producing, setProducing] = useState(false);
  
  // Notification State
  const [notification, setNotification] = useState(null);

  // Recipe Form State
  const [recipeName, setRecipeName] = useState("");
  const [recipeIngredients, setRecipeIngredients] = useState([{ type: 'coffee', coffee_type: "", flavor_type: "", weight: "" }]);
  const [recipeErrors, setRecipeErrors] = useState({});

  // Production State
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [productionWaste, setProductionWaste] = useState(0);
  const [prodIngredients, setProdIngredients] = useState([]);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [typesRes, blendsRes, flavorsRes] = await Promise.all([
        axios.get(`${API_BASE}/green-coffee/`, { timeout: 10000 }),
        axios.get(`${API_BASE}/blends-list/`, { timeout: 10000 }),
        axios.get(`${API_BASE}/flavors/`, { timeout: 10000 })
      ]);
      
      setCoffeeTypes(typesRes.data || []);
      setSavedRecipes(blendsRes.data || []);
      setFlavors(flavorsRes.data || []);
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

  const validateRecipe = () => {
    const errors = {};
    
    if (!recipeName.trim()) {
      errors.recipeName = lang === 'ar' ? 'الرجاء إدخال اسم التوليفة' : 'Please enter blend name';
    }
    
    if (recipeIngredients.length === 0) {
      errors.ingredients = lang === 'ar' ? 'الرجاء إضافة مكون واحد على الأقل' : 'Please add at least one ingredient';
    }
    
    recipeIngredients.forEach((ing, idx) => {
      if (ing.type === 'coffee' && !ing.coffee_type) {
        errors[`ingredient_${idx}`] = lang === 'ar' ? 'اختر نوع البن' : 'Select coffee type';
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
  };

  const handleSaveRecipe = async () => {
    if (!validateRecipe()) {
      return;
    }
    
    try {
      setSaving(true);
      await axios.post(`${API_BASE}/create-recipe/`, {
        name: recipeName,
        ingredients: recipeIngredients
      }, { timeout: 10000 });
      
      // Success notification
      showNotification('success', lang === 'ar' ? 'تم حفظ الوصفة بنجاح!' : 'Recipe saved successfully!');
      
      // Reset form
      setRecipeName("");
      setRecipeIngredients([{ type: 'coffee', coffee_type: "", flavor_type: "", weight: "" }]);
      setRecipeErrors({});
      
      // Refresh data
      await fetchInitialData();
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          (lang === 'ar' ? 'فشل في حفظ الوصفة' : 'Failed to save recipe');
      showNotification('error', errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleProduction = async () => {
    if (!selectedRecipe || prodIngredients.length === 0) return;
    
    // Check for unselected items
    if (prodIngredients.some(ing => !ing.coffee_type_name)) {
      showNotification('error', lang === 'ar' ? 'الرجاء اختيار جميع المكونات' : 'Please select all ingredients');
      return;
    }
    
    // Check for stock issues with detailed validation
    const stockIssues = [];
    
    prodIngredients.forEach((ing, idx) => {
      const isFlavor = ing.type === 'flavor';
      const type = isFlavor 
        ? flavors.find(f => f.id === parseInt(ing.flavor_type))
        : coffeeTypes.find(t => t.id === parseInt(ing.coffee_type));
      
      if (!type) {
        stockIssues.push(`${ing.coffee_type_name}: ${lang === 'ar' ? 'غير موجود' : 'not found'}`);
        return;
      }
      
      const available = parseFloat(type.total_weight || type.stock || 0);
      const requested = parseFloat(ing.weight || 0);
      
      if (requested > available) {
        stockIssues.push(
          `${ing.coffee_type_name}: ${lang === 'ar' ? 'مطلوب' : 'requested'} ${requested}kg, ${lang === 'ar' ? 'متوفر' : 'available'} ${available.toFixed(2)}kg`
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
      setProducing(true);
      
      // Format ingredients properly for backend
      const formattedIngredients = prodIngredients.map(ing => {
        if (ing.type === 'flavor') {
          return {
            type: 'flavor',
            flavor_type: ing.flavor_type,
            weight: ing.weight
          };
        } else {
          return {
            type: 'coffee',
            coffee_type: ing.coffee_type,
            weight: ing.weight
          };
        }
      });
      
      const res = await axios.post(`${API_BASE}/produce/`, {
        blend_id: selectedRecipe.id,
        ingredients: formattedIngredients,
        waste_weight: productionWaste
      }, { timeout: 10000 });
      
      showNotification('success', 
        `${lang === 'ar' ? 'نجح الإنتاج! الوزن المنتج:' : 'Production successful! Produced:'} ${res.data.produced_weight}kg`
      );
      
      // Reset production form
      setSelectedRecipe(null);
      setProdIngredients([]);
      setProductionWaste(0);
      
      // Refresh data
      await fetchInitialData();
    } catch (err) {
      const errorMessage = err.response?.data?.message || 
                          (lang === 'ar' ? 'فشل الإنتاج أو رصيد غير كافٍ' : 'Production failed or insufficient inventory');
      showNotification('error', errorMessage);
    } finally {
      setProducing(false);
    }
  };

  const showNotification = (type, message) => {
    setNotification({ type, message });
    // Auto-hide after 5 seconds
    setTimeout(() => {
      setNotification(null);
    }, 5000);
  };

  const updateProdWeight = (idx, newWeight) => {
    const updated = [...prodIngredients];
    updated[idx].weight = newWeight;
    setProdIngredients(updated);
  };

  const removeProdIngredient = (idx) => {
    setProdIngredients(prodIngredients.filter((_, i) => i !== idx));
  };

  const addProdIngredient = () => {
    setProdIngredients([...prodIngredients, { 
      type: 'coffee',
      coffee_type: "", 
      flavor_type: "",
      coffee_type_name: "", 
      weight: "" 
    }]);
  };

  const updateProdIngredientType = (idx, newType) => {
    const updated = [...prodIngredients];
    updated[idx].type = newType;
    updated[idx].coffee_type = "";
    updated[idx].flavor_type = "";
    updated[idx].coffee_type_name = "";
    setProdIngredients(updated);
  };

  const updateProdIngredientItem = (idx, itemId) => {
    const updated = [...prodIngredients];
    const currentType = updated[idx].type || 'coffee';
    
    if (currentType === 'flavor') {
      updated[idx].flavor_type = itemId;
      const selectedFlavor = flavors.find(f => f.id === parseInt(itemId));
      updated[idx].coffee_type_name = selectedFlavor ? selectedFlavor.name : "";
    } else {
      updated[idx].coffee_type = itemId;
      const selectedType = coffeeTypes.find(t => t.id === parseInt(itemId));
      updated[idx].coffee_type_name = selectedType ? selectedType.name : "";
    }
    setProdIngredients(updated);
  };

  // Loading State
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[600px]">
        <div className="text-center space-y-4">
          <div className="relative w-24 h-24 mx-auto">
            <div className="absolute inset-0 border-4 border-[#3E2723]/20 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-[#556B2F] border-t-transparent rounded-full animate-spin"></div>
            <i className="fa-solid fa-blender absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl text-[#556B2F]"></i>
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
    <div className="space-y-6 blends-container">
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
          <div className="w-14 h-14 bg-gradient-to-br from-[#3E2723] to-[#4E342E] rounded-2xl flex items-center justify-center shadow-xl">
            <i className="fa-solid fa-blender text-white text-2xl"></i>
          </div>
          <div>
            <h1 className="text-3xl font-black text-[#3E2723]">
              {lang === 'ar' ? 'إدارة التوليفات' : 'Blend Management'}
            </h1>
            <p className="text-sm text-gray-500 font-semibold mt-1">
              {lang === 'ar' ? 'إنشاء وصفات وبدء الإنتاج' : 'Create recipes and start production'}
            </p>
          </div>
        </div>
        
        <button
          onClick={fetchInitialData}
          className="bg-white hover:bg-gray-50 border-2 border-gray-200 text-gray-700 font-bold py-3 px-5 rounded-xl shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-300"
        >
          <i className="fa-solid fa-rotate-right text-[#556B2F]"></i>
        </button>
      </div>

      {/* TABS */}
      <div className="flex bg-white p-2 rounded-2xl shadow-lg border-2 border-gray-100 gap-2">
        <button 
          onClick={() => setActiveTab('recipe')} 
          className={`flex-1 py-4 rounded-xl font-black text-lg transition-all duration-300 relative overflow-hidden group ${
            activeTab === 'recipe' 
              ? 'bg-gradient-to-r from-[#3E2723] to-[#4E342E] text-white shadow-xl scale-105' 
              : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
          }`}
        >
          <span className="relative z-10 flex items-center justify-center gap-2">
            <i className="fa-solid fa-flask"></i>
            {lang === 'ar' ? 'إنشاء وصفة' : 'Create Recipe'}
          </span>
          {activeTab === 'recipe' && (
            <div className="absolute inset-0 bg-white/10 animate-pulse"></div>
          )}
        </button>
        
        <button 
          onClick={() => setActiveTab('production')} 
          className={`flex-1 py-4 rounded-xl font-black text-lg transition-all duration-300 relative overflow-hidden group ${
            activeTab === 'production' 
              ? 'bg-gradient-to-r from-[#556B2F] to-[#6B8E23] text-white shadow-xl scale-105' 
              : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
          }`}
        >
          <span className="relative z-10 flex items-center justify-center gap-2">
            <i className="fa-solid fa-industry"></i>
            {lang === 'ar' ? 'بدء إنتاج' : 'Start Production'}
          </span>
          {activeTab === 'production' && (
            <div className="absolute inset-0 bg-white/10 animate-pulse"></div>
          )}
        </button>
      </div>

      {activeTab === 'recipe' ? (
        /* RECIPE TEMPLATE TAB */
        <div className="bg-white p-8 rounded-3xl shadow-2xl border-2 border-gray-100 tab-content">
          <div className="mb-8">
            <label className="block text-sm font-black text-gray-700 mb-2 uppercase tracking-wide">
              {lang === 'ar' ? 'اسم التوليفة' : 'Blend Name'}
            </label>
            <input 
              type="text" 
              value={recipeName}
              placeholder={lang === 'ar' ? 'مثال: مزيج البرازيل الخاص...' : 'Example: Special Brazil Blend...'}
              className={`w-full border-3 p-5 rounded-2xl outline-none text-xl font-bold transition-all duration-300 ${
                recipeErrors.recipeName 
                  ? 'border-red-500 bg-red-50/50 focus:border-red-600' 
                  : 'border-gray-200 focus:border-[#556B2F] focus:shadow-lg'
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
                        : 'border-gray-100 bg-gradient-to-r from-gray-50 to-white hover:border-[#556B2F]/30 hover:shadow-md'
                    }`}
                  >
                    {/* Type Selector */}
                    <select 
                      className="w-32 border-2 border-gray-200 p-3 rounded-xl text-xs font-black bg-white hover:border-[#556B2F] transition-all cursor-pointer"
                      value={ing.type || 'coffee'}
                      onChange={(e) => {
                        let newIng = [...recipeIngredients];
                        newIng[idx].type = e.target.value;
                        newIng[idx].coffee_type = "";
                        newIng[idx].flavor_type = "";
                        setRecipeIngredients(newIng);
                      }}
                    >
                      <option value="coffee">
                        {lang === 'ar' ? '☕ بن' : '☕ Bean'}
                      </option>
                      <option value="flavor">
                        {lang === 'ar' ? '🌸 نكهة' : '🌸 Flavor'}
                      </option>
                    </select>

                    {/* Item Selector */}
                    <select 
                      className={`flex-1 border-2 p-3 rounded-xl font-semibold bg-white transition-all cursor-pointer ${
                        recipeErrors[`ingredient_${idx}`]
                          ? 'border-red-500'
                          : 'border-gray-200 hover:border-[#556B2F]'
                      }`}
                      value={ing.type === 'flavor' ? ing.flavor_type : ing.coffee_type}
                      onChange={(e) => {
                        let newIng = [...recipeIngredients];
                        if (ing.type === 'flavor') newIng[idx].flavor_type = e.target.value;
                        else newIng[idx].coffee_type = e.target.value;
                        setRecipeIngredients(newIng);
                        
                        // Clear error
                        const { [`ingredient_${idx}`]: _, ...rest } = recipeErrors;
                        setRecipeErrors(rest);
                      }}
                    >
                      <option value="">
                        -- {lang === 'ar' ? 'اختر الصنف' : 'Select Item'} --
                      </option>
                      {ing.type === 'flavor' 
                        ? flavors.map(f => <option key={f.id} value={f.id}>{f.name}</option>)
                        : coffeeTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)
                      }
                    </select>

                    {/* Weight Input */}
                    <div className="relative">
                      <input 
                        type="number" 
                        placeholder="0.00" 
                        className={`w-32 border-2 p-3 rounded-xl text-center font-black text-lg bg-white transition-all ${
                          recipeErrors[`weight_${idx}`]
                            ? 'border-red-500 text-red-600'
                            : 'border-gray-200 hover:border-[#556B2F] text-[#556B2F]'
                        }`}
                        value={ing.weight}
                        onChange={(e) => {
                          let newIng = [...recipeIngredients];
                          newIng[idx].weight = e.target.value;
                          setRecipeIngredients(newIng);
                          
                          // Clear error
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
              onClick={() => setRecipeIngredients([...recipeIngredients, { type: 'coffee', coffee_type: "", flavor_type: "", weight: "" }])} 
              className="mt-4 text-[#556B2F] hover:text-[#6B8E23] font-bold flex items-center gap-2 bg-[#556B2F]/5 hover:bg-[#556B2F]/10 px-4 py-2 rounded-xl transition-all duration-300"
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
                {lang === 'ar' ? 'حفظ الوصفة' : 'Save Recipe Template'}
              </>
            )}
          </button>
        </div>
      ) : (
        /* PRODUCTION TAB */
        <div className="bg-white p-8 rounded-3xl shadow-2xl border-2 border-gray-100 space-y-6 tab-content">
          <div>
            <label className="block text-sm font-black text-gray-700 mb-3 uppercase tracking-wide">
              {lang === 'ar' ? 'اختر الوصفة' : 'Select Recipe'}
            </label>
            <select 
              className="w-full border-3 border-gray-200 p-5 rounded-2xl font-bold text-[#3E2723] text-lg hover:border-[#556B2F] focus:border-[#556B2F] focus:shadow-lg transition-all duration-300 cursor-pointer bg-white"
              onChange={(e) => {
                const recipe = savedRecipes.find(r => r.id === parseInt(e.target.value));
                setSelectedRecipe(recipe);
                if (recipe) {
                  // Only load the recipe's ingredients, don't add a new empty one
                  setProdIngredients(recipe.ingredients.map(ing => ({
                    coffee_type: ing.coffee_type,
                    coffee_type_name: ing.coffee_type_name,
                    weight: ing.standard_weight_kg,
                    type: 'coffee' // Default type for existing recipe ingredients
                  })));
                } else {
                  // Clear ingredients if no recipe selected
                  setProdIngredients([]);
                }
              }}
              value={selectedRecipe?.id || ""}
            >
              <option value="">
                -- {lang === 'ar' ? 'اختر التوليفة للإنتاج' : 'Select Recipe to Produce'} --
              </option>
              {savedRecipes.map(r => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>

          {selectedRecipe && (
            <div className="p-6 bg-gradient-to-br from-gray-50 to-white rounded-2xl border-2 border-dashed border-gray-300 production-form">
              <div className="flex justify-between items-center mb-6">
                <h3 className="font-black text-[#3E2723] text-xl flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-[#556B2F] to-[#6B8E23] rounded-xl flex items-center justify-center">
                    <i className="fa-solid fa-edit text-white"></i>
                  </div>
                  {lang === 'ar' ? 'تعديل مكونات الإنتاج' : 'Edit Production Batch'}
                </h3>
                <button 
                  onClick={addProdIngredient} 
                  className="text-xs bg-[#3E2723] hover:bg-black text-white font-bold px-5 py-2.5 rounded-full transition-all duration-300 transform hover:scale-105 shadow-lg"
                >
                  <i className="fa-solid fa-plus mr-1"></i>
                  {lang === 'ar' ? 'إضافة صنف' : 'Add Item'}
                </button>
              </div>
              
              {/* EDITABLE INGREDIENTS LIST */}
              <div className="space-y-3 mb-6">
                {prodIngredients.map((ing, i) => {
                  // Handle both coffee types and flavors
                  const isFlavor = ing.type === 'flavor';
                  const type = isFlavor 
                    ? flavors.find(f => f.id === parseInt(ing.flavor_type))
                    : coffeeTypes.find(t => t.id === parseInt(ing.coffee_type));
                  
                  const available = type ? parseFloat(type.total_weight || type.stock || 0) : 0;
                  const currentPrice = (type && available > 0) 
                    ? (parseFloat(type.total_value || type.cost || 0) / available).toFixed(2) 
                    : "0.00";
                  
                  // Only show stock warning if item is selected AND weight exceeds stock
                  const isOverStock = ing.coffee_type_name && parseFloat(ing.weight || 0) > available;

                  return (
                    <div 
                      key={i} 
                      className={`flex gap-3 items-center p-4 rounded-2xl shadow-sm border-2 transition-all duration-300 ${
                        isOverStock 
                          ? 'border-red-500 bg-red-50 shake' 
                          : 'border-gray-100 bg-white hover:border-[#556B2F]/30 hover:shadow-md'
                      }`}
                    >
                      {/* Coffee Type Selector or Name Display */}
                      {!ing.coffee_type_name ? (
                        // Show type + item selector for new items
                        <>
                          <select 
                            className="w-32 border-2 border-blue-300 p-3 rounded-xl text-xs font-black bg-blue-50 hover:border-blue-500 transition-all cursor-pointer"
                            value={ing.type || 'coffee'}
                            onChange={(e) => updateProdIngredientType(i, e.target.value)}
                          >
                            <option value="coffee">
                              {lang === 'ar' ? '☕ بن' : '☕ Bean'}
                            </option>
                            <option value="flavor">
                              {lang === 'ar' ? '🌸 نكهة' : '🌸 Flavor'}
                            </option>
                          </select>

                          <select
                            className="flex-1 border-2 border-blue-300 p-3 rounded-xl font-bold bg-blue-50 hover:border-blue-500 focus:border-blue-500 transition-all cursor-pointer text-[#3E2723]"
                            value={ing.type === 'flavor' ? ing.flavor_type : ing.coffee_type}
                            onChange={(e) => updateProdIngredientItem(i, e.target.value)}
                          >
                            <option value="">
                              -- {lang === 'ar' ? 'اختر الصنف' : 'Select Item'} --
                            </option>
                            {ing.type === 'flavor' 
                              ? flavors.map(f => <option key={f.id} value={f.id}>{f.name}</option>)
                              : coffeeTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)
                            }
                          </select>
                        </>
                      ) : (
                        // Show name for existing items
                        <div className="flex-1 flex flex-col px-2">
                          <span className="font-black text-base text-[#3E2723]">
                            {ing.coffee_type_name}
                          </span>
                          <div className="flex justify-between text-[11px] font-bold mt-1">
                            <span className="text-gray-500">
                              {lang === 'ar' ? 'التكلفة: ' : 'Cost: '}
                              <span className="text-[#3E2723]">{currentPrice} EGP/kg</span>
                            </span>
                            <span className={isOverStock ? 'text-red-600 animate-pulse' : 'text-[#556B2F]'}>
                              {lang === 'ar' ? 'المتوفر: ' : 'Stock: '} 
                              <span className="font-black">{available.toFixed(2)} kg</span>
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="relative">
                        <input 
                          type="number" 
                          value={ing.weight}
                          className={`w-28 border-2 p-3 rounded-xl text-center font-black text-lg transition-all duration-300 ${
                            isOverStock 
                              ? 'border-red-600 bg-red-50 text-red-600' 
                              : 'border-gray-200 hover:border-[#556B2F] text-[#556B2F] bg-white'
                          }`}
                          onChange={(e) => updateProdWeight(i, e.target.value)}
                        />
                        {isOverStock && (
                          <div className="absolute -top-10 right-0 bg-red-600 text-white text-[9px] font-bold px-3 py-1 rounded-lg animate-bounce shadow-lg whitespace-nowrap">
                            {lang === 'ar' ? '⚠️ رصيد غير كافٍ' : '⚠️ Low Stock'}
                          </div>
                        )}
                      </div>
                      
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

              {/* PRODUCTION CALCULATOR */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-white rounded-3xl border-2 border-[#556B2F]/20 shadow-inner">
                <div className="space-y-3">
                  <label className="font-black text-[#3E2723] block text-sm uppercase tracking-wide">
                    {lang === 'ar' ? '🔥 وزن الهالك / الفاقد' : '🔥 Waste / Loss Weight'}
                  </label>
                  <div className="relative">
                    <input 
                      type="number" 
                      value={productionWaste}
                      className="w-full border-3 border-orange-300 p-5 rounded-2xl text-2xl font-black text-orange-600 outline-none focus:border-orange-500 bg-orange-50/50 hover:bg-orange-50 transition-all duration-300"
                      onChange={(e) => setProductionWaste(e.target.value)}
                      placeholder="0.00"
                    />
                    <span className="absolute right-5 top-1/2 -translate-y-1/2 font-black text-orange-400 text-sm">
                      KG
                    </span>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-[#556B2F] to-[#6B8E23] text-white p-6 rounded-2xl space-y-3 shadow-2xl">
                  {(() => {
                    const totalInput = prodIngredients.reduce((sum, ing) => sum + parseFloat(ing.weight || 0), 0);
                    const finalWeight = totalInput - parseFloat(productionWaste || 0);
                    const wastePercent = totalInput > 0 ? ((productionWaste / totalInput) * 100).toFixed(1) : 0;

                    const totalRawCost = prodIngredients.reduce((sum, ing) => {
                      const isFlavor = ing.type === 'flavor';
                      const type = isFlavor 
                        ? flavors.find(f => f.id === parseInt(ing.flavor_type))
                        : coffeeTypes.find(t => t.id === parseInt(ing.coffee_type));
                      
                      const totalWeight = type ? parseFloat(type.total_weight || type.stock || 0) : 0;
                      const totalValue = type ? parseFloat(type.total_value || type.cost || 0) : 0;
                      const avgPrice = totalWeight > 0 ? (totalValue / totalWeight) : 0;
                      
                      return sum + (avgPrice * parseFloat(ing.weight || 0));
                    }, 0);
                    const finalPricePerKg = finalWeight > 0 ? (totalRawCost / finalWeight).toFixed(2) : 0;

                    return (
                      <>
                        <div className="flex justify-between border-b border-white/20 pb-2 text-xs opacity-80">
                          <span>{lang === 'ar' ? 'إجمالي تكلفة المواد' : 'Raw Material Cost'}</span>
                          <span className="font-bold">{totalRawCost.toFixed(2)} EGP</span>
                        </div>
                        <div className="flex justify-between border-b border-white/20 pb-2">
                          <span>{lang === 'ar' ? 'إجمالي الوزن' : 'Total Weight'}</span>
                          <span className="font-black text-lg">{totalInput.toFixed(2)} kg</span>
                        </div>
                        <div className="flex justify-between border-b border-white/20 pb-2">
                          <span>{lang === 'ar' ? 'نسبة الهالك' : 'Waste %'}</span>
                          <span className="font-black text-orange-300">{wastePercent}%</span>
                        </div>
                        <div className="flex justify-between pt-3 border-t border-white/30 mt-3">
                          <span className="font-black text-lg">{lang === 'ar' ? 'الإنتاج الصافي' : 'Final Yield'}</span>
                          <span className="font-black text-3xl">{finalWeight.toFixed(2)} kg</span>
                        </div>
                        <div className="flex justify-between pt-2 border-t border-white/20 mt-2 bg-white/10 -mx-6 px-6 py-3 rounded-b-2xl">
                          <span className="font-bold text-yellow-200">{lang === 'ar' ? '💰 سعر الكيلو النهائي' : '💰 Final Cost/kg'}</span>
                          <span className="font-black text-2xl text-yellow-300">{finalPricePerKg} EGP</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* SUBMIT BUTTON */}
              <button 
                onClick={handleProduction} 
                disabled={producing || prodIngredients.some(ing => {
                  // Only validate stock if item is actually selected
                  if (!ing.coffee_type_name) return false;
                  
                  const isFlavor = ing.type === 'flavor';
                  const type = isFlavor 
                    ? flavors.find(f => f.id === parseInt(ing.flavor_type))
                    : coffeeTypes.find(t => t.id === parseInt(ing.coffee_type));
                  const available = type ? parseFloat(type.total_weight || type.stock || 0) : 0;
                  return parseFloat(ing.weight || 0) > available;
                }) || prodIngredients.length === 0 || prodIngredients.some(ing => !ing.coffee_type_name)}
                className="w-full mt-6 bg-gradient-to-r from-[#3E2723] to-[#4E342E] hover:from-[#4E342E] hover:to-[#3E2723] text-white py-6 rounded-2xl font-black text-xl shadow-2xl hover:shadow-3xl transform hover:scale-105 transition-all duration-300 disabled:bg-gray-400 disabled:cursor-not-allowed disabled:transform-none disabled:from-gray-400 disabled:to-gray-500 flex items-center justify-center gap-3"
              >
                {producing ? (
                  <>
                    <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>{lang === 'ar' ? 'جاري الإنتاج...' : 'Processing...'}</span>
                  </>
                ) : prodIngredients.some(ing => !ing.coffee_type_name) ? (
                  <>
                    <i className="fa-solid fa-hand-point-up"></i>
                    {lang === 'ar' ? 'الرجاء اختيار جميع المكونات' : 'Please Select All Items'}
                  </>
                ) : prodIngredients.some(ing => {
                  const isFlavor = ing.type === 'flavor';
                  const type = isFlavor 
                    ? flavors.find(f => f.id === parseInt(ing.flavor_type))
                    : coffeeTypes.find(t => t.id === parseInt(ing.coffee_type));
                  const available = type ? parseFloat(type.total_weight || type.stock || 0) : 0;
                  return parseFloat(ing.weight || 0) > available;
                }) ? (
                  <>
                    <i className="fa-solid fa-triangle-exclamation"></i>
                    {lang === 'ar' ? 'عذراً.. الرصيد لا يكفي' : 'Error: Insufficient Stock'}
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check-circle"></i>
                    {lang === 'ar' ? 'تأكيد وحفظ الإنتاج' : 'Confirm & Save Production'}
                  </>
                )}
              </button>
            </div>
          )}

          {!selectedRecipe && (
            <div className="text-center py-20 text-gray-400">
              <i className="fa-solid fa-box-open text-6xl mb-4 opacity-30"></i>
              <p className="font-bold text-lg">
                {lang === 'ar' ? 'اختر وصفة لبدء الإنتاج' : 'Select a recipe to start production'}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Blends;