from unittest.mock import patch

from django.db import OperationalError
from rest_framework import status
from rest_framework.test import APITestCase

from routing.models import Assignment, Depot, Driver, Order, Truck


class OrderRoutingAPITests(APITestCase):
    def setUp(self):
        self.del_depot = Depot.objects.create(
            depot_code="DEL", name="Delhi", latitude=28.6139, longitude=77.2090
        )
        self.d_avail = Driver.objects.create(
            driver_id="D001",
            name="Anil",
            licence_class=Driver.LicenceClass.HMV,
            hazmat_certified=True,
            depot=self.del_depot,
            hours_driven_today=1.0,
            on_duty=True,
            rating=4.6,
        )
        self.d_off = Driver.objects.create(
            driver_id="D002",
            name="Off Duty",
            licence_class=Driver.LicenceClass.LMV,
            hazmat_certified=False,
            depot=self.del_depot,
            hours_driven_today=0.0,
            on_duty=False,
            rating=4.0,
        )
        self.t_avail = Truck.objects.create(
            truck_id="T001",
            truck_type=Truck.TruckType.FT14,
            capacity_kg=4000.0,
            capacity_m3=22.0,
            gvw_kg=7000.0,
            refrigerated=False,
            hazmat_approved=True,
            depot=self.del_depot,
            status=Truck.Status.AVAILABLE,
        )
        self.t_maint = Truck.objects.create(
            truck_id="T002",
            truck_type=Truck.TruckType.LCV,
            capacity_kg=2000.0,
            capacity_m3=12.0,
            gvw_kg=4500.0,
            refrigerated=False,
            hazmat_approved=False,
            depot=self.del_depot,
            status=Truck.Status.MAINTENANCE,
        )
        self.valid_order_payload = {
            "order_id": "API_O001",
            "customer": "Customer 01",
            "pickup_lat": 28.6200,
            "pickup_lon": 77.2100,
            "drop_lat": 28.7000,
            "drop_lon": 77.2500,
            "weight_kg": 500.0,
            "volume_m3": 3.0,
            "temp_controlled": False,
            "hazmat": False,
            "priority": "standard",
        }

    def test_health_endpoint(self):
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data, {"status": "ok"})

    def test_list_drivers_and_trucks_with_available_filter(self):
        self.assertEqual(len(self.client.get("/drivers").data), 2)
        avail_drivers = self.client.get("/drivers?available=true").data
        self.assertEqual(len(avail_drivers), 1)
        self.assertEqual(avail_drivers[0]["driver_id"], "D001")

        self.assertEqual(len(self.client.get("/trucks").data), 2)
        avail_trucks = self.client.get("/trucks?available=true").data
        self.assertEqual(len(avail_trucks), 1)
        self.assertEqual(avail_trucks[0]["truck_id"], "T001")

    def test_route_single_order_success_and_idempotent_retry(self):
        resp = self.client.post("/orders/route", self.valid_order_payload, format="json")
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(resp.data["routed"])
        assignment = resp.data["assignment"]
        self.assertEqual(assignment["order_id"], "API_O001")
        self.assertEqual(assignment["driver"]["driver_id"], "D001")
        self.assertEqual(assignment["truck"]["truck_id"], "T001")
        self.assertIn("reason", assignment)
        self.assertGreater(assignment["estimated_hours"], 0.5)

        # Retry with identical payload -> 200 OK, same assignment ID
        retry_resp = self.client.post("/orders/route", self.valid_order_payload, format="json")
        self.assertEqual(retry_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(retry_resp.data["assignment"]["id"], assignment["id"])
        self.assertEqual(Assignment.objects.count(), 1)

        # Retry with same order_id but conflicting payload -> 409 Conflict
        conflicting = dict(self.valid_order_payload, weight_kg=999.0)
        conflict_resp = self.client.post("/orders/route", conflicting, format="json")
        self.assertEqual(conflict_resp.status_code, status.HTTP_409_CONFLICT)

    def test_route_single_order_invalid_input(self):
        bad_payload = dict(self.valid_order_payload, weight_kg=0, priority="urgent", pickup_lat=120.0)
        resp = self.client.post("/orders/route", bad_payload, format="json")
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("weight_kg", resp.data["details"])
        self.assertIn("priority", resp.data["details"])
        self.assertIn("pickup_lat", resp.data["details"])

    def test_route_single_order_unroutable_returns_422_with_reasons(self):
        heavy_order = dict(self.valid_order_payload, order_id="API_HEAVY", weight_kg=9000.0)
        resp = self.client.post("/orders/route", heavy_order, format="json")
        self.assertEqual(resp.status_code, status.HTTP_422_UNPROCESSABLE_ENTITY)
        self.assertFalse(resp.data["routed"])
        self.assertTrue(len(resp.data["failure_reasons"]) > 0)

    def test_route_batch_orders(self):
        o1 = dict(self.valid_order_payload, order_id="B_STD", priority="standard")
        o2 = dict(self.valid_order_payload, order_id="B_EXP", priority="express")
        resp = self.client.post("/orders/route-batch", [o1, o2], format="json")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["total"], 2)
        self.assertEqual(resp.data["routed_count"], 1)
        self.assertEqual(resp.data["failed_count"], 1)
        # Express must be processed first and win the single available pair
        self.assertEqual(resp.data["results"][0]["assignment"]["order_id"], "B_EXP")
        self.assertTrue(resp.data["results"][0]["routed"])
        self.assertFalse(resp.data["results"][1]["routed"])

    def test_assignment_get_cancel_and_reroute(self):
        self.client.post("/orders/route", self.valid_order_payload, format="json")

        list_resp = self.client.get("/assignments")
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_resp.data), 1)

        detail_resp = self.client.get("/assignments/API_O001")
        self.assertEqual(detail_resp.status_code, status.HTTP_200_OK)

        missing_resp = self.client.get("/assignments/NO_SUCH_ORDER")
        self.assertEqual(missing_resp.status_code, status.HTTP_404_NOT_FOUND)

        # Cancel frees driver and truck
        del_resp = self.client.delete("/assignments/API_O001")
        self.assertEqual(del_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(del_resp.data["assignment"]["status"], "cancelled")
        self.assertEqual(len(self.client.get("/drivers?available=true").data), 1)
        self.assertEqual(len(self.client.get("/trucks?available=true").data), 1)

        # Cancelling again returns 409 Conflict
        del_again = self.client.delete("/assignments/API_O001")
        self.assertEqual(del_again.status_code, status.HTTP_409_CONFLICT)

        # Can re-route the cancelled order
        reroute_resp = self.client.post("/orders/route", self.valid_order_payload, format="json")
        self.assertEqual(reroute_resp.status_code, status.HTTP_201_CREATED)

    def test_complete_assignment_frees_resources_and_adds_driver_hours(self):
        route_resp = self.client.post("/orders/route", self.valid_order_payload, format="json")
        est_hours = route_resp.data["assignment"]["estimated_hours"]

        comp_resp = self.client.post("/assignments/API_O001/complete")
        self.assertEqual(comp_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(comp_resp.data["assignment"]["status"], "completed")

        self.d_avail.refresh_from_db()
        self.assertAlmostEqual(self.d_avail.hours_driven_today, round(1.0 + est_hours, 2))
        self.assertEqual(len(self.client.get("/trucks?available=true").data), 1)

        # Completing again returns 409 Conflict and does NOT add driver hours again
        comp_again = self.client.post("/assignments/API_O001/complete")
        self.assertEqual(comp_again.status_code, status.HTTP_409_CONFLICT)
        self.d_avail.refresh_from_db()
        self.assertAlmostEqual(self.d_avail.hours_driven_today, round(1.0 + est_hours, 2))

    def test_route_batch_rolls_back_new_orders_on_conflict(self):
        # Create an existing order first
        self.client.post("/orders/route", self.valid_order_payload, format="json")

        new_order = dict(self.valid_order_payload, order_id="B_NEW_ROLLBACK")
        conflicting_order = dict(self.valid_order_payload, weight_kg=999.0)
        resp = self.client.post("/orders/route-batch", [new_order, conflicting_order], format="json")
        self.assertEqual(resp.status_code, status.HTTP_409_CONFLICT)
        self.assertFalse(Order.objects.filter(order_id="B_NEW_ROLLBACK").exists())
        self.assertFalse(Assignment.objects.filter(order__order_id="B_NEW_ROLLBACK").exists())

    def test_list_assignments_invalid_status_returns_400(self):
        resp = self.client.get("/assignments?status=unknown_state")
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("error", resp.data)

    def test_list_orders_endpoint(self):
        # Initially empty in isolated test fixture
        resp = self.client.get("/orders")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data, [])

        # After routing an order, GET /orders returns it with assignment_status
        self.client.post("/orders/route", self.valid_order_payload, format="json")
        resp_after = self.client.get("/orders")
        self.assertEqual(resp_after.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp_after.data), 1)
        self.assertEqual(resp_after.data[0]["order_id"], "API_O001")
        self.assertEqual(resp_after.data[0]["assignment_status"], "assigned")
        self.assertEqual(resp_after.data[0]["assigned_driver"]["driver_id"], "D001")
        self.assertEqual(resp_after.data[0]["assigned_truck"]["truck_id"], "T001")

    def test_sqlite_lock_contention_returns_503_after_retries(self):
        with patch("routing.views.route_order", side_effect=OperationalError("database is locked")):
            resp = self.client.post("/orders/route", self.valid_order_payload, format="json")
        self.assertEqual(resp.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertIn("error", resp.data)
