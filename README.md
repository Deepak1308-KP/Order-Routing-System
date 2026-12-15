# RouteFlow – Logistics & Order Routing Management System

A full-stack logistics management application that intelligently assigns customer orders to available drivers and trucks based on fleet capacity, availability, location, special requirements, and routing constraints.

## 1. Project Overview

RouteFlow is designed to simplify logistics dispatch operations by automating order allocation and providing a centralized fleet management dashboard.

The system evaluates available drivers and trucks, applies predefined routing constraints, and selects suitable resources using a scoring algorithm.

The application consists of:
- A React-based frontend dashboard.
- A Django REST API backend.
- An SQLite database.
- An intelligent routing engine.
- CSV-based fleet data import.

## 2. Key Features

### Dashboard
- Overview of total orders, drivers, trucks, and assignments.
- Fleet availability and operational statistics.
- Charts for fleet and assignment insights.
- Recent assignment information.
- Light and dark themes.
- Notifications for assignment events and API errors.

### Order Management
- View imported and newly created orders.
- Search orders by ID and customer name.
- Filter by priority and special requirements.
- Sort and paginate order records.
- View detailed order information.
- Track assignment status and assigned driver/truck.

### Intelligent Order Routing
- Route individual orders.
- Route multiple orders through batch processing.
- Validate order information before submission.
- Automatically select suitable drivers and trucks.
- Display routing success or failure reasons.
- Prioritize Express orders during batch routing.
- Display assignment details and estimated journey information.

### Driver Management
- View all registered drivers.
- Monitor driver availability and duty status.
- Filter drivers by depot, licence, and availability.
- View HMV licence and hazmat certification information.
- Inspect individual driver details.

### Truck Management
- View all registered trucks.
- Monitor truck availability and maintenance status.
- Filter trucks by depot and special capabilities.
- View weight and volume capacities.
- Identify refrigerated and hazmat-approved trucks.

### Assignment Management
- View current and historical assignments.
- Filter assignments by status.
- Inspect driver and truck allocation details.
- Cancel active assignments.
- Complete active assignments.
- Preserve completed and cancelled assignment history.
- Prevent duplicate active assignments.

### Settings
- Monitor backend API health.
- Switch between light and dark themes.
- View depot locations and project information.

## 3. Feature Implementation

### 3.1 Dashboard Implementation

- Fetches live information from Django REST API endpoints.
- Displays order, driver, truck, and assignment statistics.
- Uses Recharts for graphical data visualization.
- Implements reusable dashboard components.
- Supports light and dark themes with persistent preferences.
- Generates notifications for assignment events and API errors.

### 3.2 Order Management Implementation

- Retrieves order records using the GET `/orders` endpoint.
- Implements search, filtering, sorting, and pagination.
- Displays order information through a detailed modal.
- Shows assignment status, assigned driver, and assigned truck.
- Uses live backend data instead of static mock data.

### 3.3 Intelligent Routing Implementation

- Accepts individual orders through a validated form.
- Supports batch order submission.
- Sends routing requests to Django REST API endpoints.
- Validates order coordinates, weight, volume, and priority.
- Applies eight hard routing constraints before considering eligible resources.
- Uses a scoring algorithm to select suitable driver-truck combinations.
- Returns assignment details or explanations when routing fails.
- Resets the single-order form after successful routing while retaining the result.

### 3.4 Driver Management Implementation

- Retrieves driver information from the backend.
- Calculates driver availability using duty and assignment status.
- Displays licence type, rating, depot, and hazmat certification.
- Supports searching and filtering.
- Provides a detailed driver information modal.

### 3.5 Truck Management Implementation

- Retrieves truck information from the backend.
- Displays truck availability and maintenance status.
- Shows weight capacity, volume capacity, GVW, and depot.
- Displays refrigerated and hazmat approval capabilities.
- Supports searching, filtering, and detailed truck inspection.

### 3.6 Assignment Management Implementation

- Retrieves active and historical assignments.
- Displays assignment status and allocation details.
- Supports assignment cancellation through the DELETE API.
- Supports assignment completion through the POST API.
- Uses confirmation dialogs before completing or cancelling assignments.
- Preserves assignment history.
- Refreshes related dashboard and fleet information after operations.

### 3.7 Settings and Application Configuration

- Checks backend availability through the health endpoint.
- Displays API configuration and depot coordinates.
- Supports light and dark theme preferences.
- Uses environment variables for frontend and backend configuration.

### 3.8 Backend Implementation

- Uses Django models to manage depots, drivers, trucks, orders, and assignments.
- Uses Django REST Framework serializers for API validation and responses.
- Implements separate routing services for distance calculation, hard constraints, scoring, and assignment selection.
- Uses database transactions and partial unique constraints to prevent duplicate active assignments.
- Implements bounded retries for SQLite database lock contention.
- Supports idempotent routing and preserves assignment history.
- Includes automated tests for routing rules, API behavior, and assignment lifecycle.

## 4. Technologies Used

### Frontend
- React
- Vite
- JavaScript
- React Router DOM
- Axios
- Lucide React
- Recharts
- CSS

### Backend
- Python
- Django
- Django REST Framework
- SQLite
- django-cors-headers
- python-dotenv

### Development Tools
- Visual Studio Code
- Git
- Postman
- PowerShell

## 5. System Architecture

The application follows a frontend-backend architecture.

```text
       React Frontend
             |
             | Axios HTTP Requests
             |
             v
       Django REST API
             |
       API Views & Serializers
             |
             v
       Routing Services
       /      |       \
 Distance   Rules   Scoring
             |
             v
       Assignment Engine
             |
             v
         SQLite DB
```

### Main Backend Components

| Component | Responsibility |
|---|---|
| Models | Database structure and relationships |
| Serializers | Request validation and response formatting |
| Views | REST API endpoint handling |
| Distance | Geographical distance calculation |
| Rules | Hard routing constraint validation |
| Scoring | Candidate evaluation and ranking |
| Router | Driver-truck selection and assignment creation |
| CSV Loader | Initial fleet data import |

## 6. Routing Rules

The routing engine evaluates eight hard constraints before assigning an order.

1. **Availability:** Driver must be on duty, and both driver and truck must be available.
2. **Truck Capacity:** Truck must satisfy the order's weight and volume requirements.
3. **Temperature Control:** Temperature-controlled orders require refrigerated trucks.
4. **Hazmat Requirements:** Hazmat orders require hazmat-approved trucks and hazmat-certified drivers.
5. **Licence Requirements:** Trucks with GVW above 7,500 kg require an HMV-licensed driver.
6. **Depot Matching:** Driver and truck must belong to the same depot.
7. **Driver Working Hours:** Driver's existing hours plus estimated trip hours must not exceed 9 hours.
8. **Pickup Distance:** Pickup location must be within 100 km of the assigned depot.

Orders that violate hard constraints are not assigned.

## 7. Routing and Scoring Logic

After validating hard constraints, the routing engine evaluates eligible driver-truck combinations.

The scoring considers:

- Truck capacity suitability and unused capacity.
- Preservation of scarce refrigerated, hazmat, and HMV resources.
- Driver rating.
- Estimated trip duration.
- Driver working hours.
- Order priority.

Express orders receive priority in batch processing and favor higher driver ratings and shorter trip times.

Standard orders use driver ratings and balanced working hours.

The routing engine uses deterministic tie-breaking to ensure consistent selection when scores are equal.

### Distance Calculation

The system uses the Haversine formula to calculate geographical distances between coordinates.

Estimated trip hours:

`(Depot-to-Pickup Distance + Pickup-to-Drop Distance) / 40 + 0.5`

Assumptions:
- Average travel speed: 40 km/h.
- Handling time: 30 minutes.

## 8. Backend API Endpoints

Base URL: `http://127.0.0.1:8000`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Backend health check |
| GET | `/drivers` | List drivers |
| GET | `/trucks` | List trucks |
| GET | `/orders` | List orders |
| POST | `/orders/route` | Route a single order |
| POST | `/orders/route-batch` | Route multiple orders |
| GET | `/assignments` | List assignments |
| GET | `/assignments/{order_id}` | Get latest assignment for an order |
| DELETE | `/assignments/{order_id}` | Cancel active assignment |
| POST | `/assignments/{order_id}/complete` | Complete an assignment |

### Optional API Filters

```text
GET /drivers?available=true
GET /trucks?available=true
GET /assignments?status=assigned
GET /assignments?status=completed
GET /assignments?status=cancelled
```

## 9. Example API Requests

### Route a Single Order

**POST** `/orders/route`

Example JSON:

```json
{
  "order_id": "TEST1002",
  "customer_name": "ABC Electronics",
  "pickup_lat": 28.6139,
  "pickup_lon": 77.2090,
  "drop_lat": 28.5355,
  "drop_lon": 77.3910,
  "weight_kg": 1200,
  "volume_m3": 8,
  "priority": "Standard",
  "is_temperature_controlled": false,
  "is_hazmat": false
}
```

### Route Multiple Orders

**POST** `/orders/route-batch`

Submit multiple valid order objects using the batch request structure supported by the API.

## 10. Database and Assignment History

The application uses SQLite for data storage.

### Main Database Models

- Depot
- Driver
- Truck
- Order
- Assignment

### Database Features

- Relationships between orders, drivers, trucks, and depots.
- Partial unique constraints for active assignments.
- Prevention of multiple active assignments for the same order, driver, or truck.
- Preservation of completed and cancelled assignment records.
- Transaction handling for assignment operations.
- Idempotent CSV data import.

The CSV loader imports depot, driver, truck, and order information from the provided dataset while handling duplicate and invalid records.

## 11. Project Structure

```text
Order Routing System/
│
├── README.md
│
├── backend/
│   ├── config/
│   ├── routing/
│   │   ├── management/
│   │   │   └── commands/
│   │   │       └── load_fleet_data.py
│   │   ├── services/
│   │   │   ├── distance.py
│   │   │   ├── rules.py
│   │   │   ├── scoring.py
│   │   │   └── router.py
│   │   ├── models.py
│   │   ├── serializers.py
│   │   ├── views.py
│   │   └── tests.py
│   ├── manage.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── pages/
│   │   └── App.jsx
│   └── package.json
│
└── company_source/
```

## 12. Installation and Setup

### Prerequisites

- Python 3.13
- Node.js and npm
- Git

### Backend Setup

Open a terminal:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate it on Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure environment variables in `backend/.env`.

Run database migrations:

```bash
python manage.py migrate
```

Import fleet data:

```bash
python manage.py load_fleet_data
```

Start the backend server:

```bash
python manage.py runserver
```

Backend URL:

`http://127.0.0.1:8000`

### Frontend Setup

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Configure the frontend API URL using `VITE_API_BASE_URL`.

Start the frontend:

```bash
npm run dev
```

Frontend URL:

`http://localhost:5173`

## 13. Environment Configuration

### Backend Environment Variables

The backend uses environment variables for security and configuration.

Example `backend/.env`:

```env
DJANGO_SECRET_KEY=your-secret-key
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost
CORS_ALLOWED_ORIGINS=http://localhost:5173
```

### Frontend Environment Variables

Example `frontend/.env`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Do not commit real secret keys or private environment files to Git.

## 14. Testing and Verification

### Backend Tests

```bash
python manage.py check
python manage.py test routing.tests
```

### Frontend Build

```bash
npm run build
```

### Frontend Lint

```bash
npm run lint
```

### Latest Recorded Verification

- Backend tests: 34/34 passed.
- Django system check: 0 issues.
- Frontend production build: passed.
- Frontend lint: 0 errors and 0 warnings.

These are the previously recorded verification results; rerun the commands after final configuration changes.

## 15. Assumptions and Limitations

- Average vehicle speed is assumed to be 40 km/h.
- Handling time is assumed to be 30 minutes.
- Driver working hours are limited to 9 hours.
- Pickup must be within 100 km of the assigned depot.
- SQLite is used for the current development database.
- Routing uses geographical distance calculations rather than live traffic information.
- The current application does not implement user authentication or role-based access control.

## 16. Future Enhancements

- User authentication and role-based access.
- PostgreSQL database integration.
- Live GPS tracking.
- Real-time traffic-aware routing.
- Interactive map-based route visualization.
- Cloud deployment and production monitoring.
- Advanced analytics and reporting.

## 17. Project Status

The following core components have been implemented:

- Django backend and REST APIs.
- CSV-based fleet data import.
- Intelligent routing engine with eight hard constraints.
- Driver and truck management.
- Order management.
- Single and batch order routing.
- Assignment lifecycle management.
- React dashboard with live API integration.
- Settings and notification features.
- Automated backend tests.

The project has passed the previously recorded backend tests, Django checks, frontend build, and lint verification.

---

**RouteFlow – Logistics & Order Routing Management System**