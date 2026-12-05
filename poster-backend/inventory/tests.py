from decimal import Decimal

from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from core.models import Category
from inventory.models import Design


class DesignValidationTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='inventory-owner', password='Strong-pass-123')
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        self.category = Category.objects.create(name='Art')
        Design.objects.create(code='D001', name='Existing', category=self.category,
                              price=Decimal('20'), quantity=2)

    def payload(self, **changes):
        data = {'code': 'D002', 'name': 'New poster', 'category': 'Art', 'price': '0',
                'initial_copies': 1, 'print_cost': '0', 'sleeve_cost': '0'}
        data.update(changes)
        return data

    def test_design_rejects_blank_name_bad_numeric_and_duplicate_id(self):
        cases = [self.payload(name='   '), self.payload(price='-1'),
                 self.payload(initial_copies=-1), self.payload(print_cost='-0.01'),
                 self.payload(code=' d001 ')]
        for payload in cases:
            response = self.client.post('/api/designs/', payload, format='json')
            self.assertEqual(response.status_code, 400, (payload, response.data))

    def test_zero_price_and_cost_are_valid_and_trimmed_name_saves(self):
        response = self.client.post('/api/designs/', self.payload(name='  New poster  '), format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data['data']['name'], 'New poster')
        self.assertEqual(Decimal(response.data['data']['price']), Decimal('0'))
