from django.contrib import admin
from .models import CoffeeType, Batch

admin.site.register(CoffeeType)
admin.site.register(Batch)