from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter
from rest_framework.pagination import PageNumberPagination

from core.responses import ok


class StandardPagination(PageNumberPagination):
    page_size = 100
    page_size_query_param = 'page_size'
    max_page_size = 1000


# Swagger docs for the opt-in pagination query params. Add to `parameters=[...]`
# of any list endpoint that goes through `paginated_list_response`.
PAGINATION_PARAMETERS = [
    OpenApiParameter('page', OpenApiTypes.INT, description='Page number (1-based). '
                     'Pass `page` or `page_size` to get a paginated response '
                     '{count, next, previous, results}; omit both for the full plain list.'),
    OpenApiParameter('page_size', OpenApiTypes.INT, description='Items per page (default 100, max 1000).'),
]


def _wants_pagination(request):
    return 'page' in request.query_params or 'page_size' in request.query_params


def paginated_list_response(request, queryset, serializer_class, message, *, context=None, view=None):
    """Add page-number pagination without changing legacy list responses by default.

    Existing clients keep receiving a plain list. Clients can opt into a stable,
    bounded page with `?page=1` and optionally `&page_size=50`.
    """
    if not _wants_pagination(request):
        return None
    paginator = StandardPagination()
    page = paginator.paginate_queryset(queryset, request, view=view)
    results = serializer_class(page, many=True, context=context or {}).data
    return ok(paginator.get_paginated_response(results).data, message)


def paginated_rows_response(request, rows, message, *, view=None):
    """Same as `paginated_list_response` for an already-built list of dicts."""
    if not _wants_pagination(request):
        return None
    paginator = StandardPagination()
    page = paginator.paginate_queryset(rows, request, view=view)
    return ok(paginator.get_paginated_response(page).data, message)
