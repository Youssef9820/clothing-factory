import decimal
from django.db import transaction
from django.db.models import Sum, Count
from django.db.models.functions import TruncMonth
from rest_framework import generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated

from .models import (
    CoffeeType,
    Batch,
    Payment,
    Blend,
    BlendIngredient,
    BlendedInventory,
    ProductionLog,
    ProductionIngredientUsage,
    ProductionFlavorUsage,
    RoastedInventory,
    RoastingLog,
    RoastIngredientUsage,
    FlavorType,
    FlavorBatch,
    FlavorPayment,
    Customer,
    CustomerOpeningBalance,
    SalesOrder,
    SalesPayment,
    SalesOrderBatchUsage,
    SalesOrderRoastedUsage,
    SalesOrderBlendedUsage,
    SalesOrderFlavorUsage,
    RoastRecipe,
    RoastRecipeIngredient,
    RoastedNote,
)

from .serializers import (
    CoffeeTypeSerializer, BatchSerializer, BlendSerializer, 
    BlendedInventorySerializer, RoastedInventorySerializer, FlavorTypeSerializer, 
    FlavorBatchSerializer, SalesOrderSerializer, CustomerSerializer, 
    RoastRecipeSerializer, RoastingLogSerializer, ProductionIngredientUsageSerializer,
    PaymentSerializer
)

# --- Standard Views ---

class CoffeeTypeView(generics.ListCreateAPIView):
    queryset = CoffeeType.objects.all()
    serializer_class = CoffeeTypeSerializer

    def list(self, request, *args, **kwargs):
        import calendar
        import datetime
        from .models import InventorySnapshot

        month_str = request.query_params.get('month')
        year_str = request.query_params.get('year')
        if not month_str or not year_str:
            return super().list(request, *args, **kwargs)

        month = int(month_str)
        year = int(year_str)

        # Data starts from Feb 2026
        if (year, month) < (2026, 2):
            return Response([])

        start_date = datetime.date(year, month, 1)
        last_day = calendar.monthrange(year, month)[1]
        end_date = datetime.date(year, month, last_day)

        if month == 1:
            prev_month, prev_year = 12, year - 1
        else:
            prev_month, prev_year = month - 1, year

        data = []
        for item in CoffeeType.objects.all().order_by('id'):
            # Opening from previous month snapshot if present; otherwise from opening batch inside same month
            prev_snap = InventorySnapshot.objects.filter(
                close_record__month=prev_month,
                close_record__year=prev_year,
                item_type='green',
                item_id=item.id,
            ).first()

            opening_batch = Batch.objects.filter(
                coffee_type=item,
                is_opening_stock=True,
                date__gte=start_date,
                date__lte=end_date,
            ).order_by('-date', '-id').first()

            if prev_snap:
                opening_qty = prev_snap.physical_balance
                opening_cost = prev_snap.total_value
            elif opening_batch:
                opening_used_total = decimal.Decimal(0)
                opening_used_total += sum(u.weight_used for u in opening_batch.roastingredientusage_set.all())
                opening_used_total += sum(u.weight_used for u in opening_batch.sales_usages.all())
                opening_qty = opening_batch.weight_kg + opening_used_total
                opening_cost = opening_batch.total_cost
            else:
                opening_qty = decimal.Decimal(0)
                opening_cost = decimal.Decimal(0)

            purchase_batches = Batch.objects.filter(
                coffee_type=item,
                date__gte=start_date,
                date__lte=end_date,
                is_opening_stock=False,
            ).order_by('-date', '-id')

            added_qty = decimal.Decimal(0)
            added_cost = decimal.Decimal(0)
            total_debt = decimal.Decimal(0)
            batches_payload = []

            for b in purchase_batches:
                # Rebuild original weight from legacy consumption records
                original_weight = decimal.Decimal(b.weight_kg)
                original_weight += sum(u.weight_used for u in b.roastingredientusage_set.all())
                original_weight += sum(u.weight_used for u in b.sales_usages.all())

                month_used_from_batch = decimal.Decimal(0)
                usage_history = []
                for usage in b.roastingredientusage_set.filter(
                    roasting_log__date__gte=start_date,
                    roasting_log__date__lte=end_date,
                ):
                    month_used_from_batch += usage.weight_used
                    usage_history.append({
                        'type': 'roast',
                        'date': usage.roasting_log.date,
                        'name': f"Roast: {usage.roasting_log.get_roast_level_display()}",
                        'weight': usage.weight_used,
                    })
                for s_usage in b.sales_usages.filter(
                    sales_order__date__gte=start_date,
                    sales_order__date__lte=end_date,
                ):
                    month_used_from_batch += s_usage.weight_used
                    usage_history.append({
                        'type': 'sale',
                        'date': s_usage.sales_order.date,
                        'name': s_usage.sales_order.customer.name,
                        'weight': s_usage.weight_used,
                    })
                usage_history = sorted(usage_history, key=lambda x: str(x['date']), reverse=True)

                total_debt += (b.total_cost - b.paid_amount)
                added_qty += original_weight
                added_cost += b.total_cost

                batches_payload.append({
                    'id': b.id,
                    'coffee_type': item.id,
                    'date': b.date,
                    'weight_kg': original_weight - month_used_from_batch,
                    'price_per_kg': b.price_per_kg,
                    'total_cost': b.total_cost,
                    'paid_amount': b.paid_amount,
                    'payments': PaymentSerializer(b.payments.all(), many=True).data,
                    'usage_history': usage_history,
                    'is_opening_stock': b.is_opening_stock,
                })

            t_prod_usage = sum(
                u.weight_used
                for u in RoastIngredientUsage.objects.filter(
                    batch__coffee_type=item,
                    roasting_log__date__gte=start_date,
                    roasting_log__date__lte=end_date,
                )
            )
            t_sales_usage = sum(
                u.weight_used
                for u in SalesOrderBatchUsage.objects.filter(
                    batch__coffee_type=item,
                    sales_order__date__gte=start_date,
                    sales_order__date__lte=end_date,
                )
            )
            usage_total = t_prod_usage + t_sales_usage

            total_in_qty = opening_qty + added_qty
            total_in_cost = opening_cost + added_cost
            book_balance = total_in_qty - usage_total

            if book_balance > 0 and total_in_qty > 0:
                avg_unit_cost = total_in_cost / total_in_qty
                ending_cost = book_balance * avg_unit_cost
            else:
                ending_cost = decimal.Decimal(0)

            if opening_qty > 0:
                opening_price = (opening_cost / opening_qty) if opening_qty else decimal.Decimal(0)
                batches_payload.insert(0, {
                    'id': opening_batch.id if opening_batch else f'opening-{item.id}-{year}-{month}',
                    'coffee_type': item.id,
                    'date': opening_batch.date if opening_batch else start_date,
                    'weight_kg': opening_qty,
                    'price_per_kg': opening_price,
                    'total_cost': opening_cost,
                    'paid_amount': opening_cost,
                    'payments': [],
                    'usage_history': [],
                    'is_opening_stock': True,
                })

            data.append({
                'id': item.id,
                'name': item.name,
                'total_weight': book_balance,
                'total_value': ending_cost,
                'total_debt': total_debt,
                'batches': batches_payload,
            })

        return Response(data)

class CoffeeTypeDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = CoffeeType.objects.all()
    serializer_class = CoffeeTypeSerializer    

class BatchCreateView(generics.CreateAPIView):
    queryset = Batch.objects.all()
    serializer_class = BatchSerializer

class FlavorTypeView(generics.ListCreateAPIView):
    queryset = FlavorType.objects.all()
    serializer_class = FlavorTypeSerializer

    def list(self, request, *args, **kwargs):
        import calendar
        import datetime
        from .models import InventorySnapshot
        from .serializers import FlavorPaymentSerializer

        month_str = request.query_params.get('month')
        year_str = request.query_params.get('year')
        if not month_str or not year_str:
            return super().list(request, *args, **kwargs)

        month = int(month_str)
        year = int(year_str)

        if (year, month) < (2026, 2):
            return Response([])

        start_date = datetime.date(year, month, 1)
        last_day = calendar.monthrange(year, month)[1]
        end_date = datetime.date(year, month, last_day)

        if month == 1:
            prev_month, prev_year = 12, year - 1
        else:
            prev_month, prev_year = month - 1, year

        data = []
        for item in FlavorType.objects.all().order_by('id'):
            prev_snap = InventorySnapshot.objects.filter(
                close_record__month=prev_month,
                close_record__year=prev_year,
                item_type='flavor',
                item_id=item.id,
            ).first()

            opening_batch = FlavorBatch.objects.filter(
                flavor_type=item,
                is_opening_stock=True,
                date__gte=start_date,
                date__lte=end_date,
            ).order_by('-date', '-id').first()

            if prev_snap:
                opening_qty = prev_snap.physical_balance
                opening_cost = prev_snap.total_value
            elif opening_batch:
                opening_qty = opening_batch.weight_kg
                opening_cost = opening_batch.total_cost
            else:
                opening_qty = decimal.Decimal(0)
                opening_cost = decimal.Decimal(0)

            # IMPORTANT: FlavorBatch.weight_kg is decremented by production/sales.
            # If we're using an opening_batch (no previous snapshot), opening_qty is already
            # the *remaining* amount. For month totals, reconstruct the original opening
            # by adding back this month's production usage from that opening batch.
            opening_prod_usage = decimal.Decimal(0)
            if (not prev_snap) and opening_batch:
                opening_prod_usage = sum(
                    u.weight_used
                    for u in ProductionFlavorUsage.objects.filter(
                        flavor_batch=opening_batch,
                        production_log__date__gte=start_date,
                        production_log__date__lte=end_date,
                    )
                )

            purchase_batches = FlavorBatch.objects.filter(
                flavor_type=item,
                date__gte=start_date,
                date__lte=end_date,
                is_opening_stock=False,
            ).order_by('date', 'id')

            t_sales_usage = sum(
                u.weight_used
                for u in SalesOrderFlavorUsage.objects.filter(
                    flavor_type=item,
                    sales_order__date__gte=start_date,
                    sales_order__date__lte=end_date,
                )
            )

            added_qty = decimal.Decimal(0)
            added_cost = decimal.Decimal(0)
            total_debt = decimal.Decimal(0)
            batches_payload = []

            remaining_sales_to_allocate = decimal.Decimal(t_sales_usage)
            opening_sales_alloc = decimal.Decimal(0)

            if opening_qty > 0 and remaining_sales_to_allocate > 0:
                opening_sales_alloc = min(opening_qty, remaining_sales_to_allocate)
                remaining_sales_to_allocate -= opening_sales_alloc

            opening_qty_for_totals = opening_qty
            if (not prev_snap) and opening_batch:
                opening_qty_for_totals = opening_qty + opening_prod_usage + opening_sales_alloc

            for b in purchase_batches:
                month_used_from_batch = decimal.Decimal(0)

                month_used_from_batch += sum(
                    u.weight_used
                    for u in ProductionFlavorUsage.objects.filter(
                        flavor_batch=b,
                        production_log__date__gte=start_date,
                        production_log__date__lte=end_date,
                    )
                )

                available_after_prod = decimal.Decimal(b.weight_kg) - month_used_from_batch
                if available_after_prod < 0:
                    available_after_prod = decimal.Decimal(0)

                sales_alloc = decimal.Decimal(0)
                if remaining_sales_to_allocate > 0 and available_after_prod > 0:
                    sales_alloc = min(available_after_prod, remaining_sales_to_allocate)
                    remaining_sales_to_allocate -= sales_alloc

                remaining_weight = available_after_prod - sales_alloc

                total_debt += (b.total_cost - b.paid_amount)
                added_qty += b.weight_kg
                added_cost += b.total_cost

                batches_payload.append({
                    'id': b.id,
                    'flavor_type': item.id,
                    'date': b.date,
                    'weight_kg': remaining_weight,
                    'price_per_kg': b.price_per_kg,
                    'total_cost': b.total_cost,
                    'paid_amount': b.paid_amount,
                    'payments': FlavorPaymentSerializer(b.payments.all(), many=True).data,
                    'is_opening_stock': b.is_opening_stock,
                })

            t_prod_usage = sum(
                u.weight_used
                for u in ProductionFlavorUsage.objects.filter(
                    flavor_batch__flavor_type=item,
                    production_log__date__gte=start_date,
                    production_log__date__lte=end_date,
                )
            )
            usage_total = t_prod_usage + t_sales_usage

            total_in_qty = opening_qty_for_totals + added_qty
            total_in_cost = opening_cost + added_cost
            book_balance = total_in_qty - usage_total

            if book_balance > 0 and total_in_qty > 0:
                avg_unit_cost = total_in_cost / total_in_qty
                ending_cost = book_balance * avg_unit_cost
            else:
                ending_cost = decimal.Decimal(0)

            if opening_qty > 0:
                opening_price = (opening_cost / opening_qty) if opening_qty else decimal.Decimal(0)
                batches_payload.insert(0, {
                    'id': opening_batch.id if opening_batch else f'opening-flavor-{item.id}-{year}-{month}',
                    'flavor_type': item.id,
                    'date': opening_batch.date if opening_batch else start_date,
                    'weight_kg': opening_qty - opening_sales_alloc,
                    'price_per_kg': opening_price,
                    'total_cost': opening_cost,
                    'paid_amount': opening_cost,
                    'payments': [],
                    'is_opening_stock': True,
                })

            data.append({
                'id': item.id,
                'name': item.name,
                'total_weight': book_balance,
                'total_value': ending_cost,
                'total_debt': total_debt,
                'batches': batches_payload,
                'physical_balance': item.physical_balance,
            })

        return Response(data)

class FlavorBatchCreateView(generics.CreateAPIView):
    queryset = FlavorBatch.objects.all()
    serializer_class = FlavorBatchSerializer

class BlendListView(generics.ListAPIView):
    queryset = Blend.objects.all()
    serializer_class = BlendSerializer

class BlendedInventoryListView(generics.ListAPIView):
    queryset = BlendedInventory.objects.all()
    serializer_class = BlendedInventorySerializer

    def list(self, request, *args, **kwargs):
        import calendar
        import datetime
        from .models import InventorySnapshot
        from .serializers import ProductionLogSerializer

        month_str = request.query_params.get('month')
        year_str = request.query_params.get('year')
        if not month_str or not year_str:
            return super().list(request, *args, **kwargs)

        month = int(month_str)
        year = int(year_str)

        if (year, month) < (2026, 2):
            return Response([])

        start_date = datetime.date(year, month, 1)
        last_day = calendar.monthrange(year, month)[1]
        end_date = datetime.date(year, month, last_day)

        if month == 1:
            prev_month, prev_year = 12, year - 1
        else:
            prev_month, prev_year = month - 1, year

        data = []
        for item in BlendedInventory.objects.select_related('blend').all().order_by('id'):
            prev_snap = InventorySnapshot.objects.filter(
                close_record__month=prev_month,
                close_record__year=prev_year,
                item_type='blended',
                item_id=item.id,
            ).first()

            opening_qty = prev_snap.physical_balance if prev_snap else decimal.Decimal(0)
            opening_cost = prev_snap.total_value if prev_snap else decimal.Decimal(0)

            runs = item.blend.production_runs.filter(date__gte=start_date, date__lte=end_date)
            added_qty = sum(r.weight_produced for r in runs)
            added_cost = sum(r.total_cost for r in runs)

            t_sales_usage = sum(
                u.weight_used
                for u in SalesOrderBlendedUsage.objects.filter(
                    blended_inventory=item,
                    sales_order__date__gte=start_date,
                    sales_order__date__lte=end_date,
                )
            )

            book_balance = opening_qty + added_qty - t_sales_usage

            if book_balance > 0 and (opening_qty + added_qty) > 0:
                avg_unit_cost = (opening_cost + added_cost) / (opening_qty + added_qty)
                ending_cost = book_balance * avg_unit_cost
            else:
                ending_cost = decimal.Decimal(0)
            production_history = ProductionLogSerializer(runs.order_by('-date', '-id'), many=True).data

            data.append({
                'id': item.id,
                'blend_name': item.blend.name,
                'total_weight': book_balance,
                'total_value': ending_cost,
                'price_per_kg': (ending_cost / book_balance) if book_balance > 0 else decimal.Decimal(0),
                'production_history': production_history,
            })

        return Response(data)

class RoastedInventoryListView(generics.ListAPIView):
    queryset = RoastedInventory.objects.all()
    serializer_class = RoastedInventorySerializer

    def list(self, request, *args, **kwargs):
        import calendar
        import datetime
        from .models import InventorySnapshot
        from .serializers import RoastingLogSerializer

        month_str = request.query_params.get('month')
        year_str = request.query_params.get('year')
        if not month_str or not year_str:
            return super().list(request, *args, **kwargs)

        month = int(month_str)
        year = int(year_str)

        if (year, month) < (2026, 2):
            return Response([])

        start_date = datetime.date(year, month, 1)
        last_day = calendar.monthrange(year, month)[1]
        end_date = datetime.date(year, month, last_day)

        if month == 1:
            prev_month, prev_year = 12, year - 1
        else:
            prev_month, prev_year = month - 1, year

        data = []
        for item in RoastedInventory.objects.select_related('coffee_type').all().order_by('id'):
            prev_snap = InventorySnapshot.objects.filter(
                close_record__month=prev_month,
                close_record__year=prev_year,
                item_type='roasted',
                item_id=item.id,
            ).first()

            opening_qty = prev_snap.physical_balance if prev_snap else decimal.Decimal(0)
            opening_cost = prev_snap.total_value if prev_snap else decimal.Decimal(0)

            logs = RoastingLog.objects.filter(
                coffee_type=item.coffee_type,
                roast_level=item.roast_level,
                date__gte=start_date,
                date__lte=end_date,
            ).order_by('-date', '-id')

            added_qty = sum(l.output_weight for l in logs)
            added_cost = sum(
                (u.weight_used * u.batch.price_per_kg)
                for u in RoastIngredientUsage.objects.filter(
                    roasting_log__in=logs,
                ).select_related('batch')
            )

            t_prod_usage = sum(
                u.weight_used
                for u in ProductionIngredientUsage.objects.filter(
                    roasted_inventory=item,
                    production_log__date__gte=start_date,
                    production_log__date__lte=end_date,
                )
            )
            t_sales_usage = sum(
                u.weight_used
                for u in SalesOrderRoastedUsage.objects.filter(
                    roasted_inventory=item,
                    sales_order__date__gte=start_date,
                    sales_order__date__lte=end_date,
                )
            )

            usage_total = t_prod_usage + t_sales_usage
            book_balance = opening_qty + added_qty - usage_total

            if book_balance > 0 and (opening_qty + added_qty) > 0:
                avg_unit_cost = (opening_cost + added_cost) / (opening_qty + added_qty)
                ending_cost = book_balance * avg_unit_cost
            else:
                ending_cost = decimal.Decimal(0)
            history = RoastingLogSerializer(logs, many=True).data

            data.append({
                'id': item.id,
                'coffee_name': item.coffee_type.name,
                'coffee_type_id': item.coffee_type.id,
                'roast_level': item.roast_level,
                'total_weight': book_balance,
                'total_value': ending_cost,
                'history': history,
            })

        return Response(data)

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
    try:
        blend = Blend.objects.get(pk=pk)
    except Blend.DoesNotExist:
        return Response({'error': 'Blend not found'}, status=404)

    new_name = request.data.get('name')
    if new_name:
        blend.name = new_name
        blend.save()

    ingredients_data = request.data.get('ingredients')
    if ingredients_data is not None:
        BlendIngredient.objects.filter(blend=blend).delete()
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

    import datetime
    import calendar
    date_str = data.get('date')
    month_str = data.get('month')
    year_str = data.get('year')

    roast_date = None
    if date_str:
        try:
            roast_date = datetime.date.fromisoformat(str(date_str))
        except ValueError:
            return Response({"error": "Invalid date"}, status=400)
    elif month_str and year_str:
        try:
            m = int(month_str)
            y = int(year_str)
            roast_date = datetime.date(y, m, 1)
        except Exception:
            return Response({"error": "Invalid month/year"}, status=400)
    else:
        roast_date = datetime.date.today()

    # Data starts from Feb 2026
    if (roast_date.year, roast_date.month) < (2026, 2):
        return Response({"error": "No data before Feb 2026"}, status=400)

    last_day = calendar.monthrange(roast_date.year, roast_date.month)[1]
    month_end = datetime.date(roast_date.year, roast_date.month, last_day)

    if input_weight <= 0 or output_weight <= 0:
        return Response({"error": "Invalid weights"}, status=400)

    try:
        coffee = CoffeeType.objects.get(id=coffee_type_id)
    except CoffeeType.DoesNotExist:
        return Response({"error": "Coffee Type not found"}, status=404)

    def _effective_green_batch_available_kg(batch, as_of_date):
        """Reconstruct batch availability as-of a past date.

        batch.weight_kg stores *current* remaining weight. If we're viewing/consuming as-of a past date,
        we add back any usages that happened AFTER that date.
        """
        future_roast_used = batch.roastingredientusage_set.filter(
            roasting_log__date__gt=as_of_date
        ).aggregate(total=Sum('weight_used'))['total'] or decimal.Decimal(0)

        future_sale_used = batch.sales_usages.filter(
            sales_order__date__gt=as_of_date
        ).aggregate(total=Sum('weight_used'))['total'] or decimal.Decimal(0)

        return (batch.weight_kg or decimal.Decimal(0)) + future_roast_used + future_sale_used

    available_as_of = sum(
        _effective_green_batch_available_kg(b, roast_date)
        for b in Batch.objects.filter(coffee_type=coffee, date__lte=roast_date)
    )
    if available_as_of < input_weight:
        return Response({"error": f"Shortage of Green Coffee. Available: {available_as_of}kg"}, status=400)

    loss_pct = ((input_weight - output_weight) / input_weight) * 100
    log = RoastingLog.objects.create(
        coffee_type=coffee,
        roast_level=roast_level,
        input_weight=input_weight,
        output_weight=output_weight,
        loss_percentage=loss_pct
    )

    # Ensure the usage is attributed to the intended month/year (do not rely on auto_now_add)
    log.date = roast_date
    log.save(update_fields=['date'])

    total_cost_of_roast = decimal.Decimal(0)
    batches = Batch.objects.filter(
        coffee_type=coffee,
        date__lte=month_end,
    ).order_by('date')
    
    needed = input_weight
    for b in batches:
        if needed <= 0: break

        effective_available = _effective_green_batch_available_kg(b, roast_date)
        if effective_available <= 0:
            continue

        take = min(effective_available, needed)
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

    import datetime
    import calendar
    date_str = request.data.get('date')
    month_str = request.data.get('month')
    year_str = request.data.get('year')

    prod_date = None
    if date_str:
        try:
            prod_date = datetime.date.fromisoformat(str(date_str))
        except ValueError:
            return Response({"error": "Invalid date"}, status=400)
    elif month_str and year_str:
        try:
            m = int(month_str)
            y = int(year_str)
            prod_date = datetime.date(y, m, 1)
        except Exception:
            return Response({"error": "Invalid month/year"}, status=400)
    else:
        prod_date = datetime.date.today()

    if (prod_date.year, prod_date.month) < (2026, 2):
        return Response({"error": "No data before Feb 2026"}, status=400)

    last_day = calendar.monthrange(prod_date.year, prod_date.month)[1]
    month_end = datetime.date(prod_date.year, prod_date.month, last_day)
    
    blend = Blend.objects.get(id=blend_id)
    total_cost = decimal.Decimal(0)
    total_weight_in = decimal.Decimal(0)

    log_entry = ProductionLog.objects.create(blend=blend, weight_produced=0, total_cost=0)
    log_entry.date = prod_date
    log_entry.save(update_fields=['date'])

    for item in ingredients:
        qty = decimal.Decimal(item['weight'])
        total_weight_in += qty
        
        if item['type'] == 'coffee': 
            inv = RoastedInventory.objects.get(id=item['id']) 

            future_prod_used = ProductionIngredientUsage.objects.filter(
                roasted_inventory=inv,
                production_log__date__gt=prod_date,
            ).aggregate(total=Sum('weight_used'))['total'] or decimal.Decimal(0)

            future_sales_used = SalesOrderRoastedUsage.objects.filter(
                roasted_inventory=inv,
                sales_order__date__gt=prod_date,
            ).aggregate(total=Sum('weight_used'))['total'] or decimal.Decimal(0)

            effective_available = (inv.total_weight or decimal.Decimal(0)) + future_prod_used + future_sales_used

            if effective_available < qty:
                return Response({"error": f"Shortage of {inv}"}, status=400)

            unit_cost = (inv.total_value / inv.total_weight) if inv.total_weight and inv.total_weight > 0 else decimal.Decimal(0)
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

            def _effective_flavor_batch_available_kg(flavor_batch, as_of_date):
                future_prod_used = ProductionFlavorUsage.objects.filter(
                    flavor_batch=flavor_batch,
                    production_log__date__gt=as_of_date,
                ).aggregate(total=Sum('weight_used'))['total'] or decimal.Decimal(0)

                return (flavor_batch.weight_kg or decimal.Decimal(0)) + future_prod_used

            f_batches = FlavorBatch.objects.filter(
                flavor_type=flav,
                date__lte=month_end,
            ).order_by('date')
            
            remaining = decimal.Decimal(qty)
            cost_chunk = decimal.Decimal(0)
            
            for fb in f_batches:
                if remaining <= 0: break

                effective_available = _effective_flavor_batch_available_kg(fb, prod_date)
                if effective_available <= 0:
                    continue

                take = min(effective_available, remaining)
                
                price = fb.price_per_kg if fb.price_per_kg is not None else 0
                chunk = take * decimal.Decimal(price)
                cost_chunk += chunk
                
                fb.weight_kg -= take
                fb.save()
                remaining -= take
                
                ProductionFlavorUsage.objects.create(
                    production_log=log_entry,
                    flavor_batch=fb,
                    weight_used=take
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

    import datetime
    order_date_raw = data.get('date')
    if isinstance(order_date_raw, datetime.date):
        order_date = order_date_raw
    else:
        try:
            order_date = datetime.date.fromisoformat(str(order_date_raw))
        except Exception:
            return Response({"error": "Invalid date"}, status=400)
    
    # Extract fees
    tahn_fee = decimal.Decimal(data.get('tahn_fee') or 0)
    khidma_fee = decimal.Decimal(data.get('khidma_fee') or 0)
    
    if not customer_id:
        return Response({"error": "Missing Customer"}, status=400)
        
    # Check if they have NO items AND NO fees
    if not items_data and tahn_fee == 0 and khidma_fee == 0:
        return Response({"error": "Missing Items or Services"}, status=400)

    try:
        customer = Customer.objects.get(id=customer_id)
    except Customer.DoesNotExist:
        return Response({"error": "Customer not found"}, status=404)
    
    order = SalesOrder.objects.create(
        customer=customer,
        date=order_date,
        weight_kg=0,
        price_per_kg=0,
        total_amount=0,
        status='credit'
    )


    grand_total_revenue = tahn_fee + khidma_fee
    total_fifo_cost = decimal.Decimal(0)
    total_weight = decimal.Decimal(0)
    types_in_order = set()
    
    if tahn_fee > 0 or khidma_fee > 0:
        types_in_order.add('mixed')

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

            def _effective_green_batch_available_kg(batch, as_of_date):
                future_roast_used = batch.roastingredientusage_set.filter(
                    roasting_log__date__gt=as_of_date
                ).aggregate(total=Sum('weight_used'))['total'] or decimal.Decimal(0)

                future_sale_used = batch.sales_usages.filter(
                    sales_order__date__gt=as_of_date
                ).aggregate(total=Sum('weight_used'))['total'] or decimal.Decimal(0)

                return (batch.weight_kg or decimal.Decimal(0)) + future_roast_used + future_sale_used

            batches = Batch.objects.filter(
                coffee_type=coffee_type,
                date__lte=order_date,
            ).order_by('date')
            remaining = qty
            for b in batches:
                if remaining <= 0:
                    break

                effective_available = _effective_green_batch_available_kg(b, order_date)
                if effective_available <= 0:
                    continue

                take = min(effective_available, remaining)
                cost = take * b.price_per_kg
                SalesOrderBatchUsage.objects.create(sales_order=order, batch=b, weight_used=take, cost_at_sale=cost)
                b.weight_kg -= take
                b.save()
                total_fifo_cost += cost
                remaining -= take

            if remaining > 0:
                return Response({"error": f"Shortage of Green Coffee. Missing: {remaining}kg"}, status=400)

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
            inv = BlendedInventory.objects.get(id=p_id)
            
            if inv.total_weight < qty:
                raise Exception(f"Shortage of Blend: {inv.blend.name}")
            
            if inv.total_weight > 0:
                unit_cost = inv.total_value / inv.total_weight
            else:
                unit_cost = 0
            
            item_cost = qty * unit_cost
            
            SalesOrderBlendedUsage.objects.create(
                sales_order=order,
                blended_inventory=inv,
                weight_used=qty,
                cost_at_sale=item_cost
            )
            
            inv.total_weight -= qty
            inv.total_value -= item_cost
            inv.save()
            
            total_fifo_cost += item_cost

        elif p_type == 'flavor':
            flavor_type = FlavorType.objects.get(id=p_id)

            # Time-travel inventory for flavors:
            # FlavorBatch.weight_kg is decremented by production and sales. When creating a sale
            # in a past month, we must add back consumption that happened *after* order_date.
            f_batches = list(FlavorBatch.objects.filter(
                flavor_type=flavor_type,
                date__lte=order_date,
            ).order_by('date', 'id'))

            # Future sales usage (not batch-linked) - allocate back FIFO across batches
            future_sales_used = SalesOrderFlavorUsage.objects.filter(
                flavor_type=flavor_type,
                sales_order__date__gt=order_date,
            ).aggregate(total=Sum('weight_used'))['total'] or decimal.Decimal(0)

            effective_batches = []
            remaining_future_sales_to_add_back = decimal.Decimal(future_sales_used)
            for fb in f_batches:
                future_prod_used = ProductionFlavorUsage.objects.filter(
                    flavor_batch=fb,
                    production_log__date__gt=order_date,
                ).aggregate(total=Sum('weight_used'))['total'] or decimal.Decimal(0)

                base_available = (fb.weight_kg or decimal.Decimal(0)) + future_prod_used

                # Estimate the original batch quantity to cap add-backs.
                # (Because fb.weight_kg is the *current remaining* after later consumption.)
                price = fb.price_per_kg or decimal.Decimal(0)
                if price and price > 0:
                    max_original_qty = (fb.total_cost or decimal.Decimal(0)) / price
                else:
                    max_original_qty = base_available

                room_for_sales_add_back = max_original_qty - base_available
                if room_for_sales_add_back < 0:
                    room_for_sales_add_back = decimal.Decimal(0)

                sales_add_back = decimal.Decimal(0)
                if remaining_future_sales_to_add_back > 0 and room_for_sales_add_back > 0:
                    sales_add_back = min(room_for_sales_add_back, remaining_future_sales_to_add_back)
                    remaining_future_sales_to_add_back -= sales_add_back

                effective_available = base_available + sales_add_back

                effective_batches.append((fb, effective_available))

            effective_total = sum(eff for _, eff in effective_batches)
            if effective_total < qty:
                missing = qty - effective_total
                return Response({"error": f"Shortage of Flavor. Missing: {missing}kg"}, status=400)

            remaining = qty
            item_cost = decimal.Decimal(0)
            for fb, eff in effective_batches:
                if remaining <= 0:
                    break
                if eff <= 0:
                    continue

                take = min(eff, remaining)
                cost = take * (fb.price_per_kg or decimal.Decimal(0))
                item_cost += cost

                # decrement actual current batch balance
                fb.weight_kg -= take
                fb.save(update_fields=['weight_kg'])
                remaining -= take

            SalesOrderFlavorUsage.objects.create(
                sales_order=order,
                flavor_type=flavor_type,
                weight_used=qty,
                cost_at_sale=item_cost
            )
            
            total_fifo_cost += item_cost

        elif p_type == 'طحن':
            pass  

        elif p_type == 'خدمة':
            pass  


    discount_val = decimal.Decimal(data.get('discount_amount') or 0)
    

    order.tahn_fee = tahn_fee
    order.tahn_weight = decimal.Decimal(data.get('tahn_weight') or 0)
    order.khidma_fee = khidma_fee
    order.khidma_weight = decimal.Decimal(data.get('khidma_weight') or 0)
    
    order.discount_amount = discount_val
    order.total_amount = grand_total_revenue - discount_val
    order.weight_kg = total_weight
    

    if not types_in_order and (tahn_fee > 0 or khidma_fee > 0):
        order.product_type = 'mixed'
    elif len(types_in_order) == 1:
        order.product_type = list(types_in_order)[0]
    elif len(types_in_order) > 1:
        order.product_type = 'mixed'
        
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

@api_view(['GET'])
def inventory_costs_report(request):
    import datetime
    import calendar
    from .models import MonthCloseRecord, InventorySnapshot

    today = datetime.date.today()
    month_str = request.query_params.get('month')
    year_str = request.query_params.get('year')
    
    # Get requested month/year
    month = int(month_str) if month_str else today.month
    year = int(year_str) if year_str else today.year

    # =========================================================================
    # PHASE 1: THE "GENESIS" STATE (FEBRUARY 2026 OR EARLIER)
    # This runs the exact live data calculations for your base month.
    # =========================================================================
    if year < 2026 or (year == 2026 and month <= 2):
        start_date = datetime.date(year, month, 1)
        last_day = calendar.monthrange(year, month)[1]
        end_date = datetime.date(year, month, last_day)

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
            opening_qty = 0
            opening_c = 0
            added_qty = 0
            added_c = 0
            t_prod_usage = 0
            t_sales_usage = 0
            book_balance = item.total_weight
            ending_cost = item.total_value
            
            if inv_type == 'green':
                name = item.name
                op_batches = item.batches.filter(is_opening_stock=True)
                opening_qty = sum(b.weight_kg for b in op_batches) + sum(u.weight_used for b in op_batches for u in b.roastingredientusage_set.all()) + sum(u.weight_used for b in op_batches for u in b.sales_usages.all())
                opening_c = sum(b.total_cost for b in op_batches)

                pur_batches = item.batches.filter(is_opening_stock=False)
                added_qty = sum(b.weight_kg for b in pur_batches) + sum(u.weight_used for b in pur_batches for u in b.roastingredientusage_set.all()) + sum(u.weight_used for b in pur_batches for u in b.sales_usages.all())
                added_c = sum(b.total_cost for b in pur_batches)

                for b in item.batches.all():
                    t_prod_usage += sum(u.weight_used for u in b.roastingredientusage_set.all())
                    t_sales_usage += sum(u.weight_used for u in b.sales_usages.all())

            elif inv_type == 'flavor':
                name = item.name
                op_batches = item.flavor_batches.filter(
                    is_opening_stock=True,
                    date__gte=start_date,
                    date__lte=end_date,
                )
                opening_qty = sum(b.weight_kg for b in op_batches)
                opening_c = sum(b.total_cost for b in op_batches)

                pur_batches = item.flavor_batches.filter(
                    is_opening_stock=False,
                    date__gte=start_date,
                    date__lte=end_date,
                )
                added_qty = sum(b.weight_kg for b in pur_batches)
                added_c = sum(b.total_cost for b in pur_batches)

                t_prod_usage = sum(
                    u.weight_used
                    for u in ProductionFlavorUsage.objects.filter(
                        flavor_batch__flavor_type=item,
                        production_log__date__gte=start_date,
                        production_log__date__lte=end_date,
                    )
                )
                t_sales_usage = sum(
                    u.weight_used
                    for u in SalesOrderFlavorUsage.objects.filter(
                        flavor_type=item,
                        sales_order__date__gte=start_date,
                        sales_order__date__lte=end_date,
                    )
                )

                usage_total = t_prod_usage + t_sales_usage
                # Flavor batch weights are stored as the *remaining* quantities after
                # consumption (production/sales) because we decrement FlavorBatch.weight_kg.
                # For cost math, reconstruct the month inputs by adding back month usage,
                # otherwise usage is effectively subtracted twice.
                total_in_qty = opening_qty + added_qty + usage_total
                total_in_cost = opening_c + added_c
                book_balance = total_in_qty - usage_total

                if book_balance > 0 and total_in_qty > 0:
                    avg_unit_cost = total_in_cost / total_in_qty
                    ending_cost = book_balance * avg_unit_cost
                else:
                    ending_cost = 0

            elif inv_type == 'blended':
                name = item.blend.name
                t_prod_usage = 0
                t_sales_usage = sum(o.weight_kg for o in SalesOrder.objects.filter(product_type='blended', blend=item.blend))
                added_qty = sum(log.weight_produced for log in item.blend.production_runs.all())
                added_c = sum(log.total_cost for log in item.blend.production_runs.all())
                opening_qty = (item.total_weight + t_sales_usage) - added_qty
                opening_c = 0 

            elif inv_type in ['light', 'medium', 'dark', 'specialty']:
                name = f"{item.coffee_type.name}"
                t_prod_usage = sum(u.weight_used for u in item.productioningredientusage_set.all())
                t_sales_usage = sum(u.weight_used for u in item.salesorderroastedusage_set.all())
                logs = RoastingLog.objects.filter(coffee_type=item.coffee_type, roast_level=item.roast_level)
                added_qty = sum(l.output_weight for l in logs)
                added_c = 0 
                opening_qty = (item.total_weight + t_prod_usage + t_sales_usage) - added_qty
                opening_c = 0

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
                'book_balance': book_balance,
                'physical_balance': item.physical_balance,
                'ending_cost': ending_cost,
            })
        return Response(report_data)

    # =========================================================================
    # PHASE 2: NEW SYSTEM (MARCH 2026 AND BEYOND)
    # Strictly isolated by date. Empty until last month's snapshot is saved.
    # =========================================================================
    else:
        start_date = datetime.date(year, month, 1)
        last_day = calendar.monthrange(year, month)[1]
        end_date = datetime.date(year, month, last_day)

        if month == 1:
            prev_month, prev_year = 12, year - 1
        else:
            prev_month, prev_year = month - 1, year

        inv_type = request.query_params.get('type', 'green')
        report_data = []

        if inv_type == 'green':
            items = CoffeeType.objects.all()
            actual_item_type = 'green'
        elif inv_type == 'blended':
            items = BlendedInventory.objects.all()
            actual_item_type = 'blended'
        elif inv_type in ['light', 'medium', 'dark', 'specialty']:
            items = RoastedInventory.objects.filter(roast_level=inv_type)
            actual_item_type = 'roasted'
        else:
            items = FlavorType.objects.all()
            actual_item_type = 'flavor'

        for item in items:
            prev_snap = InventorySnapshot.objects.filter(close_record__month=prev_month, close_record__year=prev_year, item_type=actual_item_type, item_id=item.id).first()
            curr_snap = InventorySnapshot.objects.filter(close_record__month=month, close_record__year=year, item_type=actual_item_type, item_id=item.id).first()

            if prev_snap:
                opening_qty = prev_snap.physical_balance
                opening_c = prev_snap.total_value
            else:
                opening_qty = decimal.Decimal(0)
                opening_c = decimal.Decimal(0)

            added_qty = decimal.Decimal(0)
            added_c = decimal.Decimal(0)
            t_prod_usage = decimal.Decimal(0)
            t_sales_usage = decimal.Decimal(0)

            if actual_item_type == 'green':
                name = item.name
                pur_batches = item.batches.filter(date__gte=start_date, date__lte=end_date)
                added_qty = sum(b.weight_kg for b in pur_batches) + sum(u.weight_used for b in pur_batches for u in b.roastingredientusage_set.all()) + sum(u.weight_used for b in pur_batches for u in b.sales_usages.all())
                added_c = sum(b.total_cost for b in pur_batches)
                for b in item.batches.all():
                    t_prod_usage += sum(u.weight_used for u in b.roastingredientusage_set.filter(roasting_log__date__gte=start_date, roasting_log__date__lte=end_date))
                    t_sales_usage += sum(u.weight_used for u in b.sales_usages.filter(sales_order__date__gte=start_date, sales_order__date__lte=end_date))

            elif actual_item_type == 'flavor':
                name = item.name
                pur_batches = item.flavor_batches.filter(date__gte=start_date, date__lte=end_date)
                added_qty = sum(b.weight_kg for b in pur_batches)
                added_c = sum(b.total_cost for b in pur_batches)
                t_prod_usage = sum(u.weight_used for u in ProductionFlavorUsage.objects.filter(flavor_batch__flavor_type=item, production_log__date__gte=start_date, production_log__date__lte=end_date))
                t_sales_usage = sum(u.weight_used for u in SalesOrderFlavorUsage.objects.filter(flavor_type=item, sales_order__date__gte=start_date, sales_order__date__lte=end_date))

            elif actual_item_type == 'blended':
                name = item.blend.name
                runs = item.blend.production_runs.filter(date__gte=start_date, date__lte=end_date)
                added_qty = sum(r.weight_produced for r in runs)
                added_c = sum(r.total_cost for r in runs)
                t_sales_usage = sum(u.weight_used for u in SalesOrderBlendedUsage.objects.filter(blended_inventory=item, sales_order__date__gte=start_date, sales_order__date__lte=end_date))

            elif actual_item_type == 'roasted':
                name = f"{item.coffee_type.name}"
                logs = RoastingLog.objects.filter(coffee_type=item.coffee_type, roast_level=item.roast_level, date__gte=start_date, date__lte=end_date)
                added_qty = sum(l.output_weight for l in logs)
                t_prod_usage = sum(u.weight_used for u in item.productioningredientusage_set.filter(production_log__date__gte=start_date, production_log__date__lte=end_date))
                t_sales_usage = sum(u.weight_used for u in item.salesorderroastedusage_set.filter(sales_order__date__gte=start_date, sales_order__date__lte=end_date))

            usage_total = t_prod_usage + t_sales_usage
            book_bal = opening_qty + added_qty - usage_total
            
            if curr_snap:
                physical_balance = curr_snap.physical_balance
                ending_cost = curr_snap.total_value
            else:
                physical_balance = ''
                if book_bal > 0 and (opening_qty + added_qty) > 0:
                    avg_unit_cost = (opening_c + added_c) / (opening_qty + added_qty)
                    ending_cost = book_bal * avg_unit_cost
                else:
                    ending_cost = decimal.Decimal(0)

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
                'book_balance': book_bal,
                'physical_balance': physical_balance,
                'ending_cost': ending_cost,
            })

        return Response(report_data)


@api_view(['POST'])
def update_physical_balance(request):
    item_id = request.data.get('id')
    inv_type = request.data.get('type', 'green')
    new_balance = decimal.Decimal(request.data.get('physical_balance', 0))
    
    # Time Machine Dates
    month = request.data.get('month')
    year = request.data.get('year')
    
    # 1. Update Global Object
    if inv_type == 'green':
        obj = CoffeeType.objects.get(id=item_id)
        snap_type = 'green'
    elif inv_type == 'blended':
        obj = BlendedInventory.objects.get(id=item_id)
        snap_type = 'blended'
    elif inv_type in ['light', 'medium', 'dark', 'specialty']:
        obj = RoastedInventory.objects.get(id=item_id)
        snap_type = 'roasted'
    else:
        obj = FlavorType.objects.get(id=item_id)
        snap_type = 'flavor'
        
    obj.physical_balance = new_balance
    obj.save()

    # 2. Save Monthly Snapshot (So next month starts with this number)
    if month and year:
        close_record, _ = MonthCloseRecord.objects.get_or_create(month=int(month), year=int(year))
        snap, created = InventorySnapshot.objects.get_or_create(
            close_record=close_record,
            item_type=snap_type,
            item_id=item_id,
            defaults={'physical_balance': new_balance, 'total_value': obj.total_value}
        )
        if not created:
            snap.physical_balance = new_balance
            snap.total_value = obj.total_value
            snap.save()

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

        import calendar
        import datetime
        from .models import InventorySnapshot

        month_str = request.query_params.get('month')
        year_str = request.query_params.get('year')
        if month_str and year_str:
            month = int(month_str)
            year = int(year_str)

            if (year, month) < (2026, 2):
                return Response({
                    "id": item.id,
                    "name": item.coffee_type.name,
                    "roast_level": item.get_roast_level_display(),
                    "roast_level_id": item.roast_level,
                    "current_weight": decimal.Decimal(0),
                    "current_value": decimal.Decimal(0),
                    "incoming": [],
                    "outgoing": [],
                })

            start_date = datetime.date(year, month, 1)
            last_day = calendar.monthrange(year, month)[1]
            end_date = datetime.date(year, month, last_day)

            if month == 1:
                prev_month, prev_year = 12, year - 1
            else:
                prev_month, prev_year = month - 1, year

            prev_snap = InventorySnapshot.objects.filter(
                close_record__month=prev_month,
                close_record__year=prev_year,
                item_type='roasted',
                item_id=item.id,
            ).first()
            opening_qty = prev_snap.physical_balance if prev_snap else decimal.Decimal(0)
            opening_cost = prev_snap.total_value if prev_snap else decimal.Decimal(0)

            incoming = RoastingLog.objects.filter(
                coffee_type=item.coffee_type,
                roast_level=item.roast_level,
                date__gte=start_date,
                date__lte=end_date,
            ).order_by('-date')

            added_qty = sum(l.output_weight for l in incoming)
            added_cost = sum(
                (u.weight_used * u.batch.price_per_kg)
                for u in RoastIngredientUsage.objects.filter(
                    roasting_log__in=incoming,
                ).select_related('batch')
            )

            prod_usage = sum(
                u.weight_used
                for u in ProductionIngredientUsage.objects.filter(
                    roasted_inventory=item,
                    production_log__date__gte=start_date,
                    production_log__date__lte=end_date,
                )
            )
            usage_records = SalesOrderRoastedUsage.objects.filter(
                roasted_inventory=item,
                sales_order__date__gte=start_date,
                sales_order__date__lte=end_date,
            ).order_by('-sales_order__date')
            sales_usage = sum(u.weight_used for u in usage_records)

            book_balance = opening_qty + added_qty - (prod_usage + sales_usage)
            if book_balance > 0 and (opening_qty + added_qty) > 0:
                avg_unit_cost = (opening_cost + added_cost) / (opening_qty + added_qty)
                ending_cost = book_balance * avg_unit_cost
            else:
                ending_cost = decimal.Decimal(0)

        else:
            incoming = RoastingLog.objects.filter(
                coffee_type=item.coffee_type,
                roast_level=item.roast_level
            ).order_by('-date')
            usage_records = SalesOrderRoastedUsage.objects.filter(roasted_inventory=item).order_by('-sales_order__date')
            book_balance = item.total_weight
            ending_cost = item.total_value
        
        outgoing_data = []
        for usage in usage_records:
            outgoing_data.append({
                "id": usage.sales_order.id,
                "customer_name": usage.sales_order.customer.name,
                "date": usage.sales_order.date,
                "weight_kg": float(usage.weight_used),
                "price_per_kg": float(usage.sales_order.total_amount / usage.sales_order.weight_kg) if usage.sales_order.weight_kg > 0 else 0
            })

        image_url = request.build_absolute_uri(item.image.url) if item.image else None
        return Response({
            "id": item.id,
            "name": item.coffee_type.name,
            "roast_level": item.get_roast_level_display(),
            "roast_level_id": item.roast_level,
            "current_weight": book_balance,
            "current_value": ending_cost,
            "image_url": image_url,
            "incoming": RoastingLogSerializer(incoming, many=True).data,
            "outgoing": outgoing_data 
        })
    except RoastedInventory.DoesNotExist:
        return Response({"error": "Not found"}, status=404)

@api_view(['POST'])
def update_roasted_image(request, pk):
    try:
        item = RoastedInventory.objects.get(pk=pk)
    except RoastedInventory.DoesNotExist:
        return Response({'error': 'Not found'}, status=404)

    image = request.FILES.get('image')
    if not image:
        return Response({'error': 'No image provided'}, status=400)

    item.image = image
    item.save()
    image_url = request.build_absolute_uri(item.image.url) if item.image else None
    return Response({'image_url': image_url})

@api_view(['DELETE'])
def delete_roasted_image(request, pk):
    try:
        item = RoastedInventory.objects.get(pk=pk)
    except RoastedInventory.DoesNotExist:
        return Response({'error': 'Not found'}, status=404)

    if item.image:
        item.image.delete(save=True)
    return Response({'status': 'deleted'})

@api_view(['GET', 'POST'])
def roasted_notes(request, pk):
    try:
        item = RoastedInventory.objects.get(pk=pk)
    except RoastedInventory.DoesNotExist:
        return Response({'error': 'Not found'}, status=404)

    if request.method == 'GET':
        notes = item.notes.all().order_by('-created_at')
        data = [
            {'id': n.id, 'title': n.title, 'description': n.description, 'created_at': str(n.created_at)[:16]}
            for n in notes
        ]
        return Response(data)

    title = request.data.get('title', '').strip()
    description = request.data.get('description', '').strip()
    if not title:
        return Response({'error': 'Title is required'}, status=400)
    note = RoastedNote.objects.create(roasted_inventory=item, title=title, description=description)
    return Response(
        {'id': note.id, 'title': note.title, 'description': note.description, 'created_at': str(note.created_at)[:16]},
        status=201
    )

@api_view(['PUT', 'DELETE'])
def roasted_note_detail(request, pk, note_id):
    try:
        note = RoastedNote.objects.get(pk=note_id, roasted_inventory_id=pk)
    except RoastedNote.DoesNotExist:
        return Response({'error': 'Not found'}, status=404)

    if request.method == 'PUT':
        title = request.data.get('title', note.title).strip()
        description = request.data.get('description', note.description).strip()
        if not title:
            return Response({'error': 'Title is required'}, status=400)
        note.title = title
        note.description = description
        note.save()
        return Response(
            {'id': note.id, 'title': note.title, 'description': note.description, 'created_at': str(note.created_at)[:16]}
        )

    note.delete()
    return Response({'status': 'deleted'})

@api_view(['POST'])
def update_customer_opening(request):
    customer_id = request.data.get('customer_id')
    amount = request.data.get('amount')
    month = request.data.get('month')
    year = request.data.get('year')

    if not customer_id:
        return Response({'error': 'Missing customer_id'}, status=400)
    if month is None or year is None:
        return Response({'error': 'Missing month/year'}, status=400)

    try:
        amount_dec = decimal.Decimal(str(amount or 0))
    except Exception:
        return Response({'error': 'Invalid amount'}, status=400)

    try:
        m = int(month)
        y = int(year)
    except Exception:
        return Response({'error': 'Invalid month/year'}, status=400)

    try:
        customer = Customer.objects.get(id=customer_id)
    except Customer.DoesNotExist:
        return Response({'error': 'Customer not found'}, status=404)

    CustomerOpeningBalance.objects.update_or_create(
        customer=customer,
        month=m,
        year=y,
        defaults={'amount': amount_dec},
    )

    return Response({'status': 'success'})

@api_view(['GET'])
def customer_balance_report(request):
    import datetime
    import calendar

    month = int(request.query_params.get('month', 1))
    year = int(request.query_params.get('year', 2026))

    report_start_date = datetime.date(year, month, 1)
    last_day = calendar.monthrange(year, month)[1]
    report_end_date = datetime.date(year, month, last_day)

    report_data = []
    for c in Customer.objects.all().order_by('id'):
        opening_row = CustomerOpeningBalance.objects.filter(customer=c, month=month, year=year).first()
        opening = opening_row.amount if opening_row else decimal.Decimal(0)

        current_sales = SalesOrder.objects.filter(
            customer=c,
            date__gte=report_start_date,
            date__lte=report_end_date,
        ).aggregate(Sum('total_amount'))['total_amount__sum'] or 0

        current_discounts = SalesOrder.objects.filter(
            customer=c,
            date__gte=report_start_date,
            date__lte=report_end_date,
        ).aggregate(Sum('discount_amount'))['discount_amount__sum'] or 0

        current_payments = SalesPayment.objects.filter(
            sales_order__customer=c,
            date__gte=report_start_date,
            date__lte=report_end_date,
        ).aggregate(Sum('amount'))['amount__sum'] or 0

        remaining = opening + decimal.Decimal(current_sales) - decimal.Decimal(current_payments) - decimal.Decimal(current_discounts)

        report_data.append({
            'customer_id': c.id,
            'customer_name': c.name,
            'opening_balance': opening,
            'has_opening_balance': opening_row is not None,
            'sales': current_sales,
            'payments': current_payments,
            'discounts': current_discounts,
            'remaining_balance': remaining,
        })

    return Response(report_data)

@api_view(['POST'])
def carry_forward_opening(request):
    import datetime
    import calendar

    month = request.data.get('month')
    year = request.data.get('year')

    if month is None or year is None:
        return Response({'error': 'Missing month/year'}, status=400)

    try:
        m = int(month)
        y = int(year)
    except Exception:
        return Response({'error': 'Invalid month/year'}, status=400)

    prev_date = datetime.date(y, m, 1) - datetime.timedelta(days=1)
    prev_m = prev_date.month
    prev_y = prev_date.year

    prev_start = datetime.date(prev_y, prev_m, 1)
    prev_last_day = calendar.monthrange(prev_y, prev_m)[1]
    prev_end = datetime.date(prev_y, prev_m, prev_last_day)

    updated = 0
    for c in Customer.objects.all():
        prev_opening_row = CustomerOpeningBalance.objects.filter(
            customer=c, month=prev_m, year=prev_y
        ).first()
        prev_opening = prev_opening_row.amount if prev_opening_row else decimal.Decimal(0)

        prev_sales = SalesOrder.objects.filter(
            customer=c, date__gte=prev_start, date__lte=prev_end,
        ).aggregate(Sum('total_amount'))['total_amount__sum'] or 0

        prev_discounts = SalesOrder.objects.filter(
            customer=c, date__gte=prev_start, date__lte=prev_end,
        ).aggregate(Sum('discount_amount'))['discount_amount__sum'] or 0

        prev_payments = SalesPayment.objects.filter(
            sales_order__customer=c, date__gte=prev_start, date__lte=prev_end,
        ).aggregate(Sum('amount'))['amount__sum'] or 0

        remaining = (
            prev_opening
            + decimal.Decimal(prev_sales)
            - decimal.Decimal(prev_payments)
            - decimal.Decimal(prev_discounts)
        )

        CustomerOpeningBalance.objects.update_or_create(
            customer=c, month=m, year=y,
            defaults={'amount': remaining},
        )
        updated += 1

    return Response({'status': 'success', 'updated': updated})

@api_view(['GET'])
def sales_product_report(request):
    import datetime
    import calendar

    month = int(request.query_params.get('month', 1))
    year = int(request.query_params.get('year', 2026))

    orders = SalesOrder.objects.filter(date__year=year, date__month=month)
    
    product_stats = {}

    def add_stat(p_id, p_name, category, type_ar, weight, cost_to_customer, roast_level=''):
        key = f"{category}_{p_id}"
        
        if key not in product_stats:
            prefix = category[0].upper() 
            if category == 'flavor': prefix = 'F'
            code = f"{prefix}-{p_id}"

            product_stats[key] = {
                'code': code, 
                'name': p_name, 
                'type_ar': type_ar,
                'category': category,
                'roast_level': roast_level,
                'qty': decimal.Decimal(0),
                'total_value': decimal.Decimal(0)
            }
        product_stats[key]['qty'] += weight
        product_stats[key]['total_value'] += cost_to_customer

    for order in orders:
        for usage in order.batch_usages.all():
            avg_price = order.total_amount / order.weight_kg if order.weight_kg else 0
            val = usage.weight_used * avg_price
            add_stat(usage.batch.coffee_type.id, usage.batch.coffee_type.name, "green", "بن أخضر", usage.weight_used, val)

        for usage in order.roasted_usages.all():
            avg_price = order.total_amount / order.weight_kg if order.weight_kg else 0
            val = usage.weight_used * avg_price
            r_level_ar = usage.roasted_inventory.get_roast_level_display()
            full_name = f"{usage.roasted_inventory.coffee_type.name} ({r_level_ar})"
            add_stat(usage.roasted_inventory.id, full_name, "roasted", "بن محمص", usage.weight_used, val, usage.roasted_inventory.roast_level)

        for usage in order.blended_usages.all():
            avg_price = order.total_amount / order.weight_kg if order.weight_kg else 0
            val = usage.weight_used * avg_price
            add_stat(usage.blended_inventory.blend.id, usage.blended_inventory.blend.name, "blended", "توليفة", usage.weight_used, val)

        for usage in order.flavor_usages.all():
            avg_price = order.total_amount / order.weight_kg if order.weight_kg else 0
            val = usage.weight_used * avg_price
            add_stat(usage.flavor_type.id, usage.flavor_type.name, "flavor", "نكهات", usage.weight_used, val)

    result = []
    for k, v in product_stats.items():
        avg = v['total_value'] / v['qty'] if v['qty'] > 0 else 0
        result.append({
            'code': v['code'],
            'type_ar': v['type_ar'],
            'type_en': v['name'],
            'category': v['category'],
            'roast_level': v['roast_level'],
            'qty': v['qty'],
            'avg_price': avg,
            'total_value': v['total_value']
        })
    
    return Response(result)


# --- INITIAL BALANCE / OPENING STOCK ---

@api_view(['POST'])
@transaction.atomic
def add_initial_balance(request):
    p_type = request.data.get('type')
    p_id = request.data.get('id')
    weight = decimal.Decimal(request.data.get('weight', 0))
    price_per_kg = decimal.Decimal(request.data.get('price_per_kg', 0))
    date_val = request.data.get('date')

    if weight <= 0:
        return Response({"error": "Weight must be positive"}, status=400)

    total_val = weight * price_per_kg

    if p_type == 'green':
        batch = Batch.objects.filter(coffee_type_id=p_id, is_opening_stock=True).first()
        
        if batch:
            batch.weight_kg = weight
            batch.price_per_kg = price_per_kg
            batch.total_cost = total_val
            batch.paid_amount = total_val
            batch.date = date_val
            batch.save()
            msg = "Opening stock updated"
        else:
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

        item, created = RoastedInventory.objects.get_or_create(
            coffee_type=coffee,
            roast_level=roast_lvl,
            defaults={'total_weight': 0, 'total_value': 0}
        )

        existing_log = RoastingLog.objects.filter(
            coffee_type=coffee, 
            roast_level=roast_lvl, 
            input_weight=0
        ).first()

        if existing_log:
            weight_diff = weight - existing_log.output_weight
            old_value_estimated = existing_log.output_weight * price_per_kg
            value_diff = total_val - old_value_estimated

            existing_log.output_weight = weight
            existing_log.date = date_val
            existing_log.save()

            item.total_weight += weight_diff
            item.total_value += value_diff
            
            if item.total_weight < 0: item.total_weight = 0
            if item.total_value < 0: item.total_value = 0
            
            msg = "Roasted opening stock updated"
        else:
            RoastingLog.objects.create(
                coffee_type=coffee,
                roast_level=roast_lvl,
                input_weight=0, 
                output_weight=weight,
                loss_percentage=0,
                date=date_val
            )
            
            item.total_weight += weight
            item.total_value += total_val
            msg = "Roasted opening stock added"
        item.save()
        msg = "Roasted inventory adjusted"

    elif p_type == 'blended':
        try:
            blend = Blend.objects.get(id=p_id)
        except Blend.DoesNotExist:
            return Response({"error": "Blend not found"}, status=404)

        item, _ = BlendedInventory.objects.get_or_create(blend=blend)
        
        existing_log = ProductionLog.objects.filter(blend=blend).annotate(
            ing_count=Count('ingredient_usages')
        ).filter(ing_count=0).first()

        if existing_log:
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
            ProductionLog.objects.create(
                blend=blend,
                date=date_val,
                weight_produced=weight,
                total_cost=total_val
            )
            item.total_weight += weight
            item.total_value += total_val
            msg = "Blended opening stock added"
        
        if item.total_weight < 0: item.total_weight = 0
        if item.total_value < 0: item.total_value = 0
        
        item.save()

    else:
        return Response({"error": "Invalid Type"}, status=400)

    return Response({'status': 'success', 'message': msg})

# --- MONTH-END CLOSING ---

from .models import MonthCloseRecord, InventorySnapshot

@api_view(['GET'])
def check_month_status(request):
    """Returns whether a specific month/year is closed and locked."""
    month = int(request.query_params.get('month'))
    year = int(request.query_params.get('year'))
    is_closed = MonthCloseRecord.objects.filter(month=month, year=year).exists()
    return Response({'is_closed': is_closed})


@api_view(['POST'])
@transaction.atomic
def close_inventory_month(request):
    """Takes a frozen snapshot of the current physical balances and locks the month."""
    month = int(request.data.get('month'))
    year = int(request.data.get('year'))

    # 1. Check if already closed
    if MonthCloseRecord.objects.filter(month=month, year=year).exists():
        return Response({'error': 'This month is already closed and locked.'}, status=400)

    # 2. Create the Lock Record
    close_record = MonthCloseRecord.objects.create(month=month, year=year)

    # 3. Take Snapshots of ALL inventory types
    # Green Coffee
    for item in CoffeeType.objects.all():
        InventorySnapshot.objects.create(
            close_record=close_record, item_type='green', item_id=item.id,
            physical_balance=item.physical_balance, total_value=item.total_value
        )
    
    # Roasted
    for item in RoastedInventory.objects.all():
        InventorySnapshot.objects.create(
            close_record=close_record, item_type='roasted', item_id=item.id,
            physical_balance=item.physical_balance, total_value=item.total_value
        )

    # Blended
    for item in BlendedInventory.objects.all():
        InventorySnapshot.objects.create(
            close_record=close_record, item_type='blended', item_id=item.id,
            physical_balance=item.physical_balance, total_value=item.total_value
        )

    # Flavor
    for item in FlavorType.objects.all():
        InventorySnapshot.objects.create(
            close_record=close_record, item_type='flavor', item_id=item.id,
            physical_balance=item.physical_balance, total_value=item.total_value
        )

    return Response({'status': 'success', 'message': f'Month {month}/{year} successfully closed and locked.'})


@api_view(['POST'])
@transaction.atomic
def unlock_inventory_month(request):
    """Soft unlock: removes the close record and snapshots so the UI can allow edits again."""
    month = request.data.get('month')
    year = request.data.get('year')

    if month is None or year is None:
        return Response({'error': 'Missing month/year'}, status=400)

    try:
        month = int(month)
        year = int(year)
    except Exception:
        return Response({'error': 'Invalid month/year'}, status=400)

    close_record = MonthCloseRecord.objects.filter(month=month, year=year).first()
    if not close_record:
        return Response({'status': 'success', 'message': 'Month is not closed.'})

    InventorySnapshot.objects.filter(close_record=close_record).delete()
    close_record.delete()

    return Response({'status': 'success', 'message': f'Month {month}/{year} unlocked.'})


# --- BACKUP VIEW ---

@api_view(['GET'])
def full_system_backup(request):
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
    import calendar
    import datetime

    today = datetime.date.today()
    current_year = today.year
    current_month = today.month

    start_year = 2026
    start_month = 2

    def month_range(y: int, m: int):
        start = datetime.date(y, m, 1)
        last_day = calendar.monthrange(y, m)[1]
        end = datetime.date(y, m, last_day)
        return start, end

    def month_has_data(y: int, m: int) -> bool:
        start, end = month_range(y, m)
        return (
            Batch.objects.filter(date__gte=start, date__lte=end).exists()
            or FlavorBatch.objects.filter(date__gte=start, date__lte=end).exists()
            or SalesOrder.objects.filter(date__gte=start, date__lte=end).exists()
            or RoastingLog.objects.filter(date__gte=start, date__lte=end).exists()
            or ProductionLog.objects.filter(date__gte=start, date__lte=end).exists()
            or SalesPayment.objects.filter(date__gte=start, date__lte=end).exists()
            or Payment.objects.filter(date__gte=start, date__lte=end).exists()
            or FlavorPayment.objects.filter(date__gte=start, date__lte=end).exists()
            or MonthCloseRecord.objects.filter(month=m, year=y).exists()
        )

    # Build list of (year, month) from Feb 2026 to current month
    months_by_year = {}

    y, m = start_year, start_month
    while (y, m) <= (current_year, current_month):
        include = month_has_data(y, m) or (y == current_year and m == current_month)
        if include:
            months_by_year.setdefault(str(y), []).append(m)

        if m == 12:
            y += 1
            m = 1
        else:
            m += 1

    # If DB is empty, still expose start month
    if not months_by_year:
        months_by_year = {str(start_year): [start_month]}

    years = sorted(int(k) for k in months_by_year.keys())
    default_year = years[0]
    default_months = months_by_year[str(default_year)]

    return Response({
        'months': default_months,
        'years': years,
        'months_by_year': months_by_year,
    })