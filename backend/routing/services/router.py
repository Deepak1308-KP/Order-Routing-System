from collections import Counter
from dataclasses import dataclass

from django.db import IntegrityError, transaction

from routing.models import Assignment, Driver, Order, Truck
from routing.services.rules import evaluate_pair
from routing.services.scoring import ScoredCandidate, score_candidate


@dataclass(frozen=True)
class RoutingResult:
    success: bool
    order_id: str
    assignment: Assignment | None = None
    failure_reasons: list[str] | None = None
    message: str = ""


def _summarize_failures(reasons_list: list[str]) -> list[str]:
    """Return unique, frequency-ordered failure reasons without overwhelming noise."""
    counts = Counter(reasons_list)
    return [f"{reason} (affected {count} pair(s))" for reason, count in counts.most_common(10)]


def route_order(order: Order) -> RoutingResult:
    """Find the highest-scoring eligible (driver, truck) pair and create an Assignment atomically."""
    active_assignment = (
        Assignment.objects.filter(order=order, status=Assignment.Status.ASSIGNED)
        .select_related("driver", "truck", "depot")
        .first()
    )
    if active_assignment is not None:
        return RoutingResult(
            success=True,
            order_id=order.order_id,
            assignment=active_assignment,
            message="Order already has an active assignment.",
        )

    completed_assignment = Assignment.objects.filter(
        order=order, status=Assignment.Status.COMPLETED
    ).first()
    if completed_assignment is not None:
        return RoutingResult(
            success=False,
            order_id=order.order_id,
            failure_reasons=[f"Order {order.order_id} already has a 'completed' assignment."],
            message=f"Order {order.order_id} cannot be re-routed in status 'completed'.",
        )

    drivers = list(Driver.objects.select_related("depot").all())
    trucks = list(Truck.objects.select_related("depot").all())

    busy_driver_ids = set(
        Assignment.objects.filter(status=Assignment.Status.ASSIGNED).values_list("driver_id", flat=True)
    )
    busy_truck_ids = set(
        Assignment.objects.filter(status=Assignment.Status.ASSIGNED).values_list("truck_id", flat=True)
    )

    candidates: list[ScoredCandidate] = []
    failure_reasons: list[str] = []

    for driver in drivers:
        for truck in trucks:
            evaluation = evaluate_pair(
                order=order,
                driver=driver,
                truck=truck,
                busy_driver_ids=busy_driver_ids,
                busy_truck_ids=busy_truck_ids,
            )
            if evaluation.eligible:
                candidates.append(score_candidate(order, driver, truck, evaluation))
            elif driver.depot_id == truck.depot_id:
                failure_reasons.extend(evaluation.reasons)

    if not candidates:
        if not failure_reasons:
            failure_reasons.append("No drivers or trucks available at any matching depot.")
        return RoutingResult(
            success=False,
            order_id=order.order_id,
            failure_reasons=_summarize_failures(failure_reasons),
            message=f"No eligible driver and truck pair found for order {order.order_id}.",
        )

    # Sort by highest score, then deterministic tie-breaking on driver_id and truck_id
    candidates.sort(key=lambda c: (-c.score, c.driver.driver_id, c.truck.truck_id))

    for candidate in candidates:
        try:
            with transaction.atomic():
                assignment = Assignment.objects.create(
                    order=order,
                    driver=candidate.driver,
                    truck=candidate.truck,
                    depot=candidate.truck.depot,
                    distance_km=round(candidate.evaluation.total_distance_km, 2),
                    estimated_hours=round(candidate.evaluation.estimated_hours, 2),
                    score=candidate.score,
                    reason=candidate.reason,
                    status=Assignment.Status.ASSIGNED,
                )
            return RoutingResult(
                success=True,
                order_id=order.order_id,
                assignment=assignment,
                message="Order routed successfully.",
            )
        except IntegrityError:
            # Either a concurrent request booked this driver/truck, or this order was just assigned.
            existing_now = Assignment.objects.filter(
                order=order, status=Assignment.Status.ASSIGNED
            ).first()
            if existing_now is not None:
                return RoutingResult(
                    success=True,
                    order_id=order.order_id,
                    assignment=existing_now,
                    message="Order already has an active assignment.",
                )
            continue

    return RoutingResult(
        success=False,
        order_id=order.order_id,
        failure_reasons=["All eligible pairs were claimed concurrently; please retry."],
        message=f"Could not lock an eligible pair for order {order.order_id}.",
    )


def _batch_sort_key(order: Order) -> tuple:
    """Sort express first, then scarce-resource constrained orders, then standard orders."""
    is_standard = 0 if order.priority == Order.Priority.EXPRESS else 1
    needs_hazmat = 0 if order.hazmat else 1
    needs_temp = 0 if order.temp_controlled else 1
    return (
        is_standard,
        needs_hazmat,
        needs_temp,
        -order.weight_kg,
        -order.volume_m3,
        order.order_id,
    )


def route_batch(orders: list[Order]) -> list[RoutingResult]:
    """Route a batch of orders in priority and resource-constrainedness order."""
    ordered = sorted(orders, key=_batch_sort_key)
    return [route_order(order) for order in ordered]
