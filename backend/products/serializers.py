from rest_framework import serializers
from .models import (CoffeeType, Batch, Payment, Blend, BlendIngredient, BlendedInventory,
 ProductionLog, RoastingLog, RoastedInventory, ProductionBatchUsage,
 FlavorType, FlavorBatch, FlavorPayment, Customer, SalesOrder, SalesOrderBatchUsage, SalesPayment,
 RoastRecipeIngredient, RoastRecipe
)

class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = '__all__'


class BatchUsageDetailSerializer(serializers.ModelSerializer):
    blend_name = serializers.ReadOnlyField(source='production_log.blend.name')
    usage_date = serializers.ReadOnlyField(source='production_log.date')
    
    class Meta:
        model = ProductionBatchUsage
        fields = ['blend_name', 'usage_date', 'weight_used']

class BatchSerializer(serializers.ModelSerializer):
    payments = PaymentSerializer(many=True, read_only=True)
    
    # We combine Production usages and Sales usages into one timeline
    usage_history = serializers.SerializerMethodField()
    
    class Meta:
        model = Batch
        fields = ['id', 'coffee_type', 'date', 'weight_kg', 'price_per_kg', 
                 'total_cost', 'paid_amount', 'payments', 'usage_history']

    def get_usage_history(self, obj):
        history = []
        # Add Blends
        for usage in obj.usages.all(): # ProductionBatchUsage
            history.append({
                'type': 'blend',
                'date': usage.production_log.date,
                'name': usage.production_log.blend.name,
                'weight': usage.weight_used,
            })
        # Add Sales
        for s_usage in obj.sales_usages.all(): # SalesOrderBatchUsage
            history.append({
                'type': 'sale',
                'date': s_usage.sales_order.date,
                'name': s_usage.sales_order.customer.name,
                'weight': s_usage.weight_used,
            })
        # Sort by date
        return sorted(history, key=lambda x: str(x['date']), reverse=True)


class CoffeeTypeSerializer(serializers.ModelSerializer):
    total_weight = serializers.ReadOnlyField()
    total_value = serializers.ReadOnlyField()
    total_debt = serializers.ReadOnlyField()
    batches = BatchSerializer(many=True, read_only=True)
    class Meta:
        model = CoffeeType
        fields = ['id', 'name', 'total_weight', 'total_value', 'total_debt', 'batches']

class BlendIngredientSerializer(serializers.ModelSerializer):
    coffee_type_name = serializers.ReadOnlyField(source='coffee_type.name')
    class Meta:
        model = BlendIngredient
        fields = ['id', 'coffee_type', 'coffee_type_name', 'standard_weight_kg']

class BlendSerializer(serializers.ModelSerializer):
    ingredients = BlendIngredientSerializer(many=True, read_only=True)
    class Meta:
        model = Blend
        fields = ['id', 'name', 'ingredients', 'created_at']


class ProductionBatchUsageSerializer(serializers.ModelSerializer):
    coffee_name = serializers.ReadOnlyField(source='batch.coffee_type.name')
    batch_date = serializers.ReadOnlyField(source='batch.date')
    
    class Meta:
        model = ProductionBatchUsage
        fields = ['id', 'coffee_name', 'batch_date', 'weight_used']

class ProductionLogSerializer(serializers.ModelSerializer):
    batch_usages = ProductionBatchUsageSerializer(many=True, read_only=True) # Add usages
    
    class Meta:
        model = ProductionLog
        fields = ['id', 'date', 'weight_produced', 'total_cost', 'batch_usages']

class BlendedInventorySerializer(serializers.ModelSerializer):
    blend_name = serializers.ReadOnlyField(source='blend.name')
    production_history = ProductionLogSerializer(source='blend.production_runs', many=True, read_only=True)
    price_per_kg = serializers.ReadOnlyField() 

    class Meta:
        model = BlendedInventory
        fields = ['id', 'blend_name', 'total_weight', 'total_value', 'price_per_kg', 'production_history'] # Added price_per_kg

class RoastingLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoastingLog
        fields = '__all__'

class RoastedInventorySerializer(serializers.ModelSerializer):
    blend_name = serializers.ReadOnlyField(source='blend.name')
    # We use a MethodField to get the history for THIS specific roast level only
    history = serializers.SerializerMethodField()

    class Meta:
        model = RoastedInventory
        fields = ['id', 'blend_name', 'roast_level', 'total_weight', 'total_value', 'history']

    def get_history(self, obj):
        # Only show roast logs that match this specific shelf (light/medium/etc)
        logs = RoastingLog.objects.filter(blend=obj.blend, roast_level=obj.roast_level).order_by('-date')
        return RoastingLogSerializer(logs, many=True).data

class FlavorPaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = FlavorPayment
        fields = '__all__'

class FlavorBatchSerializer(serializers.ModelSerializer):
    payments = FlavorPaymentSerializer(many=True, read_only=True)
    class Meta:
        model = FlavorBatch
        fields = ['id', 'flavor_type', 'date', 'weight_kg', 'price_per_kg', 'total_cost', 'paid_amount', 'payments']

class FlavorTypeSerializer(serializers.ModelSerializer):
    total_weight = serializers.ReadOnlyField()
    total_value = serializers.ReadOnlyField()
    total_debt = serializers.ReadOnlyField()
    batches = FlavorBatchSerializer(source='flavor_batches', many=True, read_only=True)
    class Meta:
        model = FlavorType
        fields = ['id', 'name', 'total_weight', 'total_value', 'total_debt', 'batches', 'physical_balance']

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
    paid_amount = serializers.ReadOnlyField() # From the @property in models
    remaining_debt = serializers.ReadOnlyField() # From the @property in models

    class Meta:
        model = SalesOrder
        fields = [
            'id', 'customer', 'customer_name', 'date', 'weight_kg', 
            'total_amount', 'total_fifo_cost', 'profit', 'status', 
            'paid_amount', 'remaining_debt', 'product_type'
        ]

    def get_remaining_debt(self, obj):
        paid = sum(p.amount for p in obj.sales_payments.all())
        return obj.total_amount - paid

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