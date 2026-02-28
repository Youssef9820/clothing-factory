import decimal
from rest_framework import serializers
from .models import (CoffeeType, Batch, Payment, Blend, BlendIngredient, BlendedInventory,
 ProductionLog, RoastingLog, RoastedInventory, ProductionIngredientUsage,
 FlavorType, FlavorBatch, FlavorPayment, Customer, SalesOrder, SalesOrderBatchUsage, SalesPayment,
 RoastRecipeIngredient, RoastRecipe, SalesOrderRoastedUsage, SalesOrderBlendedUsage, SalesOrderFlavorUsage
)

class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = '__all__'


class BatchSerializer(serializers.ModelSerializer):
    payments = PaymentSerializer(many=True, read_only=True)
    usage_history = serializers.SerializerMethodField()
    
    class Meta:
        model = Batch
        fields = ['id', 'coffee_type', 'date', 'weight_kg', 'price_per_kg', 
                 'total_cost', 'paid_amount', 'payments', 'usage_history', 'is_opening_stock']

    def get_usage_history(self, obj):
        history = []
        for usage in obj.roastingredientusage_set.all():
            history.append({
                'type': 'roast',
                'date': usage.roasting_log.date,
                'name': f"Roast: {usage.roasting_log.get_roast_level_display()}",
                'weight': usage.weight_used,
            })
        for s_usage in obj.sales_usages.all(): 
            history.append({
                'type': 'sale',
                'date': s_usage.sales_order.date,
                'name': s_usage.sales_order.customer.name,
                'weight': s_usage.weight_used,
            })
        return sorted(history, key=lambda x: str(x['date']), reverse=True)


class CoffeeTypeSerializer(serializers.ModelSerializer):
    total_weight = serializers.ReadOnlyField()
    total_value = serializers.ReadOnlyField()
    total_debt = serializers.ReadOnlyField()
    batches = BatchSerializer(many=True, read_only=True)
    class Meta:
        model = CoffeeType
        fields =['id', 'name', 'total_weight', 'total_value', 'total_debt', 'batches',]

class BlendIngredientSerializer(serializers.ModelSerializer):
    coffee_type_name = serializers.ReadOnlyField(source='coffee_type.name')
    flavor_name = serializers.ReadOnlyField(source='flavor_type.name')
    class Meta:
        model = BlendIngredient
        fields = ['id', 'coffee_type', 'coffee_type_name', 'roast_level', 'flavor_type', 'flavor_name', 'standard_weight_kg']

class BlendSerializer(serializers.ModelSerializer):
    ingredients = BlendIngredientSerializer(many=True, read_only=True)
    class Meta:
        model = Blend
        fields = ['id', 'name', 'ingredients', 'created_at']


class ProductionIngredientUsageSerializer(serializers.ModelSerializer):
    ingredient_name = serializers.ReadOnlyField(source='roasted_inventory.coffee_type.name')
    roast_level = serializers.ReadOnlyField(source='roasted_inventory.get_roast_level_display')
    
    class Meta:
        model = ProductionIngredientUsage
        fields = ['id', 'ingredient_name', 'roast_level', 'weight_used']

class ProductionLogSerializer(serializers.ModelSerializer):
    ingredient_usages = ProductionIngredientUsageSerializer(many=True, read_only=True)
    
    class Meta:
        model = ProductionLog
        fields = ['id', 'date', 'weight_produced', 'total_cost', 'ingredient_usages']

class BlendedInventorySerializer(serializers.ModelSerializer):
    blend_name = serializers.ReadOnlyField(source='blend.name')
    production_history = ProductionLogSerializer(source='blend.production_runs', many=True, read_only=True)
    price_per_kg = serializers.ReadOnlyField()

    class Meta:
        model = BlendedInventory
        fields =['id', 'blend_name', 'total_weight', 'total_value', 'price_per_kg', 'production_history', ]

class RoastingLogSerializer(serializers.ModelSerializer):
    coffee_name = serializers.ReadOnlyField(source='coffee_type.name')
    class Meta:
        model = RoastingLog
        fields = '__all__'

class RoastedInventorySerializer(serializers.ModelSerializer):
    coffee_name = serializers.ReadOnlyField(source='coffee_type.name')
    coffee_type_id = serializers.ReadOnlyField(source='coffee_type.id') 
    history = serializers.SerializerMethodField()

    class Meta:
        model = RoastedInventory
        fields =['id', 'coffee_name', 'coffee_type_id', 'roast_level', 'total_weight', 'total_value', 'history', ]

    def get_history(self, obj):
        logs = RoastingLog.objects.filter(coffee_type=obj.coffee_type, roast_level=obj.roast_level).order_by('-date')
        return RoastingLogSerializer(logs, many=True).data

class FlavorPaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = FlavorPayment
        fields = '__all__'

class FlavorBatchSerializer(serializers.ModelSerializer):
    payments = FlavorPaymentSerializer(many=True, read_only=True)
    class Meta:
        model = FlavorBatch
        fields = ['id', 'flavor_type', 'date', 'weight_kg', 'price_per_kg', 'total_cost', 'paid_amount', 'payments', 'is_opening_stock']

class FlavorTypeSerializer(serializers.ModelSerializer):
    total_weight = serializers.ReadOnlyField()
    total_value = serializers.ReadOnlyField()
    total_debt = serializers.ReadOnlyField()
    batches = FlavorBatchSerializer(source='flavor_batches', many=True, read_only=True)
    class Meta:
        model = FlavorType
        fields =['id', 'name', 'total_weight', 'total_value', 'total_debt', 'batches', 'physical_balance', ]

class SalesPaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = SalesPayment
        fields = ['id', 'sales_order', 'date', 'amount']

class SalesOrderBatchUsageSerializer(serializers.ModelSerializer):
    batch_date = serializers.ReadOnlyField(source='batch.date')
    coffee_name = serializers.ReadOnlyField(source='batch.coffee_type.name')

    class Meta:
        model = SalesOrderBatchUsage
        fields = ['id', 'coffee_name', 'batch_date', 'weight_used', 'cost_at_sale']

class SalesOrderSerializer(serializers.ModelSerializer):
    customer_name = serializers.ReadOnlyField(source='customer.name')
    paid_amount = serializers.ReadOnlyField() 
    remaining_debt = serializers.ReadOnlyField() 
    order_items = serializers.SerializerMethodField()

    class Meta:
        model = SalesOrder
        fields = [
            'id', 'customer', 'customer_name', 'date', 'weight_kg', 
            'total_amount', 'total_fifo_cost', 'profit', 'status', 
            'paid_amount', 'remaining_debt', 'product_type', 'order_items',
            'discount_amount', 'tahn_fee', 'tahn_weight', 'khidma_fee', 'khidma_weight'
        ]

    def get_remaining_debt(self, obj):
        paid = sum(p.amount for p in obj.sales_payments.all())
        return obj.total_amount - paid

    def get_order_items(self, obj):
        """
        Returns all 4 types of items separately:
        1. Green Coffee
        2. Roasted Coffee (with roast_level)
        3. Blended Coffee
        4. Flavors
        """
        items = []
        
        # 1. GREEN COFFEE ITEMS
        for usage in obj.batch_usages.all():
            items.append({
                'name': usage.batch.coffee_type.name,
                'type': 'green',
                'roast_level': '',  # Green coffee has no roast level
                'weight': usage.weight_used,
            })
            
        # 2. ROASTED COFFEE ITEMS (with roast level!)
        for usage in obj.roasted_usages.all():
            items.append({
                'name': usage.roasted_inventory.coffee_type.name,
                'type': 'roasted',
                'roast_level': usage.roasted_inventory.roast_level,  # IMPORTANT: roast_level included!
                'weight': usage.weight_used,
            })

        # 3. BLENDED COFFEE ITEMS
        for usage in obj.blended_usages.all():
            items.append({
                'name': usage.blended_inventory.blend.name,
                'type': 'blended',
                'roast_level': '',  # Blends don't have a single roast level
                'weight': usage.weight_used,
            })

        # 4. FLAVOR ITEMS
        for usage in obj.flavor_usages.all():
            items.append({
                'name': usage.flavor_type.name,
                'type': 'flavor',
                'roast_level': '',  # Flavors don't have roast level
                'weight': usage.weight_used,
            })
            
        return items

class CustomerSerializer(serializers.ModelSerializer):
    balance = serializers.ReadOnlyField()
    orders = SalesOrderSerializer(many=True, read_only=True)

    class Meta:
        model = Customer
        fields = ['id', 'name', 'phone', 'balance', 'orders']

class RoastRecipeIngredientSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()
    type = serializers.SerializerMethodField()

    class Meta:
        model = RoastRecipeIngredient
        fields = ['id', 'name', 'type', 'standard_weight_kg', 'blended_item', 'flavor_type']

    def get_name(self, obj):
        return obj.blended_item.blend.name if obj.blended_item else obj.flavor_type.name
    
    def get_type(self, obj):
        return 'blended' if obj.blended_item else 'flavor'

class RoastRecipeSerializer(serializers.ModelSerializer):
    ingredients = RoastRecipeIngredientSerializer(many=True, read_only=True)
    class Meta:
        model = RoastRecipe
        fields = ['id', 'name', 'ingredients']