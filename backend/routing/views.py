import random
import time

from django.db import OperationalError, transaction
from django.db.models import Exists, OuterRef
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from routing.models import Assignment, Driver, Order, Truck
from routing.serializers import (
    AssignmentSerializer,
    DriverSerializer,
    OrderInputSerializer,
    OrderSerializer,
    TruckSerializer,
)
from routing.services.router import RoutingResult, route_batch, route_order

LOCK_RETRY_ATTEMPTS = 3
LOCK_RETRY_BASE_DELAY_SEC = 0.05


def _run_with_lock_retry(fn):
    """Execute a DB operation with bounded retry on SQLite lock contention."""
    last_exc = None
    for attempt in range(LOCK_RETRY_ATTEMPTS):
        try:
            return fn(), None
        except OperationalError as exc:
            last_exc = exc
            if "locked" not in str(exc).lower() or attempt == LOCK_RETRY_ATTEMPTS - 1:
                break
            time.sleep(LOCK_RETRY_BASE_DELAY_SEC * (attempt + 1) + random.uniform(0, 0.02))
    return None, Response(
        {
            "error": "Database is temporarily busy due to concurrent requests. Please retry.",
        },
        status=status.HTTP_503_SERVICE_UNAVAILABLE,
    )


def _order_matches_existing(order: Order, data: dict) -> bool:
    """Check whether an incoming order payload matches an existing Order record."""
    return (
        order.customer == data["customer"]
        and abs(order.pickup_lat - data["pickup_lat"]) < 1e-6
        and abs(order.pickup_lon - data["pickup_lon"]) < 1e-6
        and abs(order.drop_lat - data["drop_lat"]) < 1e-6
        and abs(order.drop_lon - data["drop_lon"]) < 1e-6
        and abs(order.weight_kg - data["weight_kg"]) < 1e-6
        and abs(order.volume_m3 - data["volume_m3"]) < 1e-6
        and order.temp_controlled == data["temp_controlled"]
        and order.hazmat == data["hazmat"]
        and order.priority == data["priority"]
    )


def _format_routing_result(result: RoutingResult) -> dict:
    if result.success and result.assignment is not None:
        return {
            "routed": True,
            "message": result.message,
            "assignment": AssignmentSerializer(result.assignment).data,
        }
    return {
        "routed": False,
        "order_id": result.order_id,
        "message": result.message,
        "failure_reasons": result.failure_reasons or [],
    }


@api_view(["GET"])
def health_check(request):
    return Response({"status": "ok"}, status=status.HTTP_200_OK)


@api_view(["GET"])
def list_drivers(request):
    active_subquery = Assignment.objects.filter(
        driver_id=OuterRef("pk"),
        status=Assignment.Status.ASSIGNED,
    )
    qs = Driver.objects.select_related("depot").annotate(
        has_active_assignment=Exists(active_subquery)
    )
    available_param = request.query_params.get("available", "").strip().lower()
    if available_param in {"true", "1", "yes"}:
        qs = qs.filter(on_duty=True, has_active_assignment=False)
    serializer = DriverSerializer(qs, many=True)
    return Response(serializer.data, status=status.HTTP_200_OK)


@api_view(["GET"])
def list_trucks(request):
    active_subquery = Assignment.objects.filter(
        truck_id=OuterRef("pk"),
        status=Assignment.Status.ASSIGNED,
    )
    qs = Truck.objects.select_related("depot").annotate(
        has_active_assignment=Exists(active_subquery)
    )
    available_param = request.query_params.get("available", "").strip().lower()
    if available_param in {"true", "1", "yes"}:
        qs = qs.filter(status=Truck.Status.AVAILABLE, has_active_assignment=False)
    serializer = TruckSerializer(qs, many=True)
    return Response(serializer.data, status=status.HTTP_200_OK)


@api_view(["GET"])
def list_orders(request):
    qs = Order.objects.prefetch_related("assignments__driver", "assignments__truck").all()
    serializer = OrderSerializer(qs, many=True)
    return Response(serializer.data, status=status.HTTP_200_OK)


@api_view(["POST"])
def route_single_order(request):
    serializer = OrderInputSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(
            {"error": "Invalid order input.", "details": serializer.errors},
            status=status.HTTP_400_BAD_REQUEST,
        )

    data = serializer.validated_data
    order_id = data["order_id"]

    def _execute():
        with transaction.atomic():
            existing_order = Order.objects.filter(order_id=order_id).first()
            if existing_order is not None:
                if not _order_matches_existing(existing_order, data):
                    return ("conflict", None)
                already_active = Assignment.objects.filter(
                    order=existing_order, status=Assignment.Status.ASSIGNED
                ).exists()
                res = route_order(existing_order)
                return ("idempotent" if already_active else "routed", res)

            order = Order.objects.create(**data)
            res = route_order(order)
            return ("routed", res)

    outcome, error_resp = _run_with_lock_retry(_execute)
    if error_resp is not None:
        return error_resp

    kind, result = outcome
    if kind == "conflict":
        return Response(
            {
                "error": f"Order '{order_id}' already exists with different attributes.",
            },
            status=status.HTTP_409_CONFLICT,
        )

    if not result.success:
        http_status = (
            status.HTTP_409_CONFLICT
            if Assignment.objects.filter(
                order__order_id=order_id, status=Assignment.Status.COMPLETED
            ).exists()
            else status.HTTP_422_UNPROCESSABLE_ENTITY
        )
        return Response(_format_routing_result(result), status=http_status)

    http_status = status.HTTP_200_OK if kind == "idempotent" else status.HTTP_201_CREATED
    return Response(_format_routing_result(result), status=http_status)


@api_view(["POST"])
def route_batch_orders(request):
    raw_orders = request.data.get("orders") if isinstance(request.data, dict) else request.data
    if not isinstance(raw_orders, list) or len(raw_orders) == 0:
        return Response(
            {"error": "Provide a non-empty list of orders (or {'orders': [...]})."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    validated_items = []
    validation_errors = {}
    seen_ids = set()

    for idx, item in enumerate(raw_orders):
        serializer = OrderInputSerializer(data=item)
        if not serializer.is_valid():
            validation_errors[f"index_{idx}"] = serializer.errors
            continue
        oid = serializer.validated_data["order_id"]
        if oid in seen_ids:
            validation_errors[f"index_{idx}"] = {"order_id": [f"Duplicate order_id '{oid}' in batch."]}
            continue
        seen_ids.add(oid)
        validated_items.append(serializer.validated_data)

    if validation_errors:
        return Response(
            {"error": "Invalid batch order input.", "details": validation_errors},
            status=status.HTTP_400_BAD_REQUEST,
        )

    def _prepare_orders():
        with transaction.atomic():
            existing_map = {
                o.order_id: o
                for o in Order.objects.filter(
                    order_id__in=[item["order_id"] for item in validated_items]
                )
            }
            for data in validated_items:
                existing_order = existing_map.get(data["order_id"])
                if existing_order is not None and not _order_matches_existing(existing_order, data):
                    return ("conflict", data["order_id"])

            order_objs = []
            for data in validated_items:
                existing_order = existing_map.get(data["order_id"])
                if existing_order is not None:
                    order_objs.append(existing_order)
                else:
                    order_objs.append(Order.objects.create(**data))
            return ("ok", order_objs)

    outcome, error_resp = _run_with_lock_retry(_prepare_orders)
    if error_resp is not None:
        return error_resp

    kind, payload = outcome
    if kind == "conflict":
        return Response(
            {"error": f"Order '{payload}' already exists with different attributes."},
            status=status.HTTP_409_CONFLICT,
        )

    results, error_resp = _run_with_lock_retry(lambda: route_batch(payload))
    if error_resp is not None:
        return error_resp

    formatted = [_format_routing_result(r) for r in results]
    routed_count = sum(1 for r in results if r.success)
    return Response(
        {
            "total": len(results),
            "routed_count": routed_count,
            "failed_count": len(results) - routed_count,
            "results": formatted,
        },
        status=status.HTTP_200_OK,
    )


@api_view(["GET"])
def list_assignments(request):
    qs = Assignment.objects.select_related("order", "driver", "driver__depot", "truck", "truck__depot", "depot")
    valid_statuses = {
        Assignment.Status.ASSIGNED,
        Assignment.Status.COMPLETED,
        Assignment.Status.CANCELLED,
    }
    raw_status = request.query_params.get("status")
    if raw_status is not None and raw_status.strip() != "":
        status_filter = raw_status.strip().lower()
        if status_filter not in valid_statuses:
            return Response(
                {
                    "error": f"Invalid status '{raw_status}'. Must be one of: assigned, completed, cancelled."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        qs = qs.filter(status=status_filter)
    serializer = AssignmentSerializer(qs, many=True)
    return Response(serializer.data, status=status.HTTP_200_OK)


@api_view(["GET", "DELETE"])
def assignment_detail(request, order_id: str):
    if request.method == "GET":
        assignment = (
            Assignment.objects.select_related(
                "order", "driver", "driver__depot", "truck", "truck__depot", "depot"
            )
            .filter(order__order_id=order_id)
            .order_by("-created_at")
            .first()
        )
        if assignment is None:
            return Response(
                {"error": f"No assignment found for order '{order_id}'."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(AssignmentSerializer(assignment).data, status=status.HTTP_200_OK)

    # DELETE -> cancel active assignment
    def _cancel():
        with transaction.atomic():
            active = (
                Assignment.objects.select_related(
                    "order", "driver", "driver__depot", "truck", "truck__depot", "depot"
                )
                .filter(order__order_id=order_id, status=Assignment.Status.ASSIGNED)
                .first()
            )
            if active is not None:
                active.status = Assignment.Status.CANCELLED
                active.save(update_fields=["status", "updated_at"])
                return ("cancelled", active)

            any_assignment = Assignment.objects.filter(order__order_id=order_id).first()
            if any_assignment is not None:
                return ("not_active", any_assignment.status)
            return ("not_found", None)

    outcome, error_resp = _run_with_lock_retry(_cancel)
    if error_resp is not None:
        return error_resp

    kind, payload = outcome
    if kind == "not_found":
        return Response(
            {"error": f"No assignment found for order '{order_id}'."},
            status=status.HTTP_404_NOT_FOUND,
        )
    if kind == "not_active":
        return Response(
            {"error": f"Assignment for order '{order_id}' is already '{payload}' and cannot be cancelled."},
            status=status.HTTP_409_CONFLICT,
        )
    return Response(
        {
            "message": f"Assignment for order '{order_id}' cancelled. Driver and truck are now free.",
            "assignment": AssignmentSerializer(payload).data,
        },
        status=status.HTTP_200_OK,
    )


@api_view(["POST"])
def complete_assignment(request, order_id: str):
    def _complete():
        with transaction.atomic():
            active = (
                Assignment.objects.select_related(
                    "order", "driver", "driver__depot", "truck", "truck__depot", "depot"
                )
                .filter(order__order_id=order_id, status=Assignment.Status.ASSIGNED)
                .first()
            )
            if active is not None:
                active.status = Assignment.Status.COMPLETED
                active.save(update_fields=["status", "updated_at"])

                driver = active.driver
                driver.hours_driven_today = round(
                    driver.hours_driven_today + active.estimated_hours, 2
                )
                driver.save(update_fields=["hours_driven_today"])
                return ("completed", active)

            any_assignment = Assignment.objects.filter(order__order_id=order_id).first()
            if any_assignment is not None:
                return ("not_active", any_assignment.status)
            return ("not_found", None)

    outcome, error_resp = _run_with_lock_retry(_complete)
    if error_resp is not None:
        return error_resp

    kind, payload = outcome
    if kind == "not_found":
        return Response(
            {"error": f"No assignment found for order '{order_id}'."},
            status=status.HTTP_404_NOT_FOUND,
        )
    if kind == "not_active":
        return Response(
            {"error": f"Assignment for order '{order_id}' is already '{payload}' and cannot be completed."},
            status=status.HTTP_409_CONFLICT,
        )
    return Response(
        {
            "message": f"Assignment for order '{order_id}' marked completed. Truck freed and driver hours updated.",
            "assignment": AssignmentSerializer(payload).data,
        },
        status=status.HTTP_200_OK,
    )

