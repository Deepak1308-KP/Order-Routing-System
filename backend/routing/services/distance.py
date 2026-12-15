import math

EARTH_RADIUS_KM = 6371.0
AVERAGE_SPEED_KMH = 40.0
HANDLING_HOURS = 0.5


def validate_coordinates(lat: float, lon: float, label: str = "point") -> tuple[float, float]:
    """Validate latitude [-90, 90] and longitude [-180, 180] as finite floats."""
    try:
        lat_f = float(lat)
        lon_f = float(lon)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Invalid coordinates for {label}: ({lat!r}, {lon!r})") from exc

    if not (math.isfinite(lat_f) and math.isfinite(lon_f)):
        raise ValueError(f"Non-finite coordinates for {label}: ({lat!r}, {lon!r})")
    if not (-90.0 <= lat_f <= 90.0):
        raise ValueError(f"Latitude out of range [-90, 90] for {label}: {lat_f}")
    if not (-180.0 <= lon_f <= 180.0):
        raise ValueError(f"Longitude out of range [-180, 180] for {label}: {lon_f}")
    return lat_f, lon_f


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate straight-line Haversine distance in kilometers (Earth radius = 6371 km)."""
    lat1_f, lon1_f = validate_coordinates(lat1, lon1, "origin")
    lat2_f, lon2_f = validate_coordinates(lat2, lon2, "destination")

    phi1 = math.radians(lat1_f)
    phi2 = math.radians(lat2_f)
    d_phi = math.radians(lat2_f - lat1_f)
    d_lambda = math.radians(lon2_f - lon1_f)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    a = min(1.0, max(0.0, a))
    c = 2.0 * math.asin(math.sqrt(a))
    return EARTH_RADIUS_KM * c


def calculate_trip_metrics(
    depot_lat: float,
    depot_lon: float,
    pickup_lat: float,
    pickup_lon: float,
    drop_lat: float,
    drop_lon: float,
) -> tuple[float, float, float, float]:
    """Return (depot_to_pickup_km, pickup_to_drop_km, total_distance_km, estimated_hours)."""
    depot_to_pickup_km = haversine_km(depot_lat, depot_lon, pickup_lat, pickup_lon)
    pickup_to_drop_km = haversine_km(pickup_lat, pickup_lon, drop_lat, drop_lon)
    total_distance_km = depot_to_pickup_km + pickup_to_drop_km
    estimated_hours = (total_distance_km / AVERAGE_SPEED_KMH) + HANDLING_HOURS
    return depot_to_pickup_km, pickup_to_drop_km, total_distance_km, estimated_hours
