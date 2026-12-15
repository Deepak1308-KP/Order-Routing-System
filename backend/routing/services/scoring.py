"""Candidate scoring for eligible (driver, truck) pairs.

Scoring Formula (higher is better; only applied after all 8 hard rules pass):

    score = capacity_fit_score
          + preservation_penalty
          + priority_and_driver_score

1. Capacity Fit (0 to +30.0):
   15.0 * (order.weight_kg / truck.capacity_kg) + 15.0 * (order.volume_m3 / truck.capacity_m3)
   - Rewards tight utilization so large trucks (20ft, reefer_hv) are saved for large orders.

2. Scarce Resource Preservation Penalties:
   - Unnecessary refrigerated truck (not temp_controlled, truck.refrigerated): -15.0
   - Unnecessary hazmat truck (not hazmat, truck.hazmat_approved): -10.0
   - Unnecessary hazmat driver (not hazmat, driver.hazmat_certified): -10.0
   - Unnecessary HMV driver (truck.gvw_kg <= 7500, driver.licence_class == "HMV"): -8.0

3. Priority & Driver Quality:
   - Express orders:
       + 8.0 * (driver.rating / 5.0)
       + max(0.0, 20.0 - 2.0 * estimated_hours)
     Strongly favors higher-rated drivers and shorter/faster trips.
   - Standard orders:
       + 4.0 * (driver.rating / 5.0)
       + 6.0 * (1.0 - min(driver.hours_driven_today, 9.0) / 9.0)
       + max(0.0, 6.0 - 0.5 * estimated_hours)
     Balances driver rating, remaining daily hours, and depot proximity.

4. Deterministic Tie-Breaking:
   Sorted by (-score, driver.driver_id, truck.truck_id).
"""

from dataclasses import dataclass

from routing.models import Driver, Order, Truck
from routing.services.rules import HMV_GVW_THRESHOLD_KG, MAX_DAILY_HOURS, RuleEvaluation


@dataclass(frozen=True)
class ScoredCandidate:
    driver: Driver
    truck: Truck
    evaluation: RuleEvaluation
    score: float
    reason: str


def score_candidate(
    order: Order,
    driver: Driver,
    truck: Truck,
    evaluation: RuleEvaluation,
) -> ScoredCandidate:
    """Compute dispatcher score and human-readable selection reason for a valid pair."""
    if not evaluation.eligible:
        raise ValueError("Cannot score an ineligible (driver, truck) pair.")

    weight_util = order.weight_kg / truck.capacity_kg
    volume_util = order.volume_m3 / truck.capacity_m3
    capacity_fit = 15.0 * weight_util + 15.0 * volume_util

    penalties = 0.0
    preserved_notes: list[str] = []

    if not order.temp_controlled and truck.refrigerated:
        penalties -= 15.0
    elif not order.temp_controlled and not truck.refrigerated:
        preserved_notes.append("preserved reefer capacity")

    if not order.hazmat and truck.hazmat_approved:
        penalties -= 10.0
    if not order.hazmat and driver.hazmat_certified:
        penalties -= 10.0
    if not order.hazmat and not driver.hazmat_certified and not truck.hazmat_approved:
        preserved_notes.append("preserved hazmat resources")

    if truck.gvw_kg <= HMV_GVW_THRESHOLD_KG and driver.licence_class == Driver.LicenceClass.HMV:
        penalties -= 8.0
    elif truck.gvw_kg <= HMV_GVW_THRESHOLD_KG and driver.licence_class == Driver.LicenceClass.LMV:
        preserved_notes.append("preserved HMV driver")

    if order.priority == Order.Priority.EXPRESS:
        rating_bonus = 8.0 * (driver.rating / 5.0)
        trip_bonus = max(0.0, 20.0 - 2.0 * evaluation.estimated_hours)
        priority_score = rating_bonus + trip_bonus
    else:
        rating_bonus = 4.0 * (driver.rating / 5.0)
        balance_bonus = 6.0 * (1.0 - min(driver.hours_driven_today, MAX_DAILY_HOURS) / MAX_DAILY_HOURS)
        trip_bonus = max(0.0, 6.0 - 0.5 * evaluation.estimated_hours)
        priority_score = rating_bonus + balance_bonus + trip_bonus

    total_score = round(capacity_fit + penalties + priority_score, 4)

    util_pct = round(max(weight_util, volume_util) * 100.0, 1)
    notes = f"; {', '.join(preserved_notes)}" if preserved_notes else ""
    reason = (
        f"Selected {driver.driver_id} ({driver.name}, {driver.licence_class}, rating {driver.rating}) "
        f"with {truck.truck_id} ({truck.truck_type}) from {truck.depot.depot_code}: "
        f"distance {evaluation.total_distance_km:.2f} km, "
        f"est. {evaluation.estimated_hours:.2f} h, "
        f"capacity utilization {util_pct}%, score {total_score:.2f}{notes}."
    )

    return ScoredCandidate(
        driver=driver,
        truck=truck,
        evaluation=evaluation,
        score=total_score,
        reason=reason,
    )
