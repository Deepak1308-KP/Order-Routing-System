from dataclasses import dataclass

from routing.models import Driver, Order, Truck
from routing.services.distance import calculate_trip_metrics

MAX_DAILY_HOURS = 9.0
MAX_PICKUP_RADIUS_KM = 100.0
HMV_GVW_THRESHOLD_KG = 7500.0


@dataclass(frozen=True)
class RuleEvaluation:
    """Result of evaluating all 8 hard routing rules for a (driver, truck) pair."""

    eligible: bool
    reasons: list[str]
    depot_to_pickup_km: float
    pickup_to_drop_km: float
    total_distance_km: float
    estimated_hours: float


def evaluate_pair(
    order: Order,
    driver: Driver,
    truck: Truck,
    busy_driver_ids: set[int] | None = None,
    busy_truck_ids: set[int] | None = None,
) -> RuleEvaluation:
    """Evaluate all 8 hard routing rules and return detailed rejection reasons if any fail."""
    busy_drivers = busy_driver_ids or set()
    busy_trucks = busy_truck_ids or set()
    reasons: list[str] = []

    # Rule 1: Availability (truck status, driver on_duty, neither already assigned)
    if truck.status != Truck.Status.AVAILABLE:
        reasons.append(f"Truck {truck.truck_id} is in '{truck.status}' status, not available.")
    if not driver.on_duty:
        reasons.append(f"Driver {driver.driver_id} is off duty.")
    if driver.pk in busy_drivers:
        reasons.append(f"Driver {driver.driver_id} already has an active assignment.")
    if truck.pk in busy_trucks:
        reasons.append(f"Truck {truck.truck_id} already has an active assignment.")

    # Rule 2: Capacity (weight_kg and volume_m3)
    if truck.capacity_kg < order.weight_kg:
        reasons.append(
            f"Truck {truck.truck_id} capacity_kg ({truck.capacity_kg}) < order weight_kg ({order.weight_kg})."
        )
    if truck.capacity_m3 < order.volume_m3:
        reasons.append(
            f"Truck {truck.truck_id} capacity_m3 ({truck.capacity_m3}) < order volume_m3 ({order.volume_m3})."
        )

    # Rule 3: Refrigeration
    if order.temp_controlled and not truck.refrigerated:
        reasons.append(
            f"Order requires temperature control, but truck {truck.truck_id} is not refrigerated."
        )

    # Rule 4: Hazmat (both truck and driver)
    if order.hazmat:
        if not truck.hazmat_approved:
            reasons.append(
                f"Order is hazmat, but truck {truck.truck_id} is not hazmat approved."
            )
        if not driver.hazmat_certified:
            reasons.append(
                f"Order is hazmat, but driver {driver.driver_id} is not hazmat certified."
            )

    # Rule 5: Heavy licence (GVW > 7500 kg requires HMV)
    if truck.gvw_kg > HMV_GVW_THRESHOLD_KG and driver.licence_class != Driver.LicenceClass.HMV:
        reasons.append(
            f"Truck {truck.truck_id} GVW ({truck.gvw_kg} kg) > 7500 kg requires HMV licence, "
            f"but driver {driver.driver_id} holds {driver.licence_class}."
        )

    # Rule 6: Same depot
    if driver.depot_id != truck.depot_id:
        reasons.append(
            f"Driver {driver.driver_id} ({driver.depot.depot_code}) and truck {truck.truck_id} "
            f"({truck.depot.depot_code}) are at different depots."
        )

    # Compute trip distances/hours from the truck's depot
    depot = truck.depot
    depot_to_pickup_km, pickup_to_drop_km, total_distance_km, estimated_hours = (
        calculate_trip_metrics(
            depot.latitude,
            depot.longitude,
            order.pickup_lat,
            order.pickup_lon,
            order.drop_lat,
            order.drop_lon,
        )
    )

    # Rule 7: 9-hour daily driving limit
    projected_hours = driver.hours_driven_today + estimated_hours
    if projected_hours > MAX_DAILY_HOURS:
        reasons.append(
            f"Driver {driver.driver_id} projected hours ({projected_hours:.2f}h = "
            f"{driver.hours_driven_today:.2f}h + {estimated_hours:.2f}h) exceed 9.0h daily limit."
        )

    # Rule 8: Pickup within 100 km of depot
    if depot_to_pickup_km > MAX_PICKUP_RADIUS_KM:
        reasons.append(
            f"Pickup is {depot_to_pickup_km:.2f} km from depot {depot.depot_code}, "
            f"exceeding the 100 km limit."
        )

    return RuleEvaluation(
        eligible=len(reasons) == 0,
        reasons=reasons,
        depot_to_pickup_km=depot_to_pickup_km,
        pickup_to_drop_km=pickup_to_drop_km,
        total_distance_km=total_distance_km,
        estimated_hours=estimated_hours,
    )
