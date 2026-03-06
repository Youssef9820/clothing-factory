import decimal
from django.db import models
ROAST_LEVELS = [
    ('light', 'بن فاتح'),
    ('medium', 'بن وسط'),
    ('dark', 'بن غامق'),
    ('specialty', 'Specialty Coffee'),
]


class CoffeeType(models.Model):
    name = models.CharField(max_length=255)
    physical_balance = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    
    @property
    def total_weight(self):
        return sum(batch.weight_kg for batch in self.batches.all())
    
    @property
    def total_value(self):
        # Calculation changed: Only count the value of the weight still in stock
        return sum(batch.weight_kg * batch.price_per_kg for batch in self.batches.all())
    
    @property
    def total_debt(self):
        return sum((batch.total_cost - batch.paid_amount) for batch in self.batches.all())

    def __str__(self):
        return self.name

class Batch(models.Model):
    coffee_type = models.ForeignKey(CoffeeType, on_delete=models.CASCADE, related_name='batches')
    date = models.DateField()
    weight_kg = models.DecimalField(max_digits=10, decimal_places=3)
    price_per_kg = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    total_cost = models.DecimalField(max_digits=10, decimal_places=2)
    paid_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    is_opening_stock = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.coffee_type.name} - {self.date}"

class Payment(models.Model):
    batch = models.ForeignKey(Batch, on_delete=models.CASCADE, related_name='payments')
    date = models.DateField(auto_now_add=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)

class Blend(models.Model):
    name = models.CharField(max_length=255)
    created_at = models.DateField(auto_now_add=True)

class BlendIngredient(models.Model):
    blend = models.ForeignKey(Blend, on_delete=models.CASCADE, related_name='ingredients')
    # Both are optional so an ingredient can be EITHER coffee or a flavor
    coffee_type = models.ForeignKey(CoffeeType, on_delete=models.CASCADE, null=True, blank=True)
    # ADDED: Specify the roast level required for this blend recipe
    roast_level = models.CharField(max_length=20, choices=ROAST_LEVELS, null=True, blank=True)
    
    flavor_type = models.ForeignKey('FlavorType', on_delete=models.CASCADE, null=True, blank=True)
    standard_weight_kg = models.DecimalField(max_digits=10, decimal_places=3)

class BlendedInventory(models.Model):
    blend = models.ForeignKey(Blend, on_delete=models.CASCADE)
    total_weight = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    total_value = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    physical_balance = models.DecimalField(max_digits=10, decimal_places=3, default=0)

    @property
    def price_per_kg(self):
        if self.total_weight > 0:
            return self.total_value / self.total_weight
        return 0


class ProductionLog(models.Model):
    blend = models.ForeignKey(Blend, on_delete=models.CASCADE, related_name='production_runs')
    date = models.DateField(auto_now_add=True)
    weight_produced = models.DecimalField(max_digits=10, decimal_places=3)
    total_cost = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"Produced {self.weight_produced}kg of {self.blend.name}"    
    
class RoastedInventory(models.Model):
    ROAST_LEVELS =[
        ('light', 'بن فاتح'),
        ('medium', 'بن وسط'),
        ('dark', 'بن غامق'),
        ('specialty', 'Specialty Coffee'),
    ]

    coffee_type = models.ForeignKey(CoffeeType, on_delete=models.CASCADE, related_name='roasted_stocks')
    roast_level = models.CharField(max_length=20, choices=ROAST_LEVELS, default='medium')
    total_weight = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    total_value = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    physical_balance = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    image = models.FileField(upload_to='roasted_images/', null=True, blank=True)

    class Meta:
        unique_together = ('coffee_type', 'roast_level')

    def __str__(self):
        return f"{self.coffee_type.name} - {self.get_roast_level_display()}"


class RoastingLog(models.Model):
    
    coffee_type = models.ForeignKey(CoffeeType, on_delete=models.CASCADE)
    # Use the global ROAST_LEVELS variable
    roast_level = models.CharField(max_length=20, choices=ROAST_LEVELS, default='medium')
    date = models.DateField(auto_now_add=True)
    input_weight = models.DecimalField(max_digits=10, decimal_places=3) 
    output_weight = models.DecimalField(max_digits=10, decimal_places=3) 
    loss_percentage = models.DecimalField(max_digits=5, decimal_places=2)

    def __str__(self):
        return f"Roast: {self.blend.name} ({self.roast_level})"
    

# Renamed to clarify it uses Ingredients (Roasted), not Batches (Green)
class ProductionIngredientUsage(models.Model):
    production_log = models.ForeignKey(ProductionLog, on_delete=models.CASCADE, related_name='ingredient_usages')
    # CHANGED: We now consume Roasted Inventory to make a blend
    roasted_inventory = models.ForeignKey(RoastedInventory, on_delete=models.CASCADE)
    weight_used = models.DecimalField(max_digits=10, decimal_places=3)

    def __str__(self):
        return f"{self.weight_used}kg of {self.roasted_inventory}"   
    
class FlavorType(models.Model):
    name = models.CharField(max_length=255)
    physical_balance = models.DecimalField(max_digits=10, decimal_places=3, default=0)

    @property
    def total_weight(self):
        return sum(batch.weight_kg for batch in self.flavor_batches.all())

    @property
    def total_value(self):
        return sum(batch.weight_kg * batch.price_per_kg for batch in self.flavor_batches.all())

    @property
    def total_debt(self):
        return sum((batch.total_cost - batch.paid_amount) for batch in self.flavor_batches.all())

    def __str__(self):
        return self.name

class FlavorBatch(models.Model):
    flavor_type = models.ForeignKey(FlavorType, on_delete=models.CASCADE, related_name='flavor_batches')
    date = models.DateField()
    weight_kg = models.DecimalField(max_digits=10, decimal_places=3)
    price_per_kg = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    total_cost = models.DecimalField(max_digits=10, decimal_places=2)
    paid_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    is_opening_stock = models.BooleanField(default=False)

class FlavorPayment(models.Model):
    batch = models.ForeignKey(FlavorBatch, on_delete=models.CASCADE, related_name='payments')
    date = models.DateField(auto_now_add=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)    

class Customer(models.Model):
    name = models.CharField(max_length=255)
    phone = models.CharField(max_length=20, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
# Manual starting balance (Debt before system usage)
    opening_balance = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    # The date this opening balance applies from
    opening_balance_date = models.DateField(null=True, blank=True)
    
    @property
    def total_purchases(self):
        return sum(order.total_amount for order in self.orders.all())

    @property
    def total_paid(self):
        # Sum of all payments across all their orders
        return sum(payment.amount for order in self.orders.all() for payment in order.sales_payments.all())

    @property
    def total_debt(self):
        # Total of all orders minus all payments
        orders = self.orders.all()
        total_ordered = sum(o.total_amount for o in orders)
        total_paid = sum(p.amount for o in orders for p in o.sales_payments.all())
        return total_ordered - total_paid


    @property
    def balance(self):
        return self.total_purchases - self.total_paid

    def __str__(self):
        return self.name

class RoastedNote(models.Model):
    roasted_inventory = models.ForeignKey('RoastedInventory', on_delete=models.CASCADE, related_name='notes')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.roasted_inventory} - {self.title}"


class CustomerOpeningBalance(models.Model):
    customer = models.ForeignKey('Customer', on_delete=models.CASCADE, related_name='opening_balances')
    month = models.PositiveSmallIntegerField()
    year = models.PositiveSmallIntegerField()
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    class Meta:
        unique_together = ('customer', 'month', 'year')

class SalesOrder(models.Model):
    PAYMENT_STATUS = [
        ('paid', 'Fully Paid'),
        ('partial', 'Partial Payment'),
        ('credit', 'On Credit (Debt)'),
    ]
    
    PRODUCT_TYPES = [
        ('green', 'Green Coffee'),
        ('blended', 'Blended Coffee'),
        ('roasted', 'Roasted Coffee'),
        ('flavor', 'Flavor'),
        ('طحن', 'خدمة طحن'),
        ('خدمة', 'خدمة عميل خارجي'),
        ('mixed', 'Mixed Order'),
    ]

    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name='orders')
    # coffee_type is null=True to allow selling Roasted Blends in the future
    coffee_type = models.ForeignKey(CoffeeType, on_delete=models.CASCADE, null=True, blank=True)
    product_type = models.CharField(max_length=10, choices=PRODUCT_TYPES, default='green')
    # Use the global ROAST_LEVELS variable
    roast_level = models.CharField(max_length=20, choices=ROAST_LEVELS, null=True, blank=True)
    blend = models.ForeignKey('Blend', on_delete=models.CASCADE, null=True, blank=True, related_name='sales')

    date = models.DateField()
    weight_kg = models.DecimalField(max_digits=10, decimal_places=3)
    price_per_kg = models.DecimalField(max_digits=10, decimal_places=2)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    
# FIFO & Accounting Fields
    total_fifo_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    profit = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    
    # New Service Fields
    tahn_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tahn_weight = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    khidma_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    khidma_weight = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    
    status = models.CharField(max_length=10, choices=PAYMENT_STATUS, default='credit')

    @property
    def paid_amount(self):
        return sum(payment.amount for payment in self.sales_payments.all())

    @property
    def remaining_debt(self):
        return self.total_amount - self.paid_amount

    def __str__(self):
        return f"Order {self.id} - {self.customer.name} ({self.get_product_type_display()})"


class SalesOrderBatchUsage(models.Model):
    """
    Phase 1: Sale FIFO Tracker
    Records exactly which Green Coffee Purchase Batches were used for a specific sale.
    """
    sales_order = models.ForeignKey(SalesOrder, on_delete=models.CASCADE, related_name='batch_usages')
    batch = models.ForeignKey(Batch, on_delete=models.CASCADE, related_name='sales_usages')
    weight_used = models.DecimalField(max_digits=10, decimal_places=3)
    cost_at_sale = models.DecimalField(max_digits=10, decimal_places=2) # batch.price_per_kg * weight_used

    def __str__(self):
        return f"{self.weight_used}kg from Batch {self.batch.id} for Order {self.sales_order.id}"


class GreenCoffeeLedgerEntry(models.Model):
    ENTRY_TYPES = [
        ('opening', 'Opening Stock'),
        ('purchase', 'Purchase'),
        ('roast', 'Roast Consumption'),
        ('sale', 'Sale Consumption'),
        ('adjustment', 'Adjustment'),
    ]

    coffee_type = models.ForeignKey(CoffeeType, on_delete=models.CASCADE, related_name='ledger_entries')
    batch = models.ForeignKey(Batch, on_delete=models.SET_NULL, null=True, blank=True, related_name='ledger_entries')
    entry_type = models.CharField(max_length=20, choices=ENTRY_TYPES)
    date = models.DateField()

    # Positive = stock in, Negative = stock out
    weight_kg = models.DecimalField(max_digits=10, decimal_places=3)

    # Optional costing snapshot at time of entry
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    total_cost = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    roasting_log = models.ForeignKey('RoastingLog', on_delete=models.SET_NULL, null=True, blank=True)
    sales_order = models.ForeignKey('SalesOrder', on_delete=models.SET_NULL, null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=['coffee_type', 'date']),
            models.Index(fields=['batch', 'date']),
        ]

    def __str__(self):
        return f"{self.coffee_type.name} {self.entry_type} {self.weight_kg}kg on {self.date}"


class SalesPayment(models.Model):
    """
    Phase 3: Customer Payment Model
    Records installments paid by customers towards a specific Sales Order.
    """
    sales_order = models.ForeignKey(SalesOrder, on_delete=models.CASCADE, related_name='sales_payments')
    date = models.DateField(auto_now_add=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"Payment of {self.amount} for Order {self.sales_order.id}"
    
class ProductionFlavorUsage(models.Model):
    production_log = models.ForeignKey(ProductionLog, on_delete=models.CASCADE, related_name='flavor_usages')
    flavor_batch = models.ForeignKey(FlavorBatch, on_delete=models.CASCADE)
    weight_used = models.DecimalField(max_digits=10, decimal_places=3)

class RoastIngredientUsage(models.Model):
    roasting_log = models.ForeignKey('RoastingLog', on_delete=models.CASCADE, related_name='ingredients')
    # CHANGED: We use specific Green Batches to roast
    batch = models.ForeignKey(Batch, on_delete=models.CASCADE)
    weight_used = models.DecimalField(max_digits=10, decimal_places=3)

    def __str__(self):
        return f"{self.weight_used}kg from Batch {self.batch.id}"

class RoastRecipe(models.Model):
    name = models.CharField(max_length=255)
    created_at = models.DateField(auto_now_add=True)

    def __str__(self):
        return self.name

class RoastRecipeIngredient(models.Model):
    recipe = models.ForeignKey(RoastRecipe, on_delete=models.CASCADE, related_name='ingredients')
    # Can be a Blended Inventory item OR a Flavor
    blended_item = models.ForeignKey('BlendedInventory', on_delete=models.CASCADE, null=True, blank=True)
    flavor_type = models.ForeignKey('FlavorType', on_delete=models.CASCADE, null=True, blank=True)
    standard_weight_kg = models.DecimalField(max_digits=10, decimal_places=3)

class SalesOrderRoastedUsage(models.Model):
    """Tracks which specific roasted blend/level was taken for a sale"""
    sales_order = models.ForeignKey('SalesOrder', on_delete=models.CASCADE, related_name='roasted_usages')
    roasted_inventory = models.ForeignKey('RoastedInventory', on_delete=models.CASCADE)
    weight_used = models.DecimalField(max_digits=10, decimal_places=3)
    cost_at_sale = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.weight_used}kg of {self.roasted_inventory} for INV-{self.sales_order.id}"

# NEW: Track Blended sales separately
class SalesOrderBlendedUsage(models.Model):
    """Tracks which specific blended inventory was sold"""
    sales_order = models.ForeignKey('SalesOrder', on_delete=models.CASCADE, related_name='blended_usages')
    blended_inventory = models.ForeignKey('BlendedInventory', on_delete=models.CASCADE)
    weight_used = models.DecimalField(max_digits=10, decimal_places=3)
    cost_at_sale = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.weight_used}kg of {self.blended_inventory.blend.name} for INV-{self.sales_order.id}"


# NEW: Track Flavor sales separately  
class SalesOrderFlavorUsage(models.Model):
    """Tracks which specific flavor was sold"""
    sales_order = models.ForeignKey('SalesOrder', on_delete=models.CASCADE, related_name='flavor_usages')
    flavor_type = models.ForeignKey('FlavorType', on_delete=models.CASCADE)
    weight_used = models.DecimalField(max_digits=10, decimal_places=3)
    cost_at_sale = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.weight_used}kg of {self.flavor_type.name} for INV-{self.sales_order.id}"

# ==========================================
# MONTH-END CLOSING & SNAPSHOTS
# ==========================================

class MonthCloseRecord(models.Model):
    """Marks a specific month and year as completely closed and locked."""
    month = models.IntegerField()
    year = models.IntegerField()
    closed_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        unique_together = ('month', 'year')

    def __str__(self):
        return f"Closed: {self.month}/{self.year}"

class InventorySnapshot(models.Model):
    """Saves the exact physical balance and value of an item at the moment a month is closed."""
    close_record = models.ForeignKey(MonthCloseRecord, on_delete=models.CASCADE, related_name='snapshots')
    item_type = models.CharField(max_length=20) # 'green', 'roasted', 'blended', 'flavor'
    item_id = models.IntegerField()
    
    # The frozen numbers at the end of that month
    physical_balance = models.DecimalField(max_digits=10, decimal_places=3, default=0)
    total_value = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    def __str__(self):
        return f"{self.item_type} ID {self.item_id} - {self.physical_balance}kg"