"""Domain errors. Each carries the HTTP status it maps to, so services stay framework-agnostic."""


class AppError(Exception):
    status_code = 400
    detail = "Bad request"

    def __init__(self, detail: str | None = None):
        if detail:
            self.detail = detail
        super().__init__(self.detail)


class EmailAlreadyRegisteredError(AppError):
    status_code = 409
    detail = "An account with this email already exists"


class InvalidCredentialsError(AppError):
    status_code = 401
    detail = "Invalid email or password"


class NotAuthenticatedError(AppError):
    status_code = 401
    detail = "Not authenticated"


class ForbiddenError(AppError):
    status_code = 403
    detail = "You do not have permission to perform this action"


class EventCodeAlreadyExistsError(AppError):
    status_code = 409
    detail = "An event with this code already exists"


class EventNotFoundError(AppError):
    status_code = 404
    detail = "Event not found"


class InsufficientSeatsError(AppError):
    status_code = 409
    detail = "Not enough seats available"


class EventAlreadyStartedError(AppError):
    status_code = 409
    detail = "This event has already started"


class EventHasBookingsError(AppError):
    status_code = 409
    detail = "Cannot delete an event that has confirmed bookings"


class BookingNotFoundError(AppError):
    status_code = 404
    detail = "Booking not found"


class BookingAlreadyCancelledError(AppError):
    status_code = 409
    detail = "This booking has already been cancelled"
