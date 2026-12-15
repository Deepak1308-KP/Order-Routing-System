from django.db import IntegrityError
from django.test import TestCase

from routing.models import Assignment, Depot, Driver, Order, Truck
from routing.services.distance import calculate_trip_metrics, haversine_km
from routing.services.router import route_batch, route_order
from routing.services.rules import evaluate_pair


class DistanceServiceTests(TestCase):
    def test_haversine_zero_distance(self):
        self.assertAlmostEqual(haversine_km(28.6139, 77.2090, 28.6139, 77.2090), 0.0, places=6)

    def test_haversine_known_distance_del_to_bom(self):
        dist = haversine_km(28.6139, 77.2090, 19.0760, 72.8777)
        self.assertTrue(1130.0 < dist < 1170.0)

    def test_haversine_invalid_coordinates_raise(self):
        with self.assertRaises(ValueError):
            haversine_km(95.0, 77.0, 28.0, 77.0)
        with self.assertRaises(ValueError):
            haversine_km(28.0, 185.0, 28.0, 77.0)
        with self.assertRaises(ValueError):
            haversine_km(float("nan"), 77.0, 28.0, 77.0)

    def test_trip_metrics_formula(self):
        d1, d2, total, hours = calculate_trip_metrics(28.6139, 77.2090, 28.6139, 77.2090, 28.6139, 77.2090)
        self.assertAlmostEqual(d1, 0.0)
        self.assertAlmostEqual(d2, 0.0)
        self.assertAlmostEqual(total, 0.0)
        self.assertAlmostEqual(hours, 0.5)


class RoutingRulesAndEngineTests(TestCase):
    def setUp(self):
        self.del_depot = Depot.objects.create(
            depot_code="DEL", name="Delhi", latitude=28.6139, longitude=77.2090
        )
        self.bom_depot = Depot.objects.create(
            depot_code="BOM", name="Mumbai", latitude=19.0760, longitude=72.8777
        )

    def _make_driver(self, driver_id="D1", depot=None, **kwargs):
        defaults = {
            "name": f"Driver {driver_id}",
            "licence_class": Driver.LicenceClass.LMV,
            "hazmat_certified": False,
            "depot": depot or self.del_depot,
            "hours_driven_today": 0.0,
            "on_duty": True,
            "rating": 4.2,
        }
        defaults.update(kwargs)
        return Driver.objects.create(driver_id=driver_id, **defaults)

    def _make_truck(self, truck_id="T1", depot=None, **kwargs):
        defaults = {
            "truck_type": Truck.TruckType.LCV,
            "capacity_kg": 2000.0,
            "capacity_m3": 12.0,
            "gvw_kg": 4500.0,
            "refrigerated": False,
            "hazmat_approved": False,
            "depot": depot or self.del_depot,
            "status": Truck.Status.AVAILABLE,
        }
        defaults.update(kwargs)
        return Truck.objects.create(truck_id=truck_id, **defaults)

    def _make_order(self, order_id="ORD1", **kwargs):
        defaults = {
            "customer": "Acme",
            "pickup_lat": 28.6200,
            "pickup_lon": 77.2100,
            "drop_lat": 28.7000,
            "drop_lon": 77.2500,
            "weight_kg": 500.0,
            "volume_m3": 3.0,
            "temp_controlled": False,
            "hazmat": False,
            "priority": Order.Priority.STANDARD,
        }
        defaults.update(kwargs)
        return Order.objects.create(order_id=order_id, **defaults)

    def test_availability_rules(self):
        d_off = self._make_driver("D_OFF", on_duty=False)
        t_maint = self._make_truck("T_MAINT", status=Truck.Status.MAINTENANCE)
        order = self._make_order()

        ev = evaluate_pair(order, d_off, t_maint)
        self.assertFalse(ev.eligible)
        self.assertTrue(any("maintenance" in r for r in ev.reasons))
        self.assertTrue(any("off duty" in r for r in ev.reasons))

    def test_capacity_restrictions(self):
        driver = self._make_driver()
        small_truck = self._make_truck(capacity_kg=750.0, capacity_m3=4.0)
        heavy_order = self._make_order(weight_kg=900.0, volume_m3=5.0)

        ev = evaluate_pair(heavy_order, driver, small_truck)
        self.assertFalse(ev.eligible)
        self.assertTrue(any("capacity_kg" in r for r in ev.reasons))
        self.assertTrue(any("capacity_m3" in r for r in ev.reasons))

    def test_refrigerated_requirement(self):
        driver = self._make_driver()
        dry_truck = self._make_truck(refrigerated=False)
        reefer_truck = self._make_truck("T_REF", truck_type=Truck.TruckType.REEFER, refrigerated=True)
        cold_order = self._make_order(temp_controlled=True)

        self.assertFalse(evaluate_pair(cold_order, driver, dry_truck).eligible)
        self.assertTrue(evaluate_pair(cold_order, driver, reefer_truck).eligible)

    def test_hazmat_restrictions(self):
        d_plain = self._make_driver("D_PLAIN", hazmat_certified=False)
        d_haz = self._make_driver("D_HAZ", hazmat_certified=True)
        t_plain = self._make_truck("T_PLAIN", hazmat_approved=False)
        t_haz = self._make_truck("T_HAZ", hazmat_approved=True, gvw_kg=7000.0)
        haz_order = self._make_order(hazmat=True)

        self.assertFalse(evaluate_pair(haz_order, d_plain, t_haz).eligible)
        self.assertFalse(evaluate_pair(haz_order, d_haz, t_plain).eligible)
        self.assertTrue(evaluate_pair(haz_order, d_haz, t_haz).eligible)

    def test_hmv_licence_requirement(self):
        d_lmv = self._make_driver("D_LMV", licence_class=Driver.LicenceClass.LMV)
        d_hmv = self._make_driver("D_HMV", licence_class=Driver.LicenceClass.HMV)
        heavy_truck = self._make_truck("T_20FT", truck_type=Truck.TruckType.FT20, gvw_kg=12000.0)
        order = self._make_order()

        self.assertFalse(evaluate_pair(order, d_lmv, heavy_truck).eligible)
        self.assertTrue(evaluate_pair(order, d_hmv, heavy_truck).eligible)

    def test_same_depot_requirement(self):
        d_bom = self._make_driver("D_BOM", depot=self.bom_depot)
        t_del = self._make_truck("T_DEL", depot=self.del_depot)
        order = self._make_order()

        ev = evaluate_pair(order, d_bom, t_del)
        self.assertFalse(ev.eligible)
        self.assertTrue(any("different depots" in r for r in ev.reasons))

    def test_nine_hour_driver_limit(self):
        driver_tired = self._make_driver("D_TIRED", hours_driven_today=8.6)
        driver_fresh = self._make_driver("D_FRESH", hours_driven_today=1.0)
        truck = self._make_truck()
        order = self._make_order()

        self.assertFalse(evaluate_pair(order, driver_tired, truck).eligible)
        result = route_order(order)
        self.assertTrue(result.success)
        self.assertEqual(result.assignment.driver, driver_fresh)
        # Driver hours_driven_today must NOT be incremented on assignment
        driver_fresh.refresh_from_db()
        self.assertEqual(driver_fresh.hours_driven_today, 1.0)

    def test_100km_pickup_restriction(self):
        driver = self._make_driver()
        truck = self._make_truck()
        # ~150 km away from DEL
        far_order = self._make_order(pickup_lat=29.95, pickup_lon=77.2090)

        ev = evaluate_pair(far_order, driver, truck)
        self.assertFalse(ev.eligible)
        self.assertTrue(any("100 km" in r for r in ev.reasons))

    def test_scoring_prefers_right_sized_and_preserves_scarce_resources(self):
        d_lmv = self._make_driver("D1", licence_class=Driver.LicenceClass.LMV, hazmat_certified=False, rating=4.2)
        d_hmv_haz = self._make_driver("D2", licence_class=Driver.LicenceClass.HMV, hazmat_certified=True, rating=4.5)
        t_mini = self._make_truck("T1", truck_type=Truck.TruckType.MINI, capacity_kg=750.0, capacity_m3=4.0, gvw_kg=1800.0)
        t_20ft = self._make_truck(
            "T2",
            truck_type=Truck.TruckType.FT20,
            capacity_kg=7000.0,
            capacity_m3=38.0,
            gvw_kg=12000.0,
            hazmat_approved=True,
        )
        small_order = self._make_order(weight_kg=500.0, volume_m3=3.0)

        result = route_order(small_order)
        self.assertTrue(result.success)
        self.assertEqual(result.assignment.driver, d_lmv)
        self.assertEqual(result.assignment.truck, t_mini)
        self.assertNotEqual(result.assignment.truck, t_20ft)
        self.assertNotEqual(result.assignment.driver, d_hmv_haz)

    def test_no_eligible_candidate_returns_failure(self):
        self._make_driver()
        self._make_truck(capacity_kg=750.0, capacity_m3=4.0)
        impossible_order = self._make_order(weight_kg=9000.0, volume_m3=30.0)

        result = route_order(impossible_order)
        self.assertFalse(result.success)
        self.assertIsNone(result.assignment)
        self.assertTrue(len(result.failure_reasons) > 0)

    def test_prevent_duplicate_active_assignments_and_idempotency(self):
        d1 = self._make_driver("D1")
        t1 = self._make_truck("T1")
        o1 = self._make_order("O1")
        o2 = self._make_order("O2")

        res1 = route_order(o1)
        self.assertTrue(res1.success)

        # Retrying same order returns existing active assignment idempotently
        res1_retry = route_order(o1)
        self.assertTrue(res1_retry.success)
        self.assertEqual(res1_retry.assignment.pk, res1.assignment.pk)

        # Routing second order cannot reuse d1 or t1
        res2 = route_order(o2)
        self.assertFalse(res2.success)

        # DB constraint also blocks direct double-booking of active driver/truck
        with self.assertRaises(IntegrityError):
            Assignment.objects.create(
                order=o2,
                driver=d1,
                truck=t1,
                depot=self.del_depot,
                distance_km=5.0,
                estimated_hours=0.6,
                score=10.0,
                reason="forced conflict",
                status=Assignment.Status.ASSIGNED,
            )

    def test_batch_routing_prioritization(self):
        # One hazmat+HMV driver and one plain driver; one hazmat truck and one plain truck
        d_haz = self._make_driver("D1", licence_class=Driver.LicenceClass.HMV, hazmat_certified=True)
        d_plain = self._make_driver("D2", licence_class=Driver.LicenceClass.LMV, hazmat_certified=False)
        t_haz = self._make_truck("T1", truck_type=Truck.TruckType.FT14, capacity_kg=4000.0, capacity_m3=22.0, gvw_kg=7000.0, hazmat_approved=True)
        t_plain = self._make_truck("T2", truck_type=Truck.TruckType.LCV, capacity_kg=2000.0, capacity_m3=12.0, gvw_kg=4500.0, hazmat_approved=False)

        o_std_light = self._make_order("O_STD", priority=Order.Priority.STANDARD, weight_kg=300.0, volume_m3=1.5, hazmat=False)
        o_std_haz = self._make_order("O_HAZ", priority=Order.Priority.STANDARD, weight_kg=300.0, volume_m3=1.5, hazmat=True)
        o_exp = self._make_order("O_EXP", priority=Order.Priority.EXPRESS, weight_kg=300.0, volume_m3=1.5, hazmat=False)

        # Pass in reverse order; batch should prioritize O_EXP, then O_HAZ, then O_STD
        results = route_batch([o_std_light, o_std_haz, o_exp])
        self.assertEqual([r.order_id for r in results], ["O_EXP", "O_HAZ", "O_STD"])
        self.assertTrue(results[0].success)  # O_EXP gets d_plain + t_plain (preserving hazmat for O_HAZ!)
        self.assertTrue(results[1].success)  # O_HAZ gets d_haz + t_haz
        self.assertFalse(results[2].success)  # No drivers/trucks left for O_STD
        self.assertEqual(Assignment.objects.filter(status=Assignment.Status.ASSIGNED).count(), 2)
