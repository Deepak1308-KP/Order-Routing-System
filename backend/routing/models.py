from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q


class Depot(models.Model):
    """Represents a regional dispatch depot with fixed coordinates."""

    depot_code = models.CharField(max_length=10, unique=True)
    name = models.CharField(max_length=100)
    latitude = models.FloatField(
        validators=[MinValueValidator(-90.0), MaxValueValidator(90.0)]
    )
    longitude = models.FloatField(
        validators=[MinValueValidator(-180.0), MaxValueValidator(180.0)]
    )

    class Meta:
        ordering = ["depot_code"]

    def __str__(self):
        return f"{self.depot_code} ({self.name})"


class Driver(models.Model):
    """Represents a delivery driver stationed at a depot."""

    class LicenceClass(models.TextChoices):
        LMV = "LMV", "Light Motor Vehicle"
        HMV = "HMV", "Heavy Motor Vehicle"

    driver_id = models.CharField(max_length=32, unique=True)
    name = models.CharField(max_length=120)
    licence_class = models.CharField(
        max_length=10,
        choices=LicenceClass.choices,
    )
    hazmat_certified = models.BooleanField(default=False)
    depot = models.ForeignKey(
        Depot,
        on_delete=models.PROTECT,
        related_name="drivers",
    )
    hours_driven_today = models.FloatField(
        default=0.0,
        validators=[MinValueValidator(0.0), MaxValueValidator(24.0)],
    )
    on_duty = models.BooleanField(default=True)
    rating = models.FloatField(
        validators=[MinValueValidator(1.0), MaxValueValidator(5.0)]
    )

    class Meta:
        ordering = ["driver_id"]

    def __str__(self):
        return f"{self.driver_id} - {self.name} ({self.depot.depot_code})"


class Truck(models.Model):
    """Represents a fleet vehicle stationed at a depot."""

    class TruckType(models.TextChoices):
        MINI = "mini", "Mini"
        LCV = "lcv", "LCV"
        FT14 = "14ft", "14ft"
        FT20 = "20ft", "20ft"
        REEFER = "reefer", "Reefer"
        REEFER_HV = "reefer_hv", "Reefer Heavy"

    class Status(models.TextChoices):
        AVAILABLE = "available", "Available"
        MAINTENANCE = "maintenance", "Maintenance"

    truck_id = models.CharField(max_length=32, unique=True)
    truck_type = models.CharField(max_length=32, choices=TruckType.choices)
    capacity_kg = models.FloatField(validators=[MinValueValidator(0.01)])
    capacity_m3 = models.FloatField(validators=[MinValueValidator(0.01)])
    gvw_kg = models.FloatField(validators=[MinValueValidator(0.01)])
    refrigerated = models.BooleanField(default=False)
    hazmat_approved = models.BooleanField(default=False)
    depot = models.ForeignKey(
        Depot,
        on_delete=models.PROTECT,
        related_name="trucks",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.AVAILABLE,
    )

    class Meta:
        ordering = ["truck_id"]

    def __str__(self):
        return f"{self.truck_id} ({self.truck_type}, {self.depot.depot_code})"


class Order(models.Model):
    """Represents a delivery order submitted for routing."""

    class Priority(models.TextChoices):
        EXPRESS = "express", "Express"
        STANDARD = "standard", "Standard"

    order_id = models.CharField(max_length=64, unique=True)
    customer = models.CharField(max_length=120)
    pickup_lat = models.FloatField(
        validators=[MinValueValidator(-90.0), MaxValueValidator(90.0)]
    )
    pickup_lon = models.FloatField(
        validators=[MinValueValidator(-180.0), MaxValueValidator(180.0)]
    )
    drop_lat = models.FloatField(
        validators=[MinValueValidator(-90.0), MaxValueValidator(90.0)]
    )
    drop_lon = models.FloatField(
        validators=[MinValueValidator(-180.0), MaxValueValidator(180.0)]
    )
    weight_kg = models.FloatField(validators=[MinValueValidator(0.01)])
    volume_m3 = models.FloatField(validators=[MinValueValidator(0.01)])
    temp_controlled = models.BooleanField(default=False)
    hazmat = models.BooleanField(default=False)
    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.STANDARD,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "order_id"]

    def __str__(self):
        return f"{self.order_id} ({self.customer}, {self.priority})"


class Assignment(models.Model):
    """Represents the assignment of a driver and truck to an order."""

    class Status(models.TextChoices):
        ASSIGNED = "assigned", "Assigned"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    order = models.ForeignKey(
    Order,
    on_delete=models.PROTECT,
    related_name="assignments"
)
    driver = models.ForeignKey(
        Driver,
        on_delete=models.PROTECT,
        related_name="assignments",
    )
    truck = models.ForeignKey(
        Truck,
        on_delete=models.PROTECT,
        related_name="assignments",
    )
    depot = models.ForeignKey(
        Depot,
        on_delete=models.PROTECT,
        related_name="assignments",
    )
    distance_km = models.FloatField(validators=[MinValueValidator(0.0)])
    estimated_hours = models.FloatField(validators=[MinValueValidator(0.0)])
    score = models.FloatField()
    reason = models.TextField()
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ASSIGNED,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["order"],
                condition=Q(status="assigned"),
                name="unique_active_assignment_per_order",
            ),
            models.UniqueConstraint(
                fields=["driver"],
                condition=Q(status="assigned"),
                name="unique_active_assignment_per_driver",
            ),
            models.UniqueConstraint(
                fields=["truck"],
                condition=Q(status="assigned"),
                name="unique_active_assignment_per_truck",
            ),
        ]

    def __str__(self):
        return (
            f"{self.order.order_id} -> {self.driver.driver_id} / "
            f"{self.truck.truck_id} [{self.status}]"
        )
