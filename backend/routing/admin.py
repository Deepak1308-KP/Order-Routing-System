from django.contrib import admin

from .models import Assignment, Depot, Driver, Order, Truck


@admin.register(Depot)
class DepotAdmin(admin.ModelAdmin):
    list_display = ("depot_code", "name", "latitude", "longitude")
    search_fields = ("depot_code", "name")


@admin.register(Driver)
class DriverAdmin(admin.ModelAdmin):
    list_display = (
        "driver_id",
        "name",
        "depot",
        "licence_class",
        "hazmat_certified",
        "hours_driven_today",
        "on_duty",
        "rating",
    )
    list_filter = ("depot", "licence_class", "hazmat_certified", "on_duty")
    search_fields = ("driver_id", "name")


@admin.register(Truck)
class TruckAdmin(admin.ModelAdmin):
    list_display = (
        "truck_id",
        "truck_type",
        "depot",
        "capacity_kg",
        "capacity_m3",
        "gvw_kg",
        "refrigerated",
        "hazmat_approved",
        "status",
    )
    list_filter = ("depot", "truck_type", "refrigerated", "hazmat_approved", "status")
    search_fields = ("truck_id",)


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "order_id",
        "customer",
        "weight_kg",
        "volume_m3",
        "temp_controlled",
        "hazmat",
        "priority",
        "created_at",
    )
    list_filter = ("priority", "temp_controlled", "hazmat")
    search_fields = ("order_id", "customer")


@admin.register(Assignment)
class AssignmentAdmin(admin.ModelAdmin):
    list_display = (
        "order",
        "driver",
        "truck",
        "depot",
        "distance_km",
        "estimated_hours",
        "score",
        "status",
        "created_at",
    )
    list_filter = ("status", "depot")
    search_fields = ("order__order_id", "driver__driver_id", "truck__truck_id")
