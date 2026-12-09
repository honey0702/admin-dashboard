from rest_framework.pagination import PageNumberPagination

from core.responses import ok


class StandardPagination(PageNumberPagination):
    page_size = 100
    page_size_query_param = 'page_size'
    max_page_size = 1000


def paginated_list_response(request, queryset, serializer_class, message, *, context=None, view=None):
    """Add page-number pagination without changing legacy list responses by default.

    Existing clients keep receiving a plain list. Clients can opt into a stable,
    bounded page with `?page=1` and optionally `&page_size=50`.
    """
    if 'page' not in request.query_params and 'page_size' not in request.query_params:
        return None
    paginator = StandardPagination()
    page = paginator.paginate_queryset(queryset, request, view=view)
    results = serializer_class(page, many=True, context=context or {}).data
    return ok(paginator.get_paginated_response(results).data, message)
