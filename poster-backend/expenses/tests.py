from django.test import TestCase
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
