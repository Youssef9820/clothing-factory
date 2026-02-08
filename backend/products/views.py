import decimal
from django.db import transaction
from django.db.models import Sum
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
    SalesOrderRoastedUsage, ProductionIngredientUsage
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

    for item in items_data:
        p_type = item.get('product_type')
        p_id = item.get('product_id')
        qty = decimal.Decimal(item.get('weight') or 0)
        price_per_unit = decimal.Decimal(item.get('price_per_kg') or 0)
        
        if qty <= 0: continue

        grand_total_revenue += (qty * price_per_unit)
        total_weight += qty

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
        elif p_type == 'blended':
            # Get the Blended Inventory Item
            inv = BlendedInventory.objects.get(id=p_id)
            
            if inv.total_weight < qty:
                raise Exception(f"Shortage of Blend: {inv.blend.name}")
            
            # 1. Calculate Cost (Weighted Average)
            # Formula: (Total Value / Total Weight) * Qty Sold
            if inv.total_weight > 0:
                unit_cost = inv.total_value / inv.total_weight
            else:
                unit_cost = 0
            
            item_cost = qty * unit_cost
            
            # 2. Update Inventory
            inv.total_weight -= qty
            inv.total_value -= item_cost
            inv.save()
            
            # 3. Add to Order Cost
            total_fifo_cost += item_cost
            
            # 4. Optional: If this is the only item, link it to the order header for reporting
            # (This helps the 'inventory_costs_report' find the sale later)
            if len(items_data) == 1:
                order.blend = inv.blend
                order.product_type = 'blended'
                order.save()

    discount_val = decimal.Decimal(data.get('discount_amount') or 0)
    order.total_amount = grand_total_revenue - discount_val
    order.weight_kg = total_weight
    order.total_fifo_cost = total_fifo_cost
    order.profit = order.total_amount - total_fifo_cost
    
    init_pay = decimal.Decimal(data.get('initial_payment_amount') or 0)
    if init_pay > 0:
        SalesPayment.objects.create(sales_order=order, amount=init_pay, date=order_date)
        if init_pay >= order.total_amount: order.status = 'paid'
        else: order.status = 'partial'
    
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
        t_prod = 0
        t_sales = 0
        
        if inv_type == 'green':
            name = item.name
            for b in item.batches.all():
                # Green used in Roasting (via RoastIngredientUsage)
                t_prod += sum(u.weight_used for u in b.roastingredientusage_set.all())
                # Green sold directly
                t_sales += sum(u.weight_used for u in b.sales_usages.all())
        
        elif inv_type == 'blended':
            name = item.blend.name
            # Blended is final product
            t_prod = 0
            t_sales = sum(o.weight_kg for o in SalesOrder.objects.filter(product_type='blended', blend=item.blend))

        elif inv_type in ['light', 'medium', 'dark', 'specialty']:
            name = f"{item.coffee_type.name}"
            # Roasted used in Blending (via ProductionIngredientUsage)
            t_prod = sum(u.weight_used for u in item.productioningredientusage_set.all())
            # Roasted sold directly
            t_sales = sum(u.weight_used for u in item.salesorderroastedusage_set.all())

        else: # flavors
            name = item.name
            # Flavors used in Blending (via ProductionIngredientUsage)
            t_prod = sum(u.weight_used for u in ProductionIngredientUsage.objects.filter(flavor_type=item))
            t_sales = sum(u.weight_used for u in item.flavor_batches.all())

        usage_total = t_prod + t_sales
        book_bal = item.total_weight
        opening_qty = book_bal + usage_total
        
        avg_p = (item.total_value / book_bal) if book_bal > 0 else 0
        if book_bal == 0 and usage_total > 0:
             avg_p = 0 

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