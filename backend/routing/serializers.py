from rest_framework import serializers

from routing.models import Assignment, Depot, Driver, Order, Truck


class DepotSerializer(serializers.ModelSerializer):
    class Meta:
        model = Depot
        fields = ["depot_code", "name", "latitude", "longitude"]


class DriverSerializer(serializers.ModelSerializer):
    depot = serializers.SlugRelatedField(slug_field="depot_code", read_only=True)
    is_available = serializers.SerializerMethodField()

    class Meta:
        model = Driver
        fields = [
            "driver_id",
            "name",
            "licence_class",
            "hazmat_certified",
            "depot",
            "hours_driven_today",
            "on_duty",
            "rating",
            "is_available",
        ]

    def get_is_available(self, obj: Driver) -> bool:
        if hasattr(obj, "has_active_assignment"):
            return obj.on_duty and not obj.has_active_assignment
        return obj.on_duty and not obj.assignments.filter(
            status=Assignment.Status.ASSIGNED
        ).exists()


class TruckSerializer(serializers.ModelSerializer):
    depot = serializers.SlugRelatedField(slug_field="depot_code", read_only=True)
    is_available = serializers.SerializerMethodField()

    class Meta:
        model = Truck
        fields = [
            "truck_id",
            "truck_type",
            "capacity_kg",
            "capacity_m3",
            "gvw_kg",
            "refrigerated",
            "hazmat_approved",
            "depot",
            "status",
            "is_available",
        ]

    def get_is_available(self, obj: Truck) -> bool:
        if hasattr(obj, "has_active_assignment"):
            return obj.status == Truck.Status.AVAILABLE and not obj.has_active_assignment
        return (
            obj.status == Truck.Status.AVAILABLE
            and not obj.assignments.filter(status=Assignment.Status.ASSIGNED).exists()
        )


class OrderSerializer(serializers.ModelSerializer):
    assignment_status = serializers.SerializerMethodField()
    assigned_driver = serializers.SerializerMethodField()
    assigned_truck = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "order_id",
            "customer",
            "pickup_lat",
            "pickup_lon",
            "drop_lat",
            "drop_lon",
            "weight_kg",
            "volume_m3",
            "temp_controlled",
            "hazmat",
            "priority",
            "created_at",
            "assignment_status",
            "assigned_driver",
            "assigned_truck",
        ]

    def _get_latest_assignment(self, obj: Order):
        if hasattr(obj, "_cached_latest_assignment"):
            return obj._cached_latest_assignment
        assignments = list(obj.assignments.all())
        if not assignments:
            obj._cached_latest_assignment = None
            return None
        active = next((a for a in assignments if a.status == Assignment.Status.ASSIGNED), None)
        latest = active or sorted(assignments, key=lambda a: a.created_at, reverse=True)[0]
        obj._cached_latest_assignment = latest
        return latest

    def get_assignment_status(self, obj: Order) -> str:
        latest = self._get_latest_assignment(obj)
        return latest.status if latest is not None else "unassigned"

    def get_assigned_driver(self, obj: Order) -> dict | None:
        latest = self._get_latest_assignment(obj)
        if latest is None or latest.status == Assignment.Status.CANCELLED:
            return None
        return {"driver_id": latest.driver.driver_id, "name": latest.driver.name}

    def get_assigned_truck(self, obj: Order) -> dict | None:
        latest = self._get_latest_assignment(obj)
        if latest is None or latest.status == Assignment.Status.CANCELLED:
            return None
        return {"truck_id": latest.truck.truck_id, "truck_type": latest.truck.truck_type}


class OrderInputSerializer(serializers.Serializer):
    order_id = serializers.CharField(max_length=64, allow_blank=False, trim_whitespace=True)
    customer = serializers.CharField(max_length=120, allow_blank=False, trim_whitespace=True)
    pickup_lat = serializers.FloatField(min_value=-90.0, max_value=90.0)
    pickup_lon = serializers.FloatField(min_value=-180.0, max_value=180.0)
    drop_lat = serializers.FloatField(min_value=-90.0, max_value=90.0)
    drop_lon = serializers.FloatField(min_value=-180.0, max_value=180.0)
    weight_kg = serializers.FloatField(min_value=0.01)
    volume_m3 = serializers.FloatField(min_value=0.01)
    temp_controlled = serializers.BooleanField(default=False)
    hazmat = serializers.BooleanField(default=False)
    priority = serializers.ChoiceField(
        choices=Order.Priority.choices,
        default=Order.Priority.STANDARD,
    )


class AssignmentSerializer(serializers.ModelSerializer):
    order_id = serializers.CharField(source="order.order_id", read_only=True)
    customer = serializers.CharField(source="order.customer", read_only=True)
    priority = serializers.CharField(source="order.priority", read_only=True)
    depot = serializers.CharField(source="depot.depot_code", read_only=True)
    driver = DriverSerializer(read_only=True)
    truck = TruckSerializer(read_only=True)

    class Meta:
        model = Assignment
        fields = [
            "id",
            "order_id",
            "customer",
            "priority",
            "depot",
            "driver",
            "truck",
            "distance_km",
            "estimated_hours",
            "score",
            "reason",
            "status",
            "created_at",
            "updated_at",
        ]
