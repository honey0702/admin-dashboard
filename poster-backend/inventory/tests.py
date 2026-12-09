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

        updated = self.client.patch('/api/designs/D002/', {'price': '20.50'}, format='json')
        self.assertEqual(updated.status_code, 200, updated.data)
        self.assertEqual(Decimal(updated.data['data']['price']), Decimal('20.50'))

    def test_restock_and_damage_form_requests_update_stock_and_cost(self):
        batch = self.client.post('/api/designs/D001/batches/', {
            'copies': 3, 'print_cost': '10.25', 'sleeve_cost': '2.35',
            'date': '2026-01-10', 'note': 'Reprint',
        }, format='json')
        self.assertEqual(batch.status_code, 201, batch.data)
        design = Design.objects.get(code='D001')
        self.assertEqual(design.quantity, 5)
        self.assertEqual(design.avg_cost, Decimal('7.5600'))

        damaged = self.client.post('/api/designs/D001/damage/', {
            'quantity': 1, 'note': 'Misprint',
        }, format='json')
        self.assertEqual(damaged.status_code, 200, damaged.data)
        design.refresh_from_db()
        self.assertEqual(design.quantity, 4)
        self.assertEqual(design.damaged_quantity, 1)

    def test_batch_and_damage_imports_preserve_stock_ledger_and_cost(self):
        response = self.client.post('/api/designs/import-batches/', {'rows': [{
            'design_id': 'D001', 'copies': 3, 'print_cost': '10', 'sleeve_cost': '2',
        }]}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.design = Design.objects.get(code='D001')
        self.design.refresh_from_db()
        self.assertEqual(self.design.quantity, 5)
        self.assertEqual(self.design.avg_cost, Decimal('7.2000'))

        response = self.client.post('/api/designs/import-damage/', {'rows': [
            {'design_id': 'D001', 'quantity': 1, 'note': 'Torn'},
            {'design_id': 'D001', 'quantity': 1, 'note': 'Stained'},
        ]}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.design.refresh_from_db()
        self.assertEqual(self.design.quantity, 3)
        self.assertEqual(self.design.damaged_quantity, 2)
        self.assertEqual(self.design.movements.count(), 3)

    def test_design_import_batches_creation_and_auto_numbering(self):
        response = self.client.post('/api/designs/import-csv/', {'rows': [{
            'name': 'Imported poster', 'category': 'Prints', 'price': '20',
            'initial_copies': 2, 'print_cost': '5', 'sleeve_cost': '1',
        }]}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        design = Design.objects.get(code='D002')
        self.assertEqual(design.quantity, 2)
        self.assertEqual(design.avg_cost, Decimal('6.0000'))
        self.assertEqual(design.batches.count(), 1)
        self.assertEqual(design.movements.count(), 1)

    def test_single_design_create_auto_number_follows_existing_designs(self):
        payload = self.payload(name='Automatically numbered')
        payload.pop('code')
        response = self.client.post('/api/designs/', payload, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data['data']['id'], 'D002')

    def test_design_lists_keep_legacy_shape_and_allow_opt_in_pagination(self):
        response = self.client.get('/api/designs/')
        self.assertEqual(response.status_code, 200)
        self.assertIsInstance(response.data['data'], list)

        response = self.client.get('/api/designs/?page=1&page_size=1')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['data']['count'], 1)
        self.assertEqual(len(response.data['data']['results']), 1)
