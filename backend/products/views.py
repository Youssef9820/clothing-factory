import decimal
from django.db import transaction
from django.db.models import Sum, Count
from django.db.models.functions import TruncMonth
from rest_framework import generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated

from .models import (
    CoffeeType, Batch, Payment, Blend, BlendIngredient, BlendedInventory, 
    ProductionLog, RoastedInventory, RoastingLog, FlavorType, FlavorBatch,
    FlavorPayment, SalesOrderBatchUsage, Customer, SalesOrder, SalesPayment, 
    RoastIngredientUsage, RoastRecipe, RoastRecipeIngredient, 
    SalesOrderRoastedUsage, ProductionIngredientUsage, ProductionFlavorUsage, SalesOrderBlendedUsage, SalesOrderFlavorUsage
)

from .serializers import (
    CoffeeTypeSerializer, BatchSerializer, BlendSerializer, 
    BlendedInventorySerializer, RoastedInventorySerializer, FlavorTypeSerializer, 
    FlavorBatchSerializer, SalesOrderSerializer, CustomerSerializer, 
    RoastRecipeSerializer, RoastingLogSerializer, ProductionIngredientUsageSerializer
)

# --- Standard Views ---

class CoffeeTypeView(generics.ListCreateAPIView):
    queryset = CoffeeType.objects.all()
    serializer_class = CoffeeTypeSerializer

# Allow Editing/Deleting a specific Green Coffee Type
class CoffeeTypeDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = CoffeeType.objects.all()
    serializer_class = CoffeeTypeSerializer    

class BatchCreateView(generics.CreateAPIView):
    queryset = Batch.objects.all()
    serializer_class = BatchSerializer

class FlavorTypeView(generics.ListCreateAPIView):
    queryset = FlavorType.objects.all()
    serializer_class = FlavorTypeSerializer

class FlavorBatchCreateView(generics.CreateAPIView):
    queryset = FlavorBatch.objects.all()
    serializer_class = FlavorBatchSerializer

class BlendListView(generics.ListAPIView):
    queryset = Blend.objects.all()
    serializer_class = BlendSerializer

class BlendedInventoryListView(generics.ListAPIView):
    queryset = BlendedInventory.objects.all()
    serializer_class = BlendedInventorySerializer

class RoastedInventoryListView(generics.ListAPIView):
    queryset = RoastedInventory.objects.all()
    serializer_class = RoastedInventorySerializer

class RoastRecipeListView(generics.ListAPIView):
    queryset = RoastRecipe.objects.all()
    serializer_class = RoastRecipeSerializer

# --- Payment Views ---

@api_view(['POST'])
def settle_payment(request):
    batch_id = request.data.get('batch_id')
    amount = decimal.Decimal(request.data.get('amount', 0))
    batch = Batch.objects.get(id=batch_id)
    
    remaining = batch.total_cost - batch.paid_amount
    if amount > remaining:
        return Response({'error': f'Amount exceeds remaining debt ({remaining})'}, status=400)
    
    batch.paid_amount += amount
    batch.save()
    Payment.objects.create(batch=batch, amount=amount)
    return Response({'status': 'success'})

@api_view(['POST'])
def settle_flavor_payment(request):
    batch = FlavorBatch.objects.get(id=request.data['batch_id'])
    amount = decimal.Decimal(request.data['amount'])
    batch.paid_amount += amount
    batch.save()
    FlavorPayment.objects.create(batch=batch, amount=amount)
    return Response({'status': 'success'})

@api_view(['POST'])
@transaction.atomic
def settle_customer_payment(request):
    order_id = request.data.get('sales_order_id')
    amount_paid = decimal.Decimal(request.data.get('amount') or 0)
    
    if amount_paid <= 0:
        return Response({"error": "Invalid amount"}, status=400)

    try:
        order = SalesOrder.objects.get(id=order_id)
        if amount_paid > order.remaining_debt:
            return Response({"error": f"Amount exceeds debt. Remaining: {order.remaining_debt}"}, status=400)

        SalesPayment.objects.create(sales_order=order, amount=amount_paid)
        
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

# --- Creation & Production Views ---

@api_view(['POST'])
def create_recipe(request):
    name = request.data.get('name')
    ingredients = request.data.get('ingredients')
    blend = Blend.objects.create(name=name)
    for item in ingredients:
        BlendIngredient.objects.create(
            blend=blend, 
            coffee_type_id=item.get('coffee_type') if item.get('type') == 'coffee' else None, 
            roast_level=item.get('roast_level') if item.get('type') == 'coffee' else None,
            flavor_type_id=item.get('flavor_type') if item.get('type') == 'flavor' else None, 
            standard_weight_kg=item['weight']
        )
    return Response({'status': 'success', 'id': blend.id})

@api_view(['PUT'])
@transaction.atomic
def update_blend_recipe(request, pk):
    """
    Updates a blend's name and fully replaces its ingredients.
    """
    try:
        blend = Blend.objects.get(pk=pk)
    except Blend.DoesNotExist:
        return Response({'error': 'Blend not found'}, status=404)

    # 1. Update Name
    new_name = request.data.get('name')
    if new_name:
        blend.name = new_name
        blend.save()

    # 2. Update Ingredients (Delete old, Create new)
    ingredients_data = request.data.get('ingredients')
    if ingredients_data is not None:
        # Wipe old ingredients
        BlendIngredient.objects.filter(blend=blend).delete()
        
        # Add new ones
        for item in ingredients_data:
            BlendIngredient.objects.create(
                blend=blend, 
                coffee_type_id=item.get('coffee_type') if item.get('type') == 'coffee' else None, 
                roast_level=item.get('roast_level') if item.get('type') == 'coffee' else None,
                flavor_type_id=item.get('flavor_type') if item.get('type') == 'flavor' else None, 
                standard_weight_kg=item['weight']
            )

    return Response({'status': 'success', 'message': 'Recipe updated'})

@api_view(['POST'])
def create_roast_recipe(request):
    # Note: With the new flow, Roast Recipes might be redundant or just templates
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

# --- CORE LOGIC: ROASTING (Green -> Roasted) ---
@api_view(['POST'])
@transaction.atomic
def roast_coffee(request):
    data = request.data
    coffee_type_id = data.get('coffee_type_id') 
    roast_level = data.get('roast_level') 
    input_weight = decimal.Decimal(data.get('input_weight', 0))
    output_weight = decimal.Decimal(data.get('output_weight', 0))

    if input_weight <= 0 or output_weight <= 0:
        return Response({"error": "Invalid weights"}, status=400)

    try:
        coffee = CoffeeType.objects.get(id=coffee_type_id)
    except CoffeeType.DoesNotExist:
        return Response({"error": "Coffee Type not found"}, status=404)

    if coffee.total_weight < input_weight:
        return Response({"error": f"Shortage of Green Coffee. Available: {coffee.total_weight}kg"}, status=400)

    loss_pct = ((input_weight - output_weight) / input_weight) * 100
    log = RoastingLog.objects.create(
        coffee_type=coffee,
        roast_level=roast_level,
        input_weight=input_weight,
        output_weight=output_weight,
        loss_percentage=loss_pct
    )

    total_cost_of_roast = decimal.Decimal(0)
    batches = Batch.objects.filter(coffee_type=coffee, weight_kg__gt=0).order_by('date')
    
    needed = input_weight
    for b in batches:
        if needed <= 0: break
        
        take = min(b.weight_kg, needed)
        RoastIngredientUsage.objects.create(roasting_log=log, batch=b, weight_used=take)
        
        cost_chunk = take * b.price_per_kg
        total_cost_of_roast += cost_chunk
        
        b.weight_kg -= take
        b.save()
        needed -= take

    roasted_item, _ = RoastedInventory.objects.get_or_create(
        coffee_type=coffee, 
        roast_level=roast_level
    )
    roasted_item.total_weight += output_weight
    roasted_item.total_value += total_cost_of_roast
    roasted_item.save()

    return Response({'status': 'success', 'final_weight': output_weight})

# --- CORE LOGIC: BLENDING (Roasted + Flavors -> Blend) ---
@api_view(['POST'])
@transaction.atomic
def produce_blend(request):
    blend_id = request.data.get('blend_id')
    ingredients = request.data.get('ingredients') 
    waste_weight = decimal.Decimal(request.data.get('waste_weight', 0))
    
    blend = Blend.objects.get(id=blend_id)
    total_cost = decimal.Decimal(0)
    total_weight_in = decimal.Decimal(0)

    log_entry = ProductionLog.objects.create(blend=blend, weight_produced=0, total_cost=0)

    for item in ingredients:
        qty = decimal.Decimal(item['weight'])
        total_weight_in += qty
        
        if item['type'] == 'coffee': 
            # item['id'] is the RoastedInventory ID
            inv = RoastedInventory.objects.get(id=item['id']) 
            
            if inv.total_weight < qty:
                return Response({"error": f"Shortage of {inv}"}, status=400)
            
            unit_cost = inv.total_value / inv.total_weight
            cost_chunk = qty * unit_cost
            
            inv.total_weight -= qty
            inv.total_value -= cost_chunk
            inv.save()
            
            ProductionIngredientUsage.objects.create(
                production_log=log_entry,
                roasted_inventory=inv,
                weight_used=qty
            )
            total_cost += cost_chunk

        elif item['type'] == 'flavor':
            flav = FlavorType.objects.get(id=item['id'])
            
            if flav.total_weight < qty:
                return Response({"error": f"Shortage of Flavor: {flav.name}"}, status=400)

            f_batches = FlavorBatch.objects.filter(flavor_type=flav, weight_kg__gt=0).order_by('date')
            remaining = qty
            cost_chunk = 0
            
            for fb in f_batches:
                if remaining <= 0: break
                take = min(fb.weight_kg, remaining)
                chunk = take * fb.price_per_kg
                cost_chunk += chunk
                
                fb.weight_kg -= take
                fb.save()
                remaining -= take
                
                # FIX: Record usage correctly in the Flavor Usage table
                ProductionFlavorUsage.objects.create(
                    production_log=log_entry,
                    flavor_batch=fb,
                    weight_used=take
                )
            
                total_cost += cost_chunk

                fb.weight_kg -= take
                fb.save()
                remaining -= take
            
            ProductionIngredientUsage.objects.create(
                production_log=log_entry,
                flavor_type=flav,
                weight_used=qty
            )
            total_cost += cost_chunk

    final_weight = total_weight_in - waste_weight
    
    inv, _ = BlendedInventory.objects.get_or_create(blend=blend)
    inv.total_weight += final_weight
    inv.total_value += total_cost
    inv.save()

    log_entry.weight_produced = final_weight
    log_entry.total_cost = total_cost
    log_entry.save()

    return Response({'status': 'success', 'produced': final_weight})

# --- Sales Views ---

@api_view(['POST'])
@transaction.atomic
def create_sale(request):
    data = request.data
    customer_id = data.get('customer_id')
    items_data = data.get('items', [])
    order_date = data.get('date')
    
    if not customer_id or not items_data:
        return Response({"error": "Missing Customer or Items"}, status=400)

    customer = Customer.objects.get(id=customer_id)
    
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
    types_in_order = set()

    for item in items_data:
        p_type = item.get('product_type')
        p_id = item.get('product_id')
        qty = decimal.Decimal(item.get('weight') or 0)
        price_per_unit = decimal.Decimal(item.get('price_per_kg') or 0)
        
        if qty <= 0:
            continue

        grand_total_revenue += (qty * price_per_unit)
        types_in_order.add(p_type)
        total_weight += qty

        if p_type == 'green':
            coffee_type = CoffeeType.objects.get(id=p_id)
            batches = Batch.objects.filter(coffee_type=coffee_type, weight_kg__gt=0).order_by('date')
            remaining = qty
            for b in batches:
                if remaining <= 0:
                    break
                take = min(b.weight_kg, remaining)
                cost = take * b.price_per_kg
                SalesOrderBatchUsage.objects.create(sales_order=order, batch=b, weight_used=take, cost_at_sale=cost)
                b.weight_kg -= take
                b.save()
                total_fifo_cost += cost
                remaining -= take

        elif p_type == 'roasted':
            inv = RoastedInventory.objects.get(id=p_id)
            if inv.total_weight < qty:
                raise Exception(f"Shortage of {inv}")
            
            unit_cost = inv.total_value / inv.total_weight
            item_cost = qty * unit_cost
            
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

        elif p_type == 'blended':
            # FIXED: Now properly tracks blended items separately
            inv = BlendedInventory.objects.get(id=p_id)
            
            if inv.total_weight < qty:
                raise Exception(f"Shortage of Blend: {inv.blend.name}")
            
            # Calculate Cost (Weighted Average)
            if inv.total_weight > 0:
                unit_cost = inv.total_value / inv.total_weight
            else:
                unit_cost = 0
            
            item_cost = qty * unit_cost
            
            # Create usage record (THIS IS THE KEY FIX!)
            SalesOrderBlendedUsage.objects.create(
                sales_order=order,
                blended_inventory=inv,
                weight_used=qty,
                cost_at_sale=item_cost
            )
            
            # Update Inventory
            inv.total_weight -= qty
            inv.total_value -= item_cost
            inv.save()
            
            # Add to Order Cost
            total_fifo_cost += item_cost

        elif p_type == 'flavor':
            # FIXED: Now properly tracks flavor items separately
            flavor_type = FlavorType.objects.get(id=p_id)
            
            if flavor_type.total_weight < qty:
                raise Exception(f"Shortage of Flavor: {flavor_type.name}")
            
            # Use FIFO for flavors
            f_batches = FlavorBatch.objects.filter(flavor_type=flavor_type, weight_kg__gt=0).order_by('date')
            remaining = qty
            item_cost = decimal.Decimal(0)
            
            for fb in f_batches:
                if remaining <= 0:
                    break
                take = min(fb.weight_kg, remaining)
                cost = take * fb.price_per_kg
                item_cost += cost
                fb.weight_kg -= take
                fb.save()
                remaining -= take
            
            # Create usage record (THIS IS THE KEY FIX!)
            SalesOrderFlavorUsage.objects.create(
                sales_order=order,
                flavor_type=flavor_type,
                weight_used=qty,
                cost_at_sale=item_cost
            )
            
            total_fifo_cost += item_cost

    if len(types_in_order) == 1:
        order.product_type = list(types_in_order)[0]
    elif len(types_in_order) > 1:
        order.product_type = 'mixed'

    discount_val = decimal.Decimal(data.get('discount_amount') or 0)
    order.discount_amount = discount_val
    order.total_amount = grand_total_revenue - discount_val
    order.weight_kg = total_weight
    order.total_fifo_cost = total_fifo_cost
    order.profit = order.total_amount - total_fifo_cost
    
    init_pay = decimal.Decimal(data.get('initial_payment_amount') or 0)
    if init_pay > 0:
        SalesPayment.objects.create(sales_order=order, amount=init_pay, date=order_date)
        if init_pay >= order.total_amount:
            order.status = 'paid'
        else:
            order.status = 'partial'
    
    order.save()
    return Response({"status": "success", "order_id": order.id})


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

# --- Reporting Views ---

# views.py

@api_view(['GET'])
def inventory_costs_report(request):
    inv_type = request.query_params.get('type', 'green')
    report_data = []

    if inv_type == 'green':
        items = CoffeeType.objects.all()
    elif inv_type == 'blended':
        items = BlendedInventory.objects.all()
    elif inv_type in ['light', 'medium', 'dark', 'specialty']:
        items = RoastedInventory.objects.filter(roast_level=inv_type)
    else:
        items = FlavorType.objects.all()

    for item in items:
        # Defaults
        opening_qty = 0
        opening_c = 0
        added_qty = 0  # Purchases or Production
        added_c = 0
        
        t_prod_usage = 0
        t_sales_usage = 0
        
        if inv_type == 'green':
            name = item.name
            
            # 1. Opening Stock (Batches marked as opening)
            op_batches = item.batches.filter(is_opening_stock=True)
            opening_qty = sum(b.weight_kg for b in op_batches) + sum(u.weight_used for b in op_batches for u in b.roastingredientusage_set.all()) + sum(u.weight_used for b in op_batches for u in b.sales_usages.all())
            opening_c = sum(b.total_cost for b in op_batches)

            # 2. Purchases (Batches NOT marked as opening)
            pur_batches = item.batches.filter(is_opening_stock=False)
            added_qty = sum(b.weight_kg for b in pur_batches) + sum(u.weight_used for b in pur_batches for u in b.roastingredientusage_set.all()) + sum(u.weight_used for b in pur_batches for u in b.sales_usages.all())
            added_c = sum(b.total_cost for b in pur_batches)

            # Usages
            for b in item.batches.all():
                t_prod_usage += sum(u.weight_used for u in b.roastingredientusage_set.all())
                t_sales_usage += sum(u.weight_used for u in b.sales_usages.all())

        elif inv_type == 'flavor':
            name = item.name
            
            # 1. Opening Stock
            op_batches = item.flavor_batches.filter(is_opening_stock=True)
            # We must reconstruct original weight by adding back usage
            # Note: ProductionIngredientUsage doesn't link to FlavorBatch directly in simple models, 
            # but if you track it simply:
            current_op_weight = sum(b.weight_kg for b in op_batches)
            # Simplified: For flavors, we might just take current total_cost of opening batches
            opening_qty = current_op_weight # (Approximate if we don't strictly track batch usage for flavors)
            opening_c = sum(b.total_cost for b in op_batches)

            # 2. Purchases
            pur_batches = item.flavor_batches.filter(is_opening_stock=False)
            added_qty = sum(b.weight_kg for b in pur_batches)
            added_c = sum(b.total_cost for b in pur_batches)

            t_prod_usage = sum(u.weight_used for u in ProductionFlavorUsage.objects.filter(flavor_batch__flavor_type=item))
            t_sales_usage = 0
            book_bal = item.total_weight
            total_usage = t_prod_usage + t_sales_usage
            
            # Total ever in system
            total_input = book_bal + total_usage
            
            # If we assume Added_Qty (Production) is known, then Opening = Total_Input - Production
            if inv_type == 'flavor':
                 # Flavors are bought, so added_qty is Purchases
                 # We can use the batches to split
                 pass # Logic above is okay-ish, but let's stick to the mathematical total for consistency if needed.

        elif inv_type == 'blended':
            name = item.blend.name
            t_prod_usage = 0
            t_sales_usage = sum(o.weight_kg for o in SalesOrder.objects.filter(product_type='blended', blend=item.blend))
            
            # Production (Added Qty)
            added_qty = sum(log.weight_produced for log in item.blend.production_runs.all())
            added_c = sum(log.total_cost for log in item.blend.production_runs.all())
            
            # Opening = (Ending + Usage) - Production
            book_bal = item.total_weight
            opening_qty = (book_bal + t_sales_usage) - added_qty
            # Cost logic is complex for blended opening, usually 0 unless migration
            opening_c = 0 

        elif inv_type in ['light', 'medium', 'dark', 'specialty']:
            name = f"{item.coffee_type.name}"
            t_prod_usage = sum(u.weight_used for u in item.productioningredientusage_set.all())
            t_sales_usage = sum(u.weight_used for u in item.salesorderroastedusage_set.all())
            
            # Production (Added Qty) from Roasting Logs
            # We need to find logs that produced THIS item
            logs = RoastingLog.objects.filter(coffee_type=item.coffee_type, roast_level=item.roast_level)
            added_qty = sum(l.output_weight for l in logs)
            # Value of roasted addition is harder to get from logs directly without recalculating
            # simplified:
            added_c = 0 
            
            book_bal = item.total_weight
            opening_qty = (book_bal + t_prod_usage + t_sales_usage) - added_qty
            opening_c = 0

        # --- Final Compilation ---
        # For Green/Flavor, we calculated detailed Opening vs Added.
        # For others, we used backtrack.
        
        usage_total = t_prod_usage + t_sales_usage
        
        report_data.append({
            'id': item.id,
            'name': name,
            'opening_stock': opening_qty,
            'opening_cost': opening_c,
            'added_qty': added_qty,  
            'added_cost': added_c,    
            'usage_qty': usage_total,
            'prod_usage': t_prod_usage,    
            'sales_usage': t_sales_usage,  
            'book_balance': item.total_weight,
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

@api_view(['GET'])
def financial_dashboard(request):
    sales = SalesOrder.objects.all()
    total_revenue = sales.aggregate(Sum('total_amount'))['total_amount__sum'] or 0
    total_fifo_cost = sales.aggregate(Sum('total_fifo_cost'))['total_fifo_cost__sum'] or 0
    total_net_profit = total_revenue - total_fifo_cost

    green_debt = sum(b.total_cost - b.paid_amount for b in Batch.objects.all())
    flavor_debt = sum(fb.total_cost - fb.paid_amount for fb in FlavorBatch.objects.all())
    total_supplier_debt = green_debt + flavor_debt

    total_customer_debt = sum(o.remaining_debt for o in sales)

    stock_value = (
        sum(ct.total_value for ct in CoffeeType.objects.all()) +
        sum(bi.total_value for bi in BlendedInventory.objects.all()) +
        sum(ri.total_value for ri in RoastedInventory.objects.all()) +
        sum(ft.total_value for ft in FlavorType.objects.all())
    )

    monthly_stats = SalesOrder.objects.annotate(month=TruncMonth('date')).values('month').annotate(
        revenue=Sum('total_amount'),
        profit=Sum('profit')
    ).order_by('-month')

    money_in = SalesPayment.objects.all().order_by('-date')
    in_data = [{
        "date": p.date, 
        "amount": float(p.amount), 
        "sales_order__customer__name": p.sales_order.customer.name
    } for p in money_in]

    money_out_green = Payment.objects.all().order_by('-date')
    out_green = [{
        "date": p.date, 
        "amount": float(p.amount), 
        "batch__coffee_type__name": p.batch.coffee_type.name
    } for p in money_out_green]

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
    sales = SalesOrder.objects.all()
    total_revenue = sales.aggregate(Sum('total_amount'))['total_amount__sum'] or 0
    total_profit = sales.aggregate(Sum('profit'))['profit__sum'] or 0
    
    supplier_debt = sum(b.total_cost - b.paid_amount for b in Batch.objects.all()) + \
                    sum(fb.total_cost - fb.paid_amount for fb in FlavorBatch.objects.all())
    customer_debt = sum(o.remaining_debt for o in SalesOrder.objects.all())

    low_stock = []
    for c in CoffeeType.objects.all():
        if c.total_weight < 10:
            low_stock.append({'name': c.name, 'weight': float(c.total_weight), 'type': 'Green'})
    
    for f in FlavorType.objects.all():
        if f.total_weight < 5:
            low_stock.append({'name': f.name, 'weight': float(f.total_weight), 'type': 'Flavor'})

    recent_sales = SalesOrderSerializer(SalesOrder.objects.order_by('-id')[:5], many=True).data

    return Response({
        "revenue": total_revenue,
        "profit": total_profit,
        "supplier_debt": supplier_debt,
        "customer_debt": customer_debt,
        "low_stock": low_stock,
        "recent_sales": recent_sales
    })

@api_view(['GET'])
def roasted_item_detail(request, pk):
    try:
        item = RoastedInventory.objects.get(pk=pk)
        
        # CHANGED: Filter by coffee_type, not blend
        incoming = RoastingLog.objects.filter(
            coffee_type=item.coffee_type, 
            roast_level=item.roast_level
        ).order_by('-date')
        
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
            "name": item.coffee_type.name, # Changed from blend.name
            "roast_level": item.get_roast_level_display(),
            "roast_level_id": item.roast_level,
            "current_weight": item.total_weight,
            "current_value": item.total_value,
            "incoming": RoastingLogSerializer(incoming, many=True).data,
            "outgoing": outgoing_data 
        })
    except RoastedInventory.DoesNotExist:
        return Response({"error": "Not found"}, status=404)


# --- BALANCE & REPORTS ---

@api_view(['POST'])
def update_customer_opening(request):
    customer_id = request.data.get('customer_id')
    amount = request.data.get('amount')
    # Get the month/year being viewed to anchor the balance to that date
    month = request.data.get('month')
    year = request.data.get('year')
    
    try:
        customer = Customer.objects.get(id=customer_id)
        customer.opening_balance = decimal.Decimal(amount)
        
        if month and year:
            # Set the anchor date to the 1st of that month
            import datetime
            customer.opening_balance_date = datetime.date(int(year), int(month), 1)
            
        customer.save()
        return Response({'status': 'success'})
    except Customer.DoesNotExist:
        return Response({'error': 'Customer not found'}, status=404)

@api_view(['GET'])
def customer_balance_report(request):
    month = int(request.query_params.get('month', 1))
    year = int(request.query_params.get('year', 2026))
    
    import datetime
    import calendar
    
    # 1. Define Dates
    # Start of the report month
    report_start_date = datetime.date(year, month, 1)
    
    # End of the report month
    last_day = calendar.monthrange(year, month)[1]
    report_end_date = datetime.date(year, month, last_day)

    report_data = []
    
    customers = Customer.objects.all()
    for c in customers:
        # --- 2. Calculate Opening Balance (As of 1st of selected month) ---
        calculated_opening = decimal.Decimal(0)
        
        # Check if there is an anchor date and if the report is happening ON or AFTER it
        if c.opening_balance_date and report_start_date >= c.opening_balance_date:
            # Anchor Logic: Start with Manual Amount
            base = c.opening_balance
            
            # Add activity BETWEEN Anchor Date and Report Start Date
            delta_sales = SalesOrder.objects.filter(
                customer=c, 
                date__gte=c.opening_balance_date, 
                date__lt=report_start_date
            ).aggregate(Sum('total_amount'))['total_amount__sum'] or 0
            
            delta_payments = SalesPayment.objects.filter(
                sales_order__customer=c, 
                date__gte=c.opening_balance_date, 
                date__lt=report_start_date
            ).aggregate(Sum('amount'))['amount__sum'] or 0
            
            calculated_opening = base + delta_sales - delta_payments
            
        else:
            # Historical Logic: Calculate purely from system history from start of time
            hist_sales = SalesOrder.objects.filter(
                customer=c, 
                date__lt=report_start_date
            ).aggregate(Sum('total_amount'))['total_amount__sum'] or 0
            
            hist_payments = SalesPayment.objects.filter(
                sales_order__customer=c, 
                date__lt=report_start_date
            ).aggregate(Sum('amount'))['amount__sum'] or 0
            
            calculated_opening = hist_sales - hist_payments

        # --- 3. Calculate Current Month Activity ---
        current_sales = SalesOrder.objects.filter(
            customer=c, 
            date__gte=report_start_date, 
            date__lte=report_end_date
        ).aggregate(Sum('total_amount'))['total_amount__sum'] or 0
        
        current_discounts = SalesOrder.objects.filter(
            customer=c, 
            date__gte=report_start_date, 
            date__lte=report_end_date
        ).aggregate(Sum('discount_amount'))['discount_amount__sum'] or 0
        
        current_payments = SalesPayment.objects.filter(
            sales_order__customer=c, 
            date__gte=report_start_date, 
            date__lte=report_end_date
        ).aggregate(Sum('amount'))['amount__sum'] or 0

        # --- 4. Closing Balance ---
        # Balance = Opening + Net Sales - Payments
        closing_balance = calculated_opening + current_sales - current_payments

        report_data.append({
            'customer_id': c.id,
            'customer_name': c.name,
            'opening_balance': calculated_opening,
            'sales': current_sales,
            'payments': current_payments,
            'discounts': current_discounts,
            'remaining_balance': closing_balance
        })

    return Response(report_data)

@api_view(['GET'])
def sales_product_report(request):
    month = int(request.query_params.get('month', 1))
    year = int(request.query_params.get('year', 2026))
    
    # Filter Orders by date
    orders = SalesOrder.objects.filter(date__year=year, date__month=month)
    
    product_stats = {}

    def add_stat(p_id, p_name, category, type_ar, weight, cost_to_customer, roast_level=''):
        # Create unique key for dictionary
        key = f"{category}_{p_id}"
        
        if key not in product_stats:
            # Generate Unique Code (G-1, R-1, B-1, F-1)
            prefix = category[0].upper() 
            if category == 'flavor': prefix = 'F' # Ensure Flavor is F (Green is G)
            
            code = f"{prefix}-{p_id}"

            product_stats[key] = {
                'code': code, 
                'name': p_name, 
                'type_ar': type_ar,
                'category': category,       # New field for reliable filtering
                'roast_level': roast_level, # New field for reliable filtering
                'qty': decimal.Decimal(0),
                'total_value': decimal.Decimal(0)
            }
        product_stats[key]['qty'] += weight
        product_stats[key]['total_value'] += cost_to_customer

    for order in orders:
        # Green
        for usage in order.batch_usages.all():
            avg_price = order.total_amount / order.weight_kg if order.weight_kg else 0
            val = usage.weight_used * avg_price
            # Pass 'green' as category
            add_stat(usage.batch.coffee_type.id, usage.batch.coffee_type.name, "green", "بن أخضر", usage.weight_used, val)

        # Roasted
        for usage in order.roasted_usages.all():
            avg_price = order.total_amount / order.weight_kg if order.weight_kg else 0
            val = usage.weight_used * avg_price
            r_level_ar = usage.roasted_inventory.get_roast_level_display()
            full_name = f"{usage.roasted_inventory.coffee_type.name} ({r_level_ar})"
            # Pass 'roasted' and the raw roast_level slug (e.g., 'medium')
            add_stat(usage.roasted_inventory.id, full_name, "roasted", "بن محمص", usage.weight_used, val, usage.roasted_inventory.roast_level)

        # Blended
        for usage in order.blended_usages.all():
            avg_price = order.total_amount / order.weight_kg if order.weight_kg else 0
            val = usage.weight_used * avg_price
            add_stat(usage.blended_inventory.blend.id, usage.blended_inventory.blend.name, "blended", "توليفة", usage.weight_used, val)

        # Flavor
        for usage in order.flavor_usages.all():
            avg_price = order.total_amount / order.weight_kg if order.weight_kg else 0
            val = usage.weight_used * avg_price
            add_stat(usage.flavor_type.id, usage.flavor_type.name, "flavor", "نكهات", usage.weight_used, val)

    # Format list
    result = []
    for k, v in product_stats.items():
        avg = v['total_value'] / v['qty'] if v['qty'] > 0 else 0
        result.append({
            'code': v['code'],
            'type_ar': v['type_ar'], # "النوع" column
            'type_en': v['name'],    # "النوع 2" column (Name)
            'category': v['category'], # Internal use for filtering
            'roast_level': v['roast_level'], # Internal use for filtering
            'qty': v['qty'],
            'avg_price': avg,
            'total_value': v['total_value']
        })
    
    return Response(result)


# --- INITIAL BALANCE / OPENING STOCK ---

@api_view(['POST'])
@transaction.atomic
def add_initial_balance(request):
    """
    Adds OR Updates Opening Stock.
    If an opening stock batch exists, it updates it. Otherwise, it creates one.
    """
    p_type = request.data.get('type') # 'green', 'roasted', 'blended', 'flavor'
    p_id = request.data.get('id')
    weight = decimal.Decimal(request.data.get('weight', 0))
    price_per_kg = decimal.Decimal(request.data.get('price_per_kg', 0))
    date_val = request.data.get('date')

    if weight <= 0:
        return Response({"error": "Weight must be positive"}, status=400)

    total_val = weight * price_per_kg

    if p_type == 'green':
        # Check if opening stock exists
        batch = Batch.objects.filter(coffee_type_id=p_id, is_opening_stock=True).first()
        
        if batch:
            # Update existing
            batch.weight_kg = weight
            batch.price_per_kg = price_per_kg
            batch.total_cost = total_val
            batch.paid_amount = total_val # Assume opening stock is fully paid
            batch.date = date_val
            batch.save()
            msg = "Opening stock updated"
        else:
            # Create new
            Batch.objects.create(
                coffee_type_id=p_id,
                date=date_val, 
                weight_kg=weight,
                price_per_kg=price_per_kg,
                total_cost=total_val,
                paid_amount=total_val,
                is_opening_stock=True  
            )
            msg = "Opening stock added"

    elif p_type == 'flavor':
        batch = FlavorBatch.objects.filter(flavor_type_id=p_id, is_opening_stock=True).first()
        
        if batch:
            batch.weight_kg = weight
            batch.price_per_kg = price_per_kg
            batch.total_cost = total_val
            batch.paid_amount = total_val
            batch.date = date_val
            batch.save()
            msg = "Flavor opening stock updated"
        else:
            FlavorBatch.objects.create(
                flavor_type_id=p_id,
                date=date_val,
                weight_kg=weight,
                price_per_kg=price_per_kg,
                total_cost=total_val,
                paid_amount=total_val,
                is_opening_stock=True 
            )
            msg = "Flavor opening stock added"


    elif p_type == 'roasted':
        
        roast_lvl = request.data.get('roast_level', 'medium')
        date_val = request.data.get('date')
        
        try:
            coffee = CoffeeType.objects.get(id=p_id)
        except CoffeeType.DoesNotExist:
            return Response({"error": "Green Coffee ID not found"}, status=404)

        # 1. Get or Create the Roasted Inventory Item
        item, created = RoastedInventory.objects.get_or_create(
            coffee_type=coffee,
            roast_level=roast_lvl,
            defaults={'total_weight': 0, 'total_value': 0}
        )

        # 2. Check for existing "Opening" log (input_weight=0 marks it as Opening/Adjustment)
        existing_log = RoastingLog.objects.filter(
            coffee_type=coffee, 
            roast_level=roast_lvl, 
            input_weight=0
        ).first()

        if existing_log:
            # UPDATE EXISTING OPENING STOCK
            # Calculate differences
            weight_diff = weight - existing_log.output_weight
            
            # For value, we assume the user is correcting the entry. 
            # Since we don't store old price, we adjust value based on the NEW price provided.
            # (New Value - Old Weight * New Price) effectively resets the value contribution of this log
            old_value_estimated = existing_log.output_weight * price_per_kg
            value_diff = total_val - old_value_estimated


            existing_log.output_weight = weight
            existing_log.date = date_val
            existing_log.save()

# Update Inventory
            item.total_weight += weight_diff
            item.total_value += value_diff
            
            # Safety Check: Prevent negative balances from adjustment math
            if item.total_weight < 0: item.total_weight = 0
            if item.total_value < 0: item.total_value = 0
            
            
            msg = "Roasted opening stock updated"
        else:
            # CREATE NEW OPENING STOCK
            # input_weight=0 ensures we know this didn't consume green coffee
            RoastingLog.objects.create(
                coffee_type=coffee,
                roast_level=roast_lvl,
                input_weight=0, 
                output_weight=weight,
                loss_percentage=0,
                date=date_val
            )
            
            item.total_weight += weight
            # FIXED: Used total_val instead of total_value_added
            item.total_value += total_val
            msg = "Roasted opening stock added"
        item.save()
        msg = "Roasted inventory adjusted"

    elif p_type == 'blended':
        # p_id is interpreted as the BLEND ID here
        try:
            blend = Blend.objects.get(id=p_id)
        except Blend.DoesNotExist:
            return Response({"error": "Blend not found"}, status=404)

        item, _ = BlendedInventory.objects.get_or_create(blend=blend)
        
        # Check for existing "Opening" log (identified by having NO ingredients used)
        # We assume if a log has 0 ingredients, it's a manual adjustment/opening stock
        existing_log = ProductionLog.objects.filter(blend=blend).annotate(
            ing_count=Count('ingredient_usages')
        ).filter(ing_count=0).first()

        if existing_log:
            # UPDATE EXISTING
            weight_diff = weight - existing_log.weight_produced
            value_diff = total_val - existing_log.total_cost

            existing_log.weight_produced = weight
            existing_log.total_cost = total_val
            existing_log.date = date_val
            existing_log.save()

            item.total_weight += weight_diff
            item.total_value += value_diff
            msg = "Blended opening stock updated"
        else:
            # CREATE NEW
            ProductionLog.objects.create(
                blend=blend,
                date=date_val,
                weight_produced=weight,
                total_cost=total_val
            )
            item.total_weight += weight
            item.total_value += total_val
            msg = "Blended opening stock added"
        
        # Safety Check
        if item.total_weight < 0: item.total_weight = 0
        if item.total_value < 0: item.total_value = 0
        
        item.save()

    else:
        return Response({"error": "Invalid Type"}, status=400)

    return Response({'status': 'success', 'message': msg})

# --- BACKUP VIEW ---

@api_view(['GET'])
def full_system_backup(request):
    """
    Returns all data for a full system backup
    """
    data = {
        'green_coffee': CoffeeTypeSerializer(CoffeeType.objects.all(), many=True).data,
        'roasted_inventory': RoastedInventorySerializer(RoastedInventory.objects.all(), many=True).data,
        'blended_inventory': BlendedInventorySerializer(BlendedInventory.objects.all(), many=True).data,
        'flavors': FlavorTypeSerializer(FlavorType.objects.all(), many=True).data,
        'customers': CustomerSerializer(Customer.objects.all(), many=True).data,
        'sales_orders': SalesOrderSerializer(SalesOrder.objects.all(), many=True).data,
        'batches': BatchSerializer(Batch.objects.all(), many=True).data,
        'blends_recipes': BlendSerializer(Blend.objects.all(), many=True).data,
    }
    return Response(data)

@api_view(['GET'])
def get_available_dates(request):
    # Collect all unique years from Sales and Payments
    years = set()
    
    # Add years from Sales Orders
    order_dates = SalesOrder.objects.dates('date', 'year')
    for d in order_dates:
        years.add(d.year)
        
    # Add years from Payments
    payment_dates = SalesPayment.objects.dates('date', 'year')
    for d in payment_dates:
        years.add(d.year)
        
    # Always include current year and next year (for planning)
    import datetime
    current_year = datetime.date.today().year
    years.add(current_year)
    years.add(current_year + 1)
    
    # Sort years
    sorted_years = sorted(list(years))
    
    # Return 12 months and the dynamic years
    return Response({
        'months': list(range(1, 13)),
        'years': sorted_years
    })
