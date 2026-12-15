import threading

from django.db import IntegrityError, OperationalError, connections
from django.test import TestCase, TransactionTestCase

from routing.models import Assignment, Depot, Driver, Order, Truck
from routing.services.router import route_batch, route_order


class Phase3VerificationTests(TestCase):
    def setUp(self):
        self.depot = Depot.objects.create(
            depot_code="DEL", name="Delhi", latitude=28.6139, longitude=77.2090
        )

    def _make_driver(self, driver_id="D1", **kwargs):
        defaults = {
            "name": f"Driver {driver_id}",
            "licence_class": Driver.LicenceClass.HMV,
            "hazmat_certified": True,
            "depot": self.depot,
            "hours_driven_today": 0.0,
            "on_duty": True,
            "rating": 4.5,
        }
        defaults.update(kwargs)
        return Driver.objects.create(driver_id=driver_id, **defaults)

    def _make_truck(self, truck_id="T1", **kwargs):
        defaults = {
            "truck_type": Truck.TruckType.FT14,
            "capacity_kg": 4000.0,
            "capacity_m3": 22.0,
            "gvw_kg": 7000.0,
            "refrigerated": False,
            "hazmat_approved": True,
            "depot": self.depot,
            "status": Truck.Status.AVAILABLE,
        }
        defaults.update(kwargs)
        return Truck.objects.create(truck_id=truck_id, **defaults)

    def _make_order(self, order_id="O1", **kwargs):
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

    def test_1_submit_same_order_twice_returns_existing_active_assignment(self):
        self._make_driver("D1")
        self._make_truck("T1")
        order = self._make_order("O_DUP")

        first = route_order(order)
        second = route_order(order)

        self.assertTrue(first.success)
        self.assertTrue(second.success)
        self.assertEqual(first.assignment.pk, second.assignment.pk)
        self.assertEqual(Assignment.objects.filter(order=order).count(), 1)

    def test_2_cancel_assignment_and_reroute_same_order_preserves_history(self):
        self._make_driver("D1")
        self._make_truck("T1")
        order = self._make_order("O_REROUTE")

        first = route_order(order)
        self.assertTrue(first.success)
        first_pk = first.assignment.pk

        # Cancel the assignment
        first.assignment.status = Assignment.Status.CANCELLED
        first.assignment.save(update_fields=["status", "updated_at"])

        # Re-route the same order
        second = route_order(order)
        self.assertTrue(second.success)
        self.assertNotEqual(second.assignment.pk, first_pk)
        self.assertEqual(second.assignment.status, Assignment.Status.ASSIGNED)

        # Previous cancelled record remains in DB
        self.assertEqual(Assignment.objects.filter(order=order).count(), 2)
        self.assertEqual(
            Assignment.objects.filter(order=order, status=Assignment.Status.CANCELLED).count(), 1
        )
        self.assertEqual(
            Assignment.objects.filter(order=order, status=Assignment.Status.ASSIGNED).count(), 1
        )

    def test_3_same_driver_cannot_have_two_active_orders(self):
        d1 = self._make_driver("D1")
        t1 = self._make_truck("T1")
        t2 = self._make_truck("T2")
        o1 = self._make_order("O1")
        o2 = self._make_order("O2")

        res1 = route_order(o1)
        self.assertTrue(res1.success)

        # Routing o2 fails because only d1 exists and d1 is already assigned
        res2 = route_order(o2)
        self.assertFalse(res2.success)

        # Direct DB insert also rejected by unique_active_assignment_per_driver
        with self.assertRaises(IntegrityError):
            Assignment.objects.create(
                order=o2,
                driver=d1,
                truck=t2 if res1.assignment.truck == t1 else t1,
                depot=self.depot,
                distance_km=10.0,
                estimated_hours=0.75,
                score=10.0,
                reason="conflict test",
                status=Assignment.Status.ASSIGNED,
            )

    def test_4_same_truck_cannot_have_two_active_orders(self):
        d1 = self._make_driver("D1")
        d2 = self._make_driver("D2")
        t1 = self._make_truck("T1")
        o1 = self._make_order("O1")
        o2 = self._make_order("O2")

        res1 = route_order(o1)
        self.assertTrue(res1.success)

        # Routing o2 fails because only t1 exists and t1 is already assigned
        res2 = route_order(o2)
        self.assertFalse(res2.success)

        # Direct DB insert also rejected by unique_active_assignment_per_truck
        with self.assertRaises(IntegrityError):
            Assignment.objects.create(
                order=o2,
                driver=d2 if res1.assignment.driver == d1 else d1,
                truck=t1,
                depot=self.depot,
                distance_km=10.0,
                estimated_hours=0.75,
                score=10.0,
                reason="conflict test",
                status=Assignment.Status.ASSIGNED,
            )

    def test_6_batch_routing_express_and_constrained_ordering(self):
        self._make_driver("D1", licence_class=Driver.LicenceClass.LMV, hazmat_certified=False)
        self._make_driver("D2", licence_class=Driver.LicenceClass.HMV, hazmat_certified=True)
        self._make_truck("T1", truck_type=Truck.TruckType.LCV, capacity_kg=2000.0, capacity_m3=12.0, gvw_kg=4500.0, refrigerated=False, hazmat_approved=False)
        self._make_truck("T2", truck_type=Truck.TruckType.REEFER_HV, capacity_kg=6000.0, capacity_m3=30.0, gvw_kg=11000.0, refrigerated=True, hazmat_approved=True)

        o_std_plain = self._make_order("O_STD_PLAIN", priority=Order.Priority.STANDARD, hazmat=False, temp_controlled=False, weight_kg=400.0)
        o_std_haz = self._make_order("O_STD_HAZ", priority=Order.Priority.STANDARD, hazmat=True, temp_controlled=True, weight_kg=400.0)
        o_exp_plain = self._make_order("O_EXP_PLAIN", priority=Order.Priority.EXPRESS, hazmat=False, temp_controlled=False, weight_kg=400.0)
        o_exp_haz = self._make_order("O_EXP_HAZ", priority=Order.Priority.EXPRESS, hazmat=True, temp_controlled=False, weight_kg=400.0)

        results = route_batch([o_std_plain, o_std_haz, o_exp_plain, o_exp_haz])
        self.assertEqual(
            [r.order_id for r in results],
            ["O_EXP_HAZ", "O_EXP_PLAIN", "O_STD_HAZ", "O_STD_PLAIN"],
        )
        self.assertTrue(results[0].success)  # O_EXP_HAZ -> D2 + T2
        self.assertTrue(results[1].success)  # O_EXP_PLAIN -> D1 + T1
        self.assertFalse(results[2].success)
        self.assertFalse(results[3].success)


class SimultaneousConcurrencyTests(TransactionTestCase):
    def test_5_two_simultaneous_requests_competing_for_same_driver_and_truck(self):
        depot = Depot.objects.create(
            depot_code="DEL", name="Delhi", latitude=28.6139, longitude=77.2090
        )
        Driver.objects.create(
            driver_id="D_RACE",
            name="Race Driver",
            licence_class=Driver.LicenceClass.LMV,
            hazmat_certified=False,
            depot=depot,
            hours_driven_today=0.0,
            on_duty=True,
            rating=4.5,
        )
        Truck.objects.create(
            truck_id="T_RACE",
            truck_type=Truck.TruckType.LCV,
            capacity_kg=2000.0,
            capacity_m3=12.0,
            gvw_kg=4500.0,
            refrigerated=False,
            hazmat_approved=False,
            depot=depot,
            status=Truck.Status.AVAILABLE,
        )
        o1 = Order.objects.create(
            order_id="O_RACE_1",
            customer="C1",
            pickup_lat=28.62,
            pickup_lon=77.21,
            drop_lat=28.70,
            drop_lon=77.25,
            weight_kg=500.0,
            volume_m3=3.0,
            priority=Order.Priority.STANDARD,
        )
        o2 = Order.objects.create(
            order_id="O_RACE_2",
            customer="C2",
            pickup_lat=28.62,
            pickup_lon=77.21,
            drop_lat=28.70,
            drop_lon=77.25,
            weight_kg=500.0,
            volume_m3=3.0,
            priority=Order.Priority.STANDARD,
        )

        barrier = threading.Barrier(2)
        outcomes = {}

        def worker(order_obj):
            try:
                barrier.wait(timeout=5)
                res = route_order(order_obj)
                outcomes[order_obj.order_id] = ("result", res.success, res.message)
            except OperationalError as exc:
                outcomes[order_obj.order_id] = ("operational_error", False, str(exc))
            finally:
                connections.close_all()

        t1 = threading.Thread(target=worker, args=(o1,))
        t2 = threading.Thread(target=worker, args=(o2,))
        t1.start()
        t2.start()
        t1.join(timeout=10)
        t2.join(timeout=10)

        print("SQLite simultaneous routing outcomes:", outcomes)
        active_count = Assignment.objects.filter(status=Assignment.Status.ASSIGNED).count()
        self.assertEqual(active_count, 1)
        success_count = sum(1 for _, ok, _ in outcomes.values() if ok)
        self.assertEqual(success_count, 1)
