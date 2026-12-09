from decimal import Decimal

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import User


class ExpensePaginationTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='expense-owner', password='Strong-pass-123')
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_expense_list_retains_legacy_array_and_supports_pagination(self):
        legacy = self.client.get('/api/expenses/')
        self.assertIsInstance(legacy.data['data'], list)
        paginated = self.client.get('/api/expenses/?page=1&page_size=10')
        self.assertEqual(paginated.data['data']['count'], 0)
        self.assertEqual(paginated.data['data']['results'], [])

    def test_expense_form_create_update_and_delete_requests(self):
        created = self.client.post('/api/expenses/', {
            'title': 'Print delivery', 'description': 'Paper shipment', 'category': 'Printing',
            'amount': '12.35', 'date': timezone.now().isoformat(), 'mode': 'Cash',
            'kind': 'one-time', 'note': 'Receipt 17',
        }, format='json')
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(Decimal(created.data['data']['amount']), Decimal('12.35'))

        code = created.data['data']['id']
        updated = self.client.patch(f'/api/expenses/{code}/', {'amount': '13.25'}, format='json')
        self.assertEqual(updated.status_code, 200, updated.data)
        self.assertEqual(Decimal(updated.data['data']['amount']), Decimal('13.25'))

        deleted = self.client.delete(f'/api/expenses/{code}/')
        self.assertEqual(deleted.status_code, 200, deleted.data)
