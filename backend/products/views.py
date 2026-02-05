import decimal
from django.db import transaction
from django.db.models import Sum
from django.db.models.functions import TruncMonth
from rest_framework import generics
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from .models import (CoffeeType, Batch, Payment, Blend, BlendIngredient, BlendedInventory, 
ProductionLog, RoastedInventory, RoastingLog, ProductionBatchUsage, FlavorType, FlavorBatch,
 FlavorPayment, SalesOrderBatchUsage , Customer, SalesOrder, SalesPayment, RoastIngredientUsage,
 RoastRecipe, RoastRecipeIngredient, SalesOrderRoastedUsage, 
)

from .serializers import (
    CoffeeTypeSerializer, BatchSerializer, BlendSerializer, 
    BlendedInventorySerializer, RoastedInventorySerializer, FlavorTypeSerializer, FlavorBatchSerializer,
      SalesOrderSerializer, CustomerSerializer, RoastRecipeSerializer, RoastingLogSerializer
)

class CoffeeTypeView(generics.ListCreateAPIView):
    queryset = CoffeeType.objects.all()
    serializer_class = CoffeeTypeSerializer

class BatchCreateView(generics.CreateAPIView):
    queryset = Batch.objects.all()
    serializer_class = BatchSerializer

@api_view(['POST'])
def settle_payment(request):
    batch_id = request.data.get('batch_id')
    amount = decimal.Decimal(request.data.get('amount', 0))
    batch = Batch.objects.get(id=batch_id)
    
    # Check remaining debt
    remaining = batch.total_cost - batch.paid_amount
    if amount > remaining:
        return Response({'error': f'Amount exceeds remaining debt ({remaining})'}, status=400)
    
    batch.paid_amount += amount
    batch.save()
    Payment.objects.create(batch=batch, amount=amount)
    return Response({'status': 'success'})

@api_view(['POST'])
def create_recipe(request):
    name = request.data.get('name')
    ingredients = request.data.get('ingredients')
    blend = Blend.objects.create(name=name)
    for item in ingredients:
        BlendIngredient.objects.create(
            blend=blend, 
            coffee_type_id=item.get('coffee_type') if item.get('type') == 'coffee' else None, 
            flavor_type_id=item.get('flavor_type') if item.get('type') == 'flavor' else None, 
            standard_weight_kg=item['weight']
        )
    return Response({'status': 'success', 'id': blend.id})

@api_view(['POST'])
@transaction.atomic
def produce_blend(request):
    blend_id = request.data.get('blend_id')
    production_items = request.data.get('ingredients') 
    waste_weight = decimal.Decimal(request.data.get('waste_weight', 0))
    
    # 1. PRE-VALIDATION: Check all ingredients (Coffee or Flavors) before touching anything
    for item in production_items:
        qty_needed = decimal.Decimal(item['weight'])
        
        if item.get('coffee_type'):
            obj = CoffeeType.objects.get(id=item['coffee_type'])
        else:
            obj = FlavorType.objects.get(id=item['flavor_type'])
        
        if obj.total_weight < qty_needed:
            return Response({
                "error": f"Shortage of {obj.name}. Available: {obj.total_weight}kg, Needed: {qty_needed}kg"
            }, status=400)

    # 2. Setup Production Header
    blend = Blend.objects.get(id=blend_id)
    total_raw_weight = decimal.Decimal(0)
    total_cost_of_run = decimal.Decimal(0)
    
    log_entry = ProductionLog.objects.create(
        blend=blend, 
        weight_produced=0, 
        total_cost=0
    )

    # 3. FIFO Deduction Loop
    for item in production_items:
        needed = decimal.Decimal(item['weight'])
        total_raw_weight += needed
        
        # Determine if we are subtracting from Coffee Batches or Flavor Batches
        if item.get('coffee_type'):
            batches = Batch.objects.filter(coffee_type_id=item['coffee_type'], weight_kg__gt=0).order_by('date')
            for b in batches:
                if needed <= 0: break
                take = min(b.weight_kg, needed)
                ProductionBatchUsage.objects.create(production_log=log_entry, batch=b, weight_used=take)
                total_cost_of_run += take * b.price_per_kg
                b.weight_kg -= take
                b.save()
                needed -= take
        else:
            # Logic for Flavor FIFO
            f_batches = FlavorBatch.objects.filter(flavor_type_id=item['flavor_type'], weight_kg__gt=0).order_by('date')
            for fb in f_batches:
                if needed <= 0: break
                take = min(fb.weight_kg, needed)
                # Note: If you created ProductionFlavorUsage in models, uncomment next line:
                # ProductionFlavorUsage.objects.create(production_log=log_entry, flavor_batch=fb, weight_used=take)
                total_cost_of_run += take * fb.price_per_kg
                fb.weight_kg -= take
                fb.save()
                needed -= take

    # 4. Final Accounting (Accounting for Waste)
    final_produced_weight = total_raw_weight - waste_weight
    
    # 5. Update Blended Inventory (Global Stock)
    inventory, _ = BlendedInventory.objects.get_or_create(blend=blend)
    inventory.total_weight += final_produced_weight
    inventory.total_value += total_cost_of_run
    inventory.save()

    # 6. Finalize Production Log
    log_entry.weight_produced = final_produced_weight
    log_entry.total_cost = total_cost_of_run
    log_entry.save()

    return Response({
        'status': 'success', 
        'produced_weight': final_produced_weight,
        'total_cost': total_cost_of_run
    })

@api_view(['POST'])
@transaction.atomic
def roast_coffee(request):
    data = request.data
    target_blend_id = data.get('blend_id') # The product name
    roast_level = data.get('roast_level') # light, medium, etc
    output_weight = decimal.Decimal(data.get('output_weight', 0))
    input_items = data.get('ingredients', []) # List of {type: 'blended'/'flavor', id, weight}
    roasted_item, _ = RoastedInventory.objects.get_or_create(
        blend_id=target_blend_id, 
        roast_level=roast_level
    )

    if not input_items or output_weight <= 0:
        return Response({"error": "Invalid weight or ingredients"}, status=400)

    # 1. PRE-VALIDATION (Check all stocks first)
    total_input_weight = decimal.Decimal(0)
    total_raw_cost = decimal.Decimal(0)
    
    for item in input_items:
        qty = decimal.Decimal(item['weight'])
        if item['type'] == 'blended':
            inv = BlendedInventory.objects.get(id=item['id'])
            if inv.total_weight < qty:
                return Response({"error": f"Shortage of {inv.blend.name}"}, status=400)
            # Calculate cost of this specific portion
            unit_cost = inv.total_value / inv.total_weight
            total_raw_cost += (qty * unit_cost)
        else:
            flav = FlavorType.objects.get(id=item['id'])
            if flav.total_weight < qty:
                return Response({"error": f"Shortage of {flav.name}"}, status=400)
            # Flavors use FIFO
            avg_price = flav.total_value / flav.total_weight
            total_raw_cost += (qty * avg_price)
        
        total_input_weight += qty

    # 2. EXECUTE DEDUCTIONS & LOGGING
    loss_pct = ((total_input_weight - output_weight) / total_input_weight) * 100
    log = RoastingLog.objects.create(
        blend_id=target_blend_id,
        roast_level=roast_level,
        input_weight=total_input_weight,
        output_weight=output_weight,
        loss_percentage=loss_pct
    )

    for item in input_items:
        qty = decimal.Decimal(item['weight'])
        if item['type'] == 'blended':
            inv = BlendedInventory.objects.get(id=item['id'])
            cost_to_remove = (qty * (inv.total_value / inv.total_weight))
            inv.total_weight -= qty
            inv.total_value -= cost_to_remove
            inv.save()
            RoastIngredientUsage.objects.create(roasting_log=log, blended_item=inv, weight_used=qty)
        else:
            # Flavor FIFO Deduction
            flav = FlavorType.objects.get(id=item['id'])
            f_batches = FlavorBatch.objects.filter(flavor_type=flav, weight_kg__gt=0).order_by('date')
            remaining = qty
            for fb in f_batches:
                if remaining <= 0: break
                take = min(fb.weight_kg, remaining)
                fb.weight_kg -= take
                fb.save()
                remaining -= take
            RoastIngredientUsage.objects.create(roasting_log=log, flavor_item=flav, weight_used=qty)

    # 3. ADD TO ROASTED SHELF
    roasted_item, _ = RoastedInventory.objects.get_or_create(blend_id=target_blend_id, roast_level=roast_level)
    roasted_item.total_weight += output_weight
    roasted_item.total_value += total_raw_cost # Raw cost is now compressed into smaller weight
    roasted_item.save()

    return Response({'status': 'success', 'final_weight': output_weight})

class RoastedInventoryListView(generics.ListAPIView):
    queryset = RoastedInventory.objects.all()
    serializer_class = RoastedInventorySerializer    

@api_view(['GET'])
def inventory_costs_report(request):
    inv_type = request.query_params.get('type', 'green')
    report_data = []

    # Filter selection logic
    if inv_type == 'green':
        items = CoffeeType.objects.all()
    elif inv_type == 'blended':
        items = BlendedInventory.objects.all()
    elif inv_type in ['light', 'medium', 'dark', 'specialty']:
        items = RoastedInventory.objects.filter(roast_level=inv_type)
    else:
        items = FlavorType.objects.all()

    for item in items:
        t_prod = 0
        t_sales = 0
        
        if inv_type == 'green':
            name = item.name
            for b in item.batches.all():
                t_prod += sum(u.weight_used for u in b.usages.all())
                t_sales += sum(u.weight_used for u in b.sales_usages.all())
        
        elif inv_type == 'blended':
            name = item.blend.name
            t_prod = sum(log.input_weight for log in RoastingLog.objects.filter(blend=item.blend))
            t_sales = sum(o.weight_kg for o in SalesOrder.objects.filter(product_type='blended'))

        elif inv_type in ['light', 'medium', 'dark', 'specialty']:
            name = f"{item.blend.name}"
            # Usage for roasted is purely Sales (from our new Roasted Usage table)
            t_sales = sum(u.weight_used for u in item.salesorderroastedusage_set.all())
            t_prod = 0 

        else: # flavors
            name = item.name
            for fb in item.flavor_batches.all():
                t_sales += sum(u.weight_used for u in fb.sales_usages.all()) if hasattr(fb, 'sales_usages') else 0

        usage_total = t_prod + t_sales
        book_bal = item.total_weight
        opening_qty = book_bal + usage_total
        avg_p = (item.total_value / book_bal) if book_bal > 0 else 0
        opening_c = item.total_value + (usage_total * avg_p)

        report_data.append({
            'id': item.id,
            'name': name,
            'opening_stock': opening_qty,
            'opening_cost': opening_c,
            'usage_qty': usage_total,
            'prod_usage': t_prod,    
            'sales_usage': t_sales,  
            'book_balance': book_bal,
            'physical_balance': item.physical_balance,
            'ending_cost': item.total_value,
        })
    return Response(report_data)

@api_view(['POST'])
def update_physical_balance(request):
    item_id = request.data.get('id')
    inv_type = request.data.get('type', 'green')
    new_balance = request.data.get('physical_balance')
    
    if inv_type == 'green':
        obj = CoffeeType.objects.get(id=item_id)
    elif inv_type == 'blended':
        obj = BlendedInventory.objects.get(id=item_id)
    elif inv_type in ['light', 'medium', 'dark', 'specialty']:
        obj = RoastedInventory.objects.get(id=item_id)
    else:
        obj = FlavorType.objects.get(id=item_id)
        
    obj.physical_balance = new_balance
    obj.save()
    return Response({'status': 'success'})

@api_view(['POST'])
def update_physical_balance(request):
    coffee_id = request.data.get('id')
    new_balance = request.data.get('physical_balance')
    coffee = CoffeeType.objects.get(id=coffee_id)
    coffee.physical_balance = new_balance
    coffee.save()
    return Response({'status': 'success'})

class FlavorTypeView(generics.ListCreateAPIView):
    queryset = FlavorType.objects.all()
    serializer_class = FlavorTypeSerializer

class FlavorBatchCreateView(generics.CreateAPIView):
    queryset = FlavorBatch.objects.all()
    serializer_class = FlavorBatchSerializer

@api_view(['POST'])
def settle_flavor_payment(request):
    batch = FlavorBatch.objects.get(id=request.data['batch_id'])
    amount = decimal.Decimal(request.data['amount'])
    batch.paid_amount += amount
    batch.save()
    FlavorPayment.objects.create(batch=batch, amount=amount)
    return Response({'status': 'success'})

def process_sales_order(customer_id, coffee_type_id, weight_to_sell, price_per_kg, order_date):
    coffee_type = CoffeeType.objects.get(id=coffee_type_id)
    customer = Customer.objects.get(id=customer_id)
    
    # 1. Create the Sales Order
    total_amount = weight_to_sell * price_per_kg
    order = SalesOrder.objects.create(
        customer=customer,
        date=order_date,
        weight_kg=0,
        price_per_kg=0, # Placeholder to satisfy the database
        total_amount=0,
        status='credit'
    )

    remaining_to_fulfill = weight_to_sell
    total_order_cost = 0

    # 2. FIFO Logic: Fetch batches ordered by date
    batches = Batch.objects.filter(coffee_type=coffee_type, weight_kg__gt=0).order_by('date')

    for batch in batches:
        if remaining_to_fulfill <= 0:
            break
        
        weight_from_this_batch = min(batch.weight_kg, remaining_to_fulfill)
        cost_from_this_batch = weight_from_this_batch * batch.price_per_kg
        
        # Record usage
        SalesOrderBatchUsage.objects.create(
            sales_order=order,
            batch=batch,
            weight_used=weight_from_this_batch,
            cost_at_sale=cost_from_this_batch
        )

        # Update batch and counters
        batch.weight_kg -= weight_from_this_batch
        batch.save()
        
        total_order_cost += cost_from_this_batch
        remaining_to_fulfill -= weight_from_this_batch

    # 3. Finalize Order Totals
    order.total_fifo_cost = total_order_cost
    order.profit = order.total_amount - total_order_cost
    order.save()
    
    return order

@api_view(['POST'])
@permission_classes([AllowAny])
@transaction.atomic
def create_sale(request):
    data = request.data
    customer_id = data.get('customer_id')
    items_data = data.get('items', [])
    order_date = data.get('date')
    
    if not customer_id or not items_data:
        return Response({"error": "Missing Customer or Items"}, status=400)

    customer = Customer.objects.get(id=customer_id)
    
    # 1. Create the Invoice Header
    order = SalesOrder.objects.create(
        customer=customer,
        date=order_date,
        weight_kg=0,
        price_per_kg=0,
        total_amount=0,
        status='credit'
    )

    grand_total_revenue = decimal.Decimal(0)
    total_fifo_cost = decimal.Decimal(0)
    total_weight = decimal.Decimal(0)

    # 2. Loop through the items
    for item in items_data:
        p_type = item.get('product_type')
        p_id = item.get('product_id')
        qty = decimal.Decimal(item.get('weight') or 0)
        price_per_unit = decimal.Decimal(item.get('price_per_kg') or 0)
        
        if qty <= 0: continue

        grand_total_revenue += (qty * price_per_unit)
        total_weight += qty

        # --- CASE: GREEN COFFEE ---
        if p_type == 'green':
            coffee_type = CoffeeType.objects.get(id=p_id)
            batches = Batch.objects.filter(coffee_type=coffee_type, weight_kg__gt=0).order_by('date')
            remaining = qty
            for b in batches:
                if remaining <= 0: break
                take = min(b.weight_kg, remaining)
                cost = take * b.price_per_kg
                SalesOrderBatchUsage.objects.create(sales_order=order, batch=b, weight_used=take, cost_at_sale=cost)
                b.weight_kg -= take
                b.save()
                total_fifo_cost += cost
                remaining -= take

        # --- CASE: ROASTED COFFEE (FIXED) ---
        elif p_type == 'roasted':
            # p_id here is the ID of the RoastedInventory row
            inv = RoastedInventory.objects.get(id=p_id)
            
            if inv.total_weight < qty:
                raise Exception(f"Shortage of {inv.blend.name}")
            
            unit_cost = inv.total_value / inv.total_weight
            item_cost = qty * unit_cost
            
            # Record the usage so it shows up in the "Roasted Details" page
            SalesOrderRoastedUsage.objects.create(
                sales_order=order,
                roasted_inventory=inv,
                weight_used=qty,
                cost_at_sale=item_cost
            )

            inv.total_weight -= qty
            inv.total_value -= item_cost
            inv.save()
            total_fifo_cost += item_cost

        # --- CASE: FLAVORS ---
        elif p_type == 'flavor':
            flavor_type = FlavorType.objects.get(id=p_id)
            f_batches = FlavorBatch.objects.filter(flavor_type=flavor_type, weight_kg__gt=0).order_by('date')
            remaining = qty
            for fb in f_batches:
                if remaining <= 0: break
                take = min(fb.weight_kg, remaining)
                cost = take * fb.price_per_kg
                fb.weight_kg -= take
                fb.save()
                total_fifo_cost += cost
                remaining -= take

    # 3. Finalize Totals
    discount_val = decimal.Decimal(data.get('discount_amount') or 0)
    order.total_amount = grand_total_revenue - discount_val
    order.weight_kg = total_weight
    order.total_fifo_cost = total_fifo_cost
    order.profit = order.total_amount - total_fifo_cost
    
    # 4. Handle Payment
    init_pay = decimal.Decimal(data.get('initial_payment_amount') or 0)
    if init_pay > 0:
        SalesPayment.objects.create(sales_order=order, amount=init_pay, date=order_date)
        if init_pay >= order.total_amount: order.status = 'paid'
        else: order.status = 'partial'
    
    order.save()
    return Response({"status": "success", "order_id": order.id})


@api_view(['POST'])
@permission_classes([AllowAny]) # FIX: This prevents the 403 error in development
@transaction.atomic
def settle_customer_payment(request):
    """Handles customer paying their debt for a specific order"""
    order_id = request.data.get('sales_order_id')
    amount_paid = decimal.Decimal(request.data.get('amount') or 0)
    
    if amount_paid <= 0:
        return Response({"error": "Invalid amount"}, status=400)

    try:
        order = SalesOrder.objects.get(id=order_id)
        
        # Safety Check: Don't allow paying more than what is owed
        if amount_paid > order.remaining_debt:
            return Response({"error": f"Amount exceeds debt. Remaining: {order.remaining_debt}"}, status=400)

        # 1. Create the Payment Record
        SalesPayment.objects.create(sales_order=order, amount=amount_paid)
        
        # 2. Update the Order Status based on new total paid
        # Note: .paid_amount is the @property we added to the model
        if order.paid_amount >= order.total_amount:
            order.status = 'paid'
        else:
            order.status = 'partial'
        
        order.save()
        
        return Response({
            "message": "Payment recorded",
            "new_status": order.status,
            "remaining": float(order.remaining_debt)
        })
    except SalesOrder.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

@api_view(['GET', 'POST'])
def customer_list(request):
    if request.method == 'GET':
        customers = Customer.objects.all()
        return Response(CustomerSerializer(customers, many=True).data)
    elif request.method == 'POST':
        serializer = CustomerSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=201)
        return Response(serializer.errors, status=400)

class BlendListView(generics.ListAPIView):
    queryset = Blend.objects.all()
    serializer_class = BlendSerializer

# This lists the actual Produced/Mixed Inventory
class BlendedInventoryListView(generics.ListAPIView):
    queryset = BlendedInventory.objects.all()
    serializer_class = BlendedInventorySerializer

# This lists the finished Roasted Inventory
class RoastedInventoryListView(generics.ListAPIView):
    queryset = RoastedInventory.objects.all()
    serializer_class = RoastedInventorySerializer

@api_view(['GET'])
@permission_classes([AllowAny])
def financial_dashboard(request):
    # 1. TOTAL SALES & PROFITS (FIFO)
    sales = SalesOrder.objects.all()
    total_revenue = sales.aggregate(Sum('total_amount'))['total_amount__sum'] or 0
    total_fifo_cost = sales.aggregate(Sum('total_fifo_cost'))['total_fifo_cost__sum'] or 0
    total_net_profit = total_revenue - total_fifo_cost

    # 2. DEBT ANALYSIS
    # Supplier Debt (What you owe)
    green_debt = sum(b.total_cost - b.paid_amount for b in Batch.objects.all())
    flavor_debt = sum(fb.total_cost - fb.paid_amount for fb in FlavorBatch.objects.all())
    total_supplier_debt = green_debt + flavor_debt

    # Customer Debt (What they owe you)
    total_customer_debt = sum(o.remaining_debt for o in sales)

    # 3. INVENTORY ASSET VALUE (Current warehouse value)
    stock_value = (
        sum(ct.total_value for ct in CoffeeType.objects.all()) +
        sum(bi.total_value for bi in BlendedInventory.objects.all()) +
        sum(ri.total_value for ri in RoastedInventory.objects.all()) +
        sum(ft.total_value for ft in FlavorType.objects.all())
    )

    # 4. MONTHLY PERFORMANCE
    monthly_stats = SalesOrder.objects.annotate(month=TruncMonth('date')).values('month').annotate(
        revenue=Sum('total_amount'),
        profit=Sum('profit')
    ).order_by('-month')

    # 5. CASH FLOW (Actual Money moving in and out)
    # Money In: From Customers
    money_in = SalesPayment.objects.all().order_by('-date')
    in_data = [{
        "date": p.date, 
        "amount": float(p.amount), 
        "sales_order__customer__name": p.sales_order.customer.name
    } for p in money_in]

    # Money Out: To Green Coffee Suppliers
    money_out_green = Payment.objects.all().order_by('-date')
    out_green = [{
        "date": p.date, 
        "amount": float(p.amount), 
        "batch__coffee_type__name": p.batch.coffee_type.name
    } for p in money_out_green]

    # Money Out: To Flavor Suppliers
    money_out_flavor = FlavorPayment.objects.all().order_by('-date')
    out_flavor = [{
        "date": p.date, 
        "amount": float(p.amount), 
        "batch__flavor_type__name": p.batch.flavor_type.name
    } for p in money_out_flavor]

    return Response({
        "summary": {
            "total_revenue": float(total_revenue),
            "total_net_profit": float(total_net_profit),
            "total_supplier_debt": float(total_supplier_debt),
            "total_customer_debt": float(total_customer_debt),
            "inventory_asset_value": float(stock_value),
        },
        "monthly_stats": list(monthly_stats),
        "transactions": {
            "in": in_data,
            "out": out_green + out_flavor
        }
    })

@api_view(['GET'])
def dashboard_summary(request):
    # 1. Financial Snapshot
    sales = SalesOrder.objects.all()
    total_revenue = sales.aggregate(Sum('total_amount'))['total_amount__sum'] or 0
    total_profit = sales.aggregate(Sum('profit'))['profit__sum'] or 0
    
    # 2. Debt Snapshot
    supplier_debt = sum(b.total_cost - b.paid_amount for b in Batch.objects.all()) + \
                    sum(fb.total_cost - fb.paid_amount for fb in FlavorBatch.objects.all())
    customer_debt = sum(o.remaining_debt for o in SalesOrder.objects.all())

    # 3. Stock Alerts (Items less than 10kg)
    low_stock = []
    for c in CoffeeType.objects.all():
        if c.total_weight < 10:
            low_stock.append({'name': c.name, 'weight': float(c.total_weight), 'type': 'Green'})
    
    for f in FlavorType.objects.all():
        if f.total_weight < 5:
            low_stock.append({'name': f.name, 'weight': float(f.total_weight), 'type': 'Flavor'})

    # 4. Recent Sales
    recent_sales = SalesOrderSerializer(SalesOrder.objects.order_by('-id')[:5], many=True).data

    return Response({
        "revenue": total_revenue,
        "profit": total_profit,
        "supplier_debt": supplier_debt,
        "customer_debt": customer_debt,
        "low_stock": low_stock,
        "recent_sales": recent_sales
    })

@api_view(['POST'])
def create_roast_recipe(request):
    name = request.data.get('name')
    ingredients = request.data.get('ingredients')
    recipe = RoastRecipe.objects.create(name=name)
    for item in ingredients:
        RoastRecipeIngredient.objects.create(
            recipe=recipe,
            blended_item_id=item.get('id') if item.get('type') == 'blended' else None,
            flavor_type_id=item.get('id') if item.get('type') == 'flavor' else None,
            standard_weight_kg=item['weight']
        )
    return Response({'status': 'success', 'id': recipe.id})

class RoastRecipeListView(generics.ListAPIView):
    queryset = RoastRecipe.objects.all()
    # You'll need a simple RoastRecipeSerializer (see below)
    serializer_class = RoastRecipeSerializer


@api_view(['GET'])
def roasted_item_detail(request, pk):
    try:
        item = RoastedInventory.objects.get(pk=pk)
        
        # 1. Incoming: All roasting logs for this specific shelf
        incoming = RoastingLog.objects.filter(
            blend=item.blend, 
            roast_level=item.roast_level
        ).order_by('-date')
        
        # 2. Outgoing: Find all sales through the new Usage table
        # This ensures multi-item invoices show up correctly
        usage_records = SalesOrderRoastedUsage.objects.filter(roasted_inventory=item).order_by('-sales_order__date')
        
        outgoing_data = []
        for usage in usage_records:
            outgoing_data.append({
                "id": usage.sales_order.id,
                "customer_name": usage.sales_order.customer.name,
                "date": usage.sales_order.date,
                "weight_kg": float(usage.weight_used),
                "price_per_kg": float(usage.sales_order.total_amount / usage.sales_order.weight_kg) if usage.sales_order.weight_kg > 0 else 0
            })

        return Response({
            "id": item.id,
            "name": item.blend.name,
            "roast_level": item.get_roast_level_display(),
            "roast_level_id": item.roast_level,
            "current_weight": item.total_weight,
            "current_value": item.total_value,
            "incoming": RoastingLogSerializer(incoming, many=True).data,
            "outgoing": outgoing_data # Now powered by the usage table
        })
    except RoastedInventory.DoesNotExist:
        return Response({"error": "Not found"}, status=404)