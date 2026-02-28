from django.urls import path
from .views import (
    CoffeeTypeView, BatchCreateView, settle_payment, 
    create_recipe, BlendListView, produce_blend, 
    BlendedInventoryListView, roast_coffee, RoastedInventoryListView, inventory_costs_report, 
    update_physical_balance, FlavorTypeView, FlavorBatchCreateView, settle_flavor_payment,
    settle_customer_payment, create_sale, customer_list, financial_dashboard,
        dashboard_summary, create_roast_recipe, RoastRecipeListView, roasted_item_detail,  
        add_initial_balance, customer_balance_report, sales_product_report, update_customer_opening,
        full_system_backup, get_available_dates, CoffeeTypeDetailView, update_blend_recipe, check_month_status
        , close_inventory_month

)

urlpatterns = [
    path('green-coffee/', CoffeeTypeView.as_view(), name='green-coffee-list'),
    path('green-coffee/<int:pk>/', CoffeeTypeDetailView.as_view(), name='green-coffee-detail'),
    path('batches/', BatchCreateView.as_view(), name='batch-create'),
    path('settle-payment/', settle_payment, name='settle-payment'),
    path('create-recipe/', create_recipe, name='create-recipe'),
    path('update-recipe/<int:pk>/', update_blend_recipe, name='update-recipe'),
    path('blends-list/', BlendListView.as_view(), name='blend-list'),
    path('produce/', produce_blend, name='produce-blend'),
    path('blended-inventory/', BlendedInventoryListView.as_view(), name='blended-inventory'),
    path('roast/', roast_coffee, name='roast-coffee'),
    path('roasted-inventory/', RoastedInventoryListView.as_view(), name='roasted-inventory'),
    path('reports/inventory-costs/', inventory_costs_report, name='inventory-report'),
    path('reports/update-physical/', update_physical_balance, name='update-physical'),
    path('flavors/', FlavorTypeView.as_view(), name='flavor-list'),
    path('flavor-batches/', FlavorBatchCreateView.as_view(), name='flavor-batch-create'),
    path('settle-flavor-payment/', settle_flavor_payment, name='settle-flavor-payment'),
    path('customers/', customer_list, name='customer-list'),
    path('create-sale/', create_sale, name='create-sale'),
    path('settle-customer-payment/', settle_customer_payment, name='settle-customer-payment'),
    path('reports/financial-dashboard/', financial_dashboard, name='financial-dashboard'),
    path('dashboard-summary/', dashboard_summary, name='dashboard-summary'),
    path('roast-recipes/', RoastRecipeListView.as_view(), name='roast-recipes-list'),
    path('create-roast-recipe/', create_roast_recipe, name='create-roast-recipe'),
    path('roasted-inventory/<int:pk>/', roasted_item_detail, name='roasted-detail'),
    path('add-initial-balance/', add_initial_balance, name='add-initial-balance'),
    path('reports/customer-balance/', customer_balance_report, name='customer-balance-report'),
    path('reports/sales-product/', sales_product_report, name='sales-product-report'),
    path('reports/available-dates/', get_available_dates, name='available-dates'),
    path('customers/update-opening/', update_customer_opening, name='update-customer-opening'),
    path('system-backup/', full_system_backup, name='system-backup'),
    path('reports/month-status/', check_month_status, name='check-month-status'),
    path('reports/close-month/', close_inventory_month, name='close-inventory-month'),
]
    




