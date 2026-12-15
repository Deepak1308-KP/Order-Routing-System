import csv
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from routing.models import Depot, Driver, Order, Truck

DEPOTS = [
    {"depot_code": "DEL", "name": "Delhi", "latitude": 28.6139, "longitude": 77.2090},
    {"depot_code": "BOM", "name": "Mumbai", "latitude": 19.0760, "longitude": 72.8777},
    {"depot_code": "BLR", "name": "Bengaluru", "latitude": 12.9716, "longitude": 77.5946},
    {"depot_code": "HYD", "name": "Hyderabad", "latitude": 17.3850, "longitude": 78.4867},
]


def parse_bool(value: str) -> bool:
    """Parse 'true'/'false' text booleans from CSV strictly."""
    normalized = value.strip().lower()
    if normalized == "true":
        return True
    if normalized == "false":
        return False
    raise ValueError(f"Invalid boolean value: {value!r}")


class Command(BaseCommand):
    help = "Load depots, drivers, trucks, and orders from company_source CSV files."

    def add_arguments(self, parser):
        default_data_dir = (
            Path(settings.BASE_DIR).parent
            / "company_source"
            / "order_routing_api"
            / "data"
        )
        parser.add_argument(
            "--data-dir",
            type=str,
            default=str(default_data_dir),
            help="Path to the directory containing drivers.csv, trucks.csv, and orders.csv.",
        )

    def handle(self, *args, **options):
        data_dir = Path(options["data_dir"])
        drivers_path = data_dir / "drivers.csv"
        trucks_path = data_dir / "trucks.csv"
        orders_path = data_dir / "orders.csv"

        for path in (drivers_path, trucks_path, orders_path):
            if not path.exists():
                raise CommandError(f"Required CSV file not found: {path}")

        summary = {
            "depots_created": 0,
            "depots_updated": 0,
            "drivers_created": 0,
            "drivers_existing": 0,
            "trucks_created": 0,
            "trucks_existing": 0,
            "orders_created": 0,
            "orders_existing": 0,
            "invalid_records": [],
            "duplicate_records": [],
            "errors": [],
        }

        with transaction.atomic():
            depot_map = self._load_depots(summary)
            self._load_drivers(drivers_path, depot_map, summary)
            self._load_trucks(trucks_path, depot_map, summary)
            self._load_orders(orders_path, summary)

        self._print_summary(summary)

    def _load_depots(self, summary: dict) -> dict[str, Depot]:
        depot_map = {}
        for item in DEPOTS:
            depot, created = Depot.objects.update_or_create(
                depot_code=item["depot_code"],
                defaults={
                    "name": item["name"],
                    "latitude": item["latitude"],
                    "longitude": item["longitude"],
                },
            )
            depot.full_clean()
            depot_map[depot.depot_code] = depot
            if created:
                summary["depots_created"] += 1
            else:
                summary["depots_updated"] += 1
        return depot_map

    def _load_drivers(self, csv_path: Path, depot_map: dict[str, Depot], summary: dict):
        seen_ids = set()
        with open(csv_path, newline="", encoding="utf-8") as fh:
            for row_num, row in enumerate(csv.DictReader(fh), start=2):
                driver_id = row["driver_id"].strip()
                if driver_id in seen_ids:
                    summary["duplicate_records"].append(
                        f"drivers.csv line {row_num}: duplicate driver_id {driver_id}"
                    )
                    continue
                seen_ids.add(driver_id)

                try:
                    depot_code = row["depot"].strip()
                    if depot_code not in depot_map:
                        raise ValueError(f"Unknown depot {depot_code!r}")

                    existing = Driver.objects.filter(driver_id=driver_id).first()
                    if existing is not None:
                        summary["drivers_existing"] += 1
                        continue

                    driver = Driver(
                        driver_id=driver_id,
                        name=row["name"].strip(),
                        licence_class=row["licence_class"].strip(),
                        hazmat_certified=parse_bool(row["hazmat_certified"]),
                        depot=depot_map[depot_code],
                        hours_driven_today=float(row["hours_driven_today"]),
                        on_duty=parse_bool(row["on_duty"]),
                        rating=float(row["rating"]),
                    )
                    driver.full_clean()
                    driver.save()
                    summary["drivers_created"] += 1
                except (ValidationError, ValueError, KeyError) as exc:
                    summary["invalid_records"].append(
                        f"drivers.csv line {row_num} ({driver_id}): {exc}"
                    )

    def _load_trucks(self, csv_path: Path, depot_map: dict[str, Depot], summary: dict):
        seen_ids = set()
        with open(csv_path, newline="", encoding="utf-8") as fh:
            for row_num, row in enumerate(csv.DictReader(fh), start=2):
                truck_id = row["truck_id"].strip()
                if truck_id in seen_ids:
                    summary["duplicate_records"].append(
                        f"trucks.csv line {row_num}: duplicate truck_id {truck_id}"
                    )
                    continue
                seen_ids.add(truck_id)

                try:
                    depot_code = row["depot"].strip()
                    if depot_code not in depot_map:
                        raise ValueError(f"Unknown depot {depot_code!r}")

                    existing = Truck.objects.filter(truck_id=truck_id).first()
                    if existing is not None:
                        summary["trucks_existing"] += 1
                        continue

                    truck = Truck(
                        truck_id=truck_id,
                        truck_type=row["type"].strip(),
                        capacity_kg=float(row["capacity_kg"]),
                        capacity_m3=float(row["capacity_m3"]),
                        gvw_kg=float(row["gvw_kg"]),
                        refrigerated=parse_bool(row["refrigerated"]),
                        hazmat_approved=parse_bool(row["hazmat_approved"]),
                        depot=depot_map[depot_code],
                        status=row["status"].strip(),
                    )
                    truck.full_clean()
                    truck.save()
                    summary["trucks_created"] += 1
                except (ValidationError, ValueError, KeyError) as exc:
                    summary["invalid_records"].append(
                        f"trucks.csv line {row_num} ({truck_id}): {exc}"
                    )

    def _load_orders(self, csv_path: Path, summary: dict):
        seen_ids = set()
        with open(csv_path, newline="", encoding="utf-8") as fh:
            for row_num, row in enumerate(csv.DictReader(fh), start=2):
                order_id = row["order_id"].strip()
                if order_id in seen_ids:
                    summary["duplicate_records"].append(
                        f"orders.csv line {row_num}: duplicate order_id {order_id} (skipped; existing record preserved)"
                    )
                    continue
                seen_ids.add(order_id)

                try:
                    existing = Order.objects.filter(order_id=order_id).first()
                    if existing is not None:
                        summary["orders_existing"] += 1
                        continue

                    order = Order(
                        order_id=order_id,
                        customer=row["customer"].strip(),
                        pickup_lat=float(row["pickup_lat"]),
                        pickup_lon=float(row["pickup_lon"]),
                        drop_lat=float(row["drop_lat"]),
                        drop_lon=float(row["drop_lon"]),
                        weight_kg=float(row["weight_kg"]),
                        volume_m3=float(row["volume_m3"]),
                        temp_controlled=parse_bool(row["temp_controlled"]),
                        hazmat=parse_bool(row["hazmat"]),
                        priority=row["priority"].strip(),
                    )
                    order.full_clean()
                    order.save()
                    summary["orders_created"] += 1
                except (ValidationError, ValueError, KeyError) as exc:
                    summary["invalid_records"].append(
                        f"orders.csv line {row_num} ({order_id}): {exc}"
                    )

    def _print_summary(self, summary: dict):
        self.stdout.write(self.style.SUCCESS("=== Fleet Data Import Summary ==="))
        self.stdout.write(
            f"Depots created: {summary['depots_created']}, updated: {summary['depots_updated']}"
        )
        self.stdout.write(
            f"Drivers imported (created): {summary['drivers_created']}, already existing: {summary['drivers_existing']}"
        )
        self.stdout.write(
            f"Trucks imported (created): {summary['trucks_created']}, already existing: {summary['trucks_existing']}"
        )
        self.stdout.write(
            f"Orders imported (created): {summary['orders_created']}, already existing: {summary['orders_existing']}"
        )
        self.stdout.write(f"Invalid records ({len(summary['invalid_records'])}):")
        for msg in summary["invalid_records"]:
            self.stdout.write(self.style.WARNING(f"  - {msg}"))
        self.stdout.write(f"Duplicate records ({len(summary['duplicate_records'])}):")
        for msg in summary["duplicate_records"]:
            self.stdout.write(self.style.WARNING(f"  - {msg}"))
        self.stdout.write(f"Errors ({len(summary['errors'])}):")
        for msg in summary["errors"]:
            self.stdout.write(self.style.ERROR(f"  - {msg}"))
