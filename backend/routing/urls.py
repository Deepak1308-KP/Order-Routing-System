from django.urls import path

from routing import views

urlpatterns = [
    path("health", views.health_check, name="health"),
    path("drivers", views.list_drivers, name="driver-list"),
    path("trucks", views.list_trucks, name="truck-list"),
    path("orders", views.list_orders, name="order-list"),
    path("orders/route", views.route_single_order, name="route-order"),
    path("orders/route-batch", views.route_batch_orders, name="route-batch"),
    path("assignments", views.list_assignments, name="assignment-list"),
    path("assignments/<str:order_id>", views.assignment_detail, name="assignment-detail"),
    path("assignments/<str:order_id>/complete", views.complete_assignment, name="assignment-complete"),
]
